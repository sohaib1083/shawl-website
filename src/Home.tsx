import { useEffect, useRef, useState } from 'react'
import { rs, useTitle, wa, type Store } from './lib'
import { A, Card } from './ui'
import { Cloth, cloth } from './Cloth'
import { Mark, playTitle, Title } from './Title'
import { OneShot } from './OneShot'

// The five Husun photos taken in front of the same curtain, so side by side they read as one scene.
const LINEUP = ['husun-beige', 'husun-navy', 'husun-red', 'husun-camel', 'husun-black']

export function Home({ s, onAdd }: { s: Store; onAdd: (id: string) => void }) {
  useTitle('Winter shawls')
  const [title, setTitle] = useState(playTitle), strip = useRef<HTMLDivElement>(null)
  const of = (g: string) => s.products.filter(p => p.grp === g), husun = of('Husun'), rukhsar = of('Rukhsar'), t = s.settings
  if (title && cloth.cover !== 1 && cloth.to !== 1) { cloth.cover = cloth.to = 1 }
  useEffect(() => { document.documentElement.classList.toggle('titling', title); return () => document.documentElement.classList.remove('titling') }, [title])
  useEffect(() => { // the shawl hangs behind the models, and covers the screen again under the end credits
    const seen = new Set<Element>(), hero = document.querySelector('.hero')!, end = document.querySelector('.credits')!
    const io = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)); cloth.on = seen.size > 0
      if (!document.documentElement.classList.contains('titling')) { const c = seen.has(end) && !seen.has(hero) ? 1 : 0; if (seen.size) { cloth.cover = cloth.to = c; cloth.pad = c } } })
    io.observe(hero); io.observe(end); return () => { io.disconnect(); cloth.on = true; cloth.cover = cloth.to = cloth.pad = 0 }
  }, [])
  const slide = (d: number) => strip.current!.scrollBy({ left: d * strip.current!.clientWidth * .7, behavior: 'smooth' })
  const low = (l: typeof husun) => l.length ? rs(Math.min(...l.map(p => p.price))) : ''

  return <main className="film">
    <Cloth />{title && <Title done={() => setTitle(false)} />}
    <section className="hero">
      <h1><span><b>Woven</b></span><span><b><i>for</i> winter</b></span></h1>
      <img className="models" src="/models.webp" alt="A man in a black dhussa sits beside a woman in a burgundy paisley shawl" width={1002} height={1387} fetchPriority="high" />
      <div className="lead"><p>Wool, semi wool and silk blend shawls for men and women. Pay cash when your parcel arrives.</p><div className="btns"><A to="/shop" className="btn">See all shawls</A><a className="btn line" href="#shahi" onClick={e => { e.preventDefault(); document.getElementById('shahi')?.scrollIntoView({ behavior: 'smooth' }) }}>Watch the film</a></div></div>
    </section>

    <OneShot list={of('Shahi')} onAdd={onAdd} />

    {husun.length > 0 && <section className="chapter husun">
      <div className="aperture lineup">{LINEUP.flatMap(id => husun.filter(p => p.id === id)).map(p => <A key={p.id} to={'/product/' + p.id}><img src={p.photos[0]} alt={p.name} width={1200} height={1200} loading="lazy" /><span><i className="dia" style={{ '--c': p.swatch, background: p.swatch } as React.CSSProperties} />{p.colour}</span></A>)}</div>
      <div className="wrap chead"><span className="ur" lang="ur" aria-hidden="true">حسن</span><div><h2>Husun</h2><p>Silk blend with woven stripes and a long fringe, in {husun.length} colours. From {low(husun)}.</p></div><div className="arrows"><button className="iconbtn box" aria-label="Back" onClick={() => slide(-1)}>←</button><button className="iconbtn box" aria-label="More" onClick={() => slide(1)}>→</button></div></div>
      <div className="strip" ref={strip} tabIndex={0} role="group" aria-label="Husun colours">{husun.map(p => <Card key={p.id} p={p} s={s} onAdd={onAdd} />)}</div>
    </section>}

    {rukhsar.length > 0 && <section className="chapter rukhsar">
      <div className="courtyard"><img src="/shawls/rukhsar-golden.jpg" alt="A man in a golden wool dhussa in a courtyard with bougainvillea" width={1200} height={1200} loading="lazy" /><div><span className="ur" lang="ur" aria-hidden="true">رخسار</span><h2>Rukhsar</h2><p>Soft, warm wool, 50 x 106 inches, with a light jhaalar on two sides. From {low(rukhsar)}.</p></div></div>
      <div className="wrap"><div className="grid five">{rukhsar.map(p => <Card key={p.id} p={p} s={s} onAdd={onAdd} />)}</div></div>
    </section>}
    <div className="kinara" aria-hidden="true" />

    <section className="credits" aria-label="Delivery, payment and help"><Mark className="mark" /><p className="tag">Compliments follow you</p>
      <dl><dt>Delivery</dt><dd>All over Pakistan, {rs(t.deliveryFee)}{t.freeOver > 0 && <>. Free over {rs(t.freeOver)}</>}</dd><dt>Payment</dt><dd>Cash when your parcel arrives</dd><dt>Orders</dt><dd>Confirmed on WhatsApp, with a tracking number</dd><dt>Care</dt><dd><A to="/help#care">How to wash and store your shawl</A></dd><dt>Questions</dt><dd><a href={wa(t, 'Hello, I have a question about a shawl.')} target="_blank" rel="noreferrer">Message us on WhatsApp</a></dd></dl>
      <A to="/shop" className="btn cream">See all shawls</A></section>
  </main>
}
