import type { Env } from './_lib'
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const o = new URL(request.url).origin
  const { results } = await env.DB.prepare('SELECT id FROM products WHERE hidden = 0').all<{ id: string }>()
  const urls = ['/', '/shop', '/help', ...results.map(r => '/product/' + r.id)].map(u => `<url><loc>${o}${u}</loc></url>`).join('')
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`, { headers: { 'content-type': 'application/xml' } })
}
