import { json, body, clean, int, coupon, limited, ip, type Env } from '../_lib'
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (await limited(env, 'cp:' + ip(request, env), 30, 600)) return json({ error: 'Too many tries. Please wait a few minutes.' }, 429)
  const b = await body<{ code: string; subtotal: number }>(request)
  const r = await coupon(env, clean(b.code, 30).toUpperCase(), int(b.subtotal, 0, 1e8) ?? 0)
  return r.c ? json({ code: r.c.code, kind: r.c.kind, value: r.c.value, min: r.c.min_total, off: r.off }) : json({ error: r.error ?? 'Enter a code.' }, 400)
}
