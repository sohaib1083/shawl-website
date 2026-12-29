import { useEffect, useRef, useState } from 'react'
import { go, rs, type Shawl, type Store } from './lib'

export function A({ to, ...p }: { to: string } & React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a href={to} {...p} onClick={e => { p.onClick?.(e); if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(to) }} />
}
const PATHS: Record<string, string> = {
  heart: 'M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.400 12 20 12 20Z', bag: 'M5 8h14l-1 12H6L5 8Zm4 0V6.500a3 3 0 0 1 6 0V8', x: 'M6 6l12 12M18 6 6 18',
  bell: 'M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15L6 16.500ZM10 20.500a2 2 0 0 0 4 0',
  search: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13Zm5-1.500L20 20', box: 'M4 8l8-4 8 4v8l-8 4-8-4V8Zm0 0 8 4 8-4M12 12v8', check: 'M5 12.500l4.500 4.500L19 7.500', chat: 'M4 20l1.300-4A8 8 0 1 1 8.500 19L4 20Z', menu: 'M4 8h16M4 16h16' }
export const Icon = ({ n, fill }: { n: string; fill?: boolean }) => <svg className="icon" viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[n]} /></svg>

export function Pic({ p, i = 0, eager, className }: { p: Shawl; i?: number; eager?: boolean; className?: string }) {
  const [bad, setBad] = useState(false); const src = p.photos[i]
  useEffect(() => { if (!bad) return; const f = () => setBad(false); addEventListener('online', f); return () => removeEventListener('online', f) }, [bad]) // try again once the internet is back
  if (!src || bad) return <span className={'pic nopic ' + (className ?? '')}>{src && !navigator.onLine ? 'This photo needs internet' : 'Photo coming soon'}</span>
  return <img className={'pic ' + (className ?? '')} src={src} alt={p.name} width={1024} height={1280} loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setBad(true)} />
}
export const Stars = ({ v }: { v: number }) => <span className="stars" role="img" aria-label={`${v} out of 5 stars`}><i style={{ width: v * 20 + '%' }}>★★★★★</i>★★★★★</span>
export const Price = ({ p }: { p: Shawl }) => <span className="price">{rs(p.price)}{!!p.was && p.was > p.price && <s>{rs(p.was)}</s>}</span>

export function Card({ p, s, onAdd }: { p: Shawl; s: Store; onAdd: (id: string) => void }) {
  const out = p.stock === 0, saved = s.saved.includes(p.id)
  return <article className="card">
    <A to={'/product/' + p.id} className="cardpic" onClick={e => { (e.currentTarget.firstElementChild as HTMLElement).style.setProperty('view-transition-name', 'shot') }}><Pic p={p} />{out ? <span className="flag">Sold out</span> : !!p.was && p.was > p.price ? <span className="flag sale">Sale</span> : null}</A>
    <button className={'heart' + (saved ? ' on' : '')} aria-pressed={saved} aria-label={(saved ? 'Remove from saved: ' : 'Save: ') + p.name} onClick={() => s.toggleSaved(p.id)}><Icon n="heart" fill={saved} /></button>
    <h3><A to={'/product/' + p.id}>{p.name.replace('Zarqoon e ', '')}</A></h3>
    <p className="mut">{p.swatch && <i className="dia" style={{ background: p.swatch }} />}{p.fabric}{p.rating && <> · <Stars v={p.rating.avg} /></>}</p>
    <div className="cardrow"><Price p={p} /><button className="link" disabled={out} onClick={() => onAdd(p.id)} aria-label={`Add ${p.name} to bag`}>{out ? 'Sold out' : 'Add to bag'}</button></div>
    {!out && p.stock !== undefined && p.stock <= 3 && <p className="low">Only {p.stock} left</p>}
  </article>
}

export function Qty({ v, set, max, label }: { v: number; set: (n: number) => void; max: number; label: string }) {
  return <div className="qty" role="group" aria-label={'Quantity of ' + label}><button type="button" onClick={() => set(v - 1)} aria-label="One less">−</button><span aria-live="polite">{v}</span><button type="button" disabled={v >= max} onClick={() => set(v + 1)} aria-label="One more">+</button></div>
}

// Native dialog: the browser keeps focus inside and closes it on Escape.
export function Drawer({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close() }, [open])
  return <dialog ref={ref} className="drawer" aria-label={title} onClose={onClose} onClick={e => { if (e.target === ref.current) onClose() }}>
    {open && <div className="drawerin"><header><h2>{title}</h2><button className="iconbtn" onClick={onClose} aria-label="Close"><Icon n="x" /></button></header>{children}</div>}
  </dialog>
}
