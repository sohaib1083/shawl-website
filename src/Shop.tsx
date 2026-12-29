import { useEffect, useState } from 'react'
import { call, day, go, rs, useTitle, wa, type Shawl, type Store } from './lib'
import { A, Card, Icon, Pic, Price, Qty, Stars } from './ui'

const SORTS: Record<string, (a: Shawl, b: Shawl) => number> = { low: (a, b) => a.price - b.price, high: (a, b) => b.price - a.price, name: (a, b) => a.name.localeCompare(b.name) }

export function Shop({ s, q, onAdd }: { s: Store; q: URLSearchParams; onAdd: (id: string) => void }) {
  const type = q.get('type') ?? '', design = q.get('design') ?? '', text = q.get('q') ?? '', sort = q.get('sort') ?? '', stock = q.get('stock') === '1'
  useTitle(design || type || 'All shawls')
  const put = (k: string, v: string) => { const n = new URLSearchParams(location.search); if (v) n.set(k, v); else n.delete(k); go('/shop' + (n.size ? '?' + n : ''), true) }
  const words = text.toLowerCase().split(/\s+/).filter(Boolean)
  const list = s.products.filter(p => (!type || p.category === type) && (!design || p.grp === design) && (!stock || p.stock !== 0) && words.every(w => `${p.name} ${p.category} ${p.colour} ${p.fabric}`.toLowerCase().includes(w)))
  if (SORTS[sort]) list.sort(SORTS[sort])
  return <main className="wrap page">
    <h1>{design || (type ? type + '\'s shawls' : 'All shawls')}</h1>
    <div className="tools">
      <label className="search"><Icon n="search" /><input type="search" placeholder="Search by name, colour or fabric" aria-label="Search shawls" value={text} onChange={e => put('q', e.target.value)} /></label>
      <label className="sel">Sort <select value={sort} onChange={e => put('sort', e.target.value)}><option value="">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="name">Name</option></select></label>
      <label className="tick"><input type="checkbox" checked={stock} onChange={e => put('stock', e.target.checked ? '1' : '')} /> In stock only</label>
    </div>
    <div className="chips" role="group" aria-label="Women or men">{['', ...new Set(s.products.map(p => p.category))].map(c => <button key={c} aria-pressed={c === type} onClick={() => put('type', c)}>{c || 'All'}</button>)}<span aria-hidden="true" />{[...new Set(s.products.map(p => p.grp).filter(Boolean) as string[])].map(c => <button key={c} aria-pressed={c === design} onClick={() => put('design', c === design ? '' : c)}>{c}</button>)}</div>
    <p className="mut" role="status">{list.length} {list.length === 1 ? 'shawl' : 'shawls'}</p>
    {list.length ? <div className="grid">{list.map(p => <Card key={p.id} p={p} s={s} onAdd={onAdd} />)}</div>
      : <div className="empty"><p>Nothing matches. Try another word, or clear the filters.</p><button className="btn line" onClick={() => go('/shop', true)}>Clear filters</button></div>}
  </main>
}

export function Product({ s, id, onAdd }: { s: Store; id: string; onAdd: (id: string, n?: number) => void }) {
  const p = s.products.find(x => x.id === id)
  const [n, setN] = useState(1), [pic, setPic] = useState(0), [shared, setShared] = useState(false)
  const [reviews, setReviews] = useState<{ name: string; rating: number; text: string; created: number }[]>([])
  useTitle(p?.name ?? 'Shawl')
  useEffect(() => { setN(1); setPic(0); setReviews([]); void call<typeof reviews>('reviews?product=' + encodeURIComponent(id)).then(r => { if (r.ok) setReviews(r.d) }) }, [id])
  if (!p) return s.live ? <Missing what="This shawl is no longer here." /> : <main className="wrap page" />
  const out = p.stock === 0, saved = s.saved.includes(id), link = location.origin + '/product/' + id
  const family = p.grp ? s.products.filter(x => x.grp === p.grp) : []
  const more = s.products.filter(x => x.id !== id && (!p.grp || x.grp !== p.grp)).sort((a, b) => +(b.colour === p.colour) - +(a.colour === p.colour)).slice(0, 4)
  const share = async () => { try { if (navigator.share) await navigator.share({ title: p.name, url: link }); else { await navigator.clipboard.writeText(link); setShared(true); setTimeout(() => setShared(false), 2000) } } catch { /* closed */ } }
  const zoom = (e: React.PointerEvent<HTMLDivElement>) => { if (e.pointerType !== 'mouse') return; const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--o', `${(e.clientX - r.left) / r.width * 100}% ${(e.clientY - r.top) / r.height * 100}%`) }
  return <main className="wrap page">
    <nav className="crumbs" aria-label="Breadcrumb"><A to="/shop">Shawls</A> / <A to={'/shop?type=' + encodeURIComponent(p.category)}>{p.category}</A>{p.grp && <> / <A to={'/shop?design=' + encodeURIComponent(p.grp)}>{p.grp}</A></>}</nav>
    <div className="pdp">
      <div className="gallery">
        <div className="mainpic" onPointerMove={zoom}><Pic key={p.id + pic} p={p} i={pic} eager /></div>
        {p.photos.length > 1 && <div className="thumbs">{p.photos.map((_, i) => <button key={i} aria-label={'Photo ' + (i + 1)} aria-pressed={i === pic} onClick={() => setPic(i)}><Pic p={p} i={i} /></button>)}</div>}
      </div>
      <div className="buy">
        <h1>{p.name}</h1>
        {p.rating && <p className="mut"><Stars v={p.rating.avg} /> {p.rating.avg} from {p.rating.n} {p.rating.n === 1 ? 'review' : 'reviews'}</p>}
        <p className="big"><Price p={p} /></p>
        <p className="mut">{s.delivery(p.price) ? `${rs(s.settings.deliveryFee)} delivery${s.settings.freeOver ? `. Free over ${rs(s.settings.freeOver)}` : ''}` : 'Free delivery on this shawl'}</p>
        <p className="blurb">{p.blurb}</p>
        {family.length > 1 && <div className="colours"><p>Colour: <b>{p.colour}</b></p>{family.map(x => <A key={x.id} to={'/product/' + x.id} aria-label={x.colour + (x.stock === 0 ? ', sold out' : '')} aria-current={x.id === id} title={x.colour} className={x.stock === 0 ? 'gone' : ''} style={{ '--c': x.swatch } as React.CSSProperties} />)}</div>}
        <p className={'stock' + (out ? ' no' : '')}>{out ? 'Sold out' : p.stock !== undefined && p.stock <= 3 ? `Only ${p.stock} left` : 'In stock'}</p>
        <div className="buyrow">{!out && <Qty v={n} set={v => setN(Math.max(1, v))} max={s.max(id)} label={p.name} />}
          <button className="btn" disabled={out} onClick={() => onAdd(id, n)}>{out ? 'Sold out' : 'Add to bag'}</button>
          <button className={'iconbtn box' + (saved ? ' on' : '')} aria-pressed={saved} aria-label={saved ? 'Remove from saved' : 'Save for later'} onClick={() => s.toggleSaved(id)}><Icon n="heart" fill={saved} /></button></div>
        <div className="asks"><a className="link" target="_blank" rel="noreferrer" href={wa(s.settings, `Hello, I have a question about ${p.name}: ${link}`)}>{out ? 'Ask when it is back' : 'Ask about this shawl'}</a><button className="link" onClick={share}>{shared ? 'Link copied' : 'Share'}</button></div>
        <details open><summary>Fabric and size</summary><dl><dt>Fabric</dt><dd>{p.fabric || 'Ask us'}</dd><dt>Size</dt><dd>{p.size || 'Ask us'}</dd><dt>Care</dt><dd>{p.care || 'Ask us'}</dd></dl></details>
        <details><summary>Delivery</summary><p>Anywhere in Pakistan. We confirm your order on WhatsApp, book the courier, and send you the tracking number.</p></details>
        <details><summary>Exchange and returns</summary><p>If it arrives damaged or is not what you ordered, message us within 3 days. <A to="/help#returns">Read the full policy</A></p></details>
      </div>
    </div>
    <section className="reviews"><h2>Reviews</h2>{reviews.length ? reviews.map((r, i) => <article key={i}><Stars v={r.rating} /><b>{r.name}</b> <span className="mut">Bought this shawl · {day(r.created)}</span>{r.text && <p>{r.text}</p>}</article>) : <p className="mut">No reviews yet. Buyers can write one after delivery.</p>}</section>
    <section><h2>You may also like</h2><div className="grid four">{more.map(x => <Card key={x.id} p={x} s={s} onAdd={onAdd} />)}</div></section>
    <div className="stickybuy"><Price p={p} /><button className="btn" disabled={out} onClick={() => onAdd(id, n)}>{out ? 'Sold out' : 'Add to bag'}</button></div>
  </main>
}

export function Saved({ s, onAdd }: { s: Store; onAdd: (id: string) => void }) {
  useTitle('Saved shawls'); const list = s.products.filter(p => s.saved.includes(p.id))
  return <main className="wrap page"><h1>Saved shawls</h1>{list.length ? <div className="grid">{list.map(p => <Card key={p.id} p={p} s={s} onAdd={onAdd} />)}</div> : <div className="empty"><p>Tap the heart on a shawl to keep it here.</p><A className="btn" to="/shop">Browse shawls</A></div>}</main>
}
export function Missing({ what }: { what: string }) { useTitle('Not found'); return <main className="wrap page empty"><h1>Not found</h1><p>{what}</p><A className="btn" to="/shop">See all shawls</A></main> }
