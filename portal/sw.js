/**
 * Service Worker for SIAP APII Enterprise
 * Network-First caching for same-origin assets with offline navigation fallback
 */

const CACHE_NAME = 'siap-apii-portal-20261224r4';
const STATIC_ASSETS = [
  './index.html',
  './styles.css?v=20261224-layout-fix',
  './tenant-theme.css?v=20261224r4',
  './responsive.css?v=20261223-mobile-menu-fix',
  './lib/wilayah.js?v=20261224r4',
  './lib/payment-destinations.js?v=20261224r4',
  './env.js?v=20261224r4',
  './config.js?v=20261224r4',
  './module-catalog.js?v=20261224r4',
  './state.js?v=20261224r4',
  './repo.js?v=20261224r4',
  './adapters.js?v=20261224r4',
  './demo/core.js?v=20261224r4',
  './demo/accounts.js?v=20261224r4',
  './modules/dashboard.js?v=20261224r4',
  './modules/surat.js?v=20261224r4',
  './modules/disposisi.js?v=20261224r4',
  './modules/kas.js?v=20261224r4',
  './modules/proker.js?v=20261224r4',
  './modules/keanggotaan.js?v=20261224r4',
  './modules/advokasi.js?v=20261224r4',
  './modules/muallaf.js?v=20261224r4',
  './modules/maktabah.js?v=20261224r4',
  './modules/sistem.js?v=20261224r4',
  './lib/qr.js?v=20261224r4',
  './lib/a4.js?v=20261224r4',
  './auth.js?v=20261224r4',
  './workspaces/dashboard.js?v=20261224r4',
  './workspaces/surat.js?v=20261224r4',
  './workspaces/disposisi.js?v=20261224r4',
  './workspaces/kas.js?v=20261224r4',
  './workspaces/proker.js?v=20261224r4',
  './workspaces/keanggotaan.js?v=20261224r4',
  './workspaces/advokasi.js?v=20261224r4',
  './workspaces/muallaf.js?v=20261224r4',
  './workspaces/maktabah.js?v=20261224r4',
  './workspaces/publikasi.js?v=20261224r4',
  './workspaces/audit.js?v=20261224r4',
  './workspaces/sistem.js?v=20261224r4',
  './app.js?v=20261224r4',
  './manifest.json',
  './logo_apii.png?v=20261224r1'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS.map(path => new Request(path, { cache: 'reload' })));
    }).catch((err) => {
      console.error('PWA portal precache failed:', err);
      throw err;
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key.startsWith('siap-apii-portal-') && key !== CACHE_NAME).map((key) => caches.delete(key))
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

  // Skip cross-origin requests, local /api bridge, and GAS ?action= API queries
  if (url.origin !== self.location.origin) {
    return;
  }
  if (url.pathname === '/api' || url.pathname.startsWith('/api/') || url.searchParams.has('action')) {
    return;
  }

  if (!event.request.url.startsWith(self.registration.scope)) return;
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
