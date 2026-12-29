'use strict'
// All customer text is put in with textContent, never as HTML.
const $ = s => document.querySelector(s)
const E = (t, p = {}, ...kids) => { const e = document.createElement(t); for (const [k, v] of Object.entries(p)) k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v); e.append(...kids.flat().filter(k => k != null && k !== false)); return e }
const rs = n => 'Rs ' + Number(n).toLocaleString('en-US')
const when = t => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
let T = sessionStorage.getItem('zt') || '', tab = 'Orders', timer, known = null, fresh = 0, filter = 'open', find = ''

async function api(path, method = 'GET', data) {
  const raw = data instanceof Blob
  const r = await fetch('/api/admin/' + path, { method, headers: { authorization: 'Bearer ' + T, ...(raw ? {} : { 'content-type': 'application/json' }) }, body: raw ? data : data && JSON.stringify(data) })
  const d = await r.json().catch(() => ({ error: 'The server did not answer. Try again.' }))
  if (r.status === 401) { signOut(); throw new Error('Please sign in again.') }
  if (!r.ok) throw new Error(d.error || 'Something went wrong.')
  return d
}
function signOut() { T = ''; $('#toasts').replaceChildren(); sessionStorage.removeItem('zt'); $('#app').hidden = true; $('#login').hidden = false; clearInterval(timer); known = null }
$('#out').onclick = signOut
$('#login').onsubmit = async e => {
  e.preventDefault(); $('#le').textContent = ''
  const r = await fetch('/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: $('#pw').value }) }).catch(() => null)
  const d = r ? await r.json().catch(() => ({})) : {}
  if (!r || !r.ok) { $('#le').textContent = d.error || 'No connection.'; return }
  T = d.token; sessionStorage.setItem('zt', T); $('#pw').value = ''; start()
}
const TABS = { Overview: overview, Orders: orders, Products: products, Coupons: coupons, Reviews: reviews, Settings: settings }
function start() { $('#login').hidden = true; $('#app').hidden = false; show(tab); clearInterval(timer); timer = setInterval(watch, 20000)
  if (pushOn()) sub().then(x => api('push', 'POST', { sub: x.toJSON(), quiet: true })).catch(() => {}) }
async function show(t) {
  tab = t; $('#tabs').replaceChildren(...Object.keys(TABS).map(k => E('button', { textContent: k, className: k === t ? 'on' : '', 'data-t': k, onclick: () => show(k) }))); count()
  $('#m').replaceChildren(E('p', { className: 'mut', textContent: 'Loading' }))
  try { const kids = await TABS[t](); if (tab === t) $('#m').replaceChildren(...kids) } catch (e) { $('#m').replaceChildren(E('p', { className: 'err', textContent: e.message })) }
}
// While this page is open: a message on the page and a short beep for each new or cancelled order. Notifications for a closed page come from sw.js.
async function watch() {
  if (!T) return
  try {
    const os = await api('orders'), had = known; mark(os); if (!had) return
    const news = os.filter(o => !had.has(o.id)), gone = os.filter(o => o.status === 'cancelled' && had.has(o.id) && had.get(o.id) !== 'cancelled')
    if (!news.length && !gone.length) return
    news.slice(0, 3).forEach(o => toast(`New order ${o.id}, ${rs(o.total)}`)); gone.slice(0, 3).forEach(o => toast(`Order ${o.id} was cancelled`))
    if (news.length) try { const c = new AudioContext(), o = c.createOscillator(), g = c.createGain(); o.connect(g).connect(c.destination); g.gain.value = .08; o.frequency.value = 880; o.start(); o.stop(c.currentTime + .25) } catch { /* sound is optional */ }
    if (tab === 'Orders' && !document.activeElement.closest('.o')) show('Orders')
  } catch { /* next round */ }
}
function toast(text) {
  const t = E('div', { className: 'toast' }, E('b', { textContent: text }), E('button', { textContent: 'View', onclick: () => { t.remove(); filter = 'open'; find = ''; show('Orders') } }), E('button', { className: 'txt', textContent: 'Close', onclick: () => t.remove() }))
  $('#toasts').prepend(t); while ($('#toasts').children.length > 4) $('#toasts').lastChild.remove()
}
function mark(os) { known = new Map(os.map(o => [o.id, o.status])); fresh = os.filter(o => o.status === 'new').length; document.title = (fresh ? `(${fresh}) ` : '') + 'Zarqoon admin'; count() }
function count() { const b = $('#tabs [data-t=Orders]'); if (b) b.replaceChildren('Orders', ...(fresh ? [E('i', { className: 'n', textContent: fresh, ariaLabel: fresh + ' new' })] : [])) }

// Notifications on this phone or computer, also when admin is closed.
const canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
const pushOn = () => canPush && Notification.permission === 'granted' && localStorage.getItem('zq.admin-alerts') === '1'
async function sub() {
  const { key } = await api('push'); if (!key) throw new Error('Alerts are not set up on the server yet.')
  await navigator.serviceWorker.register('/sw.js'); const reg = await navigator.serviceWorker.ready, want = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
  const had = await reg.pushManager.getSubscription(), k = had && had.options.applicationServerKey
  if (k && String(new Uint8Array(k)) === String(want)) return had
  if (had) await had.unsubscribe()
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: want })
}
function alertBox() {
  const box = E('div', { className: 'box alerts' }), msg = E('span', { className: 'small', role: 'status' })
  const flip = on => async e => {
    e.target.disabled = true; msg.className = 'small'; msg.textContent = 'One moment'
    try {
      if (on && await Notification.requestPermission() !== 'granted') throw new Error('The browser did not allow notifications. Allow them for this site in the browser settings.')
      await api('push', 'POST', { sub: (await sub()).toJSON(), off: !on }); localStorage.setItem('zq.admin-alerts', on ? '1' : '0'); msg.textContent = on ? 'A test alert is on its way to this device.' : ''; draw()
    } catch (x) { msg.className = 'small err'; msg.textContent = x.name === 'NotAllowedError' || x.name === 'AbortError' ? 'The browser did not allow notifications here.' : x.message; e.target.disabled = false }
  }
  const draw = () => box.replaceChildren(E('div', { className: 'row sp' }, E('div', {}, E('b', { textContent: pushOn() ? 'Order alerts are on for this device' : 'Order alerts on this device' }),
    E('p', { className: 'mut small', textContent: canPush ? (Notification.permission === 'denied' ? 'Notifications are blocked for this site. Allow them in the browser settings, then reload.' : 'You get a notification for every new order, also when this page is closed. Turn it on once on each phone and laptop.') : 'On iPhone, tap Share, then Add to Home Screen. Open Zarqoon admin from there to turn on alerts.' })),
    canPush && Notification.permission !== 'denied' ? pushOn() ? E('div', { className: 'row' }, E('button', { textContent: 'Send a test', onclick: flip(true) }), E('button', { className: 'txt', textContent: 'Turn off', onclick: flip(false) })) : E('button', { className: 'go', textContent: 'Turn on alerts', onclick: flip(true) }) : null), msg, install)
  draw(); return box
}
// Admin as an app: Chrome and Edge tell us when it can be installed.
let ask = null; const install = E('button', { textContent: 'Install admin as an app', hidden: true, onclick: async () => { const a = ask; ask = null; install.hidden = true; if (a) await a.prompt() } })
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; install.hidden = false })
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {})
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.type === 'order') watch() })
document.addEventListener('visibilitychange', () => { if (!document.hidden) watch() })

async function overview() {
  const [os, ps, st] = await Promise.all([api('orders'), api('products'), api('settings')]); mark(os)
  const good = os.filter(o => o.status !== 'cancelled'), since = d => good.filter(o => o.created > Date.now() - d * 864e5), sum = l => l.reduce((t, o) => t + o.total, 0)
  const sold = {}; good.forEach(o => JSON.parse(o.items).forEach(i => sold[i.name] = (sold[i.name] || 0) + i.qty))
  const top = Object.entries(sold).sort((a, b) => b[1] - a[1]).slice(0, 5), low = ps.filter(p => !p.hidden && p.stock <= 2)
  const tile = (h, b, s) => E('div', { className: 'tile' }, E('span', { className: 'mut', textContent: h }), E('b', { textContent: b }), E('span', { className: 'mut small', textContent: s }))
  return [st.mail_error ? E('p', { className: 'err', style: 'margin-bottom:16px', textContent: 'The last order email was not sent. ' + st.mail_error }) : '', E('div', { className: 'tiles' }, tile('Last 24 hours', since(1).length + ' orders', rs(sum(since(1)))), tile('Last 7 days', since(7).length + ' orders', rs(sum(since(7)))), tile('Last 30 days', since(30).length + ' orders', rs(sum(since(30)))),
    tile('Waiting for you', String(os.filter(o => o.status === 'new').length), 'new orders'), tile('Not paid yet', rs(sum(good.filter(o => !o.paid))), 'cash still to collect')),
    E('h3', { textContent: 'Best sellers' }), ...(top.length ? top.map(([n, q]) => E('p', { textContent: `${n}: ${q} sold` })) : [E('p', { className: 'mut', textContent: 'No sales yet.' })]),
    E('h3', { textContent: 'Low stock' }), ...(low.length ? low.map(p => E('p', { textContent: `${p.name}: ${p.stock} left` })) : [E('p', { className: 'mut', textContent: 'Everything has 3 or more.' })])]
}

async function orders() {
  const os = await api('orders'); mark(os)
  const list = E('div'), draw = () => { const w = find.toLowerCase(); const l = os.filter(o => (filter === 'all' || (filter === 'open' ? ['new', 'confirmed', 'shipped'].includes(o.status) : o.status === filter)) && `${o.id} ${o.name} ${o.phone} ${o.city} ${o.tracking}`.toLowerCase().includes(w)); list.replaceChildren(...(l.length ? l.map(card) : [E('p', { className: 'mut', textContent: os.length ? 'No orders match.' : 'No orders yet.' })])) }
  const sel = E('select', { ariaLabel: 'Show', onchange: () => { filter = sel.value; draw() } }, [['open', 'Open orders'], ['all', 'All orders'], ['new', 'New'], ['confirmed', 'Confirmed'], ['shipped', 'Shipped'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled']].map(([v, t]) => E('option', { value: v, textContent: t, selected: v === filter })))
  draw()
  return [E('div', { className: 'row', style: 'margin-bottom:16px' }, sel, E('input', { type: 'search', placeholder: 'Name, phone, order or city', ariaLabel: 'Search orders', value: find, oninput: e => { find = e.target.value; draw() } }), E('button', { textContent: 'Download CSV', onclick: () => csv(os) })), pushOn() ? '' : alertBox(), list]
}
function card(o) {
  const items = JSON.parse(o.items), link = `${location.origin}/order/${o.id}?t=${o.token}`, first = o.name.split(' ')[0]
  const say = { new: `Hello ${first}, this is Zarqoon. We received your order ${o.id} for ${rs(o.total)}. Is the address correct: ${o.address}, ${o.city}?`, confirmed: `Hello ${first}, your order ${o.id} is confirmed. We are packing it now.`,
    shipped: `Hello ${first}, your order ${o.id} is on its way${o.courier ? ' with ' + o.courier : ''}${o.tracking ? ', tracking number ' + o.tracking : ''}.${o.paid ? '' : ` Please keep ${rs(o.total)} ready.`}`, delivered: `Hello ${first}, we hope you love your shawl. You can leave a review here:`, cancelled: `Hello ${first}, your order ${o.id} is cancelled.` }[o.status]
  const msg = E('span', { className: 'small', role: 'status' })
  const save = async d => { try { await api('orders', 'PATCH', { id: o.id, ...d }); show('Orders') } catch (e) { msg.className = 'small err'; msg.textContent = e.message; sel.value = o.status } }
  const sel = E('select', { ariaLabel: 'Status of ' + o.id, onchange: () => save({ status: sel.value, courier: co.value, tracking: tr.value }) }, ['new', 'confirmed', 'shipped', 'delivered', 'cancelled'].map(s => E('option', { value: s, textContent: s[0].toUpperCase() + s.slice(1), selected: s === o.status })))
  const co = E('input', { value: o.courier, placeholder: 'Courier (TCS, Leopards)', ariaLabel: 'Courier' }), tr = E('input', { value: o.tracking, placeholder: 'Tracking number', ariaLabel: 'Tracking number' })
  const box = E('article', { className: 'o ' + o.status }, E('div', { className: 'row sp' }, E('b', { textContent: o.id }), E('span', { className: 'mut small', textContent: when(o.created) }), sel),
    E('div', { className: 'items' }, items.map(i => E('div', { className: 'row sp' }, E('span', { textContent: `${i.qty} x ${i.name}` }), E('span', { textContent: rs(i.price * i.qty) }))), o.discount ? E('div', { className: 'row sp mut' }, E('span', { textContent: 'Code ' + o.coupon }), E('span', { textContent: '-' + rs(o.discount) })) : null,
      E('div', { className: 'row sp mut' }, E('span', { textContent: 'Delivery' }), E('span', { textContent: o.delivery ? rs(o.delivery) : 'Free' })), E('div', { className: 'row sp' }, E('b', { textContent: o.pay === 'card' ? 'Card, send a payment link' : 'Cash on delivery' }), E('b', { textContent: rs(o.total) }))),
    E('p', {}, E('b', { textContent: o.name }), ` +${o.phone}${o.email ? ', ' + o.email : ''}`), E('p', { textContent: `${o.address}, ${o.city}` }), o.note ? E('p', { className: 'mut', textContent: 'Note: ' + o.note }) : null,
    E('div', { className: 'row np', style: 'margin-top:12px' }, co, tr, E('button', { textContent: 'Save tracking', onclick: () => save({ courier: co.value, tracking: tr.value }) }), E('label', { className: 'ck' }, E('input', { type: 'checkbox', checked: !!o.paid, onchange: e => save({ paid: e.target.checked ? 1 : 0 }) }), 'Paid')),
    E('div', { className: 'row np', style: 'margin-top:10px' }, E('a', { className: 'btn', href: `https://wa.me/${o.phone}?text=${encodeURIComponent(say + '\n\n' + link)}`, target: '_blank', rel: 'noreferrer', textContent: 'WhatsApp customer' }), E('a', { className: 'btn', href: 'tel:+' + o.phone, textContent: 'Call' }), E('button', { textContent: 'Print slip', onclick: () => { box.classList.add('printing'); window.print(); box.classList.remove('printing') } }), msg))
  return box
}
function csv(os) {
  const safe = v => { let s = String(v ?? ''); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"' } // stops a customer's text running as a formula in Excel
  const rows = [['Order', 'Date', 'Status', 'Name', 'Phone', 'City', 'Address', 'Items', 'Subtotal', 'Discount', 'Delivery', 'Total', 'Payment', 'Paid', 'Courier', 'Tracking', 'Note', 'Email'], ...os.map(o => [o.id, new Date(o.created).toISOString(), o.status, o.name, o.phone, o.city, o.address, JSON.parse(o.items).map(i => `${i.qty} x ${i.name}`).join('; '), o.subtotal, o.discount, o.delivery, o.total, o.pay, o.paid ? 'yes' : 'no', o.courier, o.tracking, o.note, o.email])]
  const a = E('a', { href: URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(safe).join(',')).join('\r\n')], { type: 'text/csv' })), download: 'zarqoon-orders.csv' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

async function products() {
  const ps = await api('products')
  return [E('div', { className: 'row sp', style: 'margin-bottom:12px' }, E('h2', { textContent: ps.length + ' shawls' }), E('button', { className: 'go', textContent: 'Add a shawl', onclick: () => edit({ photos: [], stock: 1, hidden: 0, price: '', was: 0, name: '', category: '', blurb: '', fabric: '', size: '' }, ps) })),
    ...ps.map(p => E('div', { className: 'p' }, E('img', { src: p.photos[0] || '/icon.svg', alt: '', loading: 'lazy' }), E('div', {}, E('b', { textContent: p.name }), E('div', { className: 'mut small', textContent: `${p.category}${p.hidden ? ', hidden' : ''}, ${p.stock} in stock` })), E('span', { className: 'pr', textContent: rs(p.price) }), E('button', { textContent: 'Edit', ariaLabel: 'Edit ' + p.name, onclick: () => edit(p, ps) })))]
}
// Make the photo upright, at most 1200 px wide, and small enough to load fast on mobile data.
async function shrink(file) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => { throw new Error('This file is not a photo we can read.') })
  const k = Math.min(1, 1200 / img.width, 1600 / img.height), c = E('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) })
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  return new Promise(r => c.toBlob(r, 'image/jpeg', .84))
}
function edit(p, all) {
  let photos = [...p.photos]; const msg = E('p', { role: 'status' }), ph = E('div', { className: 'ph' })
  const inp = (k, t, x = {}) => E('label', x.w ? { className: 'w' } : {}, t, E(x.area ? 'textarea' : 'input', { name: k, value: p[k] ?? '', ...(x.area ? { rows: 3 } : { type: x.num ? 'number' : 'text' }), ...(x.num ? { min: 0, inputMode: 'numeric' } : {}), ...(x.list ? { list: x.list } : {}), required: !!x.req }))
  const draw = () => ph.replaceChildren(...photos.map((u, i) => E('div', {}, E('img', { src: u, alt: 'Photo ' + (i + 1) }), i ? E('button', { type: 'button', className: 'txt small', textContent: 'Make first', onclick: () => { photos = [u, ...photos.filter(x => x !== u)]; draw() } }) : E('span', { className: 'small mut', textContent: 'Main' }), E('br'), E('button', { type: 'button', className: 'txt small', textContent: 'Remove', onclick: () => { photos = photos.filter(x => x !== u); draw() } }))))
  draw()
  const up = E('input', { type: 'file', accept: 'image/*', multiple: true, onchange: async () => { msg.className = ''; try { for (const f of [...up.files].slice(0, 8 - photos.length)) { msg.textContent = 'Uploading ' + f.name; photos.push((await api('photo', 'POST', await shrink(f))).url); draw() } msg.textContent = 'Photo added. Press Save to keep it.' } catch (e) { msg.className = 'err'; msg.textContent = e.message } up.value = '' } })
  const form = E('form', { className: 'f', onsubmit: async e => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(form)); for (const k of ['price', 'was', 'stock']) d[k] = Number(d[k] || 0)
    try { await api('products', 'POST', { ...d, id: p.id, photos, hidden: d.hidden ? 1 : 0 }); show('Products') } catch (x) { msg.className = 'err'; msg.textContent = x.message } } },
    inp('name', 'Name', { req: 1 }), inp('category', 'Women or Men', { req: 1, list: 'cats' }), E('datalist', { id: 'cats' }, [...new Set(all.map(x => x.category))].map(c => E('option', { value: c }))), inp('price', 'Price (Rs)', { num: 1, req: 1 }), inp('was', 'Old price (0 for none)', { num: 1 }), inp('stock', 'Pieces in stock', { num: 1 }), inp('grp', 'Design', { list: 'grps' }), E('datalist', { id: 'grps' }, [...new Set(all.map(x => x.grp).filter(Boolean))].map(c => E('option', { value: c }))), inp('colour', 'Colour name'), E('label', {}, 'Colour dot', E('input', { name: 'swatch', type: 'color', value: p.swatch || '#6d1730' })), inp('fabric', 'Fabric'), inp('size', 'Size'), inp('care', 'Care'), inp('blurb', 'Description', { area: 1, w: 1 }),
    E('div', { className: 'w' }, E('label', {}, 'Photos (the first one is shown in the shop)', up), ph), E('label', { className: 'ck w' }, E('input', { type: 'checkbox', name: 'hidden', checked: !!p.hidden }), 'Hide from the shop'),
    E('div', { className: 'row w' }, E('button', { className: 'go', textContent: 'Save' }), E('button', { type: 'button', textContent: 'Back', onclick: () => show('Products') }), p.id ? E('button', { type: 'button', className: 'txt', textContent: 'Delete', onclick: async () => { if (confirm(`Delete ${p.name} for good? Past orders keep its name.`)) { await api('products', 'DELETE', { id: p.id }); show('Products') } } }) : null), E('div', { className: 'w' }, msg))
  $('#m').replaceChildren(E('h2', { textContent: p.id ? 'Edit ' + p.name : 'Add a shawl' }), form)
}

async function coupons() {
  const cs = await api('coupons'), msg = E('p', { role: 'status', className: 'w' })
  const form = E('form', { className: 'f', onsubmit: async e => { e.preventDefault(); const d = Object.fromEntries(new FormData(form)); try { await api('coupons', 'POST', { code: d.code, kind: d.kind, value: +d.value, min_total: +d.min || 0, max_uses: +d.max || 0, expires: d.exp ? new Date(d.exp + 'T23:59:59').getTime() : 0 }); show('Coupons') } catch (x) { msg.className = 'err w'; msg.textContent = x.message } } },
    E('label', {}, 'Code', E('input', { name: 'code', required: true, placeholder: 'WINTER10' })), E('label', {}, 'Takes off', E('select', { name: 'kind' }, E('option', { value: 'percent', textContent: 'Percent' }), E('option', { value: 'fixed', textContent: 'Rupees' }))), E('label', {}, 'How much', E('input', { name: 'value', type: 'number', min: 1, required: true })), E('label', {}, 'Smallest order (Rs)', E('input', { name: 'min', type: 'number', min: 0 })), E('label', {}, 'Most uses (empty for no limit)', E('input', { name: 'max', type: 'number', min: 0 })), E('label', {}, 'Last day', E('input', { name: 'exp', type: 'date' })), E('div', { className: 'w' }, E('button', { className: 'go', textContent: 'Save code' })), msg)
  return [E('h2', { textContent: 'Discount codes' }), form, ...cs.map(c => E('div', { className: 'row sp o' }, E('b', { textContent: c.code }), E('span', { textContent: `${c.kind === 'percent' ? c.value + '%' : rs(c.value)} off${c.min_total ? ', from ' + rs(c.min_total) : ''}${c.expires ? ', until ' + new Date(c.expires).toLocaleDateString('en-GB') : ''}` }), E('span', { className: 'mut', textContent: `Used ${c.used}${c.max_uses ? ' of ' + c.max_uses : ''}` }),
    E('div', { className: 'row' }, E('button', { textContent: c.active ? 'Turn off' : 'Turn on', onclick: async () => { await api('coupons', 'POST', { ...c, active: c.active ? 0 : 1 }); show('Coupons') } }), E('button', { className: 'txt', textContent: 'Delete', onclick: async () => { await api('coupons', 'DELETE', { code: c.code }); show('Coupons') } }))))]
}
async function reviews() {
  const r = await api('reviews')
  return [E('h2', { textContent: 'Reviews' }), E('p', { className: 'mut', style: 'margin-bottom:14px', textContent: 'Only people whose order was delivered can write one. Nothing shows in the shop until you publish it.' }), ...(r.length ? r.map(x => E('div', { className: 'o' }, E('div', { className: 'row sp' }, E('b', { textContent: `${'★'.repeat(x.rating)}${'☆'.repeat(5 - x.rating)}  ${x.product || x.product_id}` }), E('span', { className: 'mut small', textContent: `${x.name}, ${x.order_id}, ${when(x.created)}` }), E('button', { textContent: x.approved ? 'Unpublish' : 'Publish', onclick: async () => { await api('reviews', 'PATCH', { id: x.id, approved: x.approved ? 0 : 1 }); show('Reviews') } })), x.text ? E('p', { textContent: x.text }) : null)) : [E('p', { className: 'mut', textContent: 'No reviews yet.' })])]
}
async function settings() {
  const s = await api('settings'), msg = E('p', { role: 'status', className: 'w' })
  const hint = t => E('span', { className: 'mut small', textContent: t })
  const form = E('form', { className: 'f', onsubmit: async e => { e.preventDefault(); const d = Object.fromEntries(new FormData(form)); try { const n = await api('settings', 'POST', { ...d, card: d.card ? '1' : '0', paused: d.paused ? '1' : '0' }); form.whatsapp.value = '0' + n.whatsapp.slice(2); msg.className = 'ok w'; msg.textContent = 'Saved. The shop uses it now.' } catch (x) { msg.className = 'err w'; msg.textContent = x.message } } },
    E('label', { className: 'w' }, 'WhatsApp number', E('input', { name: 'whatsapp', type: 'tel', value: '0' + s.whatsapp.slice(2), required: true }), hint('Every WhatsApp button and order message in the shop goes to this number.')),
    E('label', {}, 'Delivery charge (Rs)', E('input', { name: 'delivery_fee', type: 'number', min: 0, value: s.delivery_fee, required: true })), E('label', {}, 'Free over (Rs, 0 for never)', E('input', { name: 'free_over', type: 'number', min: 0, value: s.free_over, required: true })),
    E('label', { className: 'w' }, 'Message at the top of the shop', E('input', { name: 'announcement', value: s.announcement, maxLength: 160 }), hint('Leave it empty to hide the bar.')),
    E('label', { className: 'ck w' }, E('input', { type: 'checkbox', name: 'card', checked: s.card === '1' }), 'Offer card payment (you send a link on WhatsApp)'), E('label', { className: 'ck w' }, E('input', { type: 'checkbox', name: 'paused', checked: s.paused === '1' }), 'Stop taking orders for now'), E('div', { className: 'w' }, E('button', { className: 'go', textContent: 'Save settings' })), msg)
  const m2 = E('p', { role: 'status', className: s.mail_error ? 'err w' : 'w', textContent: s.mail_error ? 'The last email was not sent. ' + s.mail_error : '' })
  const mail = E('form', { className: 'f', onsubmit: async e => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(mail)), go = mail.querySelector('.go'); go.disabled = true; m2.className = 'w'; m2.textContent = 'Sending a test email'
    try { const n = await api('settings', 'POST', d); mail.mail_pass.value = ''; mail.mail_pass.placeholder = n.mail_ready ? 'Saved' : ''; if (!n.mail_user) { m2.textContent = 'Order emails are off.' } else { const r = await api('mail', 'POST', {}); m2.className = 'ok w'; m2.textContent = `Test email sent to ${r.to.join(', ')}. If it is in spam, mark it as not spam once.` } } catch (x) { m2.className = 'err w'; m2.textContent = x.message }
    go.disabled = false } },
    E('p', { className: 'w mut', textContent: 'You get an email for every new order. Customers who leave their email get one when the order is received, confirmed, sent, delivered or cancelled.' }),
    E('label', {}, 'Gmail address of the shop', E('input', { name: 'mail_user', type: 'email', value: s.mail_user, placeholder: 'shop@gmail.com' }), hint('Emails are sent from this address. Leave it empty to turn emails off.')),
    E('label', {}, 'App password', E('input', { name: 'mail_pass', type: 'password', autocomplete: 'new-password', placeholder: s.mail_ready ? 'Saved' : '' }), E('span', { className: 'mut small' }, '16 letters from ', E('a', { href: 'https://myaccount.google.com/apppasswords', target: '_blank', rel: 'noreferrer', textContent: 'Google app passwords' }), '. Not your normal password. It needs 2-Step Verification.')),
    E('label', { className: 'w' }, 'Send new orders to', E('input', { name: 'mail_to', value: s.mail_to.replace(/,/g, ', '), placeholder: 'you@gmail.com, partner@gmail.com' }), hint('Up to 3 addresses.')),
    E('div', { className: 'w' }, E('button', { className: 'go', textContent: 'Save and send a test' })), m2)
  return [E('h2', { textContent: 'Settings' }), form, E('h2', { textContent: 'Order alerts' }), alertBox(), E('h2', { textContent: 'Order emails' }), mail]
}
if (T) start()
