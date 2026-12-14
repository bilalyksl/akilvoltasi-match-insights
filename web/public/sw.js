// Only this public, account-independent fallback is cached. Never cache application/API responses.
const CACHE = 'akilvoltasi-offline-v3';
const OFFLINE = '/offline.html';
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll([OFFLINE, '/offline-locale.js'].map(url => new Request(url, { cache: 'reload', credentials: 'omit' })))));
  // Allow updates to wait until existing tabs close; never interrupt an active match.
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('akilvoltasi-offline-') && key !== CACHE).map(key => caches.delete(key)))));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method === 'GET' && url.origin === self.location.origin && url.pathname === '/offline-locale.js') {
    event.respondWith(fetch(request).catch(() => caches.match('/offline-locale.js')));
    return;
  }
  if (request.method !== 'GET' || request.mode !== 'navigate' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  event.respondWith(fetch(request).catch(async () => (await caches.match(OFFLINE)) || new Response('No connection. Check your internet connection and try again.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })));
});
