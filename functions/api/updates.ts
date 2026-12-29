import { json, body, clean, same, type Env } from '../_lib'
// Where this device's orders stand now, in one short answer. Used for the badge and the message inside the shop.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const b = await body<{ orders: { id: string; token: string }[] }>(request)
  const want = new Map((Array.isArray(b.orders) ? b.orders : []).slice(0, 30).map(o => [clean(o?.id, 20), clean(o?.token, 64)]))
  if (!want.size) return json([])
  const { results } = await env.DB.prepare(`SELECT id, token, status, courier, tracking FROM orders WHERE id IN (${[...want].map(() => '?').join()})`).bind(...want.keys()).all<{ id: string; token: string; status: string; courier: string; tracking: string }>()
  return json(results.filter(o => o.token && same(o.token, want.get(o.id)!)).map(({ token, ...o }) => o))
}
