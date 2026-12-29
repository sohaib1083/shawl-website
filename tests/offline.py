# The shop without internet, and when a new version comes out: opens, is honest about it, keeps private things out.
from kit import *
with sync_playwright() as p:
    br = p.chromium.launch(channel='chrome', args=['--mute-audio'])
    cx = br.new_context(**PHONE); pg = cx.new_page(); watch(pg, 'phone'); pg.goto(B + '/'); ok('ready for offline after one visit', ready(pg), pg.evaluate(CACHED))
    # an order, and a photo that was looked at
    pg.goto(B + '/product/shahi-white'); pg.wait_for_timeout(600); pg.reload(); pg.wait_for_timeout(800); pg.locator('.buyrow .btn').click(); pg.get_by_role('dialog').get_by_role('button', name='Checkout').click()
    pg.get_by_label('Full name').fill('Hira Test'); pg.get_by_label('Mobile number').fill('0302 1112223'); pg.get_by_label('City').fill('Multan'); pg.get_by_label('Full address').fill('Street 4, Cantt area'); pg.get_by_role('button', name='Place order').click(); step('orders still work', lambda: pg.wait_for_url('**/order/ZQ-*')); oid = pg.url.split('/order/')[1].split('?')[0]; pg.reload(); pg.wait_for_timeout(500)
    ad = cx.new_page(); watch(ad, 'admin'); ad.goto(B + '/admin/'); ad.get_by_label('Password').fill(PW); ad.get_by_role('button', name='Sign in').click(); step('admin opens', lambda: expect(ad.locator('#tabs')).to_be_visible())
    c = pg.evaluate(CACHED); ok('no orders, admin or product pages kept', not [x for x in c if x.startswith('/admin') or x.startswith('/product') or (x.startswith('/api') and x != '/api/store') or x.startswith('/order')], c); ok('photos kept', any(x.startswith('/shawls/') for x in c), c)
    # ---- no internet ----
    n = len(problems); cx.set_offline(True)
    pg.goto(B + '/shop'); step('offline: shop opens', lambda: expect(pg.locator('.card').first).to_be_visible()); step('offline: says so', lambda: expect(pg.get_by_text('No internet. You can look around')).to_be_visible()); pg.screenshot(path=OUT + '/app-offline.png')
    pg.goto(B + '/product/shahi-white?x=1'); step('offline: product opens', lambda: expect(pg.locator('h1')).to_contain_text('Shahi')); step('offline: its photo shows', lambda: until(pg, "document.querySelector('.mainpic img')?.naturalWidth>0")); pg.screenshot(path=OUT + '/app-offline-product.png'); pg.locator('.buyrow .btn').click(); step('offline: bag works', lambda: expect(pg.get_by_role('dialog')).to_contain_text('Shahi'))
    pg.goto(B + '/orders'); step('offline: orders page is honest', lambda: expect(pg.get_by_text('Your orders are safe')).to_be_visible()); ok('offline: does not say there are none', pg.get_by_text('Orders you place on this device').count() == 0)
    pg.goto(B + '/checkout'); pg.get_by_label('Full address').fill('Street 4, Cantt area'); pg.get_by_role('button', name='Place order').click(); step('offline: order not lost silently', lambda: expect(pg.get_by_role('alert')).to_contain_text('not saved yet'))
    ad.goto(B + '/admin/'); step('offline: admin says no internet', lambda: expect(ad.locator('h1')).to_have_text('No internet')); ad.screenshot(path=OUT + '/app-offline-admin.png')
    pg.goto(B + '/shop?type=Men'); step('offline: a photo never seen says why', lambda: expect(pg.get_by_text('This photo needs internet').first).to_be_visible())
    del problems[n:]; cx.set_offline(False); step('back online: message goes', lambda: expect(pg.locator('.offline')).to_have_count(0)); step('back online: photos load by themselves', lambda: expect(pg.get_by_text('This photo needs internet')).to_have_count(0)); pg.goto(B + '/orders'); step('back online: orders return', lambda: expect(pg.locator('.orderlist')).to_contain_text(oid)); ad.get_by_role('link', name='Try again').click(); step('back online: admin returns', lambda: expect(ad.locator('#tabs')).to_be_visible())
    # ---- a new version of the shop ----
    js = next(x for x in c if x.endswith('.js')); pg.evaluate("async js=>{const c=await caches.open('zq-shell-1');await c.put('/',new Response('<html>old<script src=\"/assets/old.js\"></script>',{headers:{'content-type':'text/html'}}));await c.put('/assets/old.js',new Response('0'));await c.delete(js);await caches.open('zq-shell-0')}", js)
    pg.goto(B + '/'); step('new version shown at once, not the saved one', lambda: expect(pg.locator('.head')).to_be_visible()); ok('saved copy replaced, old files dropped', until(pg, f"{CACHED}.then(l=>l.includes('{js}')&&!l.includes('/assets/old.js'))"), pg.evaluate(CACHED)); ok('missing file is never saved as a page', 'html' not in pg.evaluate("fetch('/assets/nope.js').then(()=>caches.match('/assets/nope.js')).then(r=>r?'html':'none')"))
    miss = [x for x in problems if 'status of 4' not in x and 'nope.js' not in x]; ok('no browser errors', not miss, miss[:4]); cx.close(); br.close()
finish('offline')
