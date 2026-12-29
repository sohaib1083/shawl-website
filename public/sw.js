// Shows order notifications, also when the shop is closed. It stores no pages, so a new version of the shop is never held back.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
self.addEventListener('push', e => e.waitUntil((async () => {
  let n = {}; try { n = e.data.json() } catch { /* empty message */ }
  for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) c.postMessage({ type: 'order' })
  await self.registration.showNotification(n.title || 'Zarqoon', { body: n.body || 'There is news about an order.', icon: '/icon-192.png', badge: '/badge.png', tag: n.tag, renotify: !!n.tag, data: { url: n.url || '/' } })
})()))
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil((async () => {
  const to = new URL(e.notification.data?.url || '/', self.location.origin); if (to.origin !== self.location.origin) return
  const open = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).find(c => new URL(c.url).pathname === to.pathname)
  return open ? open.focus() : self.clients.openWindow(to.href)
})()) })
