import { json, body, clean, int, type Env, type Coupon } from '../../_lib'
export const onRequestGet: PagesFunction<Env> = async ({ env }) => json((await env.DB.prepare('SELECT * FROM coupons ORDER BY code').all()).results)
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const b = await body<Coupon>(request)
  const code = clean(b.code, 30).toUpperCase(), kind = b.kind === 'fixed' ? 'fixed' : 'percent'
  const value = int(b.value, 1, kind === 'percent' ? 90 : 1e6), min = int(b.min_total ?? 0, 0, 1e7), max = int(b.max_uses ?? 0, 0, 1e6), exp = int(b.expires ?? 0, 0, 1e14)
  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) return json({ error: 'Use 3 to 30 letters or numbers for the code.' }, 400)
  if (value === null || min === null || max === null || exp === null) return json({ error: 'Check the numbers. A percent code can take off 1 to 90.' }, 400)
  try {
    await env.DB.prepare('INSERT INTO coupons(code,kind,value,min_total,max_uses,expires,active) VALUES(?1,?2,?3,?4,?5,?6,?7) ON CONFLICT(code) DO UPDATE SET kind=?2,value=?3,min_total=?4,max_uses=?5,expires=?6,active=?7').bind(code, kind, value, min, max, exp, b.active === 0 ? 0 : 1).run()
  } catch { return json({ error: 'This code was already used more times than that limit.' }, 409) }
  return json({ ok: true })
}
export const onRequestDelete: PagesFunction<Env> = async ({ request, env }) => {
  await env.DB.prepare('DELETE FROM coupons WHERE code = ?').bind(clean((await body<{ code: string }>(request)).code, 30)).run(); return json({ ok: true })
}
