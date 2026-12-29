import { connect } from 'cloudflare:sockets'
import type { Env, Settings } from './_lib'
// Sends email through the shop's own Gmail account (address + app password from Settings).
export type Mail = { to: string; subject: string; text: string; html: string }
const enc = new TextEncoder(), dec = new TextDecoder()
const b64 = (s: string | Uint8Array) => { const b = typeof s === 'string' ? enc.encode(s) : s; let o = ''; for (let i = 0; i < b.length; i += 8190) o += btoa(String.fromCharCode(...b.subarray(i, i + 8190))); return o }
const wrap = (s: string) => b64(s).replace(/.{76}/g, '$&\r\n')
export const isMail = (s: string) => s.length <= 120 && /^[^\s@<>()[\]\\,;:"]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(s)

// The app password is stored encrypted, and the server never sends it back to the browser.
const boxKey = async (env: Env) => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', enc.encode('mail.' + env.ADMIN_PASSWORD)), 'AES-GCM', false, ['encrypt', 'decrypt'])
export async function lock(env: Env, s: string) { const iv = crypto.getRandomValues(new Uint8Array(12)); return b64(iv) + '.' + b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await boxKey(env), enc.encode(s)))) }
async function unlock(env: Env, s: string) { const [iv, box] = s.split('.').map(x => Uint8Array.from(atob(x), c => c.charCodeAt(0))); return dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv! }, await boxKey(env), box!)) }

function letter(from: string, m: Mail) {
  const mark = 'zq' + crypto.randomUUID().replace(/-/g, '')
  const part = (type: string, body: string) => `--${mark}\r\nContent-Type: ${type}; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${wrap(body)}\r\n`
  return [`From: Zarqoon <${from}>`, `To: <${m.to}>`, `Subject: =?utf-8?B?${b64(m.subject)}?=`, `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`, `Message-ID: <${mark}@${from.split('@')[1]}>`,
    'MIME-Version: 1.0', 'Auto-Submitted: auto-generated', `Content-Type: multipart/alternative; boundary="${mark}"`, '', part('text/plain', m.text) + part('text/html', m.html) + `--${mark}--`].join('\r\n')
}
async function talk(env: Env, user: string, pass: string, mails: Mail[]) {
  const [host, port] = env.SMTP_TEST ? env.SMTP_TEST.split(':') : ['smtp.gmail.com', '465']
  const sock = connect({ hostname: host!, port: Number(port) }, { secureTransport: env.SMTP_TEST ? 'off' : 'on', allowHalfOpen: false })
  const r = sock.readable.getReader(), w = sock.writable.getWriter(); let buf = ''
  const answer = async () => { for (;;) { const m = /^(?:\d{3}-.*\r\n)*(\d{3}) .*\r\n/.exec(buf); if (m) { buf = buf.slice(m[0].length); return { code: Number(m[1]), text: m[0].trim() } } const c = await r.read(); if (c.done) throw new Error('The mail server closed the connection.'); buf += dec.decode(c.value) } }
  const say = async (line: string, want: number) => { if (line) await w.write(enc.encode(line + '\r\n')); const a = await answer(); if (a.code !== want) throw new Error(a.code === 535 || a.code === 534 ? 'Gmail did not accept this address and app password. Make a new app password and paste it again.' : 'The mail server said: ' + a.text.slice(0, 200)) }
  try {
    await say('', 220); await say('EHLO zarqoon', 250); await say('AUTH PLAIN ' + b64(`\0${user}\0${pass}`), 235)
    let bad: unknown
    for (const m of mails) { // one wrong address must not stop the other emails
      try { await say(`MAIL FROM:<${user}>`, 250); await say(`RCPT TO:<${m.to}>`, 250); await say('DATA', 354); await say(letter(user, m) + '\r\n.', 250) } catch (e) { bad = e; await say('RSET', 250) }
    }
    await w.write(enc.encode('QUIT\r\n')); if (bad) throw bad
  } finally { try { await sock.close() } catch { /* already closed */ } }
}
// Returns '' or what went wrong. The last problem is kept so the owner sees it in admin.
export async function send(env: Env, s: Settings, mails: Mail[]): Promise<string> {
  if (!s.mail_user || !s.mail_pass || !mails.length) return ''
  let bad = ''
  try {
    let t: ReturnType<typeof setTimeout>
    await Promise.race([talk(env, s.mail_user, await unlock(env, s.mail_pass), mails), new Promise((_, no) => { t = setTimeout(() => no(new Error('The mail server did not answer in time.')), 20000) })]).finally(() => clearTimeout(t))
  } catch (e) { bad = (e instanceof Error ? e.message : 'The email could not be sent.').slice(0, 300) }
  if (bad !== s.mail_error) await env.DB.prepare("INSERT INTO settings(key,value) VALUES('mail_error',?1) ON CONFLICT(key) DO UPDATE SET value=?1").bind(bad).run()
  return bad
}
