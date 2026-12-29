// Keeps a copy on the device so the app opens offline. Uses the newest version when online.
const NAME = 'still-claim-v2';
const FILES = ['./', 'manifest.json', 'icon.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('still-claim-') && k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), own = u.origin === location.origin;
  if (e.request.method !== 'GET' || !(own || /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))) return;
  let usedSaved = false;
  const store = caches.open(NAME);
  const saved = store.then(c => c.match(e.request, { ignoreSearch: own }));
  // Always ask the site whether its copy is newer.
  const fresh = own ? fetch(e.request.url, { cache: 'no-cache' }) : fetch(e.request);
  const kept = fresh.then(async r => {
    if (!(r.ok || r.type === 'opaque')) return;
    const copy = r.clone(), old = await saved;
    await (await store).put(e.request, copy);
    const tag = x => x && (x.headers.get('etag') || x.headers.get('last-modified'));
    if (usedSaved && e.request.mode === 'navigate' && tag(old) !== tag(r)) {
      for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage('new-version');
    }
  }).catch(() => {});
  e.waitUntil(kept);
  e.respondWith(saved.then(old => {
    if (!old) return fresh;
    // On slow signal, open the saved copy after 4 seconds rather than waiting.
    const use = () => { usedSaved = true; return old.clone(); };
    return Promise.race([fresh.then(r => r.ok || !own ? r : use(), use), new Promise(ok => setTimeout(() => ok(use()), 4000))]);
  }));
});
