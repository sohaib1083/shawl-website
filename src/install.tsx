import { useEffect, useState, useSyncExternalStore } from 'react'
import { useTitle, type Store } from './lib'
import { A } from './ui'

// The shop as an app on the phone or laptop. Chrome and Edge offer an install window, iPhone only has the Share menu.
type Ask = Event & { prompt: () => Promise<unknown>; userChoice: Promise<{ outcome: string }> }
let ask: Ask | null = null; const subs = new Set<() => void>(), tell = () => subs.forEach(f => f())
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e as Ask; tell() })
addEventListener('appinstalled', () => { ask = null; tell() })
export const inApp = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
const ua = navigator.userAgent, ios = /iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), android = /Android/.test(ua), inside = /Instagram|FBAN|FBAV|FB_IAB/.test(ua)

export function GetApp() {
  useTitle('Get the app')
  const can = useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => ask), [done, setDone] = useState(false)
  const install = async () => { const a = ask; if (!a) return; await a.prompt(); const r = await a.userChoice; ask = null; tell(); setDone(r.outcome === 'accepted') }
  const ways = [
    { on: ios, h: 'iPhone and iPad', steps: ['Open this page in Safari.', 'Tap Share. On newer iPhones it is under the three dots.', 'Tap Add to Home Screen, then Add.'], more: <>The app starts with an empty bag and order list. To see an order you already placed, open <A to="/orders">My orders</A> in the app and enter its number.</> },
    { on: android, h: 'Android', steps: ['Open this page in Chrome.', 'Tap the three dots at the top.', 'Tap Install app or Add to Home screen.'] },
    { on: !ios && !android, h: 'Laptop', steps: ['Open this page in Chrome or Edge.', 'Click the install icon at the right end of the address bar.', 'Click Install.'] },
  ].sort((a, b) => Number(b.on) - Number(a.on))
  return <main className="wrap page help"><h1>Zarqoon as an app</h1>
    <p>Put Zarqoon on your home screen. It opens full screen, tells you when your order moves, and still opens when the internet drops. It is free and does not need an app store.</p>
    {inApp ? <p className="notice">You are using the app now.</p> : done ? <p className="notice" role="status">Zarqoon is being added to this device.</p>
      : inside ? <p className="notice">You are inside another app, which cannot install Zarqoon. Tap the three dots at the top, then open this page in your browser.</p>
      : can && <button className="btn" onClick={install}>Install Zarqoon</button>}
    {!inApp && ways.map(w => <section key={w.h}><h2>{w.h}</h2><ol className="steps">{w.steps.map(x => <li key={x}>{x}</li>)}</ol>{w.more && <p className="mut">{w.more}</p>}</section>)}
  </main>
}

// Says so when the internet is gone, and gets the latest prices once it is back.
export function Offline({ s }: { s: Store }) {
  const on = useSyncExternalStore(f => { addEventListener('online', f); addEventListener('offline', f); return () => { removeEventListener('online', f); removeEventListener('offline', f) } }, () => navigator.onLine)
  useEffect(() => { const f = () => void s.reload(); addEventListener('online', f); return () => removeEventListener('online', f) }, [s.reload])
  return <div role="status">{!on && <p className="offline">No internet. You can look around, but prices and stock may have changed.</p>}</div>
}
