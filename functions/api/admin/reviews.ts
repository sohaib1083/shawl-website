import { json, body, int, type Env } from '../../_lib'
export const onRequestGet: PagesFunction<Env> = async ({ env }) => json((await env.DB.prepare('SELECT r.*, p.name product FROM reviews r LEFT JOIN products p ON p.id = r.product_id ORDER BY approved, created DESC LIMIT 300').all()).results)
export const onRequestPatch: PagesFunction<Env> = async ({ request, env }) => {
  const b = await body<{ id: number; approved: number }>(request)
  await env.DB.prepare('UPDATE reviews SET approved = ? WHERE id = ?').bind(b.approved ? 1 : 0, int(b.id, 1, 1e12) ?? 0).run(); return json({ ok: true })
}
