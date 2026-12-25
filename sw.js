const cacheName = 'live-gigs-' + self.registration.scope + '-df921f6432c0ba'
const files = ["./","./amp.svg","./app.js?v=68049fcaf96d","./app.webmanifest","./body.woff2?v=9fea608a947e","./case.svg","./display.woff2?v=6e4f2958c3a7","./google-signin.png","./icon-192.png","./icon-512.png","./index.html","./mark.svg","./mic.webp","./poster.woff2?v=d0fa07ff63dd","./styles.css?v=73380532ff05","./terms-2026-12-23.txt","./terms.html"]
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
