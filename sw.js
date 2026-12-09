// Motty-O service worker: the game loads instantly and works offline. Its caches are all named 'mottyo-*'
// and it only ever touches those, so other apps on the same site keep theirs.
const CACHE = 'mottyo-2427c86e11';
const SHELL = ["./","./index.html","./manifest.webmanifest","./icon-180.png","./icon-192.png","./icon-512.png","./icon-maskable-512.png","./title-porch.webp","./ending-gift.webp","./models/brady.glb.gz","./models/chinka.glb.gz","./models/count.glb.gz","./models/daisy.glb.gz","./models/erma.glb.gz","./models/henry.glb.gz","./models/livie.glb.gz","./models/megan.glb.gz","./models/motty.glb.gz","./models/riley.glb.gz","./models/tt.glb.gz","./models/tucker.glb.gz","./models/william.glb.gz","./models/winston.glb.gz","./models/index.json","./models/versions.json"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('mottyo-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    // the newest version when online, the cached copy when offline
    e.respondWith(fetch(req).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); return res; })
      .catch(() => caches.match('./index.html')));
    return;
  }
  // the models' lists: always the network's (a new build's characters), the cached copy only offline
  const pth = new URL(req.url).pathname;
  if (pth.endsWith('/models/index.json') || pth.endsWith('/models/versions.json')) { e.respondWith(fetch(req).catch(() => caches.match(req, { ignoreSearch: true }))); return; }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).catch(() => caches.match(req, { ignoreSearch: true }))));
});
