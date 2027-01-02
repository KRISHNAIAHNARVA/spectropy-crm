/* Shows offline.html when a page cannot be reached. CRM data and pages are never cached. */
const CACHE = 'spectropy-offline-v1', FILES = ['/offline.html', '/icon-192.png'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const file of FILES) {
      // The host may redirect /offline.html to /offline; a redirected answer cannot be shown for a page, so copy it.
      const response = await fetch(file, { cache: 'reload' });
      if (!response.ok) throw new Error(`${file}: ${response.status}`);
      await cache.put(file, new Response(await response.blob(), { headers: { 'Content-Type': response.headers.get('Content-Type') || '' } }));
    }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(names => Promise.all(names
    .filter(name => name.startsWith('spectropy-offline-') && name !== CACHE).map(name => caches.delete(name)))));
});
self.addEventListener('fetch', event => {
  const { request } = event, { origin, pathname } = new URL(request.url);
  if (request.method !== 'GET' || origin !== self.location.origin) return;
  if (pathname === '/icon-192.png') {
    event.respondWith(fetch(request).catch(async () => (await caches.match(pathname)) || Response.error()));
  } else if (request.mode === 'navigate' && !/^\/(api|guides|downloads)\//.test(pathname)) {
    event.respondWith(fetch(request).catch(async () => (await caches.match('/offline.html')) || Response.error()));
  }
});
