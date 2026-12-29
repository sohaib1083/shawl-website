import type { Env } from './_lib'
// Web Push without a middleman: messages are encrypted for one device (RFC 8291) and signed with our own key (VAPID, RFC 8292).
export type Sub = { endpoint: string; keys: { p256dh: string; auth: string } }
export type Note = { title: string; body: string; url: string; tag: string }
type Row = { endpoint: string; p256dh: string; auth: string }

const enc = new TextEncoder()
const from64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const to64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const join = (...p: Uint8Array[]) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length } return o }

// Only the browsers' own push services, so nobody can make this server call an address of their choice.
const SERVICE = /^https:\/\/(fcm\.googleapis\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*notify\.windows\.com)\//
export function goodSub(s: unknown, env: Env): Sub | null {
  const x = s as Sub | undefined, k = x?.keys
  if (!x || typeof x.endpoint !== 'string' || x.endpoint.length > 1000 || typeof k?.p256dh !== 'string' || typeof k?.auth !== 'string') return null
  if (!SERVICE.test(x.endpoint) && !(env.PUSH_TEST && x.endpoint.startsWith(env.PUSH_TEST))) return null
  try { if (from64(k.p256dh).length !== 65 || from64(k.auth).length !== 16) return null } catch { return null }
  return { endpoint: x.endpoint, keys: { p256dh: k.p256dh, auth: k.auth } }
}
export function publicKey(env: Env) { try { const j = JSON.parse(env.VAPID_KEY!) as { x: string; y: string }; return to64(join(new Uint8Array([4]), from64(j.x), from64(j.y))) } catch { return '' } }
export const saveSub = (env: Env, s: Sub, who: string) => env.DB.prepare('INSERT INTO pushes(endpoint,who,p256dh,auth,created) VALUES(?1,?2,?3,?4,?5) ON CONFLICT(endpoint,who) DO UPDATE SET p256dh=?3, auth=?4').bind(s.endpoint, who, s.keys.p256dh, s.keys.auth, Date.now())

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, n: number) {
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8))
}
async function seal(row: Row, text: string) {
  const ua = from64(row.p256dh), me = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair
  const mine = new Uint8Array(await crypto.subtle.exportKey('raw', me.publicKey) as ArrayBuffer)
  const theirs = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: theirs } as any, me.privateKey, 256))
  const ikm = await hkdf(from64(row.auth), shared, join(enc.encode('WebPush: info\0'), ua, mine), 32), salt = crypto.getRandomValues(new Uint8Array(16))
  const key = await crypto.subtle.importKey('raw', await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt'])
  const box = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12) }, key, join(enc.encode(text), new Uint8Array([2]))))
  return join(salt, new Uint8Array([0, 0, 16, 0, 65]), mine, box)
}
async function passport(env: Env, endpoint: string, site: string) {
  const jwk = JSON.parse(env.VAPID_KEY!), part = (o: unknown) => to64(enc.encode(JSON.stringify(o)))
  const head = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: site })
  const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y, d: jwk.d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  return `vapid t=${head}.${to64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(head)))}, k=${publicKey(env)}`
}
// Sends to every device of `who`. Devices that are gone are forgotten. Returns how many accepted it.
export async function push(env: Env, who: string, note: Note, site: string, only?: string) {
  if (!env.VAPID_KEY) return 0
  const { results } = await env.DB.prepare('SELECT endpoint,p256dh,auth FROM pushes WHERE who = ? ORDER BY created DESC LIMIT 20').bind(who).all<Row>()
  const sent = await Promise.all(results.filter(r => !only || r.endpoint === only).map(async r => {
    try {
      const a = await fetch(r.endpoint, { method: 'POST', body: await seal(r, JSON.stringify(note)), signal: AbortSignal.timeout(10000),
        headers: { authorization: await passport(env, r.endpoint, site), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '86400', urgency: 'high' } })
      if (a.status === 404 || a.status === 410) await env.DB.prepare('DELETE FROM pushes WHERE endpoint = ?').bind(r.endpoint).run()
      return a.ok
    } catch { return false }
  }))
  return sent.filter(Boolean).length
}
