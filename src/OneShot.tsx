import { useEffect, useRef, useState } from 'react'
import { rs, type Shawl } from './lib'
import { A } from './ui'

// Room colours sampled from each photo, so the wall and floor carry on past the edge of the picture.
const ROOMS: Record<string, { l: string; r: string; f: string; y: number; ink?: 1 }> = {
  'shahi-white': { l: '#45040b', r: '#4d040d', f: '#b28f8b', y: 85.9 }, 'shahi-grey': { l: '#111624', r: '#111725', f: '#b1948e', y: 86 }, 'shahi-rust': { l: '#907663', r: '#9b806b', f: '#c3a79a', y: 88.2, ink: 1 },
  'shahi-brown': { l: '#282a1f', r: '#272a20', f: '#b4988c', y: 86.8 }, 'shahi-black': { l: '#b89d82', r: '#d0b69d', f: '#e7d9d0', y: 87.5, ink: 1 }, 'shahi-beige': { l: '#2b2818', r: '#2b2a18', f: '#b79d8e', y: 86 }, 'shahi-olive': { l: '#9f856b', r: '#b0967c', f: '#c1a796', y: 88, ink: 1 } }

// He stands still. The shawl and the room change through the logo's diamond as you scroll.
export function OneShot({ list, onAdd }: { list: Shawl[]; onAdd: (id: string) => void }) {
  const shots = list.filter(p => ROOMS[p.id] && p.photos[0] === `/shawls/${p.id}.jpg`), n = shots.length
  const box = useRef<HTMLElement>(null), [cur, setCur] = useState(0)
  useEffect(() => {
    const el = box.current; if (!el) return
    const stage = el.firstElementChild as HTMLElement, layers = [...el.querySelectorAll<HTMLElement>('.shot')]; let raf = 0, seen = false, old = -1
    const draw = () => {
      raf = 0; const r = el.getBoundingClientRect(), p = Math.max(0, Math.min(n - 1, (innerHeight - stage.offsetHeight - r.top) / ((r.height - stage.offsetHeight) / (n - 1 + .4))))
      if (p === old) return; old = p
      const i = Math.min(n - 1, Math.floor(p)), f = Math.max(0, Math.min(1, (p - i - .38) / .62)), k = f * f * (3 - 2 * f)
      layers.forEach((l, j) => {
        const show = j === i || (j === i + 1 && k > 0); l.style.visibility = show ? 'visible' : 'hidden'
        l.style.clipPath = j === i + 1 && k > 0 && k < 1 ? `polygon(var(--cx) calc(var(--cy) - ${k} * var(--r)), calc(var(--cx) + ${k} * var(--r)) var(--cy), var(--cx) calc(var(--cy) + ${k} * var(--r)), calc(var(--cx) - ${k} * var(--r)) var(--cy))` : ''
        if (show) l.style.setProperty('--push', String(1 + .045 * p / (n - 1)))
      })
      setCur(k > .5 ? i + 1 : i)
    }
    const ask = () => { if (seen && !raf) raf = requestAnimationFrame(draw) }
    const io = new IntersectionObserver(e => { seen = e[0]!.isIntersecting; ask() }); io.observe(el)
    addEventListener('scroll', ask, { passive: true }); addEventListener('resize', () => { old = -1; ask() }); draw()
    return () => { io.disconnect(); removeEventListener('scroll', ask); cancelAnimationFrame(raf) }
  }, [n])
  if (!n) return null
  const jump = (j: number) => { const el = box.current!, st = (el.firstElementChild as HTMLElement).offsetHeight, h = el.offsetHeight - st; scrollTo({ top: el.getBoundingClientRect().top + scrollY - innerHeight + st + h * (j / (n - 1 + .4)) + 2, behavior: 'smooth' }) }
  return <section ref={box} className="oneshot" id="shahi" style={{ height: `${n * 62 + 60}vh` }} aria-label="Shahi, seven colours">
    <div className="stage">{shots.map((p, j) => { const m = ROOMS[p.id]!
      return <div key={p.id} className={'shot' + (m.ink ? ' ink' : '')} style={{ visibility: j ? 'hidden' : 'visible', '--l': m.l, '--w': m.r, '--f': m.f, '--y': m.y + '%' } as React.CSSProperties}>
        <span className="ur" lang="ur" aria-hidden="true">شاہی</span>
        <img src={p.photos[0]} alt={p.name} width={1200} height={1200} loading={j < 2 ? 'eager' : 'lazy'} decoding="async" />
        <div className="say"><p>Zarqoon e Shahi</p><h2>{p.colour}</h2><p>{p.fabric}, {p.size}. {rs(p.price)}</p>
          <div className="btns"><button className="btn" disabled={p.stock === 0} onClick={() => onAdd(p.id)}>{p.stock === 0 ? 'Sold out' : 'Add to bag'}</button><A to={'/product/' + p.id} className="btn line">See it closely</A></div></div>
      </div> })}
      <nav className={'dots' + (ROOMS[shots[cur]?.id ?? '']?.ink ? ' ink' : '')} aria-label="Shahi colours">{shots.map((p, j) => <button key={p.id} style={{ '--c': p.swatch } as React.CSSProperties} aria-label={p.colour} aria-current={j === cur} onClick={() => jump(j)} />)}</nav>
    </div></section>
}
