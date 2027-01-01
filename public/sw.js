const CACHE = 'takhfif-yab-v3.7.0-r1';
const IMAGE_CACHE = 'takhfif-yab-images-v1';
const IMAGE_META_CACHE = 'takhfif-yab-image-meta-v1';
const IMAGE_CACHE_MAX = 300;
// Product images change over time, so they are refreshed after this age.
// Store logos are served from cache too; when expired they are refreshed quietly in the background.
const IMAGE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './icons.js',
  './native-bridge.js',
  './icon.svg',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './fonts/Vazirmatn-Regular.woff2',
  './fonts/Vazirmatn-Medium.woff2',
  './fonts/Vazirmatn-SemiBold.woff2',
  './fonts/Vazirmatn-Bold.woff2',
  './fonts/Vazirmatn-ExtraBold.woff2',
  './vendor/leaflet/leaflet.js',
  './vendor/leaflet/leaflet.css',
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
        Promise.all(
          keys
            .filter((k) => k !== CACHE && k !== IMAGE_CACHE && k !== IMAGE_META_CACHE)
            .map((k) => caches.delete(k)),
        ),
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

// Local fonts never change inside one app version: serve them cache-first for fast offline start.
async function cacheFirst(req) {
  const cached = await caches.match(req);
  if (cached) return cached;
  const res = await fetch(req);
  if (res && res.ok) {
    const copy = res.clone();
    caches.open(CACHE).then((cache) => cache.put(req, copy));
  }
  return res;
}

function isMapTile(url) {
  return /(^|\.)tile\.openstreetmap\.org$/i.test(url.hostname);
}

async function readImageTime(url) {
  try {
    const meta = await caches.open(IMAGE_META_CACHE);
    const res = await meta.match(url);
    if (!res) return 0;
    return Number(await res.text()) || 0;
  } catch {
    return 0;
  }
}

async function writeImageTime(url, at) {
  try {
    const meta = await caches.open(IMAGE_META_CACHE);
    await meta.put(url, new Response(String(at)));
  } catch {
    /* metadata is optional */
  }
}

async function trimImageCache(cache) {
  const keys = await cache.keys();
  if (keys.length <= IMAGE_CACHE_MAX) return;
  const extra = keys.slice(0, keys.length - IMAGE_CACHE_MAX);
  await Promise.all(extra.map((k) => cache.delete(k)));
  try {
    const meta = await caches.open(IMAGE_META_CACHE);
    await Promise.all(extra.map((k) => meta.delete(k.url)));
  } catch {
    /* ignore */
  }
}

function putImage(cache, req, res) {
  if (!res || !(res.ok || res.type === 'opaque')) return Promise.resolve();
  const copy = res.clone();
  return cache
    .put(req, copy)
    .then(() => writeImageTime(req.url, Date.now()))
    .then(() => trimImageCache(cache))
    .catch(() => {});
}

// Images are served cache-first. Entries older than IMAGE_TTL_MS are shown from cache
// and refreshed in the background so product photos do not stay stale forever.
function imageCacheFirst(event) {
  const req = event.request;
  let refreshPromise = null;
  const responsePromise = caches.open(IMAGE_CACHE).then(async (cache) => {
    const hit = await cache.match(req, { ignoreVary: true });
    if (hit) {
      const at = await readImageTime(req.url);
      if (at && Date.now() - at < IMAGE_TTL_MS) return hit;
      refreshPromise = fetch(req)
        .then((res) => putImage(cache, req, res))
        .catch(() => {});
      return hit;
    }
    const res = await fetch(req);
    refreshPromise = putImage(cache, req, res);
    return res;
  });
  event.waitUntil(responsePromise.then(() => refreshPromise).catch(() => {}));
  return responsePromise;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith('/api/')) return;
    if (url.pathname.startsWith('/fonts/')) {
      event.respondWith(cacheFirst(req));
      return;
    }
    event.respondWith(networkFirst(req));
    return;
  }

  if (req.destination === 'image' && /^https?:$/.test(url.protocol) && !isMapTile(url)) {
    event.respondWith(imageCacheFirst(event).catch(() => Response.error()));
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data && typeof event.notification.data === 'object' ? event.notification.data : {};
  const params = new URLSearchParams();
  params.set('alert', '1');
  if (Number(data.minDiscount) > 0) params.set('minDiscount', String(Math.round(Number(data.minDiscount))));
  if (Number(data.maxDiscount) > 0) params.set('maxDiscount', String(Math.round(Number(data.maxDiscount))));
  if (Number(data.count) > 0) params.set('count', String(Math.round(Number(data.count))));
  if (Array.isArray(data.sites) && data.sites.length) params.set('sites', data.sites.join(','));
  if (Array.isArray(data.categories) && data.categories.length) params.set('cats', data.categories.join(','));
  if (data.category) params.set('cat', String(data.category));
  if (data.sampleTitle) params.set('sample', String(data.sampleTitle).slice(0, 80));
  const targetUrl = `./?${params.toString()}`;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
      for (const client of clientsList) {
        if ('focus' in client) {
          client.postMessage({ type: 'DISCOUNT_ALERT_CLICK', payload: data });
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});

