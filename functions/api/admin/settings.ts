import { json, body, clean, phone, int, settings, DEFAULTS, type Env, type Settings } from '../../_lib'
export const onRequestGet: PagesFunction<Env> = async ({ env }) => json(await settings(env))
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const b = await body<Settings>(request), out: Partial<Settings> = {}
  if (b.whatsapp !== undefined) { const p = phone(b.whatsapp); if (!p) return json({ error: 'Enter a valid Pakistan mobile number, like 0300 1234567.' }, 400); out.whatsapp = p }
  for (const k of ['delivery_fee', 'free_over'] as const) if (b[k] !== undefined) { const n = int(b[k], 0, 1e7); if (n === null || b[k] === '') return json({ error: 'Delivery amounts must be whole numbers.' }, 400); out[k] = String(n) }
  if (b.announcement !== undefined) out.announcement = clean(b.announcement, 160)
  for (const k of ['paused', 'card'] as const) if (b[k] !== undefined) out[k] = String(b[k]) === '1' ? '1' : '0'
  if (b.alert_topic !== undefined) { const t = clean(b.alert_topic, 64); if (t && !/^[\w-]{12,64}$/.test(t)) return json({ error: 'The alert name needs 12 or more letters, numbers or dashes.' }, 400); out.alert_topic = t }
  const rows = Object.entries(out).filter(([k]) => k in DEFAULTS)
  if (rows.length) await env.DB.batch(rows.map(([k, v]) => env.DB.prepare('INSERT INTO settings(key,value) VALUES(?1,?2) ON CONFLICT(key) DO UPDATE SET value=?2').bind(k, v)))
  return json(await settings(env))
}
