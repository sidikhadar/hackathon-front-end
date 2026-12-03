self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { title: 'Alerte', body: event.data ? event.data.text() : '' }
  }
  const title = data.title || 'Alerte voisin'
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      windows.forEach((c) => c.postMessage({ type: 'alert-push', url: data.url }))
      await self.registration.showNotification(title, {
        body: data.body || '',
        icon: '/apple-icon.png',
        badge: '/apple-icon.png',
        tag: data.tag,
        renotify: true,
        requireInteraction: true,
        vibrate: [400, 150, 400, 150, 800],
        data: { url: data.url || '/home' },
      })
    })(),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || '/home'
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const c of windows) {
        if ('focus' in c) {
          await c.focus()
          if ('navigate' in c) await c.navigate(url)
          return
        }
      }
      await self.clients.openWindow(url)
    })(),
  )
})
