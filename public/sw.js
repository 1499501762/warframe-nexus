const SHELL_CACHE = 'wf-nexus-shell-v17';
const DATA_CACHE = 'wf-nexus-data-v17';
const SCOPE = self.registration.scope;

function scoped(path) {
  return new URL(path, SCOPE).href;
}

const SHELL = [
  '',
  'index.html',
  'assets/css/styles.css',
  'js/app.js',
  'manifest.json',
].map(scoped);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL)),
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key !== SHELL_CACHE && key !== DATA_CACHE)
          .map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch {
    return (await cache.match(request)) || Response.error();
  }
}

async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(cacheName);
    await cache.put(request, response.clone());
  }
  return response;
}

function isDataRequest(pathname) {
  return pathname.endsWith('/data/worldstate.json')
    || pathname.endsWith('/data/worldstate-cn.json');
}

function shouldBypassCache(pathname) {
  return pathname.includes('/assets/ocr/')
    || pathname.endsWith('/data/arbitration-schedule.csv')
    || pathname.endsWith('/data/arbitration.json')
    || pathname.endsWith('/data/drops.json')
    || pathname.endsWith('/data/kim.json')
    || pathname.endsWith('/data/palette.json')
    || pathname.endsWith('/data/steel-path-incursions.json')
    || pathname.endsWith('/data/terms.zh.json');
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/api/')) return;
  if (shouldBypassCache(url.pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, SHELL_CACHE));
    return;
  }

  if (isDataRequest(url.pathname)) {
    event.respondWith(networkFirst(request, DATA_CACHE));
    return;
  }

  if (/\.(?:html|css|js|json|webmanifest)$/i.test(url.pathname)) {
    event.respondWith(networkFirst(request, SHELL_CACHE));
    return;
  }

  event.respondWith(cacheFirst(request, SHELL_CACHE));
});
