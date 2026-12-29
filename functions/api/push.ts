import { json, body, clean, limited, ip, same, type Env } from '../_lib'
import { goodSub, saveSub, type Sub } from '../_push'
// A customer's device asks to hear about its own orders. Each order needs its private token.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const b = await body<{ sub: Sub; orders: { id: string; token: string }[]; off: boolean }>(request), sub = goodSub(b.sub, env)
  if (!sub) return json({ error: 'This browser cannot get notifications from us.' }, 400)
  if (await limited(env, 'pu:' + ip(request, env), 120, 3600)) return json({ error: 'Too many tries. Please wait a while.' }, 429)
  if (b.off) { await env.DB.prepare("DELETE FROM pushes WHERE endpoint = ? AND who != 'admin'").bind(sub.endpoint).run(); return json({ ok: true, orders: 0 }) }
  const want = new Map((Array.isArray(b.orders) ? b.orders : []).slice(0, 30).map(o => [clean(o?.id, 20), clean(o?.token, 64)]))
  if (!want.size) return json({ ok: true, orders: 0 })
  const { results } = await env.DB.prepare(`SELECT id, token FROM orders WHERE id IN (${[...want].map(() => '?').join()})`).bind(...want.keys()).all<{ id: string; token: string }>()
  const mine = results.filter(o => o.token && same(o.token, want.get(o.id)!))
  if (mine.length) await env.DB.batch(mine.map(o => saveSub(env, sub, o.id)))
  return json({ ok: true, orders: mine.length })
}
