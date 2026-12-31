/* Kecáš? XL: hra sa uloží v mobile a otvorí sa aj bez internetu (hra na jednom mobile).
   S internetom sa vždy načíta najnovšia verzia, bez odpovede do 4 s uložená. */
const CACHE='kecas-cz',STRANKA=new URL('./',self.registration.scope).href;
const SUBORY=['manifest.webmanifest','ikona-192.png','ikona-512.png'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(CACHE).then(async c=>{await c.addAll(SUBORY);const r=await fetch(STRANKA,{cache:'no-cache'});if(r.ok)await c.put(STRANKA,r)}))});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin||/\.(txt|apk)$/.test(u.pathname))return;
 const key=e.request.mode==='navigate'?STRANKA:u.origin+u.pathname;
 e.respondWith((async()=>{
  const c=await caches.open(CACHE),old=await c.match(key);
  const net=fetch(e.request.url,{cache:'no-cache'}).then(async r=>{if(r.ok)await c.put(key,r.clone());return r});
  if(!old)return net;
  e.waitUntil(net.catch(()=>{}));
  return Promise.race([net.then(r=>r.ok?r:old,()=>old),new Promise(f=>setTimeout(()=>f(old),4000))]);
 })());
});
