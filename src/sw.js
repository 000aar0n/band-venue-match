const cacheName = 'live-gigs-' + self.registration.scope + '-VERSION'
const files = ASSETS
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(cacheName)
      .then((c) => c.addAll(files.map((f) => new Request(new URL(f, self.registration.scope), { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  ),
)
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('live-gigs-' + self.registration.scope + '-') && k !== cacheName)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
)
self.addEventListener('fetch', (e) => {
  if (
    e.request.method !== 'GET' ||
    !files.some((f) => new URL(f, self.registration.scope).href === e.request.url)
  )
    return
  if (e.request.mode === 'navigate') {
    // The browser's HTTP cache can still contain a previous GitHub Pages release.
    // Refresh the document online and use this worker's matching copy offline.
    e.respondWith(
      fetch(e.request, { cache: 'reload' }).catch(async () => (await caches.open(cacheName)).match(e.request)),
    )
  } else {
    e.respondWith(caches.open(cacheName).then(async (c) => (await c.match(e.request)) || fetch(e.request)))
  }
})
