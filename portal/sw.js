/**
 * Service Worker for SIAP APII Enterprise
 * Network-First caching for same-origin assets with offline navigation fallback
 */

const CACHE_NAME = 'siap-apii-portal-v3.6.4';
const STATIC_ASSETS = [
  './index.html',
  './styles.css',
  './tenant-theme.css',
  './responsive.css?v=20261223-mobile-menu-fix',
  './lib/wilayah.js',
  './lib/payment-destinations.js',
  './env.js',
  './config.js',
  '../public/module-catalog.js',
  './state.js',
  './repo.js',
  './adapters.js',
  './demo/core.js',
  './demo/accounts.js',
  './modules/dashboard.js',
  './modules/surat.js',
  './modules/disposisi.js',
  './modules/kas.js',
  './modules/proker.js',
  './modules/keanggotaan.js',
  './modules/advokasi.js',
  './modules/muallaf.js',
  './modules/maktabah.js',
  './modules/sistem.js',
  './lib/qr.js',
  './lib/a4.js',
  './auth.js',
  './workspaces/dashboard.js',
  './workspaces/surat.js',
  './workspaces/disposisi.js',
  './workspaces/kas.js',
  './workspaces/proker.js',
  './workspaces/keanggotaan.js',
  './workspaces/advokasi.js',
  './workspaces/muallaf.js',
  './workspaces/maktabah.js',
  './workspaces/publikasi.js',
  './workspaces/audit.js',
  './workspaces/sistem.js',
  './app.js',
  './manifest.json',
  './logo_apii.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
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
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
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

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const responseToCache = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return response;
      })
      .catch(async () => {
        const cachedResponse = await caches.match(event.request, { ignoreSearch: true });
        if (cachedResponse) {
          return cachedResponse;
        }
        if (event.request.mode === 'navigate') {
          return caches.match('./index.html');
        }
        return new Response('', { status: 503, statusText: 'Offline' });
      })
  );
});
