import { json, body, clean, phone, int, settings, DEFAULTS, type Env, type Settings } from '../../_lib'
import { isMail, lock } from '../../_mail'
// The app password itself is never sent back, only whether there is one.
const show = async (env: Env) => { const { mail_pass, ...s } = await settings(env); return { ...s, mail_ready: !!mail_pass } }
export const onRequestGet: PagesFunction<Env> = async ({ env }) => json(await show(env))
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const b = await body<Settings>(request), out: Partial<Settings> = {}
  if (b.whatsapp !== undefined) { const p = phone(b.whatsapp); if (!p) return json({ error: 'Enter a valid Pakistan mobile number, like 0300 1234567.' }, 400); out.whatsapp = p }
  for (const k of ['delivery_fee', 'free_over'] as const) if (b[k] !== undefined) { const n = int(b[k], 0, 1e7); if (n === null || b[k] === '') return json({ error: 'Delivery amounts must be whole numbers.' }, 400); out[k] = String(n) }
  if (b.announcement !== undefined) out.announcement = clean(b.announcement, 160)
  for (const k of ['paused', 'card'] as const) if (b[k] !== undefined) out[k] = String(b[k]) === '1' ? '1' : '0'
  if (b.mail_user !== undefined) { const m = clean(b.mail_user, 121).toLowerCase(); if (m && !isMail(m)) return json({ error: 'Please check the Gmail address.' }, 400); out.mail_user = m; if (!m) { out.mail_pass = ''; out.mail_error = '' } }
  if (b.mail_to !== undefined) { const l = clean(b.mail_to, 400).toLowerCase().split(/[\s,;]+/).filter(Boolean); if (l.length > 3 || !l.every(isMail)) return json({ error: 'Order emails can go to 1 to 3 addresses, with commas between them.' }, 400); out.mail_to = l.join(',') }
  if (b.mail_pass) { const p = String(b.mail_pass).replace(/\s/g, ''); if (!/^[a-z]{16}$/i.test(p)) return json({ error: 'A Gmail app password is 16 letters. Your normal Gmail password will not work here.' }, 400); out.mail_pass = await lock(env, p); out.mail_error = '' }
  const rows = Object.entries(out).filter(([k]) => k in DEFAULTS)
  if (rows.length) await env.DB.batch(rows.map(([k, v]) => env.DB.prepare('INSERT INTO settings(key,value) VALUES(?1,?2) ON CONFLICT(key) DO UPDATE SET value=?2').bind(k, v)))
  return json(await show(env))
}
