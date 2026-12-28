import type { Env } from '../_lib'
export const onRequestGet: PagesFunction<Env> = async ({ request, env, params, waitUntil }) => {
  const cache = (caches as any).default as Cache
  const hit = await cache.match(request); if (hit) return hit
  const r = await env.DB.prepare('SELECT type, data FROM photos WHERE key = ?').bind(String(params.key)).first<{ type: string; data: ArrayBuffer }>()
  if (!r) return new Response('Not found', { status: 404 })
  const res = new Response(new Uint8Array(r.data), { headers: { 'content-type': r.type, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } })
  waitUntil(cache.put(request, res.clone()))
  return res
}
