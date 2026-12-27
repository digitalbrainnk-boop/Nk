// Hors ligne : fichiers de l'application + photos déjà vues. Aucune page n'est mise en cache,
// car elles peuvent contenir des messages, des visites ou une adresse.
const APP = 'hmh-app-v1', PHOTOS = 'hmh-photos-v1', MAX_PHOTOS = 150
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(APP).then((c) => c.addAll(['/offline.html', '/offline.js', '/icons/icon.svg'])).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== APP && k !== PHOTOS).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (e) => {
  const { request } = e
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (request.mode === 'navigate') return e.respondWith(fetch(request).catch(() => caches.match('/offline.html')))
  if (url.origin === location.origin && (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/') || url.pathname === '/offline.js')) return e.respondWith(cacheFirst(APP, request))
  // Miniatures publiques seulement, jamais les liens signés (pièces d'identité, vidéos).
  if (url.pathname.includes('/storage/v1/object/public/listing-photos/') && url.pathname.endsWith('_sm.webp')) e.respondWith(cacheFirst(PHOTOS, request, MAX_PHOTOS))
})
async function cacheFirst(name, request, max) {
  const cache = await caches.open(name)
  const hit = await cache.match(request.url)
  if (hit) return hit
  const res = await fetch(request.url, { mode: 'cors', credentials: 'omit' }).catch(() => null)
  if (!res) return Response.error()
  if (res.ok) {
    await cache.put(request.url, res.clone())
    if (max) { const keys = await cache.keys(); if (keys.length > max) await cache.delete(keys[0]) }
  }
  return res
}
