// Keeps a copy on the device so the app opens offline. Uses the newest version when online.
const NAME = 'still-claim-v1';
const FILES = ['./', 'manifest.json', 'icon.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('still-claim-') && k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !(u.origin === location.origin || /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))) return;
  e.respondWith((async () => {
    const cache = await caches.open(NAME);
    const saved = await cache.match(e.request, { ignoreSearch: u.origin === location.origin });
    const fresh = fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') e.waitUntil(cache.put(e.request, r.clone())); return r; });
    if (!saved) return fresh;
    // On slow signal, open the saved copy after 4 seconds rather than waiting.
    return Promise.race([fresh.catch(() => saved), new Promise(ok => setTimeout(() => ok(saved), 4000))]);
  })());
});
