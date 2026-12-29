import { json, body, clean, setStatus, site, STATUS, type Env, type Order } from '../../_lib'
import { tell, type Kind } from '../../_alerts'
export const onRequestGet: PagesFunction<Env> = async ({ env }) =>
  json((await env.DB.prepare('SELECT * FROM orders ORDER BY created DESC LIMIT 1000').all()).results)

export const onRequestPatch: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  const b = await body<{ id: string; status: string; courier: string; tracking: string; paid: number }>(request)
  const o = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(clean(b.id, 20)).first<Order>()
  if (!o) return json({ error: 'Order not found' }, 404)
  const status = b.status ?? o.status, was = o.status, tracking = clean(b.tracking ?? o.tracking, 60)
  if (!(STATUS as readonly string[]).includes(status)) return json({ error: 'Unknown status' }, 400)
  const up = env.DB.prepare('UPDATE orders SET courier = ?, tracking = ?, paid = ? WHERE id = ?')
    .bind(clean(b.courier ?? o.courier, 40), tracking, b.paid === undefined ? o.paid : b.paid ? 1 : 0, o.id)
  const e = await setStatus(env, o, status, [up])
  if (e) return json({ error: e }, 409)
  // Tell the customer about each step, and about a tracking number added after the parcel left.
  const kind = status !== was ? status as Kind : status === 'shipped' && tracking && tracking !== o.tracking ? 'tracking' : null
  if (kind && kind !== 'new') waitUntil(tell(env, o.id, kind, site(request, env)))
  return json({ ok: true })
}
