/* Retter, lykkehjul og stemmer. Egne retter (r-), stemmer (v-), slettede (x-) og rettede ingredienser (e-) gemmes i state.codes,
   så de deles mellem enhederne på samme måde som stregkoder. */
(()=>{
const TAGS={h:'Hurtig',k:'Kylling',o:'Okse',s:'Svin',f:'Fisk',v:'Vegetar',p:'Pasta',u:'Suppe',g:'Gryde & fad',w:'Weekend'};
const ME='voresmad-me';
const slug=s=>s.toLowerCase().replace(/[^a-z0-9æøå]+/g,'-').replace(/^-|-$/g,'');
const me=()=>{try{return localStorage.getItem(ME)||''}catch(e){return ''}};
const all=(deleted=false)=>[
  ...Object.entries(state.codes).filter(([k])=>k.startsWith('r-')).map(([k,r])=>({id:k,name:r.name,tags:r.tags,ing:r.ing,own:true})),
  ...window.RECIPES.map(([name,tags,ing])=>({id:slug(name),name,tags,ing:ing.split(',')}))
].map(r=>({...r,ing:state.codes['e-'+r.id]?.ing||r.ing}))
  .filter(r=>!!state.codes['x-'+r.id]===deleted)
  .sort((a,b)=>a.name.localeCompare(b.name,'da'));
const votes=()=>{const m={};Object.entries(state.codes).forEach(([k,x])=>{if(k.startsWith('v-'))(m[x.r]||=[]).push(x)});return m};
const yes=(v,id)=>(v[id]||[]).filter(x=>x.v==='yes');
const isMatch=(v,id)=>yes(v,id).length>=2;

/* Har vi ingrediensen? Hele ord, så "ris" ikke rammer "gris". */
const SAME={gulerod:'gulerødder',kartoffel:'kartofler',tomater:'tomat',peberfrugter:'peberfrugt',porrer:'porre',letmælk:'mælk',minimælk:'mælk',sødmælk:'mælk',skummetmælk:'mælk'};
const words=s=>' '+s.toLowerCase().split(/[^a-zæøå0-9]+/).filter(Boolean).map(w=>SAME[w]||w).join(' ')+' ';
const have=ing=>state.items.find(i=>words(i.name).includes(words(ing)));
const BASIC=['peber','sukker','mel','smør','karry','paprika','oregano','bouillon','kulør','olivenolie','kanel','muskatnød','spidskommen','timian'];

const passes=(r,f,v)=>!f||(f==='own'?r.own:f==='match'?isMatch(v,r.id):f==='mine'?yes(v,r.id).some(x=>x.who===me()):r.tags.includes(f));
let filter='',query='';
const shown=()=>{const v=votes(),q=query.trim().toLowerCase();return all(filter==='hidden').filter(r=>passes(r,filter==='hidden'?'':filter,v)&&(!q||r.name.toLowerCase().includes(q)||r.ing.some(i=>i.includes(q))))};

window.bankSummary=()=>{const v=votes(),m=all().filter(r=>isMatch(v,r.id)).length;return m?`${m} ${m===1?'match':'matches'}`:`${all().length} i alt`};
window.renderBank=()=>{
  const v=votes(),list=shown();
  $('#bankCount').textContent=`${list.length} ${list.length===1?'ret':'retter'}`;
  $('#spinBtn').disabled=list.length<2||filter==='hidden';
  $('#bankList').replaceChildren(...list.map(r=>{
    const b=el('button','dishcard'),y=yes(v,r.id);b.type='button';
    b.append(el('b',null,r.name),el('small',null,[...r.tags].map(t=>TAGS[t]).join(', ')));
    const got=r.ing.filter(have).length;
    if(got)b.append(el('small','got-ing',`I har ${got} af ${r.ing.length} ingredienser`));
    if(y.length)b.append(el('span','hearts'+(y.length>1?' match':''),(y.length>1?'♥♥ ':'♥ ')+y.map(x=>x.who).join(' og ')));
    b.onclick=()=>openRecipe(r);return b;
  }));
  if(!list.length)$('#bankList').append(el('p','empty',filter==='match'?'Ingen matches endnu. I får et match, når I begge siger ja til samme ret.':filter==='hidden'?'I har ikke slettet nogen retter.':'Ingen retter passer. Vælg en anden kategori.'));
};

/* En ret */
let current;
function drawVotes(){
  const v=votes()[current.id]||[],name=me(),mine=v.find(x=>x.who===name)?.v;
  $('#nameBox').hidden=!!name;$('#voteBox').hidden=!name;
  $('#voteYes').setAttribute('aria-pressed',mine==='yes');$('#voteNo').setAttribute('aria-pressed',mine==='no');
  $('#voteList').textContent=v.map(x=>`${x.who}: ${x.v==='yes'?'ja tak':'nej tak'}`).join(' · ')+(v.filter(x=>x.v==='yes').length>1?' – I har et match!':'');
}
function vote(val){
  const key=`v-${current.id}-${slug(me())}`;
  if(state.codes[key]?.v===val)delete state.codes[key];else state.codes[key]={r:current.id,who:me(),v:val};
  commit();drawVotes();
}
/* Flueben = det har vi hjemme. Jeres egne flueben huskes, så længe retten er åben. */
let marks=new Map();
function drawIngredients(){
  const onList=n=>state.shop.some(x=>!x.got&&x.name.toLowerCase()===n.toLowerCase());
  $('#ingList').replaceChildren(...current.ing.map(n=>{
    const item=have(n),listed=onList(n),row=el('label','check ing'),c=el('input'),note=el('small');c.type='checkbox';c.value=n;
    c.checked=!listed&&(marks.get(n)??(!!item||BASIC.includes(n)));c.disabled=listed;
    const tell=()=>note.textContent=listed?'på listen':!c.checked?'skal købes':item?'i Madvarer':'';
    row.append(c,el('span',null,n[0].toUpperCase()+n.slice(1)),note);tell();
    c.onchange=()=>{marks.set(n,c.checked);tell();countBuy()};return row;
  }));
  countBuy();
}
const missing=()=>[...$('#ingList').querySelectorAll('input:not(:checked):not(:disabled)')];
function countBuy(){const n=missing().length;$('#buyBtn').disabled=!n;$('#buyBtn').textContent=n?`Skriv ${n} på indkøbslisten`:$('#ingList').querySelector('input:disabled')?'Resten står på listen':'I har det hele'}
function openRecipe(r){
  current=r;marks=new Map();$('#rTitle').textContent=r.name;$('#rTags').textContent=[...r.tags].map(t=>TAGS[t]).join(', ');
  $('#rDel').textContent=state.codes['x-'+r.id]?'Gendan ret':'Slet ret';
  const days=Array.from({length:28},(_,n)=>addDays(new Date(),n));
  $('#rDay').replaceChildren(...days.map((d,n)=>{
    const key=iso(d),taken=(state.plan[key]||[]).map(x=>x.name).join(', ');
    return new Option((n===0?'I dag':n===1?'I morgen':d.toLocaleDateString('da-DK',{weekday:'short',day:'numeric',month:'short'}))+(taken?` (${taken})`:''),key);
  }));
  $('#rDay').value=iso(days.find(d=>!(state.plan[iso(d)]||[]).length)||days[0]);
  drawVotes();drawIngredients();drawMethod();showMethod(false);$('#recipeDlg').showModal();$('#recipeDlg').scrollTop=0;
}
$('#rAdd').onclick=()=>{
  const day=$('#rDay').value,items=[...new Set(current.ing.map(have).filter(Boolean))];
  /* mængden sættes til 0, så intet trækkes fra, før I selv skriver, hvad I har brugt */
  const dish={id:uid(),name:current.name,auto:true,uses:items.map(i=>i.id),amounts:Object.fromEntries(items.filter(i=>i.n!=null).map(i=>[i.id,{n:0,unit:i.unit}]))};
  (state.plan[day]||=[]).push(dish);commit();$('#recipeDlg').close();
  toast(`${current.name} er lagt i madplanen`,()=>{state.plan[day]=state.plan[day].filter(d=>d.id!==dish.id);commit()});
};
$('#buyBtn').onclick=()=>{
  const names=missing().map(c=>c.value);
  names.forEach(n=>state.shop.push({id:uid(),name:n[0].toUpperCase()+n.slice(1),store:'',price:null,count:1,got:false}));
  commit();drawIngredients();
};
$('#voteYes').onclick=()=>vote('yes');$('#voteNo').onclick=()=>vote('no');
$('#nameForm').onsubmit=e=>{e.preventDefault();const n=$('#myName').value.trim();if(!n)return;try{localStorage.setItem(ME,n)}catch(err){}drawVotes()};
/* Slettede retter skjules kun, så de altid kan hentes tilbage */
$('#rDel').onclick=()=>{
  const key='x-'+current.id,name=current.name,was=!!state.codes[key];
  const flip=hide=>{if(hide)state.codes[key]={r:key.slice(2)};else delete state.codes[key];commit()};
  $('#recipeDlg').close();flip(!was);
  toast(name+(was?' er gendannet':' slettet'),()=>flip(was));
};

/* Opskrift. Jeres egen tekst (o-) går forud for den medfølgende. */
const builtIn=()=>window.STEPS[current.name]&&!current.own?window.STEPS[current.name]:null;
/* Egen opskrift: {ing,steps}. Ældre rettelser er gemt som én tekst. */
function ownMethod(){
  const o=state.codes['o-'+current.id];if(!o)return null;
  if(o.text==null)return{ing:o.ing||[],steps:o.steps||[]};
  const lines=t=>t.split(/\n+/).map(s=>s.trim()).filter(Boolean),[head,...rest]=o.text.split(/\n\s*\n/);
  return rest.length&&!head.includes('\n')?{ing:head.split(/, (?![^(]*\))/),steps:lines(rest.join('\n'))}:{ing:[],steps:lines(o.text)};
}
const method=()=>{const own=ownMethod(),base=builtIn();return own||(base?{ing:base[0].split(/, (?![^(]*\))/),steps:base[1]}:null)};
function drawMethod(){
  const m=method(),body=$('#methodBody');
  $('#editMethod').textContent=m?'✎ Ret opskrift':'+ Skriv opskrift';
  if(!m){body.replaceChildren(el('p','empty','Der er ingen opskrift endnu.'));return}
  const list=(tag,items)=>{const l=el(tag);l.append(...items.map(t=>el('li',null,t)));return l};
  body.replaceChildren(...(m.ing.length?[el('h4',null,'Til 2 personer'),list('ul',m.ing)]:[]),...(m.steps.length?[el('h4',null,'Sådan gør I'),list('ol',m.steps)]:[]));
}
function showMethod(on){$('#cookBtn').hidden=!method()?.steps.length;$('#method').hidden=!on;$('#showMethod').setAttribute('aria-expanded',on);$('#showMethod').textContent=on?'Skjul opskrift':'Vis opskrift'}
$('#showMethod').onclick=()=>{const on=$('#method').hidden;showMethod(on);if(on)$('#showMethod').scrollIntoView({block:'start',behavior:'smooth'})};
/* Redigering: én linje pr. felt. Enter giver en ny linje, indsat tekst med flere linjer deles op. */
function rowList(box,values,{add,hint,numbered}){
  const list=el('div'),plus=el('button','btn addRow','+ '+add);plus.type='button';
  const grow=t=>{t.style.height='auto';t.style.height=t.scrollHeight+2+'px'};
  const renum=()=>[...list.children].forEach((r,i)=>{if(numbered){r.firstChild.textContent=i+1;r.querySelector('.up').disabled=!i}});
  const make=(value,after)=>{
    const row=el('div','er'),t=el('textarea'),x=el('button',null,'×');t.rows=1;t.value=value;t.placeholder=hint;t.setAttribute('aria-label',hint);x.type='button';x.setAttribute('aria-label','Slet linjen');
    if(numbered){const up=el('button','up','↑');up.type='button';up.setAttribute('aria-label','Flyt op');up.onclick=()=>{row.previousElementSibling?.before(row);renum()};row.append(el('span'),t,up,x)}else row.append(t,x);
    t.oninput=()=>grow(t);
    t.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();make('',row).focus()}};
    t.onpaste=e=>{
      const parts=(e.clipboardData?.getData('text')||'').split(/\n+/).map(s=>s.trim()).filter(Boolean);if(parts.length<2)return;
      e.preventDefault();let last=row;if(!t.value){t.value=parts.shift();grow(t)}parts.forEach(p=>last=make(p,last).parentElement);
    };
    x.onclick=()=>{row.remove();if(!list.children.length)make('');renum()};
    after?after.after(row):list.append(row);renum();grow(t);return t;
  };
  plus.onclick=()=>make('').focus();
  box.append(list,plus);
  (values.length?values:['']).forEach(v=>make(v));
  return{get:()=>[...list.querySelectorAll('textarea')].map(t=>t.value.replace(/\s*\n\s*/g,' ').trim()).filter(Boolean),fit:()=>list.querySelectorAll('textarea').forEach(grow)};
}
let edit;
function openEditor(title,sections,canReset,save,reset){
  const body=$('#edBody');body.replaceChildren();$('#edTitle').textContent=title;
  const lists=sections.map(s=>{body.append(el('h3',null,s.title));if(s.note)body.append(el('p','meta',s.note));return rowList(body,s.values,s)});
  const read=()=>lists.map(l=>l.get()),before=JSON.stringify(read());
  edit={dirty:()=>JSON.stringify(read())!==before,save:()=>save(read()),reset};
  $('#edReset').hidden=!canReset;$('#editDlg').showModal();body.scrollTop=0;lists.forEach(l=>l.fit());
}
const closeEditor=()=>{if(!edit.dirty()||confirm('Vil I lukke uden at gemme?'))$('#editDlg').close()};
$('#edCancel').onclick=closeEditor;
$('#editDlg').addEventListener('cancel',e=>{e.preventDefault();closeEditor()});
$('#edSave').onclick=()=>{edit.save();$('#editDlg').close();toast('Rettelsen er gemt')};
$('#edReset').onclick=()=>{if(confirm('Vil I slette jeres rettelse og få originalen tilbage?')){edit.reset();$('#editDlg').close()}};

$('#editIng').onclick=()=>{
  const id=current.id,key='e-'+id;
  const apply=()=>{commit();current=all(!!state.codes['x-'+id]).find(r=>r.id===id);drawIngredients()};
  openEditor('Ret ingredienser',[{title:current.name,note:'Kun navnene. De bruges til fluebenene og indkøbslisten.',values:current.ing,add:'Tilføj ingrediens',hint:'Fx løg'}],
    !current.own&&!!state.codes[key],
    ([v])=>{const ing=[...new Set(v.map(s=>s.toLowerCase()))];if(!ing.length&&!current.own)delete state.codes[key];else state.codes[key]={ing};apply()},
    ()=>{delete state.codes[key];apply()});
};
$('#editMethod').onclick=()=>{
  const m=method()||{ing:[],steps:[]},key='o-'+current.id,apply=()=>{commit();drawMethod();showMethod(true)};
  openEditor('Ret opskrift',[
    {title:'Mængder til 2 personer',values:m.ing,add:'Tilføj mængde',hint:'Fx 2 dl fløde'},
    {title:'Sådan gør I',values:m.steps,add:'Tilføj trin',hint:'Beskriv trinnet',numbered:true}],
    !!builtIn()&&!!state.codes[key],
    ([ing,steps])=>{if(ing.length||steps.length)state.codes[key]={ing,steps};else delete state.codes[key];apply()},
    ()=>{delete state.codes[key];apply()});
};

/* Egen ret */
Object.entries(TAGS).forEach(([k,t])=>{const b=el('button',null,t);b.type='button';b.dataset.t=k;b.setAttribute('aria-pressed',false);b.onclick=()=>{const on=b.classList.toggle('on');b.setAttribute('aria-pressed',on)};$('#nTags').append(b)});
let newIng;
$('#newRecipe').onclick=()=>{$('#newForm').reset();$('#nIng').replaceChildren();newIng=rowList($('#nIng'),[],{add:'Tilføj ingrediens',hint:'Fx løg'});$('#nTags').querySelectorAll('button').forEach(b=>{b.classList.remove('on');b.setAttribute('aria-pressed',false)});$('#newDlg').showModal()};
$('#newForm').onsubmit=e=>{
  const name=$('#nName').value.trim();if(!name){e.preventDefault();return}
  const ing=[...new Set(newIng.get().map(s=>s.toLowerCase()))];
  state.codes['r-'+uid()]={name,ing,tags:[...$('#nTags').querySelectorAll('.on')].map(b=>b.dataset.t).join('')};
  filter='own';$('#bankFilter').value='own';query='';$('#bankSearch').value='';commit();
};

/* Lykkehjul */
const COLORS=['#14684f','#e0492f','#2448b8','#b97f0a','#7a3e8e','#0f7c8c'];
let choices=[],turn=0,spinning;
function fill(){
  const pool=shown();
  for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}
  choices=pool.slice(0,10);
  const n=choices.length,step=360/n,pt=a=>`${(150*Math.sin(a*Math.PI/180)).toFixed(2)},${(-150*Math.cos(a*Math.PI/180)).toFixed(2)}`;
  const ns='http://www.w3.org/2000/svg',make=(tag,attr,text)=>{const e=document.createElementNS(ns,tag);for(const k in attr)e.setAttribute(k,attr[k]);if(text)e.textContent=text;return e};
  const g=$('#wheelTurn');g.replaceChildren();
  choices.forEach((r,i)=>{
    g.append(make('path',{d:`M0 0L${pt(i*step)}A150 150 0 ${step>180?1:0} 1 ${pt((i+1)*step)}Z`,fill:COLORS[(i===n-1&&i%6===0?3:i)%6],stroke:'#fff','stroke-width':2}));
    const name=r.name.length>19?r.name.slice(0,18).trim()+'…':r.name;
    g.append(make('text',{transform:`rotate(${(i+.5)*step-90})`,x:142,y:4,'text-anchor':'end',fill:'#fff','font-size':11,'font-weight':700},name));
  });
}
function reset(){clearTimeout(spinning);turn=0;const g=$('#wheelTurn');g.style.transition='none';g.style.transform='rotate(0deg)';$('#wheelResult').textContent='';$('#wheelSee').hidden=true;$('#wheelGo').disabled=false;$('#wheelGo').textContent='Drej'}
let winner;
$('#spinBtn').onclick=()=>{reset();fill();$('#wheelDlg').showModal()};
$('#wheelGo').onclick=()=>{
  const n=choices.length,i=Math.floor(Math.random()*n),step=360/n,calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  winner=choices[i];
  const target=360-(i+.5+(Math.random()-.5)*.7)*step;
  turn+=1800+((target-turn)%360+360)%360;
  const g=$('#wheelTurn');g.getBoundingClientRect();g.style.transition=calm?'none':'transform 3.6s cubic-bezier(.12,.7,.1,1)';g.style.transform=`rotate(${turn}deg)`;
  $('#wheelGo').disabled=true;$('#wheelSee').hidden=true;$('#wheelResult').textContent='';
  spinning=setTimeout(()=>{$('#wheelResult').textContent=winner.name;$('#wheelSee').hidden=false;$('#wheelGo').disabled=false;$('#wheelGo').textContent='Drej igen';navigator.vibrate?.(60)},calm?0:3700);
};
$('#wheelSee').onclick=()=>{$('#wheelDlg').close();openRecipe(winner)};
$('#wheelDlg').addEventListener('close',()=>clearTimeout(spinning));

$('#bankFilter').append(new Option('Alle retter',''),new Option('Vores matches','match'),new Option('Dem jeg har sagt ja til','mine'),new Option('Vores egne','own'),new Option('Slettede retter','hidden'),...Object.entries(TAGS).map(([k,t])=>new Option(t,k)));
$('#bankFilter').onchange=e=>{filter=e.target.value;renderBank()};
$('#bankSearch').oninput=e=>{query=e.target.value;renderBank()};
/* Madlavningstilstand: ét trin ad gangen, minuture og tændt skærm */
let steps=[],at=0,cookId,timers=[],tick,audio;
window.findRecipe=name=>all().find(r=>r.name.toLowerCase()===name.trim().toLowerCase());
window.showRecipe=r=>{openRecipe(r);showMethod(true);setTimeout(()=>$('#showMethod').scrollIntoView({block:'start'}),50)};
window.cooking=()=>$('#cookDlg').open||timers.length>0;
const times=text=>[...new Set([...text.matchAll(/(\d+(?:,\d+)?)(?:\s*-\s*\d+(?:,\d+)?)?\s*(min|timer|time)(?![a-zæøå])/g)].map(m=>Math.round(parseFloat(m[1].replace(',','.'))*(m[2]==='min'?1:60))))].filter(n=>n>0);
const clock=s=>`${s>=3600?Math.floor(s/3600)+':':''}${String(Math.floor(s/60)%60).padStart(s>=3600?2:1,'0')}:${String(s%60).padStart(2,'0')}`;
const minText=m=>m<60?m+' min':m%60?`${Math.floor(m/60)} t ${m%60} min`:m/60+(m===60?' time':' timer');
function drawStep(){
  $('#cookCount').textContent=`Trin ${at+1} af ${steps.length}`;$('#cookStep').textContent=steps[at];$('#cookBody').scrollTop=0;
  $('#cookPrev').disabled=!at;$('#cookNext').textContent=at===steps.length-1?'Færdig ✓':'Næste ›';
  const found=times(steps[at]);
  $('#cookSet').replaceChildren(...(found.length?found:[5,10]).map(m=>{const b=el('button','btn','⏱ Start '+minText(m));b.type='button';b.onclick=()=>addTimer(m);return b}));
}
function addTimer(min){
  try{audio||=new (window.AudioContext||window.webkitAudioContext)();audio.resume()}catch(e){}
  timers.push({end:Date.now()+min*60000,label:`Trin ${at+1}`,dish:$('#cookName').textContent,rang:false});
  tick||=setInterval(drawTimers,500);drawTimers();keepAwake();
}
function beep(){
  navigator.vibrate?.([300,150,300]);if(!audio)return;
  [0,.3,.6].forEach(d=>{const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+d;o.frequency.value=880;g.gain.setValueAtTime(.35,t);g.gain.exponentialRampToValueAtTime(.001,t+.22);o.connect(g).connect(audio.destination);o.start(t);o.stop(t+.23)});
}
const left=t=>Math.max(0,Math.ceil((t.end-Date.now())/1000));
let shownTimers=[];
function drawTimers(){
  if(shownTimers.length!==timers.length||timers.some((t,i)=>shownTimers[i]?.t!==t)){
    shownTimers=timers.map(t=>{const b=el('button','btn');b.type='button';b.onclick=()=>{timers=timers.filter(x=>x!==t);drawTimers();keepAwake()};return{t,b}});
    $('#cookTimers').replaceChildren(...shownTimers.map(x=>x.b));
  }
  let ring=false;
  shownTimers.forEach(({t,b})=>{
    const s=left(t);
    b.classList.toggle('ringing',!s);b.textContent=s?`${t.label}: ${clock(s)}  ×`:`${t.label}: Tiden er gået – stop`;
    if(!s){ring=true;if(!t.rang){t.rang=true;if(!$('#cookDlg').open){document.querySelectorAll('dialog[open]').forEach(d=>d.close());$('#cookDlg').showModal()}}}
  });
  if(ring)beep();
  const pill=$('#timerPill');pill.hidden=!timers.length||$('#cookDlg').open;
  if(!pill.hidden)pill.textContent='⏱ '+clock(Math.min(...timers.map(left)));
  if(!timers.length){clearInterval(tick);tick=null}
}
function startCooking(){
  const m=method(),list=m?.steps||[];
  if(!list.length)return;
  if(cookId!==current.id||list.join()!==steps.join()){at=0;cookId=current.id}
  steps=list;$('#cookName').textContent=current.name;
  const ing=m.ing.length?m.ing:current.ing;
  $('#cookIng').replaceChildren(...ing.map(t=>el('li',null,t)));$('#cookIng').hidden=true;$('#cookIngBtn').setAttribute('aria-expanded',false);
  $('#recipeDlg').close();drawStep();$('#cookDlg').showModal();drawTimers();keepAwake();
}
$('#cookBtn').onclick=startCooking;
$('#cookPrev').onclick=()=>{if(at){at--;drawStep()}};
$('#cookNext').onclick=()=>{if(at<steps.length-1){at++;drawStep()}else{at=0;$('#cookDlg').close()}};
$('#cookIngBtn').onclick=()=>{const u=$('#cookIng');u.hidden=!u.hidden;$('#cookIngBtn').setAttribute('aria-expanded',!u.hidden)};
$('#cookDlg').addEventListener('close',()=>{drawTimers();keepAwake()});
$('#timerPill').onclick=()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());$('#cookDlg').showModal();drawTimers();keepAwake()};

render();
})();
