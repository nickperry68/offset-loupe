// Offline shell + Android share sheet. A shared image is parked in an on-device cache
// just long enough for the page to pick it up, then deleted. Nothing is uploaded.
const SHELL = 'loupe-shell-1';
const FILES = ['./', 'manifest.json', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e =>
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));

self.addEventListener('activate', e =>
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('loupe-shell-') && k !== SHELL).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (e.request.method === 'POST' && url.pathname.endsWith('/share')) {
    e.respondWith((async () => {
      try {
        const file = (await e.request.formData()).get('image');
        const c = await caches.open('loupe-shared');
        await c.put('image', new Response(file));
      } catch {}
      return Response.redirect('./?shared', 303);
    })());
    return;
  }
  if (e.request.method !== 'GET') return;
  // Serve from the device at once; refresh the copy in the background for next time.
  e.respondWith((async () => {
    const c = await caches.open(SHELL);
    const key = e.request.mode === 'navigate' ? './' : e.request;
    const hit = await c.match(key);
    const net = fetch(e.request.mode === 'navigate' ? './' : e.request)
      .then(r => { if (r.ok) c.put(key, r.clone()); return r; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  })());
});
