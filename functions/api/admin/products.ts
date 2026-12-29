import { json, body, clean, int, type Env } from '../../_lib'
type P = { id: string; name: string; category: string; price: number; was: number; stock: number; hidden: number; blurb: string; fabric: string; size: string; grp: string; colour: string; swatch: string; care: string; photos: string[]; sort: number }
export const onRequestGet: PagesFunction<Env> = async ({ env }) =>
  json((await env.DB.prepare('SELECT * FROM products ORDER BY sort, created DESC').all<any>()).results.map(p => ({ ...p, photos: JSON.parse(p.photos) })))

// Create (no id) or update (id given). Only the fields sent are changed.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const b = await body<P>(request)
  const old = b.id ? await env.DB.prepare('SELECT * FROM products WHERE id = ?').bind(clean(b.id, 60)).first<any>() : null
  if (b.id && !old) return json({ error: 'Product not found' }, 404)
  const pick = <K extends keyof P>(k: K, d: any) => b[k] ?? old?.[k] ?? d
  const name = clean(pick('name', ''), 80), category = clean(pick('category', ''), 40)
  const price = int(pick('price', 0), 1, 1e7), was = int(pick('was', 0), 0, 1e7), stock = int(pick('stock', 0), 0, 9999), sort = int(pick('sort', 0), 0, 9999)
  if (!name || !category) return json({ error: 'Name and category are needed.' }, 400)
  if (price === null || was === null || stock === null || sort === null) return json({ error: 'Price and stock must be whole numbers.' }, 400)
  if (was && was <= price) return json({ error: 'The old price must be higher than the price.' }, 400)
  const photos = JSON.stringify(b.photos ? b.photos.filter(x => typeof x === 'string' && /^\/(img|shawls)\/[\w.-]+$/.test(x)).slice(0, 8) : JSON.parse(old?.photos ?? '[]'))
  const text = [clean(pick('blurb', ''), 600), clean(pick('fabric', ''), 80), clean(pick('size', ''), 40), clean(pick('grp', ''), 40), clean(pick('colour', ''), 40), /^#[0-9a-f]{6}$/i.test(String(pick('swatch', ''))) ? String(pick('swatch', '')) : '', clean(pick('care', ''), 120)]
  const hidden = pick('hidden', 0) ? 1 : 0
  if (old) {
    await env.DB.prepare('UPDATE products SET name=?,category=?,price=?,was=?,stock=?,hidden=?,blurb=?,fabric=?,size=?,grp=?,colour=?,swatch=?,care=?,photos=?,sort=? WHERE id=?').bind(name, category, price, was, stock, hidden, ...text, photos, sort, old.id).run()
    return json({ id: old.id })
  }
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'shawl'
  const id = await env.DB.prepare('SELECT 1 FROM products WHERE id = ?').bind(base).first() ? `${base}-${Date.now().toString(36).slice(-4)}` : base
  await env.DB.prepare('INSERT INTO products(id,name,category,price,was,stock,hidden,blurb,fabric,size,grp,colour,swatch,care,photos,sort,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id, name, category, price, was, stock, hidden, ...text, photos, sort, Date.now()).run()
  return json({ id })
}
export const onRequestDelete: PagesFunction<Env> = async ({ request, env }) => {
  const b = await body<{ id: string }>(request)
  const p = await env.DB.prepare('SELECT photos FROM products WHERE id = ?').bind(clean(b.id, 60)).first<{ photos: string }>()
  if (!p) return json({ error: 'Product not found' }, 404)
  const keys = (JSON.parse(p.photos) as string[]).filter(x => x.startsWith('/img/')).map(x => x.slice(5))
  await env.DB.batch([env.DB.prepare('DELETE FROM products WHERE id = ?').bind(clean(b.id, 60)), ...keys.map(k => env.DB.prepare('DELETE FROM photos WHERE key = ?').bind(k))])
  return json({ ok: true })
}
