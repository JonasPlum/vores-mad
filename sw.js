// Henter altid nyeste version, når der er net - ellers den gemte kopi.
const CACHE='voresmad-v17';
const FILES=['./','index.html','logo.png','sync.js','themes.js','recipes.js','recipes-data.js','recipes-steps.js','themes.css','scan.js','zxing.js','firebase-config.js','manifest.webmanifest','icon-v2-180.png','icon-v2-512.png','icon-v2-maskable.png'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)))});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  // Kun appens egne filer og Firebases programfiler gemmes - aldrig selve databasetrafikken.
  const u=new URL(e.request.url);
  if(u.origin!==self.location.origin&&u.host!=='www.gstatic.com')return;
  e.respondWith(fetch(e.request).then(r=>{
    if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy))}
    return r;
  }).catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
