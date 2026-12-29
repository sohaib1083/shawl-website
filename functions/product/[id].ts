import { site, type Env } from '../_lib'
// Same page as the shop, with this shawl's title, picture and price in the head, so WhatsApp, Facebook and Google show it properly.
export const onRequestGet: PagesFunction<Env> = async ({ request, env, params }) => {
  const o = site(request, env)
  const page = await env.ASSETS.fetch(new URL('/', request.url))
  const p = await env.DB.prepare('SELECT id,name,price,stock,blurb,photos,colour FROM products WHERE id = ? AND hidden = 0').bind(String(params.id)).first<any>()
  if (!p) return new Response(page.body, { status: 404, headers: page.headers })
  const r = await env.DB.prepare('SELECT COUNT(*) n, AVG(rating) avg FROM reviews WHERE product_id = ? AND approved = 1').bind(p.id).first<{ n: number; avg: number }>()
  const pic = o + (JSON.parse(p.photos)[0] ?? '/shawls/shahi-white.jpg'), link = `${o}/product/${p.id}`
  const title = `${p.name}, Rs ${p.price.toLocaleString('en-US')} | Zarqoon`
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.blurb, image: pic, sku: p.id, color: p.colour || undefined, brand: { '@type': 'Brand', name: 'Zarqoon' },
    offers: { '@type': 'Offer', price: p.price, priceCurrency: 'PKR', url: link, availability: 'https://schema.org/' + (p.stock > 0 ? 'InStock' : 'OutOfStock') },
    ...(r?.n ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: Math.round(r.avg * 10) / 10, reviewCount: r.n } } : {}) }
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
  const tag = (k: string, v: string) => `<meta property="${k}" content="${esc(v)}"/>`
  return new HTMLRewriter()
    .on('title', { element(e) { e.setInnerContent(title) } })
    .on('meta[name="description"]', { element(e) { e.setAttribute('content', p.blurb) } })
    .on('meta[property^="og:"]', { element(e) { e.remove() } })
    .on('head', { element(e) { e.append(tag('og:title', title) + tag('og:description', p.blurb) + tag('og:image', pic) + tag('og:url', link) + tag('og:type', 'product') + `<link rel="canonical" href="${esc(link)}"/><script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`, { html: true }) } })
    .transform(page)
}
