import { settings, type Env, type Line, type Order, type Settings } from './_lib'
import { send, type Mail } from './_mail'
import { push } from './_push'
// Who hears about what: the customer (their devices + email) and the owner (admin devices + email).
const rs = (n: number) => 'Rs ' + n.toLocaleString('en-US')
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const first = (n: string) => (/^[\p{L}\p{M}'-]{1,30}/u.exec(n)?.[0]) || 'there' // a link typed as a name never reaches anyone's inbox

export function build(site: string, to: string, subject: string, hello: string, paras: string[], rows: [string, string][], button: [string, string], foot: string): Mail {
  const text = [hello, ...paras, rows.map(r => r.filter(Boolean).join(': ')).join('\n'), `${button[0]}:\n${button[1]}`, foot].filter(Boolean).join('\n\n')
  const p = (s: string) => `<p style="margin:0 0 14px">${esc(s)}</p>`
  const html = `<!doctype html><html><body style="margin:0;background:#f4efe9;color:#22120f;font:16px/1.55 Arial,sans-serif"><div style="max-width:520px;margin:0 auto;padding:28px 20px"><img src="${site}/logo-mail.png" alt="Zarqoon" width="132" height="59" style="display:block;margin:0 0 24px"/>
<h1 style="font:400 28px/1.2 Georgia,serif;color:#511426;margin:0 0 16px">${esc(subject)}</h1>${p(hello)}${paras.map(p).join('')}
${rows.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #d9cbbb;margin:6px 0 20px">${rows.map(([a, b]) => `<tr><td style="padding:9px 12px 9px 0;border-bottom:1px solid #d9cbbb;vertical-align:top">${esc(a)}</td><td align="right" style="padding:9px 0;border-bottom:1px solid #d9cbbb">${esc(b)}</td></tr>`).join('')}</table>` : ''}
<p style="margin:0 0 26px"><a href="${esc(button[1])}" style="display:inline-block;background:#6d1730;color:#fff;text-decoration:none;padding:13px 24px">${esc(button[0])}</a></p><p style="margin:0;color:#6b5d53;font-size:14px">${esc(foot)}</p></div></body></html>`
  return { to, subject, text, html }
}
const bill = (o: Order): [string, string][] => [...(JSON.parse(o.items) as Line[]).map(l => [`${l.qty} x ${l.name}`, rs(l.price * l.qty)] as [string, string]), ...(o.discount ? [[`Code ${o.coupon}`, '-' + rs(o.discount)] as [string, string]] : []), ['Delivery', o.delivery ? rs(o.delivery) : 'Free'], ['Total', rs(o.total)]]
const sentWith = (o: Order) => o.courier || o.tracking ? `Sent with ${o.courier || 'our courier'}${o.tracking ? `, tracking number ${o.tracking}` : ''}.` : ''

export type Kind = 'new' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled' | 'tracking'
function words(o: Order, k: Kind): { title: string; lines: string[]; rows: [string, string][]; button: string } {
  const due = !o.paid && o.pay === 'cod' ? `Please keep ${rs(o.total)} ready for the rider.` : ''
  switch (k) {
    case 'new': return { title: `We have your order ${o.id}`, lines: ['Thank you for your order. We will confirm it soon.', o.pay === 'card' ? 'You chose card. We will send you a payment link on WhatsApp.' : 'You pay in cash when your parcel arrives.'], rows: bill(o), button: 'Follow your order' }
    case 'confirmed': return { title: `Order ${o.id} is confirmed`, lines: ['We are packing your parcel now.'], rows: [], button: 'Follow your order' }
    case 'shipped': return { title: `Order ${o.id} is on its way`, lines: [sentWith(o), due], rows: [], button: 'Follow your order' }
    case 'tracking': return { title: `Tracking number for order ${o.id}`, lines: [sentWith(o)], rows: [], button: 'Follow your order' }
    case 'delivered': return { title: `Order ${o.id} was delivered`, lines: ['We hope you love your shawl. You can leave a review on your order page.'], rows: [], button: 'Open your order' }
    case 'cancelled': return { title: `Order ${o.id} is cancelled`, lines: ['Nothing will be sent. If this is a mistake, message us on WhatsApp.'], rows: [], button: 'Open your order' }
  }
}
const footer = (s: Settings) => `Zarqoon. WhatsApp +${s.whatsapp}. You get this email because this address was used for an order.`

export async function tell(env: Env, id: string, kind: Kind, site: string, byCustomer = false) {
  try {
    const [s, o] = await Promise.all([settings(env), env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<Order>()]); if (!o) return
    const w = words(o, kind), link = `${site}/order/${o.id}?t=${o.token}`, mails: Mail[] = [], jobs: Promise<unknown>[] = []
    if (o.email) mails.push(build(site, o.email, w.title, `Hello ${first(o.name)},`, w.lines.filter(Boolean), w.rows, [w.button, link], footer(s)))
    if (kind !== 'new') jobs.push(push(env, o.id, { title: w.title, body: w.lines.filter(Boolean).join(' '), url: link, tag: o.id }, site))
    if (kind === 'new' || byCustomer) { // the owner hears about new orders, and orders the customer cancelled
      const title = kind === 'new' ? `New order ${o.id}, ${rs(o.total)}` : `${o.id} was cancelled by the customer`
      jobs.push(push(env, 'admin', { title, body: `${(JSON.parse(o.items) as Line[]).map(l => `${l.qty} x ${l.name.replace('Zarqoon e ', '')}`).join(', ')}. ${o.city}`, url: site + '/admin/', tag: 'admin-' + o.id }, site))
      const about: [string, string][] = [['Name', o.name], ['Mobile', '+' + o.phone], ...(o.email ? [['Email', o.email] as [string, string]] : []), ['Address', `${o.address}, ${o.city}`], ['Payment', o.pay === 'card' ? 'Card, send a payment link' : 'Cash on delivery'], ...(o.note ? [['Note', o.note] as [string, string]] : [])]
      for (const to of s.mail_to.split(',').filter(Boolean)) mails.push(build(site, to, title, 'Hello,', [kind === 'new' ? 'A new order is waiting for you.' : 'The pieces are back in stock.'], [...bill(o), ...about], ['Open admin', site + '/admin/'], 'Zarqoon shop. Change this address in admin, Settings.'))
    }
    jobs.push(send(env, s, mails)); await Promise.all(jobs)
  } catch (e) { console.error('alert failed', id, kind, e instanceof Error ? e.message : e) } // an alert must never break an order
}
