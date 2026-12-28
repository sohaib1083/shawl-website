export interface Env { DB: D1Database; ADMIN_PASSWORD: string; ASSETS: Fetcher }
export type Line = { id: string; name: string; price: number; qty: number }
export type Order = { id: string; created: number; status: string; name: string; phone: string; city: string; address: string; note: string; pay: string; items: string; subtotal: number; delivery: number; total: number; token: string; coupon: string; discount: number; courier: string; tracking: string; paid: number }
export const STATUS = ['new', 'confirmed', 'shipped', 'delivered', 'cancelled'] as const

export const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } })
export const body = async <T>(r: Request): Promise<Partial<T>> => { try { const d = await r.json(); return d && typeof d === 'object' ? d as Partial<T> : {} } catch { return {} } }
export const clean = (s: unknown, n: number) => String(s ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, n)
export const int = (v: unknown, lo: number, hi: number) => { const n = Number(v); return Number.isInteger(n) && n >= lo && n <= hi ? n : null }

// 03001234567, +92 300 1234567 and 0092... all become 923001234567.
export function phone(v: unknown) {
  const d = String(v ?? '').replace(/\D/g, '').replace(/^00/, '').replace(/^0/, '92')
  return /^923\d{9}$/.test(d) ? d : ''
}

// ---- settings the owner can edit in /admin ----
export const DEFAULTS = { whatsapp: '923330220803', delivery_fee: '300', free_over: '10000', announcement: 'Preview store. Product photos are samples for now.', paused: '0', card: '1', alert_topic: '' }
export type Settings = typeof DEFAULTS
export async function settings(env: Env): Promise<Settings> {
  const { results } = await env.DB.prepare('SELECT key, value FROM settings').all<{ key: string; value: string }>()
  return { ...DEFAULTS, ...Object.fromEntries(results.map(r => [r.key, r.value])) }
}

// ---- admin sign-in ----
const enc = new TextEncoder()
export const hexOf = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b as ArrayBuffer)].map(x => x.toString(16).padStart(2, '0')).join('')
async function sign(secret: string, msg: string) {
  const k = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return hexOf(await crypto.subtle.sign('HMAC', k, enc.encode(msg)))
}
export const same = (a: string, b: string) => { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0 }
export async function makeToken(env: Env) { const exp = Date.now() + 12 * 3600e3; return `${exp}.${await sign(env.ADMIN_PASSWORD, 'admin.' + exp)}` }
export async function isAdmin(req: Request, env: Env) {
  if (!env.ADMIN_PASSWORD) return false
  const [exp, sig] = (req.headers.get('authorization') || '').replace(/^Bearer /, '').split('.')
  return !!exp && !!sig && Number(exp) > Date.now() && same(sig, await sign(env.ADMIN_PASSWORD, 'admin.' + exp))
}
export const passwordOk = async (given: string, env: Env) => !!env.ADMIN_PASSWORD && same(await sign('pw', given), await sign('pw', env.ADMIN_PASSWORD))

// ---- rate limit: at most `max` hits per key per window ----
export const ip = (r: Request) => r.headers.get('cf-connecting-ip') || 'local'
export async function limited(env: Env, k: string, max: number, windowS: number) {
  const now = Date.now()
  const r = await env.DB.prepare('INSERT INTO hits(k,n,until) VALUES(?1,1,?2) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN until < ?3 THEN 1 ELSE n + 1 END, until = CASE WHEN until < ?3 THEN ?2 ELSE until END RETURNING n')
    .bind(k, now + windowS * 1000, now).first<{ n: number }>()
  if (Math.random() < .02) await env.DB.prepare('DELETE FROM hits WHERE until < ?').bind(now).run()
  return (r?.n ?? 0) > max
}

// ---- pricing: the only place totals are worked out ----
export type Coupon = { code: string; kind: 'percent' | 'fixed'; value: number; min_total: number; max_uses: number; used: number; expires: number; active: number }
export async function coupon(env: Env, code: string, subtotal: number): Promise<{ c?: Coupon; off: number; error?: string }> {
  if (!code) return { off: 0 }
  const c = await env.DB.prepare('SELECT * FROM coupons WHERE code = ?').bind(code).first<Coupon>()
  if (!c || !c.active) return { off: 0, error: 'This code is not valid.' }
  if (c.expires && c.expires < Date.now()) return { off: 0, error: 'This code has expired.' }
  if (c.max_uses && c.used >= c.max_uses) return { off: 0, error: 'This code has been fully used.' }
  if (subtotal < c.min_total) return { off: 0, error: `This code needs an order of Rs ${c.min_total.toLocaleString('en-US')} or more.` }
  return { c, off: Math.min(subtotal, c.kind === 'percent' ? Math.round(subtotal * c.value / 100) : c.value) }
}
export const deliveryFor = (s: Settings, afterDiscount: number) => Number(s.free_over) > 0 && afterDiscount >= Number(s.free_over) ? 0 : Number(s.delivery_fee)

// What a customer may see of an order. Needs the private token, or the order number plus phone.
export async function publicOrder(env: Env, o: Order) {
  const [ev, rv] = await env.DB.batch<any>([
    env.DB.prepare('SELECT status, at FROM order_events WHERE order_id = ? ORDER BY id').bind(o.id),
    env.DB.prepare('SELECT product_id FROM reviews WHERE order_id = ?').bind(o.id)])
  return { id: o.id, token: o.token, created: o.created, status: o.status, name: o.name, phone: o.phone, city: o.city, address: o.address, note: o.note, pay: o.pay, paid: o.paid, items: JSON.parse(o.items) as Line[], subtotal: o.subtotal, discount: o.discount, coupon: o.coupon, delivery: o.delivery, total: o.total, courier: o.courier, tracking: o.tracking, events: ev!.results, reviewed: rv!.results.map((r: any) => r.product_id) }
}

// Status change with stock and coupon moved in the same transaction. Returns an error text, or ''.
export async function setStatus(env: Env, o: Order, status: string, extra: D1PreparedStatement[] = [], onlyFrom?: string): Promise<string> {
  if (o.status === status) { if (extra.length) await env.DB.batch(extra); return '' }
  // Guard: only move from the status we read, so two clicks cannot return stock twice.
  const moved = await env.DB.prepare('UPDATE orders SET status = ? WHERE id = ? AND status = ?').bind(status, o.id, onlyFrom ?? o.status).run()
  if ((moved.meta.changes ?? 0) !== 1) return 'This order was just changed. Please refresh.'
  const ops = [...extra, env.DB.prepare('INSERT INTO order_events(order_id,status,at) VALUES(?,?,?)').bind(o.id, status, Date.now())]
  const step = status === 'cancelled' ? 1 : o.status === 'cancelled' ? -1 : 0
  if (step) {
    for (const l of JSON.parse(o.items) as Line[]) ops.push(env.DB.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').bind(step * l.qty, l.id))
    if (o.coupon) ops.push(env.DB.prepare('UPDATE coupons SET used = MAX(used - ?, 0) WHERE code = ?').bind(step, o.coupon))
  }
  try { await env.DB.batch(ops); return '' } catch {
    await env.DB.prepare('UPDATE orders SET status = ? WHERE id = ?').bind(o.status, o.id).run()
    return 'Cannot reopen this order: the stock or its discount code is used up.'
  }
}
