const SCOPE = self.registration.scope;
const PREFIX = `kahub-store:${SCOPE}:`;
const CACHE = PREFIX + '15';
const SHELL = [
  'index.html', 'account.html', 'manage.html', 'manage.js', 'store.css', 'store.js', 'manifest.webmanifest',
  'ui/manage.css', 'ui/local-app.js', 'ui/export-local.js', 'ui/navigation.css', 'ui/nav.js', 'ui/tokens.css', 'ui/atoms.css', 'ui/molecules.css', 'ui/layouts.css',
  'apps/index.html', 'apps/apps.css', 'apps/apps.js', 'apps/practice-timer.js',
  'apps/english.html', 'apps/english.js', 'apps/english-content.js', 'apps/live.html', 'apps/live.js',
  'apps/certificates.webmanifest', 'apps/practice.webmanifest', 'apps/health.webmanifest', 'apps/money.webmanifest', 'apps/contacts.webmanifest',
  'icon.svg', 'icon-192.png', 'icon-512.png', 'artwork/english.webp', 'artwork/live.webp', 'artwork/taxtidy.svg', 'apps/taxtidy/preview.html', 'apps/catalog.json',
  'apps/distribution.js',
  'apps/distribution.css',
  'apps/certificates/index.html',
  'apps/certificates/preview.html',
  'apps/certificates/manifest.webmanifest',
  'apps/certificates/icon-192.png',
  'apps/certificates/icon-512.png',
  'apps/practice/index.html',
  'apps/practice/preview.html',
  'apps/practice/manifest.webmanifest',
  'apps/practice/icon-192.png',
  'apps/practice/icon-512.png',
  'apps/health/index.html',
  'apps/health/preview.html',
  'apps/health/manifest.webmanifest',
  'apps/health/icon-192.png',
  'apps/health/icon-512.png',
  'apps/money/index.html',
  'apps/money/preview.html',
  'apps/money/manifest.webmanifest',
  'apps/money/icon-192.png',
  'apps/money/icon-512.png',
  'apps/contacts/index.html',
  'apps/contacts/preview.html',
  'apps/contacts/manifest.webmanifest',
  'apps/contacts/icon-192.png',
  'apps/contacts/icon-512.png',
  'apps/english/index.html',
  'apps/english/preview.html',
  'apps/english/manifest.webmanifest',
  'apps/english/icon-192.png',
  'apps/english/icon-512.png',
  'apps/live/index.html',
  'apps/live/preview.html',
  'apps/live/manifest.webmanifest',
  'apps/live/icon-192.png',
  'apps/live/icon-512.png',
  'apps/myfont/index.html',
  'apps/myfont/preview.html',
  'apps/myfont/myfont.css',
  'apps/myfont/myfont.js',
  'apps/myfont/manifest.webmanifest',
  'apps/myfont/icon-192.png',
  'apps/myfont/icon-512.png',
  'apps/myfont/pdf-deps.js', 'apps/myfont/pdf-export.js', 'apps/myfont/paper-scanner.js', 'apps/myfont/scan-geometry.mjs',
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
  const subAppIndex = request.mode === 'navigate' && /^apps\/[a-z]+\/$/.test(entry.href.slice(SCOPE.length))
    ? new URL('index.html', entry.href).href : null;
  if (!isHome && !isApps && !SHELL.includes(subAppIndex || entry.href)) return;
  event.respondWith(fetch(request).catch(async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(isHome ? index : isApps ? appsIndex : subAppIndex || entry.href)) || Response.error();
  }));
});
