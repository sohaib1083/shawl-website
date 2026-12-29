import { flushSync } from 'react-dom'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import base from './products.json'

export type Shawl = { id: string; name: string; category: string; grp?: string; colour?: string; swatch?: string; care?: string; price: number; was?: number; stock?: number; blurb: string; fabric: string; size: string; photos: string[]; rating?: { n: number; avg: number } | null }
export type Settings = { whatsapp: string; deliveryFee: number; freeOver: number; announcement: string; paused: boolean; card: boolean; email: boolean; pushKey: string }
export type Line = { id: string; name: string; price: number; qty: number }
export type Order = { id: string; token: string; created: number; status: string; name: string; phone: string; email?: string; city: string; address: string; note: string; pay: string; paid: number; items: Line[]; subtotal: number; discount: number; coupon: string; delivery: number; total: number; courier: string; tracking: string; events: { status: string; at: number }[]; reviewed: string[] }

export const rs = (n: number) => 'Rs\u00a0' + n.toLocaleString('en-US')
export const day = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
export const wa = (s: Settings, text: string) => `https://wa.me/${s.whatsapp}?text=${encodeURIComponent(text)}`

// Server call. `offline` is true when no proper answer came back at all.
export async function call<T>(path: string, data?: unknown): Promise<{ ok: true; d: T } | { ok: false; error: string; field?: string; changed?: boolean; offline?: boolean }> {
  try {
    const r = await fetch('/api/' + path, data === undefined ? undefined : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) })
    const d = await r.json()
    return r.ok ? { ok: true, d } : { ok: false, error: d.error || 'Something went wrong. Please try again.', field: d.field, changed: d.changed }
  } catch { return { ok: false, offline: true, error: 'No connection. Please check your internet and try again.' } }
}

// ---- small router ----
const nav = new Set<() => void>()
export function go(to: string, replace = false) {
  const move = () => { history[replace ? 'replaceState' : 'pushState'](null, '', to); flushSync(() => nav.forEach(f => f())) }
  // From a photo to its page, the photo itself grows into place (browsers without this just change page).
  if (to.startsWith('/product/') && !replace && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) { document.startViewTransition(() => { move(); window.scrollTo({ top: 0, behavior: 'instant' }) }); return }
  move()
  if (!replace) { const h = location.hash.slice(1); if (h) requestAnimationFrame(() => { document.getElementById(h)?.scrollIntoView() }); else { window.scrollTo({ top: 0, behavior: 'instant' }) } }
}
export const useUrl = () => useSyncExternalStore(f => { nav.add(f); addEventListener('popstate', f); return () => { nav.delete(f); removeEventListener('popstate', f) } }, () => location.pathname + location.search)
export function useTitle(t: string) { useEffect(() => { document.title = t + ' | Zarqoon' }, [t]) }

// ---- things kept on this device ----
export function useStored<T>(key: string, init: T): [T, (f: (v: T) => T) => void] {
  const [v, setV] = useState<T>(() => { try { return JSON.parse(localStorage.getItem(key) || 'null') ?? init } catch { return init } })
  // Save at once, not inside the state update: that can be skipped when the page changes in the same moment.
  const now = useRef(v)
  const set = useCallback((f: (v: T) => T) => { const n = now.current = f(now.current); try { localStorage.setItem(key, JSON.stringify(n)) } catch { /* private mode */ } setV(n) }, [key])
  useEffect(() => { const f = (e: StorageEvent) => { if (e.key === key) { try { setV(now.current = JSON.parse(e.newValue || 'null') ?? init) } catch { /* ignore */ } } }; addEventListener('storage', f); return () => removeEventListener('storage', f) }, [key])
  return [v, set]
}

export function useStore() {
  const [products, setProducts] = useState<Shawl[]>(base as Shawl[])
  const [settings, setSettings] = useState<Settings>({ whatsapp: '923330220803', deliveryFee: 250, freeOver: 5000, announcement: '', paused: false, card: true, email: false, pushKey: '' })
  const [live, setLive] = useState(false)
  const reload = useCallback(async () => {
    const r = await call<{ products: Shawl[]; settings: Settings }>('store')
    if (r.ok) { setProducts(r.d.products); setSettings(r.d.settings) }
    setLive(true)
  }, [])
  useEffect(() => { void reload() }, [reload])

  const [bag, setBag] = useStored<Record<string, number>>('zq.cart', {})
  const [saved, setSaved] = useStored<string[]>('zq.saved', [])
  const [orders, setOrders] = useStored<{ id: string; token: string }[]>('zq.orders', [])
  const [seen, setSeen] = useStored<Record<string, string>>('zq.seen', {}), [news, setNews] = useStored<string[]>('zq.news', []) // last known state of each order, and those with unread news
  const max = (id: string) => Math.min(10, products.find(p => p.id === id)?.stock ?? 10)
  const items = useMemo(() => Object.entries(bag).map(([id, qty]) => ({ p: products.find(x => x.id === id)!, qty })).filter(i => i.p), [bag, products])
  const subtotal = items.reduce((t, i) => t + i.p.price * i.qty, 0)
  return {
    products, settings, live, reload, items, subtotal, max,
    count: items.reduce((t, i) => t + i.qty, 0),
    delivery: (after: number) => settings.freeOver > 0 && after >= settings.freeOver ? 0 : settings.deliveryFee,
    add: (id: string, n = 1) => setBag(b => ({ ...b, [id]: Math.min(max(id), (b[id] || 0) + n) })),
    setQty: (id: string, q: number) => setBag(b => { const n = { ...b }; if (q <= 0) delete n[id]; else n[id] = Math.min(q, max(id)); return n }),
    clear: () => setBag(() => ({})),
    saved, toggleSaved: (id: string) => setSaved(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id]),
    orders, keepOrder: (o: Order) => setOrders(l => [{ id: o.id, token: o.token }, ...l.filter(x => x.id !== o.id)].slice(0, 30)),
    seen, news,
    sawOrder: (o: { id: string; status: string; tracking: string }) => { setSeen(m => ({ ...m, [o.id]: o.status + '|' + o.tracking })); setNews(l => l.includes(o.id) ? l.filter(x => x !== o.id) : l) },
    // Takes the latest state of the orders and returns the ones that changed since this device last looked.
    note: (l: { id: string; status: string; tracking: string }[]) => {
      const fresh: { id: string; status: string; moved: boolean }[] = []
      setSeen(m => { const n = { ...m }; for (const o of l) { const was = m[o.id], is = o.status + '|' + o.tracking; if (was !== undefined && was !== is) { const moved = was.split('|')[0] !== o.status; if (moved || o.tracking) fresh.push({ id: o.id, status: o.status, moved }) } n[o.id] = is } return n })
      if (fresh.length) setNews(x => [...new Set([...x, ...fresh.map(f => f.id)])])
      return fresh
    },
  }
}
export type Store = ReturnType<typeof useStore>
