const scope = self.registration.scope;
const cacheName = `populous:${scope}`;
const assetURLs = new Set([
  './',
  'dist/favicon.png',
  'manifest.webmanifest',
  'icons/populous-180.png',
  'icons/populous-192.png',
  'icons/populous-512.png'
].map(path => new URL(path, scope).href));
const rootPath = new URL(scope).pathname;
const indexPath = new URL('index.html', scope).pathname;

self.addEventListener('install', event => {
  const requests = [...assetURLs].map(url => new Request(url, {cache: 'reload'}));
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(requests);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});

async function fetchWithOfflineFallback(request, cacheKey) {
  const cache = await caches.open(cacheName).catch(() => null);
  try {
    const response = await fetch(request);
    if (response.ok && cache) {
      await cache.put(cacheKey, response.clone()).catch(() => {});
    }
    return response;
  } catch {
    return await cache?.match(cacheKey) ?? Response.error();
  }
}

self.addEventListener('fetch', event => {
  const {request} = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate' && (url.pathname === rootPath || url.pathname === indexPath)) {
    event.respondWith(fetchWithOfflineFallback(request, scope));
  } else if (assetURLs.has(url.href)) {
    event.respondWith(fetchWithOfflineFallback(request, url.href));
  }
});
