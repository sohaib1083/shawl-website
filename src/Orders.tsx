import { useCallback, useEffect, useRef, useState } from 'react'
import { call, day, go, rs, useStored, useTitle, wa, type Order, type Settings, type Store } from './lib'
import { A, Pic, Qty } from './ui'
import { Ride } from './Scenes'
import { Alerts } from './alerts'

const CITIES = ['Karachi', 'Lahore', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar', 'Quetta', 'Hyderabad', 'Sialkot', 'Gujranwala', 'Sukkur', 'Bahawalpur', 'Abbottabad', 'Sargodha', 'Mardan', 'Muzaffarabad', 'Gilgit']
const LABEL: Record<string, string> = { new: 'Order received', confirmed: 'Confirmed', shipped: 'On its way', delivered: 'Delivered', cancelled: 'Cancelled' }
const linkOf = (o: Order) => `${location.origin}/order/${o.id}?t=${o.token}`
const orderText = (o: Order) => `Hello, I placed order ${o.id}.\n\n${o.items.map(i => `${i.qty} x ${i.name} (${rs(i.price * i.qty)})`).join('\n')}\n\nTotal: ${rs(o.total)}\nPayment: ${o.pay === 'card' ? 'Card, please send the payment link' : 'Cash on delivery'}\nCity: ${o.city}\n\nOrder page: ${linkOf(o)}`

function Sums({ subtotal, discount, code, delivery, total }: { subtotal: number; discount: number; code?: string; delivery: number; total: number }) {
  return <dl className="sums"><dt>Subtotal</dt><dd>{rs(subtotal)}</dd>{discount > 0 && <><dt>Code {code}</dt><dd>−{rs(discount)}</dd></>}<dt>Delivery</dt><dd>{delivery ? rs(delivery) : 'Free'}</dd><dt className="t">Total</dt><dd className="t">{rs(total)}</dd></dl>
}

export function Bag({ s, close }: { s: Store; close: () => void }) {
  if (!s.items.length) return <div className="empty"><p>Your bag is empty.</p><button className="btn" onClick={() => { close(); go('/shop') }}>Browse shawls</button></div>
  const { freeOver } = s.settings, left = freeOver - s.subtotal
  return <><div className="baglist">
    {freeOver > 0 && <div className="free"><p>{left > 0 ? <>Add {rs(left)} more for free delivery</> : 'You have free delivery'}</p><span><i style={{ transform: `scaleX(${Math.min(1, s.subtotal / freeOver)})` }} /></span></div>}
    {s.items.map(({ p, qty }) => <div className="bagline" key={p.id}><A to={'/product/' + p.id} onClick={close}><Pic p={p} /></A>
      <div><b>{p.name}</b><span className="mut">{rs(p.price)}</span>{p.stock === 0 ? <span className="low">Sold out. Please remove it.</span> : p.stock !== undefined && qty > p.stock ? <span className="low">Only {p.stock} left</span> : null}<div className="bagacts"><Qty v={qty} set={v => s.setQty(p.id, v)} max={s.max(p.id)} label={p.name} /><button className="link" onClick={() => s.setQty(p.id, 0)}>Remove</button></div></div><b>{rs(p.price * qty)}</b></div>)}
  </div><footer><dl className="sums"><dt className="t">Subtotal</dt><dd className="t">{rs(s.subtotal)}</dd></dl><button className="btn wide" onClick={() => { close(); go('/checkout') }}>Checkout</button><button className="link" onClick={close}>Keep shopping</button></footer></>
}

type Form = { name: string; phone: string; email: string; city: string; address: string }
const BLANK: Form = { name: '', phone: '', email: '', city: '', address: '' }
export function Checkout({ s }: { s: Store }) {
  useTitle('Checkout')
  const [mem, setMem] = useStored<Form>('zq.me', BLANK)
  const [f, setF] = useState<Form>({ ...BLANK, ...mem }), [note, setNote] = useState(''), [pay, setPay] = useState('cod'), [remember, setRemember] = useState(true), [website, setWebsite] = useState('')
  const [code, setCode] = useState(''), [cp, setCp] = useState<{ code: string; kind: string; value: number; min: number } | null>(null), [cpErr, setCpErr] = useState('')
  const [err, setErr] = useState<{ m: string; field?: string; offline?: boolean } | null>(null), [busy, setBusy] = useState(false)
  const idem = useRef(''); if (!idem.current) idem.current = crypto.randomUUID()
  const off = cp && s.subtotal >= cp.min ? Math.min(s.subtotal, cp.kind === 'percent' ? Math.round(s.subtotal * cp.value / 100) : cp.value) : 0
  const delivery = s.delivery(s.subtotal - off), total = s.subtotal - off + delivery
  const up = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setF({ ...f, [k]: e.target.value }); if (err?.field === k) setErr(null) }
  const bad = (k: string) => err?.field === k ? { 'aria-invalid': true as const, 'aria-describedby': 'err' } : {}

  async function apply() { setCpErr(''); const r = await call<{ code: string; kind: string; value: number; min: number }>('coupon', { code, subtotal: s.subtotal }); if (r.ok) setCp(r.d); else { setCp(null); setCpErr(r.error) } }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(null)
    const fail = (m: string, field: string) => { setErr({ m, field }); document.getElementById('f-' + field)?.focus() }
    if (f.name.trim().length < 2) return fail('Please enter your name.', 'name')
    if (!/^923\d{9}$/.test(f.phone.replace(/\D/g, '').replace(/^00/, '').replace(/^0/, '92'))) return fail('Enter a valid Pakistan mobile number, like 0300 1234567.', 'phone')
    if (f.email.trim() && !/^\S+@\S+\.[a-z]{2,}$/i.test(f.email.trim())) return fail('Please check your email address, or leave it empty.', 'email')
    if (!f.city.trim()) return fail('Please enter your city.', 'city')
    if (f.address.trim().length < 10) return fail('Please write your full delivery address.', 'address')
    setBusy(true)
    const data = { ...f, note, pay, website, coupon: off ? cp!.code : '', idem: idem.current, items: s.items.map(i => ({ id: i.p.id, qty: i.qty })) }
    let r = await call<Order>('orders', data)
    if (!r.ok && r.offline) { await new Promise(x => setTimeout(x, 1500)); r = await call<Order>('orders', data) } // same key, so it cannot order twice
    setBusy(false)
    if (!r.ok) { setErr({ m: r.error, field: r.field, offline: r.offline }); if (r.changed) void s.reload(); if (r.field) document.getElementById('f-' + r.field)?.focus(); return }
    setMem(() => remember ? f : BLANK); s.keepOrder(r.d); s.clear(); void s.reload(); go(`/order/${r.d.id}?new=1`)
  }
  if (!s.items.length) return <main className="wrap page empty"><h1>Checkout</h1><p>Your bag is empty.</p><A className="btn" to="/shop">Browse shawls</A></main>
  return <main className="wrap page"><h1>Checkout</h1>
    <form className="checkout" onSubmit={submit} noValidate>
      <div>
        <h2>Where should we send it?</h2>
        <input className="hp" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={e => setWebsite(e.target.value)} />
        <label>Full name<input id="f-name" autoComplete="name" value={f.name} onChange={up('name')} {...bad('name')} /></label>
        <div className="two"><label>Mobile number<input id="f-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0300 1234567" value={f.phone} onChange={up('phone')} {...bad('phone')} /></label>
          <label>City<input id="f-city" list="cities" autoComplete="address-level2" value={f.city} onChange={up('city')} {...bad('city')} /></label></div>
        {s.settings.email && <label>Email (optional)<input id="f-email" type="email" inputMode="email" autoComplete="email" placeholder="For your receipt and order updates" value={f.email} onChange={up('email')} {...bad('email')} /></label>}
        <datalist id="cities">{CITIES.map(c => <option key={c} value={c} />)}</datalist>
        <label>Full address<textarea id="f-address" rows={3} autoComplete="street-address" placeholder="House, street, area, nearest landmark" value={f.address} onChange={up('address')} {...bad('address')} /></label>
        <label>Note for us (optional)<input value={note} onChange={e => setNote(e.target.value)} maxLength={200} placeholder="Gift message, best time to call" /></label>
        <label className="tick"><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} /> Remember my details on this device</label>
        <fieldset><legend>How will you pay?</legend>
          <label className="opt"><input type="radio" name="pay" checked={pay === 'cod'} onChange={() => setPay('cod')} /><span><b>Cash on delivery</b>Pay the rider when it arrives.</span></label>
          {s.settings.card && <label className="opt"><input type="radio" name="pay" checked={pay === 'card'} onChange={() => setPay('card')} /><span><b>Card</b>We send you a payment link on WhatsApp.</span></label>}</fieldset>
      </div>
      <aside><h2>Your order</h2>
        {s.items.map(({ p, qty }) => <div className="sumline" key={p.id}><Pic p={p} /><span>{p.name}<small className="mut">Qty {qty}</small></span><span>{rs(p.price * qty)}</span></div>)}
        <div className="code"><label>Discount code<input id="f-coupon" value={code} autoCapitalize="characters" onChange={e => setCode(e.target.value.toUpperCase())} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void apply() } }} /></label><button type="button" className="btn line" disabled={!code.trim()} onClick={apply}>Apply</button></div>
        {cpErr && <p className="low" role="alert">{cpErr}</p>}{off > 0 && <p className="good" role="status">Code {cp!.code} applied. <button type="button" className="link" onClick={() => { setCp(null); setCode('') }}>Remove</button></p>}{cp && !off && <p className="low">Code {cp.code} needs an order of {rs(cp.min)} or more.</p>}
        <Sums subtotal={s.subtotal} discount={off} code={cp?.code} delivery={delivery} total={total} />
        {err && <p className="err" id="err" role="alert">{err.m}{err.offline && <> Your order is not saved yet. <a href={wa(s.settings, `Hello, I would like to order:\n${s.items.map(i => `${i.qty} x ${i.p.name}`).join('\n')}\n\nName: ${f.name}\nPhone: ${f.phone}\nCity: ${f.city}\nAddress: ${f.address}`)} target="_blank" rel="noreferrer">Send it on WhatsApp instead</a></>}</p>}
        {s.settings.paused ? <p className="err">We are not taking orders right now. Please try again later.</p> : <button className="btn wide" disabled={busy}>{busy ? 'Placing your order' : `Place order, ${rs(total)}`}</button>}
        <p className="mut small">By ordering you agree to our <A to="/help#returns">exchange policy</A> and <A to="/help#privacy">privacy notes</A>.</p>
      </aside>
    </form></main>
}

function Timeline({ o }: { o: Order }) {
  const at = (x: string) => [...o.events].reverse().find(e => e.status === x)?.at
  if (o.status === 'cancelled') return <ol className="line"><li className="done"><b>{LABEL.new}</b><span>{day(o.created)}</span></li><li className="done off"><b>{LABEL.cancelled}</b><span>{at('cancelled') ? day(at('cancelled')!) : ''}</span></li></ol>
  const steps = ['new', 'confirmed', 'shipped', 'delivered'], now = steps.indexOf(o.status)
  return <ol className="line">{steps.map((x, i) => <li key={x} className={i <= now ? 'done' : ''} aria-current={i === now ? 'step' : undefined}><b>{LABEL[x]}</b><span>{i <= now && at(x) ? day(at(x)!) : ''}</span></li>)}</ol>
}

function Review({ o, id, name, done }: { o: Order; id: string; name: string; done: (o: Order) => void }) {
  const [r, setR] = useState(0), [t, setT] = useState(''), [e, setE] = useState('')
  if (o.reviewed.includes(id)) return <p className="good">Thank you. We publish reviews after a quick check.</p>
  return <form className="review" onSubmit={async ev => { ev.preventDefault(); const x = await call<Order>('track', { id: o.id, token: o.token, action: 'review', product: id, rating: r, text: t }); if (x.ok) done(x.d); else setE(x.error) }}>
    <fieldset><legend>Rate {name}</legend><div className="rate">{[1, 2, 3, 4, 5].map(n => <label key={n} className={n <= r ? 'on' : ''}><input type="radio" name={'r' + id} checked={r === n} onChange={() => setR(n)} aria-label={`${n} stars`} />★</label>)}</div></fieldset>
    <textarea rows={2} aria-label={'Your review of ' + name} placeholder="How is the feel, the colour, the warmth?" value={t} onChange={ev => setT(ev.target.value)} maxLength={600} />{e && <p className="low">{e}</p>}<button className="btn line" disabled={!r}>Send review</button></form>
}

export function OrderPage({ s, id, q }: { s: Store; id: string; q: URLSearchParams }) {
  useTitle('Order ' + id)
  const token = q.get('t') || s.orders.find(o => o.id === id)?.token || '', fresh = q.get('new') === '1'
  const [o, setO] = useState<Order | null>(null), [err, setErr] = useState(''), [ask, setAsk] = useState(false), [msg, setMsg] = useState('')
  const load = useCallback(async () => { if (!token) return; const r = await call<Order>('track', { id, token }); if (r.ok) { setO(r.d); setErr(''); s.keepOrder(r.d); s.sawOrder(r.d) } else setErr(r.error) }, [id, token])
  useEffect(() => { void load(); const f = () => { if (!document.hidden) void load() }; document.addEventListener('visibilitychange', f); addEventListener('zq-update', f); return () => { document.removeEventListener('visibilitychange', f); removeEventListener('zq-update', f) } }, [load])
  if (!token) return <Orders s={s} start={id} />
  if (!o) return <main className="wrap page">{err ? <div className="empty"><h1>Order {id}</h1><p>{err}</p><A className="btn" to="/orders">Find my order</A></div> : <p className="mut" role="status">Loading your order</p>}</main>
  const again = () => { let n = 0; o.items.forEach(i => { const p = s.products.find(x => x.id === i.id); if (p && p.stock !== 0) { s.add(i.id, i.qty); n++ } }); if (n) go('/checkout'); else setMsg('These shawls are sold out right now.') }
  return <main className="wrap page orderpage">
    <h1>{fresh && o.status === 'new' ? `Thank you, ${o.name.split(' ')[0]}` : `Order ${o.id}`}</h1>
    {fresh && o.status === 'new' && <div className="notice"><p>Your order <b>{o.id}</b> is saved. Send it to us on WhatsApp so we can confirm it faster.</p><a className="btn" href={wa(s.settings, orderText(o))} target="_blank" rel="noreferrer">Confirm on WhatsApp</a></div>}
    {o.status === 'shipped' && <div className="scene live"><Ride /></div>}
    <Timeline o={o} />
    {!['delivered', 'cancelled'].includes(o.status) && <Alerts s={s} />}
    {(o.courier || o.tracking) && <p className="notice">Sent with <b>{o.courier || 'our courier'}</b>{o.tracking && <>, tracking number <b>{o.tracking}</b></>}</p>}
    <div className="checkout"><div><h2>Items</h2>{o.items.map(i => { const p = s.products.find(x => x.id === i.id); return <div key={i.id}><div className="sumline">{p ? <A to={'/product/' + i.id}><Pic p={p} /></A> : <span className="pic nopic" />}<span>{i.name}<small className="mut">Qty {i.qty}</small></span><span>{rs(i.price * i.qty)}</span></div>{o.status === 'delivered' && <Review o={o} id={i.id} name={i.name} done={setO} />}</div> })}
      <Sums subtotal={o.subtotal} discount={o.discount} code={o.coupon} delivery={o.delivery} total={o.total} /></div>
      <aside><h2>Details</h2><dl className="facts"><dt>Order</dt><dd>{o.id}</dd><dt>Placed</dt><dd>{day(o.created)}</dd><dt>Payment</dt><dd>{o.pay === 'card' ? 'Card' : 'Cash on delivery'}{o.paid ? ', paid' : ''}</dd><dt>Deliver to</dt><dd>{o.name}<br />{o.address}<br />{o.city}<br />+{o.phone}{o.email && <><br />{o.email}</>}</dd>{o.note && <><dt>Note</dt><dd>{o.note}</dd></>}</dl>
        <div className="stack"><a className="btn line" href={wa(s.settings, `Hello, a question about my order ${o.id}: ${linkOf(o)}`)} target="_blank" rel="noreferrer">Message us</a><button className="btn line" onClick={again}>Buy again</button>
          {o.status === 'new' && (ask ? <div className="notice"><p>Cancel this order?</p><button className="btn" onClick={async () => { const r = await call<Order>('track', { id: o.id, token: o.token, action: 'cancel' }); setAsk(false); if (r.ok) { setO(r.d); s.sawOrder(r.d); void s.reload() } else { setMsg(r.error); void load() } }}>Yes, cancel it</button> <button className="link" onClick={() => setAsk(false)}>Keep it</button></div> : <button className="link" onClick={() => setAsk(true)}>Cancel order</button>)}
          {msg && <p className="low" role="alert">{msg}</p>}</div></aside></div>
    <p><A className="link" to="/orders">See all my orders</A></p>
  </main>
}

export function Orders({ s, start = '' }: { s: Store; start?: string }) {
  useTitle('My orders')
  const [list, setList] = useState<Order[] | null>(null), [id, setId] = useState(start), [ph, setPh] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [cut, setCut] = useState(false)
  useEffect(() => { let on = true; void Promise.all(s.orders.map(o => call<Order>('track', o))).then(r => { if (!on) return; setCut(r.some(x => !x.ok && x.offline)); setList(r.flatMap(x => x.ok ? [x.d] : [])) }); return () => { on = false } }, [])
  return <main className="wrap page"><h1>My orders</h1>
    {list === null && s.orders.length > 0 && <p className="mut" role="status">Loading your orders</p>}
    {list && list.length > 0 && <ul className="orderlist">{list.sort((a, b) => b.created - a.created).map(o => <li key={o.id}><A to={'/order/' + o.id}><span><b>{o.id}</b><small className="mut">{day(o.created)}</small>{s.news.includes(o.id) && <small className="upd">New update</small>}</span><span className="names">{o.items.map(i => i.name).join(', ')}</span><span className={'st ' + o.status}>{LABEL[o.status]}</span><b>{rs(o.total)}</b></A></li>)}</ul>}
    {cut && <p className="notice">No connection. Your orders are safe, and show up here once you are online.</p>}
    {!cut && (!s.orders.length || (list && !list.length)) && <p className="mut">Orders you place on this device show up here on their own.</p>}
    {list && list.some(o => !['delivered', 'cancelled'].includes(o.status)) && <Alerts s={s} />}
    <form className="find" onSubmit={async e => { e.preventDefault(); setErr(''); setBusy(true); const r = await call<Order>('track', { id, phone: ph }); setBusy(false); if (r.ok) { s.keepOrder(r.d); go('/order/' + r.d.id) } else setErr(r.error) }}>
      <h2>Find an order</h2><p className="mut">Ordered on another phone or computer? Enter the order number and the mobile number you used.</p>
      <div className="two"><label>Order number<input value={id} onChange={e => setId(e.target.value.toUpperCase())} placeholder="ZQ-XXXXXX" required /></label><label>Mobile number<input type="tel" inputMode="tel" value={ph} onChange={e => setPh(e.target.value)} placeholder="0300 1234567" required /></label></div>
      {err && <p className="err" role="alert">{err}</p>}<button className="btn" disabled={busy}>{busy ? 'Looking' : 'Find my order'}</button></form>
  </main>
}

export function Help({ s }: { s: { settings: Settings } }) {
  useTitle('Help'); const t = s.settings
  useEffect(() => { const h = location.hash.slice(1); if (h) { document.getElementById(h)?.scrollIntoView() } }, [])
  return <main className="wrap page help"><h1>Help</h1>
    <section id="delivery"><h2>Delivery</h2><p>We deliver anywhere in Pakistan. Your parcel is booked with a courier once your order is confirmed. Delivery is {rs(t.deliveryFee)}{t.freeOver > 0 && `, and free on orders over ${rs(t.freeOver)}`}.</p></section>
    <section id="track"><h2>Following your order</h2><p>Open <A to="/orders">My orders</A>. Orders placed on the same device are already there. On another device, enter your order number and mobile number. You can cancel until we confirm the order.</p><p>Turn on notifications on your order page, and this phone or computer tells you when the parcel is confirmed, sent and delivered.{t.email && ' If you leave your email at checkout, we email you at each step too.'}</p></section>
    <section id="app"><h2>The app</h2><p>You can keep Zarqoon on your home screen like any other app. <A to="/app">See how</A>.</p></section>
    <section id="payment"><h2>Payment</h2><p>Pay cash to the rider.{t.card && ' If you choose card, we send you a payment link on WhatsApp.'} We never ask for your card number or PIN on WhatsApp or by phone.</p></section>
    <section id="returns"><h2>Exchange and returns</h2><p>If your shawl arrives damaged, or is not what you ordered, message us on WhatsApp within 3 days with a photo. We will exchange it or refund you. The shawl must be unworn, with its packing. Custom made shawls cannot be returned unless they are faulty.</p></section>
    <section id="care"><h2>Caring for your shawl</h2><p>Dry clean silk blend, pashmina and embroidered pieces. Wool shawls can be hand washed in cold water with a mild wool wash, pressed gently in a towel and dried flat in the shade.</p><p>In summer, fold it loosely in its cloth pouch with a few cedar balls or neem leaves, away from damp and direct sun.</p></section>
    <section id="privacy"><h2>Privacy</h2><p>We keep your name, mobile number and address only to deliver your order and help you with it. We share them only with the courier. If you give us your email, or turn on notifications, we use them only for your orders. Your bag, saved shawls and order list are kept on your own device, with a copy of the shop's pages and photos so it opens without internet. You can turn notifications off on your order page. There is no advertising or tracking code on this site.</p></section>
    <section id="contact"><h2>Contact</h2><p>WhatsApp or call <a href={'tel:+' + t.whatsapp}>+{t.whatsapp}</a>. Email <a href="mailto:zarqoon.info@gmail.com">zarqoon.info@gmail.com</a>. Instagram <a href="https://instagram.com/zarqoonofficial.pk" target="_blank" rel="noreferrer">@zarqoonofficial.pk</a>.</p><a className="btn" href={wa(t, 'Hello, I need help.')} target="_blank" rel="noreferrer">Message us on WhatsApp</a></section>
  </main>
}
