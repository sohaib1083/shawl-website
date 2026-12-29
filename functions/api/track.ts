import { json, body, clean, phone, limited, ip, same, publicOrder, setStatus, site, type Env, type Order } from '../_lib'
import { tell } from '../_alerts'
type Body = { id: string; phone: string; token: string; action: string; product: string; rating: number; text: string }
// Track, cancel or review one order. The caller proves it is theirs with the private token, or order number + phone.
export const onRequestPost: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  const b = await body<Body>(request)
  const raw = clean(b.id, 20).toUpperCase().replace(/[^A-Z0-9]/g, ''), old = /^Z[QB].{6}$/.test(raw) // ZB- orders were placed under the shop's first name
  const id = old ? raw.slice(0, 2) + '-' + raw.slice(2) : 'ZQ-' + raw, token = clean(b.token, 64)
  if (!token && await limited(env, 'tr:' + ip(request, env), 40, 900)) return json({ error: 'Too many tries. Please wait 15 minutes, or ask us on WhatsApp.' }, 429)
  const o = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<Order>()
  const mine = o && (token ? !!o.token && same(token, o.token) : !!phone(b.phone) && same(phone(b.phone), phone(o.phone)))
  if (!o || !mine) return json({ error: 'We could not find that order. Check the order number and the mobile number you used.' }, 404)

  if (b.action === 'cancel') {
    if (o.status !== 'new') return json({ error: 'This order is already being prepared. Please message us on WhatsApp.' }, 409)
    const e = await setStatus(env, o, 'cancelled', [], 'new'); if (e) return json({ error: e }, 409)
    o.status = 'cancelled'; waitUntil(tell(env, o.id, 'cancelled', site(request, env), true))
  } else if (b.action === 'review') {
    const rating = Number(b.rating), product = clean(b.product, 60)
    if (o.status !== 'delivered') return json({ error: 'You can review a shawl after it is delivered.' }, 409)
    if (!(JSON.parse(o.items) as { id: string }[]).some(l => l.id === product) || ![1, 2, 3, 4, 5].includes(rating)) return json({ error: 'Please choose 1 to 5 stars.' }, 400)
    const r = await env.DB.prepare('INSERT OR IGNORE INTO reviews(product_id,order_id,name,rating,text,created) VALUES(?,?,?,?,?,?)').bind(product, o.id, o.name.split(' ')[0]!, rating, clean(b.text, 600), Date.now()).run()
    if (!r.meta.changes) return json({ error: 'You already reviewed this shawl.' }, 409)
  }
  return json(await publicOrder(env, o))
}
