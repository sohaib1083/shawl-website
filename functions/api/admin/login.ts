import { json, body, makeToken, passwordOk, limited, ip, type Env } from '../../_lib'
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const b = await body<{ password: string }>(request)
  const k = 'lg:' + ip(request, env)
  // Count every try; a right password clears the count. 8 wrong tries lock this connection for 15 minutes.
  if (await limited(env, k, 8, 900)) return json({ error: 'Too many wrong tries. Wait 15 minutes.' }, 429)
  if (!await passwordOk(String(b.password ?? ''), env)) return json({ error: 'Wrong password' }, 401)
  await env.DB.prepare('DELETE FROM hits WHERE k = ?').bind(k).run()
  return json({ token: await makeToken(env) })
}
