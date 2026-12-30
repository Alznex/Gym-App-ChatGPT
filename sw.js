const CACHE = 'ironlog-v5-0';
const ASSETS = ['./', './index.html', './styles.css','./assets/dm-sans-latin-wght-normal.woff2','./assets/space-grotesk-latin-wght-normal.woff2', './i18n.js', './cloud-config.js', './cloud.js', './catalog.js', './model.js', './core.js', './storage.js', './profile.js', './plans.js', './exercises.js', './timer.js', './workout.js', './calendar.js', './statistics.js', './photos.js','./tools.js','./app.js', './exercise-names.xml', './manifest.webmanifest', './assets/icon.svg', './assets/icon-192.png','./assets/demo/323.jpg','./assets/demo/105.png','./assets/demo/68.png','./assets/demo/111.png','./assets/demo/84.png','./assets/demo/195.png','./assets/demo/410.png','./assets/demo/370.png','./assets/demo/47.png','./assets/demo/177.png','./assets/demo/173.png','./assets/demo/437.jpeg','./assets/demo/749.webp','./assets/demo/747.webp','./assets/demo/750.webp','./assets/demo/746.webp','./assets/demo/609.jpg','./assets/demo/211.png','./assets/demo/346.png','./assets/demo/149.png','./assets/demo/332.jpeg','./assets/demo/391.png','./assets/demo/748.webp','./assets/demo/93.png','./assets/demo/610.jpg','./assets/demo/77.png','./assets/demo/15.png','./assets/demo/402.PNG','./assets/demo/216.png','./assets/demo/562.png','./assets/demo/426.png','./assets/demo/337.png','./assets/demo/651.png','./assets/demo/620.jpg','./assets/demo/607.jpg','./assets/demo/115.png','./assets/demo/427.png','./assets/demo/113.png','./assets/demo/212.png','./assets/demo/599.png','./assets/demo/43.png','./assets/demo/39.png','./assets/demo/121.png','./assets/demo/326.jpg','./assets/demo/328.jpeg','./assets/demo/73.png','./assets/demo/428.jpg'];
self.addEventListener('install', event => {
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    const pictures=ASSETS.filter(path=>path.startsWith('./assets/demo/'));
    await cache.addAll(ASSETS.filter(path=>!pictures.includes(path)).map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})));
    // A missing optional illustration must never break installation.
    await Promise.allSettled(pictures.map(path=>cache.add(path)));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => ['ironlog-v1', 'ironlog-v2', 'ironlog-v2-1', 'ironlog-v2-2', 'ironlog-v2-3', 'ironlog-v2-4', 'ironlog-v3-0', 'ironlog-v3-1', 'ironlog-v3-2', 'ironlog-v3-3', 'ironlog-v4-0', 'ironlog-v4-1'].includes(k)).map(k => caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  if (url.searchParams.has('code') || url.searchParams.has('error')) {
    event.respondWith(caches.open(CACHE).then(c => c.match('./index.html')).then(r => r || fetch(req, {
      cache: 'no-store'
    })));
    return;
  }
  if (url.pathname.endsWith('/cloud-config.js')) {
    event.respondWith(fetch(req, {
      cache: 'no-cache'
    }).then(async r => {
      if (!r.ok) throw Error('config');
      const cache = await caches.open(CACHE);
      await cache.put(req, r.clone());
      return r;
    }).catch(() => caches.match(req,{cacheName:CACHE})));
    return;
  }
  event.respondWith(caches.match(req,{cacheName:CACHE}).then(cached => cached || fetch(req).then(res => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy));
    }
    return res;
  }).catch(() => req.mode==='navigate'?caches.match('./index.html',{cacheName:CACHE}):Response.error())));
});
