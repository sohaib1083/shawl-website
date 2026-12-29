import { Component, useEffect, useState } from 'react'
import { useStore, useUrl, wa } from './lib'
import { A, Drawer, Icon } from './ui'
import { Home } from './Home'
import { Missing, Product, Saved, Shop } from './Shop'
import { Updates } from './alerts'
import { GetApp, inApp, Offline } from './install'
import { Bag, Checkout, Help, OrderPage, Orders } from './Orders'

export default function App() {
  const s = useStore(), url = useUrl()
  const [bag, setBag] = useState(false), [menu, setMenu] = useState(false)
  const [path = '/', query = ''] = url.split('?'), q = new URLSearchParams(query)
  const [, page = '', id = ''] = path.replace(/\/$/, '').split('/')
  const onAdd = (x: string, n = 1) => { s.add(x, n); setBag(true) }
  useEffect(() => { setMenu(false) }, [url])
  const links = <><A to="/shop">All shawls</A><A to="/shop?type=Women">Women</A><A to="/shop?type=Men">Men</A><A to="/orders">Track order</A><A to="/help">Help</A>{!inApp && <A to="/app" className="inmenu">Get the app</A>}</>
  return <>
    <a className="skip" href="#main">Skip to content</a>
    {s.settings.announcement && <p className="ann">{s.settings.announcement}</p>}
    <header className="head"><button className="iconbtn menu" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu(!menu)}><Icon n={menu ? 'x' : 'menu'} /></button>
      <A to="/" className="logo" aria-label="Zarqoon, home"><img src="/logo.webp" alt="" width={440} height={198} /></A><nav className={menu ? 'open' : ''} aria-label="Main">{links}</nav>
      <div className="tools"><A to="/shop" className="iconbtn" aria-label="Search"><Icon n="search" /></A><A to="/orders" className="iconbtn" aria-label={s.news.length ? `My orders, ${s.news.length} with news` : 'My orders'}><Icon n="box" />{s.news.length > 0 && <b>{s.news.length}</b>}</A><A to="/saved" className="iconbtn" aria-label={`Saved shawls, ${s.saved.length}`}><Icon n="heart" />{s.saved.length > 0 && <b>{s.saved.length}</b>}</A>
        <button className="iconbtn" aria-label={`Bag, ${s.count} items`} onClick={() => setBag(true)}><Icon n="bag" />{s.count > 0 && <b key={s.count}>{s.count}</b>}</button></div></header>
    <div id="main" key={page + id}><Guard>
      {page === '' ? <Home s={s} onAdd={onAdd} /> : page === 'shop' ? <Shop s={s} q={q} onAdd={onAdd} /> : page === 'product' ? <Product s={s} id={id} onAdd={onAdd} /> : page === 'checkout' ? <Checkout s={s} />
        : page === 'order' && id ? <OrderPage s={s} id={id.toUpperCase()} q={q} /> : page === 'orders' || page === 'track' ? <Orders s={s} /> : page === 'saved' ? <Saved s={s} onAdd={onAdd} /> : page === 'help' ? <Help s={s} /> : page === 'app' ? <GetApp /> : <Missing what="This page does not exist." />}
    </Guard></div>
    <footer className="foot"><div className="kinara" aria-hidden="true" /><div className="wrap"><div><img src="/logo.webp" alt="Zarqoon" width={440} height={198} loading="lazy" /><p>Winter shawls, delivered across Pakistan.</p></div>
      <nav aria-label="Shop links"><A to="/shop">All shawls</A><A to="/saved">Saved</A><A to="/orders">Track order</A>{!inApp && <A to="/app">Get the app</A>}</nav>
      <nav aria-label="Help links"><A to="/help#delivery">Delivery</A><A to="/help#returns">Exchange and returns</A><A to="/help#privacy">Privacy</A><A to="/help#contact">Contact</A><a href="https://instagram.com/zarqoonofficial.pk" target="_blank" rel="noreferrer">Instagram</a></nav>
      <p className="mut">© {new Date().getFullYear()} Zarqoon</p></div></footer>
    {page !== 'checkout' && <a className={'wabtn' + (page === 'product' ? '' : ' away')} href={wa(s.settings, 'Hello, I have a question.')} target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp"><Icon n="chat" /></a>}
    <Updates s={s} /><Offline s={s} />
    <Drawer open={bag} onClose={() => setBag(false)} title="Your bag"><Bag s={s} close={() => setBag(false)} /></Drawer>
  </>
}

// If one page breaks, the shop still shows a way out and not a blank screen.
class Guard extends Component<{ children: React.ReactNode }, { bad: boolean }> {
  state = { bad: false }
  static getDerivedStateFromError() { return { bad: true } }
  render() { return this.state.bad ? <main className="wrap page empty"><h1>Something went wrong</h1><p>Please reload the page. Your bag is safe.</p><button className="btn" onClick={() => location.assign('/')}>Reload</button></main> : this.props.children }
}
