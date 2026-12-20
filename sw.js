/* ==========================================================================
   Kisan Khata (FarmLedger) — Offline-First Service Worker
   Precaches the full app shell and handles offline navigation + CDN fallback.
   ========================================================================== */

const CACHE_VERSION = 'v19';
const APP_SHELL_CACHE = `kisan-khata-shell-${CACHE_VERSION}`;
const RUNTIME_CACHE = `kisan-khata-runtime-${CACHE_VERSION}`;

const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/tailwind.css',
  './css/design-system.css',
  './js/data.js',
  './js/local-db.js',
  './js/crypto.js',
  './js/supabase-sync.js',
  './js/store.js',
  './js/ui-kit.js',
  './js/pwa.js',
  './js/tabs/diary.js',
  './js/tabs/hisaab.js',
  './js/tabs/more.js',
  './js/tabs/overview.js',
  './js/tabs/crops.js',
  './js/tabs/godam.js',
  './js/tabs/ledger.js',
  './js/tabs/entry.js',
  './js/tabs/assistant.js',
  './js/tabs/backup.js',
  './js/app.js',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(APP_SHELL_CACHE).then((cache) =>
      Promise.all(
        PRECACHE_URLS.map((url) =>
          cache.add(new Request(url, { cache: 'reload' }))
        )
      )
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith('kisan-khata-') &&
                key !== APP_SHELL_CACHE &&
                key !== RUNTIME_CACHE
            )
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (data.type === 'GET_CACHE_INFO' && event.ports && event.ports[0]) {
    caches
      .open(APP_SHELL_CACHE)
      .then((cache) => cache.keys())
      .then((keys) => {
        event.ports[0].postMessage({
          version: CACHE_VERSION,
          shellCacheName: APP_SHELL_CACHE,
          cachedCount: keys.length
        });
      })
      .catch(() => {
        event.ports[0].postMessage({
          version: CACHE_VERSION,
          shellCacheName: APP_SHELL_CACHE,
          cachedCount: 0
        });
      });
  }
});

async function fetchWithTimeout(request, timeoutMs = 3500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(request, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function handleNavigationRequest(request) {
  try {
    const networkResponse = await fetchWithTimeout(request, 3500);
    if (networkResponse && networkResponse.ok) {
      const cache = await caches.open(APP_SHELL_CACHE);
      cache.put('./index.html', networkResponse.clone());
    }
    return networkResponse;
  } catch (_) {
    const shell =
      (await caches.match('./index.html', { ignoreSearch: true })) ||
      (await caches.match('./', { ignoreSearch: true }));
    if (shell) return shell;
    return new Response(
      '<!DOCTYPE html><html><body style="font-family:system-ui,sans-serif;padding:2rem;text-align:center"><h2>Kisan Khata Offline</h2><p>App shell not cached yet. Connect once to finish setup.</p></body></html>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }
}

async function handleSameOriginAsset(request) {
  const cached =
    (await caches.match(request)) ||
    (await caches.match(request, { ignoreSearch: true }));
  if (cached) return cached;

  try {
    const networkResponse = await fetch(request);
    if (networkResponse && networkResponse.ok) {
      const cache = await caches.open(RUNTIME_CACHE);
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch (_) {
    return new Response('', { status: 504, statusText: 'Offline' });
  }
}

async function handleCdnAsset(request) {
  const cache = await caches.open(RUNTIME_CACHE);
  const cached = await cache.match(request);

  const networkPromise = fetch(request)
    .then((networkResponse) => {
      if (
        networkResponse &&
        (networkResponse.ok || networkResponse.type === 'opaque')
      ) {
        cache.put(request, networkResponse.clone());
      }
      return networkResponse;
    })
    .catch(() => null);

  if (cached) {
    return cached;
  }

  const networkResponse = await networkPromise;
  if (networkResponse) return networkResponse;
  return new Response('', { status: 504, statusText: 'Offline' });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch (_) {
    return;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Never intercept Supabase backend RPC/REST traffic
  if (url.hostname.endsWith('.supabase.co')) return;

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigationRequest(request));
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith(handleSameOriginAsset(request));
    return;
  }

  const cacheableHosts = [
    'cdn.jsdelivr.net',
    'fonts.googleapis.com',
    'fonts.gstatic.com'
  ];
  if (cacheableHosts.includes(url.hostname)) {
    event.respondWith(handleCdnAsset(request));
  }
});
