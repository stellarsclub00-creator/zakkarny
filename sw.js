const V='zakkarny-v10';
const SHELL=['./','index.html','manifest.json','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V&&k!=='zakkarny-ocr'&&k!=='zakkarny-dl').map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);
  // OCR engine + fonts: cache-first (big, never change)
  if(u.pathname.includes('/ocr/')||u.host.includes('fonts.g')){
    e.respondWith(caches.open('zakkarny-ocr').then(async c=>{const hit=await c.match(r);if(hit)return hit;const res=await fetch(r);if(res.ok||res.type==='opaque')c.put(r,res.clone());return res}));return}
  if(u.origin!==location.origin)return;
  // files the app saved for download (real https link: works where blob: downloads don't)
  if(u.pathname.includes('/dl/')){e.respondWith(caches.open('zakkarny-dl').then(c=>c.match(r,{ignoreSearch:true})).then(h=>h||new Response('الملف ده مش موجود، نزّله تاني من التطبيق',{status:404,headers:{'Content-Type':'text/plain; charset=utf-8'}})));return}
  // app shell: network-first so updates arrive, cache when offline
  // app shell: fresh from network, but never wait more than 3 s when a cached copy exists
  e.respondWith((async()=>{const cached=await caches.match(r,{ignoreSearch:true})||(r.mode==='navigate'?await caches.match('index.html'):null);
    const net=fetch(r,{cache:'no-store'}).then(res=>{if(res.ok){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}return res});
    if(!cached)return net.catch(()=>caches.match('index.html'));
    e.waitUntil(net.catch(()=>{}));
    return Promise.race([net.catch(()=>cached),new Promise(ok=>setTimeout(()=>ok(cached),3000))])})());
});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window'}).then(cs=>{for(const c of cs){if('focus'in c)return c.focus()}return self.clients.openWindow(e.notification.tag==='backup'?'./':'./#rem')}))});
// Background check (Chrome, installed app): reminders due
function idb(){return new Promise((res,rej)=>{const q=indexedDB.open('zakkarny',1);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);q.onupgradeneeded=()=>{q.transaction.abort()}})}
async function bgCheck(){const db=await idb();const rems=await new Promise((res,rej)=>{const q=db.transaction('reminders').objectStore('reminders').getAll();q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)});const now=Date.now();
  for(const r of rems){if(r.done||r.notified===r.date)continue;const[y,m,d]=r.date.split('-').map(Number);const[h,mi]=(r.time||'09:00').split(':').map(Number);const at=new Date(y,m-1,d,h,mi).getTime()-(+r.before||0)*864e5;
    if(now>=at){await self.registration.showNotification('ذكّرني: '+r.title,{body:'الميعاد '+r.date,tag:r.id,dir:'rtl',lang:'ar',icon:'icon-192.png'});r.notified=r.date;await new Promise(res=>{const t=db.transaction('reminders','readwrite');t.objectStore('reminders').put(r);t.oncomplete=res;t.onerror=res})}}}
self.addEventListener('periodicsync',e=>{if(e.tag==='check-reminders')e.waitUntil(bgCheck().catch(()=>{}))});
