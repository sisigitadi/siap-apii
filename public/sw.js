/**
 * Service Worker for APII Public Portal
 * Network-First caching for same-origin assets with offline navigation fallback
 */

const CACHE_NAME = 'siap-apii-public-20261224r10';
const STATIC_ASSETS = [
  './',
  './index.html',
  './styles.css?v=20261224r10',
  './tenant-theme.css?v=20261224r10',
  './config.js?v=20261224r10',
  './module-catalog.js',
  './lib/qr.js',
  './app.js?v=20261224r10',
  './manifest.json',
  './logo_apii.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS.map(path => new Request(path, { cache: 'reload' })));
    }).catch((err) => {
      console.error('PWA public precache failed:', err);
      throw err;
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key.startsWith('siap-apii-public-') && key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') {
    return;
  }

  let url;
  try {
    url = new URL(event.request.url);
  } catch (_) {
    return;
  }

  // Skip cross-origin requests (Google Apps Script, Fonts, CDN), local /api bridge, and GAS ?action= calls
  if (url.origin !== self.location.origin) {
    return;
  }
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
    return;
  }
  if (url.searchParams.has('action')) {
    return;
  }
  if (/\/env\.js$/i.test(url.pathname)) {
    return;
  }

  if (!event.request.url.startsWith(self.registration.scope)) return;
  if (/^\/(?:pengurus|portal)(?:\/|$)/.test(url.pathname) && new URL(self.registration.scope).pathname === '/') return;
  const isAsset = /\.(?:js|css|png|json)$/.test(url.pathname);
  if (!isAsset && event.request.mode !== 'navigate') return;
  event.respondWith(
    fetch(event.request, { cache: 'no-cache' })
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic' && !(isAsset && /text\/html/i.test(response.headers.get('content-type') || ''))) {
          const responseToCache = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return response;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        const cachedResponse = await cache.match(event.request);
        if (cachedResponse) {
          return cachedResponse;
        }
        if (event.request.mode === 'navigate') {
          return cache.match('./index.html');
        }
        return new Response('', { status: 503, statusText: 'Offline' });
      })
  );
});
