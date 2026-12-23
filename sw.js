/* Service worker: guarda la app en el celular para usarla sin internet.
   - Al instalarse guarda los archivos base (CORE).
   - Las fotos se guardan la primera vez que se ven.
   - Siempre responde primero desde lo guardado y actualiza en segundo plano.
   Al cambiar archivos de la app, subir la versión en version.js para que el celular baje la versión nueva. */
importScripts('version.js');
const CACHE = `upper-body-${APP_VERSION.name}`;
const CORE = [
  './', 'index.html', 'compat.js', 'version.js', 'pilates.js', 'logic.js', 'body.js', 'machine3d.js', 'exercise3d.js', 'draw.js', 'ui.js',
  'vendor/three.min.js', 'manifest.webmanifest',
  'img/bh/sel.jpg', 'img/bh/knob.jpg', 'img/bh/low.jpg', 'img/bh/high.jpg', 'img/bh/arms.jpg', 'img/bh/stack.jpg', 'img/bh/tower.jpg',
  'img/bh/shortbar.jpg', 'img/bh/longbar.jpg', 'img/bh/gear.jpg', 'img/bh/barend.jpg', 'img/bh/nut.jpg', 'img/bh/dbload.jpg', 'img/bh/small.jpg', 'img/bh/hex.jpg', 'img/bh/kettlebell.jpg', 'img/bh/wheel.jpg', 'img/bh/mat.jpg',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('upper-body-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  event.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(req, { ignoreSearch: true });
    const fresh = fetch(req)
      .then(res => { if (res.ok) cache.put(req, res.clone()); return res; })
      .catch(() => cached);
    return cached || fresh;
  }));
});
