import { json, hexOf, type Env } from '../../_lib'
// The admin page shrinks the picture first; this stores it and returns its address.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const d = new Uint8Array(await request.arrayBuffer())
  if (d.length > 1_500_000) return json({ error: 'The photo is too large.' }, 413)
  const jpg = d[0] === 0xff && d[1] === 0xd8 && d[2] === 0xff
  const webp = String.fromCharCode(...d.slice(0, 4)) === 'RIFF' && String.fromCharCode(...d.slice(8, 12)) === 'WEBP'
  if (!jpg && !webp) return json({ error: 'Please choose a photo (JPG or WebP).' }, 400)
  const key = hexOf(crypto.getRandomValues(new Uint8Array(8))) + (jpg ? '.jpg' : '.webp')
  await env.DB.prepare('INSERT INTO photos(key,type,data) VALUES(?,?,?)').bind(key, jpg ? 'image/jpeg' : 'image/webp', d).run()
  return json({ url: '/img/' + key })
}
