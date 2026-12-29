const CACHE="brand-cosmos-v2";
const CORE=['./','./index.html','./manifest.webmanifest','./ui/mark.svg','./ui/icons.svg','./icons/icon-192.png','./icons/icon-512.png','./vendor/phaser.min.js','./vendor/decomp.min.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
 const r=e.request;if(r.method!=='GET'||!r.url.startsWith(self.location.origin))return;
 if(r.mode==='navigate'){
  e.respondWith(fetch(r).then(res=>{if(res&&res.status===200){const c=res.clone();caches.open(CACHE).then(cache=>cache.put(r,c)).catch(()=>{});}return res;}).catch(()=>caches.match(r)));
  return;
 }
 e.respondWith(caches.match(r).then(hit=>{
  const net=fetch(r).then(res=>{if(res&&res.status===200&&res.type==='basic'){const c=res.clone();caches.open(CACHE).then(cache=>cache.put(r,c)).catch(()=>{});}return res;}).catch(()=>hit);
  return hit||net;
 }));
});
