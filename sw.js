/* Scope-aware offline shell cache. All URLs resolve from the deployed subpath. */
const APP_BASE = new URL(self.registration.scope);
const INDEX_URL = new URL('index.html', APP_BASE);
const CACHE_PREFIX = `rubik3x3-${encodeURIComponent(APP_BASE.pathname)}-`;
const CACHE_NAME = `${CACHE_PREFIX}v1`;
const SHELL_PATHS = [
  'manifest.json',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
];

function isInsideScope(url) {
  return url.origin === APP_BASE.origin && url.pathname.startsWith(APP_BASE.pathname);
}

async function cacheUrl(cache, url, visited = new Set()) {
  const target = new URL(url, APP_BASE);
  if (!isInsideScope(target) || visited.has(target.href)) return;
  visited.add(target.href);
  try {
    const response = await fetch(target, {cache:'reload'});
    if (!response.ok) return;
    await cache.put(target, response.clone());
    if (target.pathname.endsWith('.css')) {
      const cssText = await response.clone().text();
      const nested = [...cssText.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)]
        .map(match => new URL(match[1], target))
        .filter(isInsideScope);
      await Promise.all(nested.map(item => cacheUrl(cache, item, visited)));
    }
  } catch {
    // Optional shell resources can be fetched again on the next controlled visit.
  }
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const indexResponse = await fetch(INDEX_URL, {cache:'reload'});
    if (!indexResponse.ok) throw new Error(`Không tải được app shell: ${indexResponse.status}`);
    await cache.put(INDEX_URL, indexResponse.clone());
    const html = await indexResponse.text();
    const references = [...html.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/gi)].map(match => match[1]);
    const assetUrls = references.map(path => new URL(path, INDEX_URL)).filter(url =>
      isInsideScope(url) && /\.(?:js|css|woff2?|png|svg|webp|ico)$/i.test(url.pathname),
    );
    const shellUrls = SHELL_PATHS.map(path => new URL(path, APP_BASE));
    await Promise.all([...new Set([...assetUrls, ...shellUrls].map(url => url.href))].map(url => cacheUrl(cache, url)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (!isInsideScope(url)) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(INDEX_URL, response.clone());
        }
        return response;
      } catch {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match(INDEX_URL)) ?? Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    } catch {
      return (await cache.match(request)) ?? Response.error();
    }
  })());
});
