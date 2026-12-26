/* Deling mellem enheder via Firebase. Uden opsætning virker appen som før, kun lokalt. */
(()=>{
const CFG=window.FIREBASE_CONFIG, VER='13.5.1';
const SYNCED='voresmad-synced', LINKED='voresmad-linked';
const status=t=>{$('#syncStatus').textContent=t};
const stable=o=>JSON.stringify(o,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(x=>[x,v[x]])):v);
let fs,col,ready=false,unsub=null,synced=new Map();

function flatten(){
  const out=new Map();
  state.items.forEach(v=>out.set('item_'+v.id,{t:'item',v}));
  state.shop.forEach(v=>out.set('shop_'+v.id,{t:'shop',v}));
  Object.entries(state.plan).forEach(([day,list])=>list.forEach(v=>out.set('dish_'+v.id,{t:'dish',day,v})));
  Object.entries(state.codes||{}).forEach(([c,v])=>out.set('code_'+c,{t:'code',v:{id:c,...v}}));
  return out;
}
const remember=()=>localStorage.setItem(SYNCED,JSON.stringify([...synced]));
function push(){
  if(!ready)return;
  const now=flatten();
  now.forEach((rec,key)=>{
    const s=stable(rec);if(synced.get(key)===s)return;
    synced.set(key,s);fs.setDoc(fs.doc(col,key),JSON.parse(s)).catch(fail);
  });
  [...synced.keys()].filter(k=>!now.has(k)).forEach(k=>{synced.delete(k);fs.deleteDoc(fs.doc(col,k)).catch(fail)});
  remember();
}

/* Ændringer fra den anden enhed. Eksisterende objekter opdateres, så åbne vinduer stadig virker. */
const replace=(target,src)=>{Object.keys(target).forEach(k=>delete target[k]);return Object.assign(target,src)};
function upsert(rec){
  const id=rec.v.id;
  if(rec.t==='code'){const{id:c,...v}=rec.v;(state.codes||={})[c]=v;return}
  if(rec.t!=='dish'){
    const list=rec.t==='item'?state.items:state.shop,old=list.find(x=>x.id===id);
    if(old)replace(old,rec.v);else{list.push(rec.v);list.sort((a,b)=>a.id.localeCompare(b.id))}
    return;
  }
  let old;
  for(const[day,list]of Object.entries(state.plan)){
    const d=list.find(x=>x.id===id);if(!d)continue;
    old=d;if(day!==rec.day)state.plan[day]=list.filter(x=>x!==d);
  }
  const dish=old?replace(old,rec.v):rec.v,target=state.plan[rec.day]||=[];
  if(!target.includes(dish)){target.push(dish);target.sort((a,b)=>a.id.localeCompare(b.id))}
}
function remove(key){
  const[t,id]=key.split('_');
  if(t==='code')delete state.codes?.[id];
  else if(t==='item')state.items=state.items.filter(x=>x.id!==id);
  else if(t==='shop')state.shop=state.shop.filter(x=>x.id!==id);
  else Object.keys(state.plan).forEach(d=>{state.plan[d]=state.plan[d].filter(x=>x.id!==id)});
}

function fail(e){
  console.error(e);
  status(e.code==='permission-denied'?'Ingen adgang – tjek reglerne i Firebase':'Kunne ikke dele lige nu');
}
function listen(uid){
  const linked=localStorage.getItem(LINKED)===uid;
  let checked=false;
  try{synced=new Map(linked?JSON.parse(localStorage.getItem(SYNCED))||[]:[])}catch(e){synced=new Map()}
  ready=linked;push();
  unsub=fs.onSnapshot(col,{includeMetadataChanges:true},snap=>{
    const changes=snap.docChanges();
    changes.forEach(c=>{
      if(c.type==='removed'){remove(c.doc.id);synced.delete(c.doc.id)}
      else{const rec=c.doc.data();synced.set(c.doc.id,stable(rec));upsert(rec)}
    });
    let dirty=changes.length>0;
    if(!checked&&!snap.metadata.fromCache){
      checked=true;
      if(linked){ /* fjern det, der er slettet på den anden enhed, mens appen var lukket */
        const ids=new Set(snap.docs.map(d=>d.id));
        [...flatten().keys()].filter(k=>!ids.has(k)).forEach(k=>{remove(k);synced.delete(k);dirty=true});
      }else{localStorage.setItem(LINKED,uid);ready=true;push()}
    }
    if(dirty){localStorage.setItem(KEY,JSON.stringify(state));remember();render()}
    status(snap.metadata.fromCache?'Offline – deles når der er net':'Delt og opdateret');
  },fail);
}

async function start(){
  const base=`https://www.gstatic.com/firebasejs/${VER}/firebase-`;
  const[app,auth,store]=await Promise.all(['app','auth','firestore'].map(n=>import(base+n+'.js')));
  const a=app.initializeApp(CFG),au=auth.getAuth(a);
  let db;
  try{db=store.initializeFirestore(a,{localCache:store.persistentLocalCache({tabManager:store.persistentMultipleTabManager()})})}
  catch(e){db=store.getFirestore(a)}
  if(CFG.emulator){auth.connectAuthEmulator(au,'http://127.0.0.1:9099',{disableWarnings:true});store.connectFirestoreEmulator(db,'127.0.0.1',8080)}
  fs=store;col=store.collection(db,'mad');
  $('#loginForm').onsubmit=async e=>{
    e.preventDefault();$('#loginError').textContent='Logger ind…';
    try{await auth.signInWithEmailAndPassword(au,$('#mail').value.trim(),$('#pass').value);$('#loginError').textContent='';$('#syncDlg').close()}
    catch(err){$('#loginError').textContent=err.code==='auth/network-request-failed'?'Ingen forbindelse til nettet.':'Forkert e-mail eller adgangskode.'}
  };
  $('#logout').onclick=async()=>{ready=false;await auth.signOut(au);localStorage.removeItem(LINKED);localStorage.removeItem(SYNCED);$('#syncDlg').close()};
  auth.onAuthStateChanged(au,user=>{
    unsub?.();unsub=null;ready=false;
    $('#loginForm').hidden=!!user;$('#loggedIn').hidden=!user;
    if(user){$('#who').textContent=user.email;status('Forbinder…');listen(user.uid)}else status('Ikke delt endnu – log ind');
  });
}

$('#syncBtn').onclick=()=>$('#syncDlg').showModal();
if(!CFG){$('#loginForm').hidden=true;$('#notSetUp').hidden=false;status('Kun på denne enhed');return}
window.pushSync=push;
status('Forbinder…');
start().catch(e=>{console.error(e);status('Offline – deling starter, når appen åbnes med net')});
})();
