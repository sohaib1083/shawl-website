import { json, body, clean, setStatus, STATUS, type Env, type Order } from '../../_lib'
export const onRequestGet: PagesFunction<Env> = async ({ env }) =>
  json((await env.DB.prepare('SELECT * FROM orders ORDER BY created DESC LIMIT 1000').all()).results)

export const onRequestPatch: PagesFunction<Env> = async ({ request, env }) => {
  const b = await body<{ id: string; status: string; courier: string; tracking: string; paid: number }>(request)
  const o = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(clean(b.id, 20)).first<Order>()
  if (!o) return json({ error: 'Order not found' }, 404)
  const status = b.status ?? o.status
  if (!(STATUS as readonly string[]).includes(status)) return json({ error: 'Unknown status' }, 400)
  const up = env.DB.prepare('UPDATE orders SET courier = ?, tracking = ?, paid = ? WHERE id = ?')
    .bind(clean(b.courier ?? o.courier, 40), clean(b.tracking ?? o.tracking, 60), b.paid === undefined ? o.paid : b.paid ? 1 : 0, o.id)
  const e = await setStatus(env, o, status, [up])
  return e ? json({ error: e }, 409) : json({ ok: true })
}
