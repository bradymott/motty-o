// Motty-O service worker: the game loads instantly and works offline. Its caches are all named 'mottyo-*'
// and it only ever touches those, so other apps on the same site keep theirs.
const ROOT = new URL(self.registration.scope).pathname;
const PREFIX = 'mottyo-' + ROOT + '|';
const CACHE = PREFIX + 'bd09dc7c2a';
const VERSIONS = {"brady.glb":"d3d726d9f6","chinka.glb":"9a8cd97286","count.glb":"8bebbda0e4","daisy.glb":"fcab45592f","erma.glb":"2e6e03942a","henry.glb":"7be679f89b","livie.glb":"df1bd87edb","megan.glb":"df3e34261d","motty.glb":"a3b0ffede1","riley.glb":"ef9d12c270","tt.glb":"400707a528","tucker.glb":"1a2cce61b6","william.glb":"6f279f2a34","winston.glb":"3699d18441"};
const SHELL = ["./index.html","./manifest.webmanifest","./picker/brady-5c5a141091.webp","./picker/chinka-a02a17e33f.webp","./picker/daisy-8a9970648b.webp","./picker/erma-d2537f913d.webp","./picker/henry-a230565221.webp","./picker/livie-af7ea53dfe.webp","./picker/megan-7f4ce72e4e.webp","./picker/motty-21eab9d5b6.webp","./picker/riley-3a66d59c8c.webp","./picker/tt-547025986f.webp","./picker/winston-17b2731508.webp","./icon-180.png","./icon-192.png","./icon-512.png","./icon-maskable-512.png","./title-porch.webp","./ending-gift.webp","./models/brady.glb.gz","./models/chinka.glb.gz","./models/count.glb.gz","./models/daisy.glb.gz","./models/erma.glb.gz","./models/henry.glb.gz","./models/livie.glb.gz","./models/megan.glb.gz","./models/motty.glb.gz","./models/riley.glb.gz","./models/tt.glb.gz","./models/tucker.glb.gz","./models/william.glb.gz","./models/winston.glb.gz","./models/index.json","./models/versions.json"];
// Keep the last complete game usable if the phone loses reception mid-update.
// Only reuse content-addressed portraits and models whose actual version matches.
async function installGame(files) {
  const target = await caches.open(CACHE);
  const prev = (await caches.keys()).find(k => k !== CACHE && k.startsWith(PREFIX));
  const old = prev && await caches.open(prev);
  let versions;
  if (old) {
    try { versions = await (await old.match('./models/versions.json')).json(); }
    catch (_) { /* Incomplete or pre-versioned cache. Fetch fresh models. */ }
  }
  const fresh = [];
  for (const file of files) {
    const model = file.startsWith('./models/') && file.slice(9).replace(/\.gz$/, '');
    if (old && (file.startsWith('./picker/') ||
        (model && versions && VERSIONS[model] && VERSIONS[model] === versions[model]))) {
      const hit = await old.match(file);
      if (hit && hit.ok) {
        await target.put(file, hit);
        continue;
      }
    }
    fresh.push(new Request(file, { cache: 'no-cache' }));
  }
  await target.addAll(fresh);
  await self.skipWaiting();
}
self.addEventListener('install', e => {
  // Older Safari needs the raw GLB offline. Cache only one encoding per phone.
  const files = typeof DecompressionStream === 'undefined'
    ? SHELL.map(f => f.endsWith('.glb.gz') ? f.slice(0, -3) : f) : SHELL;
  e.waitUntil(installGame(files));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.map(async k => {
    if (k === CACHE) return;
    // Previous versions did not put their path in the name. Check ownership first.
    if (k.startsWith(PREFIX) || (/^mottyo-[a-f0-9]{10}$/.test(k) &&
        await caches.match(self.registration.scope, { cacheName: k }))) await caches.delete(k);
  }))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  const url = new URL(req.url);
  const path = url.pathname.slice(ROOT.length);
  const cached = () => caches.open(CACHE).then(c => c.match(req, { ignoreSearch: true }));
  if (req.mode === 'navigate') {
    if (path && path !== 'index.html') return;
    // Keep the installed shell intact until an entire new build has installed.
    const offline = () => caches.open(CACHE).then(c => c.match('./index.html'));
    e.respondWith(fetch(req, {cache:'no-cache'}).then(res => res.ok ? res : offline()).catch(offline));
    return;
  }
  if (path === 'models/index.json' || path === 'models/versions.json') {
    e.respondWith(fetch(req).then(res => res.ok ? res : cached()).catch(cached));
    return;
  }
  // A matching hash can use the preinstalled bytes without downloading every GLB again.
  if (path.startsWith('models/') && url.searchParams.has('v')) {
    const name = path.slice(7).replace(/\.gz$/, '');
    if (VERSIONS[name] !== url.searchParams.get('v')) { e.respondWith(fetch(req)); return; }
  }
  e.respondWith(cached().then(hit => hit || fetch(req)));
});
