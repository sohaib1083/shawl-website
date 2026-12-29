// The app part of the shop: opens without internet, and shows order notifications also when the shop is closed.
// Pages always come from the internet first, so a new version of the shop is never held back. Orders and admin are never stored.
const SHELL = 'zq-shell-1', PICS = 'zq-pics-1', PICS_MAX = 60
const html = r => (r.headers.get('content-type') || '').includes('text/html')
const good = r => r.ok && r.type === 'basic' && !r.redirected
const late = ms => new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))

// Keeps one page and the files it needs. The page is saved last, so a saved page always has its files.
async function keep(res) {
  if (!good(res) || !html(res)) return
  const c = await caches.open(SHELL), files = [...new Set([...(await res.clone().text()).matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m => m[1]))]
  if (!files.length) return
  await Promise.all([...files, '/logo.webp'].map(async f => { if (await c.match(f)) return; const r = await fetch(f); if (!good(r) || html(r)) throw new Error(f); await c.put(f, r) }))
  await c.put('/', res)
  for (const k of await c.keys()) { const p = new URL(k.url).pathname; if (p.startsWith('/assets/') && !files.includes(p)) await c.delete(k) }
}
const keepPrices = async res => { if (good(res) && !html(res)) await (await caches.open(SHELL)).put('/api/store', res) }

// Internet first. The saved copy is used when there is none, or when it takes more than 6 seconds.
async function fresh(e, net, key, save) {
  net.catch(() => {}); const old = key && await (await caches.open(SHELL)).match(key)
  try {
    const res = await (old ? Promise.race([net, late(6000)]) : net)
    if (old && res.status >= 500) return old
    if (save) e.waitUntil(save(res.clone()).catch(() => {}))
    return res
  } catch (x) { if (old) return old; throw x }
}
async function pic(e) {
  const c = await caches.open(PICS), old = await c.match(e.request)
  const net = fetch(e.request).then(async r => { if (good(r) && !html(r)) { await c.put(e.request, r.clone()); const all = await c.keys(); for (const k of all.slice(0, Math.max(0, all.length - PICS_MAX))) await c.delete(k) } return r })
  if (!old) return net
  e.waitUntil(net.catch(() => {})); return old
}
const offline = () => new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>No internet | Zarqoon</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;justify-items:center;gap:14px;padding:24px;text-align:center;background:#f4efe9;color:#22120f;font:17px/1.5 system-ui,sans-serif"><h1 style="font-size:26px;margin:0">No internet</h1><p style="margin:0">Please check your connection.</p><a href="" style="background:#511426;color:#fff;padding:12px 22px;text-decoration:none">Try again</a>', { status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } })

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(Promise.all([fetch('/', { cache: 'no-cache' }).then(keep), fetch('/api/store').then(keepPrices)]).catch(() => {})) }) // notifications must work even if this fails
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('zq-') && k !== SHELL && k !== PICS) await caches.delete(k)
  await self.registration.navigationPreload?.enable(); await self.clients.claim()
})()))
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url), p = u.pathname
  if (r.method !== 'GET' || u.origin !== self.location.origin) return
  if (r.mode === 'navigate') {
    const net = (async () => (await e.preloadResponse) || fetch(r))(), shop = !p.startsWith('/admin')
    return e.respondWith(fresh(e, net, shop && '/', shop && !p.startsWith('/product/') && keep).catch(offline))
  }
  if (p === '/api/store') return e.respondWith(fresh(e, fetch(r), '/api/store', keepPrices))
  if (p.startsWith('/api/') || p.startsWith('/admin/')) return
  if (p.startsWith('/assets/')) return e.respondWith(caches.open(SHELL).then(c => c.match(r)).then(x => x || fetch(r)))
  if (/^\/img\/|\.(webp|jpg|png|svg)$/.test(p)) e.respondWith(pic(e))
})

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
