const CACHE = 'takhfif-yab-v2.6';
const IMAGE_CACHE = 'takhfif-yab-images-v1';
const IMAGE_CACHE_MAX = 300;
const SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './icons.js',
  './barcode-decoder.js',
  './native-bridge.js',
  './icon.svg',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE && k !== IMAGE_CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

function networkFirst(req) {
  return fetch(req)
    .then((res) => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put(req, copy));
      }
      return res;
    })
    .catch(() => caches.match(req));
}

function isMapTile(url) {
  return /(^|\.)tile\.openstreetmap\.org$/i.test(url.hostname);
}

async function trimImageCache(cache) {
  const keys = await cache.keys();
  if (keys.length <= IMAGE_CACHE_MAX) return;
  const extra = keys.slice(0, keys.length - IMAGE_CACHE_MAX);
  await Promise.all(extra.map((k) => cache.delete(k)));
}

// Store logos and product images are nearly static: serve them cache-first.
async function imageCacheFirst(event) {
  const req = event.request;
  const cache = await caches.open(IMAGE_CACHE);
  const hit = await cache.match(req, { ignoreVary: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res && (res.ok || res.type === 'opaque')) {
    const copy = res.clone();
    event.waitUntil(
      cache
        .put(req, copy)
        .then(() => trimImageCache(cache))
        .catch(() => {}),
    );
  }
  return res;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith('/api/')) return;
    event.respondWith(networkFirst(req));
    return;
  }

  if (req.destination === 'image' && /^https?:$/.test(url.protocol) && !isMapTile(url)) {
    event.respondWith(imageCacheFirst(event).catch(() => Response.error()));
  }
});
