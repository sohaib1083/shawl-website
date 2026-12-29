import { json, settings, type Env } from '../_lib'
import { publicKey } from '../_push'
// Public: catalog with live price and stock, review averages, and the settings the shop front needs.
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const [p, r, s] = await Promise.all([
    env.DB.prepare('SELECT id,name,category,grp,colour,swatch,price,was,stock,blurb,fabric,size,care,photos FROM products WHERE hidden = 0 ORDER BY sort, created DESC').all<any>(),
    env.DB.prepare('SELECT product_id id, COUNT(*) n, AVG(rating) avg FROM reviews WHERE approved = 1 GROUP BY product_id').all<{ id: string; n: number; avg: number }>(),
    settings(env)])
  const rate = Object.fromEntries(r.results.map(x => [x.id, { n: x.n, avg: Math.round(x.avg * 10) / 10 }]))
  return json({ products: p.results.map(x => ({ ...x, photos: JSON.parse(x.photos), rating: rate[x.id] ?? null })),
    settings: { whatsapp: s.whatsapp, deliveryFee: Number(s.delivery_fee), freeOver: Number(s.free_over), announcement: s.announcement, paused: s.paused === '1', card: s.card === '1', email: !!(s.mail_user && s.mail_pass), pushKey: publicKey(env) } })
}
