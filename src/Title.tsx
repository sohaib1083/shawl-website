import { useEffect, useRef, useState } from 'react'
import { cloth } from './Cloth'
import { STROKES, WORDMARK } from './logo'

export const Mark = ({ className }: { className?: string }) => <svg className={className} viewBox="42 71 1690 761" fill="currentColor" fillRule="evenodd" role="img" aria-label="Zarqoon">{STROKES.map(([d], i) => <path key={i} d={d} />)}<path d={WORDMARK} /></svg>

export const playTitle = () => { try { return !sessionStorage.getItem('zq.title') && scrollY < 40 && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.documentElement.classList.contains('nogl') } catch { return false } }

// Opening shot: the name is written on the shawl, then the shawl is pulled away. Any click, key or scroll skips it.
export function Title({ done }: { done: () => void }) {
  const svg = useRef<SVGSVGElement>(null), [go, setGo] = useState(false)
  useEffect(() => {
    try { sessionStorage.setItem('zq.title', '1') } catch { /* private mode */ }
    let over = false, t2 = 0
    const leave = () => {
      if (over) return; over = true; setGo(true); cloth.to = 0
      const a = svg.current!.getBoundingClientRect(), b = document.querySelector('.head .logo')?.getBoundingClientRect()
      if (b?.width) svg.current!.animate([{ transform: 'none', color: '#f4efe9' }, { transform: `translate(${b.left - a.left}px,${b.top - a.top}px) scale(${b.width / a.width})`, color: '#8d1130' }], { duration: 1250, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' })
      t2 = window.setTimeout(done, 1250)
    }
    const t = window.setTimeout(leave, 2900), ev = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const
    ev.forEach(e => addEventListener(e, leave, { passive: true }))
    return () => { clearTimeout(t); clearTimeout(t2); ev.forEach(e => removeEventListener(e, leave)) }
  }, [])
  let at = .35
  return <div className={'title' + (go ? ' go' : '')}><svg ref={svg} viewBox="42 71 1690 761" fill="currentColor" fillRule="evenodd" role="img" aria-label="Zarqoon">
    {STROKES.map(([d, pen], i) => { const len = pen ? (i === 6 ? .62 : .42) : .14, start = at; at += len * .82
      return pen ? <g key={i}><mask id={'pen' + i} maskUnits="userSpaceOnUse" x="0" y="0" width="1774" height="887"><path className="pen" d={pen} pathLength={1} style={{ animationDelay: start + 's', animationDuration: len + 's' }} /></mask><path d={d} mask={`url(#pen${i})`} /></g>
        : <path key={i} className="dot" d={d} style={{ animationDelay: start + 's' }} /> })}
    <path className="word" d={WORDMARK} style={{ animationDelay: at - .1 + 's' }} /></svg></div>
}
