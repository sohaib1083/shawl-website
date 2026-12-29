import { useCallback, useEffect, useRef, useState } from 'react'
import { call, type Store } from './lib'
import { A, Icon } from './ui'

type Ref = { id: string; token: string }
type State = 'none' | 'ios' | 'blocked' | 'off' | 'on'
const SAYS: Record<string, string> = { new: 'is open again', confirmed: 'is confirmed', shipped: 'is on its way', delivered: 'was delivered', cancelled: 'is cancelled' }

export function pushState(): State {
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return ios ? 'ios' : 'none' // iPhone only offers this to sites on the Home Screen
  if (Notification.permission === 'denied') return 'blocked'
  try { return Notification.permission === 'granted' && localStorage.getItem('zq.alerts') === '1' ? 'on' : 'off' } catch { return 'off' }
}
const bytes = (k: string) => Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
async function subscription(key: string) {
  await navigator.serviceWorker.register('/sw.js'); const reg = await navigator.serviceWorker.ready, want = bytes(key)
  const had = await reg.pushManager.getSubscription(), k = had?.options.applicationServerKey
  if (had && k && String(new Uint8Array(k)) === String(want)) return had
  await had?.unsubscribe()
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: want })
}
// One call at a time: a page that is still signing this device up must not undo a "Turn off" tapped a moment later.
let queue: Promise<unknown> = Promise.resolve()
function tellServer(key: string, orders: Ref[], off = false, wanted = () => true) {
  const job = queue.then(async () => { if (!wanted()) return ''; const r = await call('push', { sub: (await subscription(key)).toJSON(), orders, off }); return r.ok ? '' : r.error })
  queue = job.catch(() => {}); return job
}

// The offer on the order pages. The browser asks for permission only after the customer taps.
export function Alerts({ s }: { s: Store }) {
  const [st, setSt] = useState<State>(pushState), [busy, setBusy] = useState(false), [err, setErr] = useState(''), key = s.settings.pushKey
  if (!key || st === 'none') return null
  const flip = async (on: boolean) => {
    setBusy(true); setErr('')
    try {
      if (on && await Notification.requestPermission() !== 'granted') { setSt(pushState()); return }
      const e = await tellServer(key, s.orders, !on); if (e) { setErr(e); return }
      localStorage.setItem('zq.alerts', on ? '1' : '0'); setSt(pushState())
    } catch { setErr('Your browser did not allow notifications. You can still follow your order here.') } finally { setBusy(false) }
  }
  return <div className="alerts"><Icon n="bell" />
    {st === 'ios' ? <p>On iPhone, tap Share, then Add to Home Screen. Open Zarqoon from there, find your order, and turn on notifications.</p>
      : st === 'blocked' ? <p>Notifications are blocked for this site. Allow them in your browser settings to hear about your order.</p>
      : st === 'on' ? <><p>This device will tell you when your order moves.</p><button className="link" disabled={busy} onClick={() => flip(false)}>Turn off</button></>
      : <><p>Get a notification on this device when your order moves.</p><button className="btn line" disabled={busy} onClick={() => flip(true)}>{busy ? 'One moment' : 'Notify me'}</button></>}
    {err && <p className="low" role="alert">{err}</p>}</div>
}

// While the shop is open: look for news about this device's orders, show a message, and keep a count on the My orders button.
export function Updates({ s }: { s: Store }) {
  const [list, setList] = useState<{ id: string; text: string }[]>([]), now = useRef(s); now.current = s
  const check = useCallback(async () => {
    const { orders, seen, note } = now.current, live = orders.filter(o => !/^(delivered|cancelled)/.test(seen[o.id] ?? ''))
    if (document.hidden || !live.length) return
    const r = await call<{ id: string; status: string; courier: string; tracking: string }[]>('updates', { orders: live }); if (!r.ok) return
    const fresh = note(r.d); if (!fresh.length) return
    setList(l => [...fresh.map(f => ({ id: f.id, text: f.moved ? SAYS[f.status] ?? 'was updated' : 'has a tracking number' })), ...l.filter(x => !fresh.some(f => f.id === x.id))].slice(0, 3))
    dispatchEvent(new Event('zq-update'))
  }, [])
  useEffect(() => {
    void check(); const t = setInterval(check, 45000), msg = (e: MessageEvent) => { if (e.data?.type === 'order') void check() }
    document.addEventListener('visibilitychange', check); navigator.serviceWorker?.addEventListener('message', msg)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', check); navigator.serviceWorker?.removeEventListener('message', msg) }
  }, [check])
  // Alerts are on: every order on this device is included, new ones too.
  const ids = s.orders.map(o => o.id).join(), key = s.settings.pushKey
  useEffect(() => { if (key && ids && pushState() === 'on') tellServer(key, now.current.orders, false, () => pushState() === 'on').catch(() => {}) }, [ids, key])
  useEffect(() => { if (!list.length) return; const t = setTimeout(() => setList([]), 15000); return () => clearTimeout(t) }, [list])
  const drop = (id: string) => setList(l => l.filter(x => x.id !== id))
  return <div className="toasts" role="status" aria-live="polite">{list.map(x => <div className="toast" key={x.id + x.text}><Icon n="bell" /><p>Order {x.id} <b>{x.text}</b></p><A to={'/order/' + x.id} onClick={() => drop(x.id)}>View</A><button className="iconbtn" aria-label="Close message" onClick={() => drop(x.id)}><Icon n="x" /></button></div>)}</div>
}
