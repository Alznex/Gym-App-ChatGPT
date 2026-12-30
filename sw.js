const CACHE = 'ironlog-v4-1';
const ASSETS = ['./', './index.html', './styles.css', './i18n.js', './cloud-config.js', './cloud.js', './catalog.js', './model.js', './core.js', './storage.js', './profile.js', './plans.js', './exercises.js', './timer.js', './workout.js', './calendar.js', './statistics.js', './app.js', './exercise-names.xml', './manifest.webmanifest', './assets/icon.svg', './assets/icon-192.png'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => ['ironlog-v1', 'ironlog-v2', 'ironlog-v2-1', 'ironlog-v2-2', 'ironlog-v2-3', 'ironlog-v2-4', 'ironlog-v3-0', 'ironlog-v3-1', 'ironlog-v3-2', 'ironlog-v3-3', 'ironlog-v4-0'].includes(k)).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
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
    }).catch(() => caches.match(req)));
    return;
  }
  event.respondWith(caches.match(req).then(cached => cached || fetch(req).then(res => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy));
    }
    return res;
  }).catch(() => caches.match('./index.html'))));
});
