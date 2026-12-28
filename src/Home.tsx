import { useEffect, useRef, useState } from 'react'
import { useTitle, wa, rs, type Store } from './lib'
import { A, Card, Pic } from './ui'
import { Silk } from './Silk'
import { SCENES } from './Scenes'

const CHAPTERS = [
  { h: 'The fibre', t: 'It starts with wool, combed soft and spun fine. The finer the thread, the lighter and warmer the shawl.' },
  { h: 'The loom', t: 'Thread by thread, the cloth grows. A woven border is drawn in as the weaver goes.' },
  { h: 'The needle', t: 'Then the embroidery: leaf, paisley, vine. This is where a shawl gets its character.' },
  { h: 'The doorstep', t: 'Folded, packed and brought to you, anywhere in Pakistan. Pay when it arrives.' },
]

export function Home({ s, onAdd }: { s: Store; onAdd: (id: string) => void }) {
  useTitle('Shawls delivered across Pakistan')
  const [pal, setPal] = useState(0), [on, setOn] = useState(true), [slide, setSlide] = useState(0)
  const cine = useRef<HTMLDivElement>(null)
  const inStock = s.products.filter(p => p.photos.length && p.stock !== 0)
  const hero = (inStock.length ? inStock : s.products).slice(0, 5)
  const cats = [...new Map(s.products.map(p => [p.category, p])).values()]
  const n = hero.length

  useEffect(() => { // silk runs only while it can be seen; its colour follows the story
    const seen = new Set<Element>()
    const a = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)); setOn(seen.size > 0) })
    document.querySelectorAll('[data-silk]').forEach(e => a.observe(e))
    const b = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) setPal(+(e.target as HTMLElement).dataset.pal!) }), { rootMargin: '-45% 0px -45% 0px' })
    document.querySelectorAll('[data-pal]').forEach(e => b.observe(e))
    const c = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('live', e.isIntersecting)))
    document.querySelectorAll('.scene').forEach(e => c.observe(e))
    return () => { a.disconnect(); b.disconnect(); c.disconnect() }
  }, [])
  useEffect(() => {
    if (n < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => { if (!document.hidden) setSlide(x => (x + 1) % n) }, 5000); return () => clearInterval(t)
  }, [n])
  const now = hero[slide % Math.max(1, n)]

  return <div ref={cine}>
    <Silk pal={pal} active={on} />
    <section className="hero" data-silk data-pal="0">
      <div className="herotxt">
        <h1><span><b>Wrapped in</b></span><span><b>a thousand</b></span><span><b>threads.</b></span></h1>
        <p>Pashmina, wool and embroidered shawls for weddings, winters and every day between. Pay cash when it reaches your door.</p>
        <div className="btns"><A to="/shop" className="btn">Shop all shawls</A><a className="btn line" href="#story" onClick={e => { e.preventDefault(); document.getElementById('story')!.scrollIntoView({ behavior: 'smooth' }) }}>How a shawl is made</a></div>
      </div>
      <div className="heropic">{hero.map((p, i) => (i === slide || i === (slide + 1) % n || i === (slide + n - 1) % n) && <div key={p.id} className={i === slide ? 'on' : ''}><Pic p={p} eager={i === 0} /></div>)}
        {now && <A to={'/product/' + now.id} className="herotag"><span>{now.name}</span><span>{rs(now.price)}</span></A>}</div>
    </section>
    <div className="kinara" aria-hidden="true" />

    <section className="wrap solid">
      <div className="sechead"><h2>New this winter</h2><A to="/shop" className="link">See all {s.products.length} shawls</A></div>
      <div className="grid">{s.products.slice(0, 8).map(p => <Card key={p.id} p={p} s={s} onAdd={onAdd} />)}</div>
      <div className="sechead"><h2>Shop by occasion</h2></div>
      <div className="cats">{cats.map(p => <A key={p.category} to={'/shop?type=' + encodeURIComponent(p.category)}><Pic p={p} /><span>{p.category}</span></A>)}</div>
    </section>
    <div className="kinara" aria-hidden="true" />

    <section className="story" id="story">
      {CHAPTERS.map((c, i) => { const Scene = SCENES[i]!; return <div className="chap" data-silk data-pal={i} key={c.h}><div><h2>{c.h}</h2><p>{c.t}</p></div><div className="scene"><Scene /></div></div> })}
    </section>
    <div className="kinara" aria-hidden="true" />

    <section className="solid"><div className="wrap custom">
      <div><h2>Want one made for you?</h2><p>Tell us the colour, the border or a name to stitch. We reply on WhatsApp with a price before you decide.</p>
        <a className="btn" href={wa(s.settings, 'Hello, I would like a custom shawl.')} target="_blank" rel="noreferrer">Ask on WhatsApp</a></div>
      {s.products[4] && <Pic p={s.products[4]} />}
    </div></section>
  </div>
}
