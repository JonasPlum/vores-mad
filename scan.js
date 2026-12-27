/* Stregkodescanning. Android bruger den indbyggede scanner, iPhone/iPad bruger ZXing (zxing.js). */
(()=>{
const FORMATS=['ean_13','ean_8','upc_a','upc_e'];
let stream=null,run=0,pending=null;
const note=t=>{$('#scanNote').textContent=t};

function stop(){run++;stream?.getTracks().forEach(t=>t.stop());stream=null;$('#video').srcObject=null}
const loadScript=src=>new Promise((ok,no)=>{const s=el('script');s.src=src;s.onload=ok;s.onerror=()=>{s.remove();no()};document.head.append(s)});

async function makeReader(){
  if('BarcodeDetector' in window){
    try{
      const have=await BarcodeDetector.getSupportedFormats();
      if(have.includes('ean_13')){
        const d=new BarcodeDetector({formats:FORMATS.filter(f=>have.includes(f))});
        return async v=>(await d.detect(v))[0]?.rawValue;
      }
    }catch(e){}
  }
  if(!window.ZXing)await loadScript('zxing.js');
  const Z=window.ZXing,reader=new Z.MultiFormatReader(),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
  reader.setHints(new Map([[Z.DecodeHintType.TRY_HARDER,true],[Z.DecodeHintType.POSSIBLE_FORMATS,[Z.BarcodeFormat.EAN_13,Z.BarcodeFormat.EAN_8,Z.BarcodeFormat.UPC_A,Z.BarcodeFormat.UPC_E]]]));
  return async v=>{
    /* kun midten af billedet - det er hurtigere og svarer til sigtefeltet */
    const w=v.videoWidth*.9,h=v.videoHeight*.6;
    canvas.width=w;canvas.height=h;ctx.drawImage(v,(v.videoWidth-w)/2,(v.videoHeight-h)/2,w,h,0,0,w,h);
    try{return reader.decodeWithState(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(canvas)))).getText()}catch(e){return null}
  };
}

async function start(){
  stop();const me=run;
  $('#code').value='';note('Starter kameraet…');$('#scanDlg').showModal();
  try{
    const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}});
    if(me!==run){s.getTracks().forEach(t=>t.stop());return}
    stream=s;const v=$('#video');v.srcObject=s;await v.play();
    const read=await makeReader();note('Hold stregkoden inden for rammen');
    let last=null;
    while(me===run){
      const code=v.videoWidth?await read(v):null;
      if(me!==run)return;
      /* samme kode to gange i træk, så vi undgår fejllæsninger */
      if(code&&code===last){navigator.vibrate?.(60);return found(code)}
      if(code)last=code;
      await new Promise(r=>setTimeout(r,120));
    }
  }catch(e){
    console.error(e);
    if(me===run)note(e.name==='NotAllowedError'?'Appen må ikke bruge kameraet. Giv lov i telefonens indstillinger, eller skriv tallet nedenfor.':'Kameraet kunne ikke startes. Skriv tallet under stregkoden nedenfor.');
  }
}

/* "1 l", "500 g", "33 cl" fra databasen laves om til tal og enhed */
function amount(text){
  const m=String(text||'').trim().toLowerCase().match(/^(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|dl|l)\b/);
  if(!m)return{n:1,unit:'stk'};
  const n=num(m[1]);
  return m[2]==='cl'?{n:n*10,unit:'ml'}:{n,unit:m[2]==='l'?'liter':m[2]};
}
async function lookup(code){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),7000);
  try{
    const r=await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,product_name_da,brands,quantity`,{signal:ctrl.signal});
    const p=(await r.json()).product,name=(p?.product_name_da||p?.product_name||'').trim();
    return name?{name,...amount(p.quantity)}:null;
  }catch(e){return undefined}finally{clearTimeout(timer)}
}

async function found(code){
  stop();const me=run;
  const known=state.codes[code];
  if(!known)note('Slår varen op…');
  const item=known||await lookup(code);
  if(me!==run)return; /* lukket imens */
  $('#scanDlg').close();
  openItem(null,item?.zone||'fridge');
  pending=code;
  $('#iName').value=item?.name||'';
  $('#iCat').value=item?.cat||guessCat(item?.name||'');
  $('#iQty').value=String(item?.n??1).replace('.',',');$('#iUnit').value=item?.unit||'stk';
  $('#iHint').textContent=item?`Stregkode ${code} – tjek oplysningerne og vælg udløbsdato.`
    :item===undefined?`Kunne ikke slå varen op lige nu. Skriv navnet, så husker appen den.`
    :`Ukendt vare. Skriv navnet, så husker appen den næste gang.`;
  $('#iHint').hidden=false;$('#iNext').hidden=false;
  if(!item)$('#iName').focus();
}

/* Kaldt fra app'en: når en ny vare åbnes, og når den gemmes */
window.scanReset=()=>{pending=null;$('#iHint').hidden=true;$('#iNext').hidden=true};
window.scanRemember=d=>{if(pending)state.codes[pending]={name:d.name,n:d.n,unit:d.unit,zone:d.zone,cat:d.cat};pending=null};

$('#scanBtn').onclick=start;
$('#scanDlg').addEventListener('close',()=>{if(!$('#scanDlg').open)stop()});
$('#codeForm').onsubmit=e=>{e.preventDefault();const c=$('#code').value.replace(/\D/g,'');if(c.length>=8)found(c);else note('Stregkoden er typisk 8 eller 13 cifre.')};
$('#iNext').onclick=()=>{if(!$('#itemForm').reportValidity())return;$('#itemForm').requestSubmit();start()};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&$('#scanDlg').open)$('#scanDlg').close()});
})();
