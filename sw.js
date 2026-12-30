// Macht die App auch ohne Internet startbar. Mit Internet wird immer die neueste Fassung geladen.
const LAGER = 'kinderlein-6';
const DATEIEN = ['./', 'index.html', 'app.css', 'app.js', 'formulare.js', 'termine.js', 'abrechnung.js', 'listen.js', 'push.js', 'daten.js', 'einstellungen.js', 'supabase.js', 'manifest.webmanifest', 'schrift-text.woff2', 'schrift-titel.woff2', 'icon-192.png', 'icon-512.png', 'icon-gruen-192.png', 'icon-gruen-512.png', 'icon-iphone.png'];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(LAGER).then((c) => c.addAll(DATEIEN))); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('kinderlein-') && k !== LAGER).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => {
    if (r.ok) { const kopie = r.clone(); e.waitUntil(caches.open(LAGER).then((c) => c.put(e.request, kopie))); }
    return r;
  }).catch(async () => (await caches.match(e.request)) || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});

// Mitteilung anzeigen und beim Antippen den Eintrag öffnen
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data.json(); } catch { /* ohne Inhalt */ }
  e.waitUntil(self.registration.showNotification(d.titel || 'Ihr Kinderlein, planet', { body: d.text || 'Es gibt etwas Neues.', icon: 'icon-gruen-192.png', badge: 'icon-192.png', lang: 'de', data: { ziel: d.ziel || 'kalender' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const ziel = e.notification.data.ziel;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (offen) => {
    const f = offen.find((c) => c.url.startsWith(self.registration.scope));
    if (!f) return self.clients.openWindow('./#ziel=' + ziel);
    await f.focus();
    f.postMessage({ ziel });
  }));
});
