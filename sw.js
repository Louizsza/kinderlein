// Macht die App auch ohne Internet startbar. Mit Internet wird immer die neueste Fassung geladen.
const LAGER = 'kinderlein-2';
const DATEIEN = ['./', 'index.html', 'app.css', 'app.js', 'termine.js', 'daten.js', 'einstellungen.js', 'supabase.js', 'manifest.webmanifest', 'schrift-text.woff2', 'schrift-titel.woff2', 'icon-192.png', 'icon-512.png', 'icon-iphone.png'];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(LAGER).then((c) => c.addAll(DATEIEN))); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('kinderlein-') && k !== LAGER).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => {
    if (r.ok) { const kopie = r.clone(); e.waitUntil(caches.open(LAGER).then((c) => c.put(e.request, kopie))); }
    return r;
  }).catch(async () => (await caches.match(e.request)) || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
