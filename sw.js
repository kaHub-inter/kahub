const SCOPE = self.registration.scope;
const PREFIX = `kahub-store:${SCOPE}:`;
const CACHE = PREFIX + '10';
const SHELL = [
  'index.html', 'account.html', 'manage.html', 'manage.js', 'store.css', 'store.js', 'manifest.webmanifest',
  'ui/manage.css', 'ui/local-app.js', 'ui/export-local.js', 'ui/navigation.css', 'ui/nav.js', 'ui/tokens.css', 'ui/atoms.css', 'ui/molecules.css', 'ui/layouts.css',
  'apps/index.html', 'apps/apps.css', 'apps/apps.js', 'apps/practice-timer.js',
  'apps/english.html', 'apps/english.js', 'apps/english-content.js', 'apps/live.html', 'apps/live.js',
  'apps/certificates.webmanifest', 'apps/practice.webmanifest', 'apps/health.webmanifest', 'apps/money.webmanifest', 'apps/contacts.webmanifest',
  'icon.svg', 'icon-192.png', 'icon-512.png', 'artwork/english.webp', 'artwork/live.webp', 'apps/catalog.json',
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
  const appsIndex = new URL('apps/index.html', SCOPE).href;
  const isApps = request.mode === 'navigate' && [new URL('apps/', SCOPE).href, appsIndex].includes(entry.href);
  if (!isHome && !isApps && !SHELL.includes(entry.href)) return;
  event.respondWith(fetch(request).catch(async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(isHome ? index : isApps ? appsIndex : entry.href)) || Response.error();
  }));
});
