import { json, clean, type Env } from '../_lib'
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const id = clean(new URL(request.url).searchParams.get('product'), 60)
  const { results } = await env.DB.prepare('SELECT name, rating, text, created FROM reviews WHERE product_id = ? AND approved = 1 ORDER BY created DESC LIMIT 50').bind(id).all()
  return json(results)
}
