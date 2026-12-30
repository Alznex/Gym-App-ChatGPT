const CACHE='ironlog-v2-4';
const ASSETS=['./','./index.html','./styles.css','./app.js','./i18n.js','./exercise-names.xml','./manifest.webmanifest','./assets/icon.svg','./assets/icon-192.png'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)));self.skipWaiting()});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>['ironlog-v1','ironlog-v2','ironlog-v2-1','ironlog-v2-2','ironlog-v2-3'].includes(k)).map(k=>caches.delete(k)))));self.clients.claim()});
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin!==location.origin)return;
  event.respondWith(caches.match(req).then(cached=>cached||fetch(req).then(res=>{
    if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy))}
    return res;
  }).catch(()=>caches.match('./index.html'))));
});