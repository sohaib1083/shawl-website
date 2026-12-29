import { json, body, clean, phone, settings, coupon, deliveryFor, limited, ip, hexOf, publicOrder, site, type Env, type Line, type Order } from '../_lib'
import { isMail } from '../_mail'
import { tell } from '../_alerts'
type Body = { name: string; phone: string; email: string; city: string; address: string; note: string; pay: string; coupon: string; idem: string; website: string; items: { id: string; qty: number }[] }
const ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
const newId = () => 'ZQ-' + [...crypto.getRandomValues(new Uint8Array(6))].map(b => ABC[b % ABC.length]).join('')

export const onRequestPost: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  const b = await body<Body>(request)
  if (b.website) return json({ error: 'Could not place the order.' }, 400) // honeypot field, hidden from people
  const idem = clean(b.idem, 64)
  if (idem) { // same checkout sent twice (double tap, bad network): return the first order
    const had = await env.DB.prepare('SELECT * FROM orders WHERE idem = ?').bind(idem).first<Order>()
    if (had) return json(await publicOrder(env, had))
  }
  if (await limited(env, 'or:' + ip(request, env), 40, 3600)) return json({ error: 'Too many orders from this connection. Please order on WhatsApp.' }, 429)
  const s = await settings(env)
  if (s.paused === '1') return json({ error: 'We are not taking orders right now. Please try again later.' }, 409)

  const ph = phone(b.phone), name = clean(b.name, 80), city = clean(b.city, 60), address = clean(b.address, 300), email = clean(b.email, 121).toLowerCase()
  if (!ph) return json({ error: 'Enter a valid Pakistan mobile number, like 0300 1234567.', field: 'phone' }, 400)
  if (name.length < 2) return json({ error: 'Please enter your name.', field: 'name' }, 400)
  if (email && !isMail(email)) return json({ error: 'Please check your email address, or leave it empty.', field: 'email' }, 400)
  if (!city) return json({ error: 'Please enter your city.', field: 'city' }, 400)
  if (address.length < 10) return json({ error: 'Please write your full delivery address.', field: 'address' }, 400)

  const want = new Map<string, number>()
  for (const i of (Array.isArray(b.items) ? b.items : []).slice(0, 30)) {
    const q = Math.floor(Number(i?.qty)); if (q > 0) want.set(clean(i.id, 60), Math.min(10, (want.get(clean(i.id, 60)) ?? 0) + q))
  }
  if (!want.size) return json({ error: 'Your bag is empty.' }, 400)
  const rows = await env.DB.batch<any>([...want.keys()].map(id => env.DB.prepare('SELECT id,name,price,stock,hidden FROM products WHERE id = ?').bind(id)))
  const lines: Line[] = []; let k = 0
  for (const qty of want.values()) {
    const r = rows[k++]!.results[0] as { id: string; name: string; price: number; stock: number; hidden: number } | undefined
    if (!r || r.hidden) return json({ error: 'A shawl in your bag is no longer available. Please remove it.', changed: true }, 409)
    if (r.stock < qty) return json({ error: r.stock ? `Only ${r.stock} left of ${r.name}.` : `${r.name} just sold out.`, changed: true }, 409)
    lines.push({ id: r.id, name: r.name, price: r.price, qty })
  }
  const subtotal = lines.reduce((t, l) => t + l.price * l.qty, 0)
  const cp = await coupon(env, clean(b.coupon, 30).toUpperCase(), subtotal)
  if (cp.error) return json({ error: cp.error, field: 'coupon' }, 400)
  const delivery = deliveryFor(s, subtotal - cp.off), total = subtotal - cp.off + delivery
  const id = newId(), now = Date.now(), token = hexOf(crypto.getRandomValues(new Uint8Array(16)))
  const pay = b.pay === 'card' && s.card === '1' ? 'card' : 'cod'
  // One transaction. The CHECK (stock >= 0) rule makes all of it fail if someone else took the last piece.
  try {
    await env.DB.batch([
      ...lines.map(l => env.DB.prepare('UPDATE products SET stock = stock - ? WHERE id = ?').bind(l.qty, l.id)),
      ...(cp.c ? [env.DB.prepare('UPDATE coupons SET used = used + 1 WHERE code = ?').bind(cp.c.code)] : []),
      env.DB.prepare('INSERT INTO orders(id,created,status,name,phone,email,city,address,note,pay,items,subtotal,delivery,total,token,idem,coupon,discount) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
        .bind(id, now, 'new', name, ph, email, city, address, clean(b.note, 200), pay, JSON.stringify(lines), subtotal, delivery, total, token, idem || null, cp.c?.code ?? '', cp.off),
      env.DB.prepare('INSERT INTO order_events(order_id,status,at) VALUES(?,?,?)').bind(id, 'new', now)])
  } catch {
    const had = idem && await env.DB.prepare('SELECT * FROM orders WHERE idem = ?').bind(idem).first<Order>()
    if (had) return json(await publicOrder(env, had))
    return json({ error: 'The stock or your discount code just changed. Please check your bag and try again.', changed: true }, 409)
  }
  waitUntil(tell(env, id, 'new', site(request, env)))
  const o = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<Order>()
  return json(await publicOrder(env, o!))
}
