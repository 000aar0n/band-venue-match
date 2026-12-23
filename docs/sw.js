const cacheName = 'live-gigs-' + self.registration.scope + '-d4a1c90aca4823'
const files = ["./","./amp.svg","./app.js?v=9b75d1ae7656","./app.webmanifest","./body.woff2?v=9fea608a947e","./case.svg","./display.woff2?v=6e4f2958c3a7","./icon-192.png","./icon-512.png","./index.html","./mark.svg","./mic.webp","./styles.css?v=859642c59bbf"]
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
    e.respondWith(fetch(e.request).catch(async () => (await caches.open(cacheName)).match('./')))
  } else {
    e.respondWith(caches.open(cacheName).then(async (c) => (await c.match(e.request)) || fetch(e.request)))
  }
})
