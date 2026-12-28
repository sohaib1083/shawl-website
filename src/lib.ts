import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import base from './products.json'

export type Shawl = { id: string; name: string; category: string; price: number; was?: number; stock?: number; blurb: string; fabric: string; size: string; photos: string[]; rating?: { n: number; avg: number } | null }
export type Settings = { whatsapp: string; deliveryFee: number; freeOver: number; announcement: string; paused: boolean; card: boolean }
export type Line = { id: string; name: string; price: number; qty: number }
export type Order = { id: string; token: string; created: number; status: string; name: string; phone: string; city: string; address: string; note: string; pay: string; paid: number; items: Line[]; subtotal: number; discount: number; coupon: string; delivery: number; total: number; courier: string; tracking: string; events: { status: string; at: number }[]; reviewed: string[] }

export const rs = (n: number) => 'Rs ' + n.toLocaleString('en-US')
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
  history[replace ? 'replaceState' : 'pushState'](null, '', to)
  nav.forEach(f => f())
  if (!replace) { const h = location.hash.slice(1); if (h) requestAnimationFrame(() => { document.getElementById(h)?.scrollIntoView() }); else { window.scrollTo({ top: 0, behavior: 'instant' }) } }
}
export const useUrl = () => useSyncExternalStore(f => { nav.add(f); addEventListener('popstate', f); return () => { nav.delete(f); removeEventListener('popstate', f) } }, () => location.pathname + location.search)
export function useTitle(t: string) { useEffect(() => { document.title = t + ' | Zarbaft' }, [t]) }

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
  const [settings, setSettings] = useState<Settings>({ whatsapp: '923330220803', deliveryFee: 300, freeOver: 10000, announcement: '', paused: false, card: true })
  const [live, setLive] = useState(false)
  const reload = useCallback(async () => {
    const r = await call<{ products: Shawl[]; settings: Settings }>('store')
    if (r.ok) { setProducts(r.d.products); setSettings(r.d.settings) }
    setLive(true)
  }, [])
  useEffect(() => { void reload() }, [reload])

  const [bag, setBag] = useStored<Record<string, number>>('zb.cart', {})
  const [saved, setSaved] = useStored<string[]>('zb.saved', [])
  const [orders, setOrders] = useStored<{ id: string; token: string }[]>('zb.orders', [])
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
    forgetOrder: (id: string) => setOrders(l => l.filter(x => x.id !== id)),
  }
}
export type Store = ReturnType<typeof useStore>
