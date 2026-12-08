const SCOPE = self.registration.scope;
const PREFIX = `kahub-store:${SCOPE}:`;
const CACHE = PREFIX + '2';
const SHELL = [
  'index.html', 'account.html', 'store.css', 'store.js', 'manifest.webmanifest',
  'icon.svg', 'icon-192.png', 'icon-512.png',
].map(asset => new URL(asset, SCOPE).href);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(SCOPE)) return;
  const entry = new URL(request.url);
  entry.search = '';
  const index = new URL('index.html', SCOPE).href;
  const isHome = request.mode === 'navigate' && [SCOPE, index].includes(entry.href);
  if (!isHome && !SHELL.includes(entry.href)) return;
  event.respondWith(fetch(request).catch(async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(isHome ? index : entry.href)) || Response.error();
  }));
});
