import { json, settings, site, type Env } from '../../_lib'
import { build } from '../../_alerts'
import { send } from '../../_mail'
// Sends one test email to the owner's own address, and reports in plain words if it fails.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const s = await settings(env), to = s.mail_to.split(',').filter(Boolean)
  if (!s.mail_user || !s.mail_pass || !to.length) return json({ error: 'Add the Gmail address, its app password and where order emails should go.' }, 400)
  const at = site(request, env), bad = await send(env, s, to.map(x => build(at, x, 'Order emails are on', 'Hello,', ['This is a test from your shop. New orders will arrive here, and customers who leave their email will hear about each step.'], [], ['Open admin', at + '/admin/'], 'Zarqoon shop.')))
  return bad ? json({ error: bad }, 502) : json({ ok: true, to })
}
