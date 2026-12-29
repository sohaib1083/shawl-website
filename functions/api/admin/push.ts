import { json, body, site, type Env } from '../../_lib'
import { goodSub, publicKey, push, saveSub, type Sub } from '../../_push'
// The owner's phones and computers. Turning alerts on sends one test, so the owner sees at once that it works.
export const onRequestGet: PagesFunction<Env> = async ({ env }) => json({ key: publicKey(env), devices: (await env.DB.prepare("SELECT COUNT(*) n FROM pushes WHERE who = 'admin'").first<{ n: number }>())?.n ?? 0 })
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const b = await body<{ sub: Sub; off: boolean; quiet: boolean }>(request), sub = goodSub(b.sub, env)
  if (!sub) return json({ error: 'This browser cannot get notifications from us.' }, 400)
  if (b.off) { await env.DB.prepare("DELETE FROM pushes WHERE endpoint = ? AND who = 'admin'").bind(sub.endpoint).run(); return json({ ok: true, sent: 0 }) }
  await saveSub(env, sub, 'admin').run()
  if (b.quiet) return json({ ok: true, sent: 0 })
  const at = site(request, env), sent = await push(env, 'admin', { title: 'Order alerts are on', body: 'New orders will show up here, even when the shop is closed.', url: at + '/admin/', tag: 'admin-test' }, at, sub.endpoint)
  return sent ? json({ ok: true, sent }) : json({ error: 'The test alert could not be sent. Please try again.' }, 502)
}
