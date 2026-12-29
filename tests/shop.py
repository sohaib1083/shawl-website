"""A customer's whole visit, in a phone and a desktop browser."""
from urllib.parse import unquote
from kit import *
import kit
wide = lambda pg: pg.evaluate('document.documentElement.scrollWidth - innerWidth')
def fill(pg, phone='0301 5556677'):
    pg.get_by_label('Full name').fill('Ayesha Test'); pg.get_by_label('Mobile number').fill(phone); pg.get_by_label('City').fill('Karachi'); pg.get_by_label('Full address').fill('Flat 4, Block 7, Clifton')
with sync_playwright() as p:
    br = launch(p); T = api('admin/login', {'password': PW})['token']
    api('admin/coupons', {'code': 'WINTER10', 'kind': 'percent', 'value': 10}, T)
    f0 = br.new_context(viewport={'width': 1366, 'height': 768}).new_page(); watch(f0, 'title'); f0.goto(B); step('opening title plays', lambda: expect(f0.locator('.title')).to_be_visible()); f0.wait_for_timeout(500); f0.keyboard.press('Escape'); step('any key skips it', lambda: expect(f0.locator('.title')).to_have_count(0, timeout=4000)); step('page is usable after it', lambda: f0.get_by_role('link', name='See all shawls').first.click(timeout=4000)); f0.goto(B); f0.wait_for_timeout(300); ok('plays once per visit', f0.locator('.title').count() == 0)
    f0.locator('#shahi').scroll_into_view_if_needed(); f0.get_by_role('button', name='Black', exact=True).click(); step('colour diamond jumps the film', lambda: expect(f0.locator('.shot h2', has_text='Black')).to_be_visible()); f0.wait_for_timeout(900); ok('one shot at a time', f0.evaluate("[...document.querySelectorAll('.shot')].filter(x=>x.style.visibility=='visible').length") <= 2)
    f0.locator('.shot:has(h2:text-is("Black"))').get_by_role('button', name='Add to bag').click(); step('buy from inside the film', lambda: expect(f0.get_by_role('dialog')).to_contain_text('Zarqoon e Shahi Black')); f0.keyboard.press('Escape'); ok('five Husun shawls side by side', f0.locator('.lineup a').count() == 5); f0.locator('.lineup').scroll_into_view_if_needed(); ok('their photos load', until(f0, "[...document.querySelectorAll('.lineup img')].every(i=>i.naturalWidth>0)")); ok('each opens its own page', f0.locator('.lineup a').first.get_attribute('href') == '/product/husun-beige'); f0.locator('.credits').scroll_into_view_if_needed(); f0.wait_for_timeout(500); step('end credits show the delivery price', lambda: expect(f0.locator('.credits')).to_contain_text('250')); f0.goto(B + '/product/shahi-rust'); f0.get_by_role('link', name='Olive').click(); step('colour changes the page', lambda: f0.wait_for_url('**/product/shahi-olive'))
    f0.goto(B + '/product/rukhsar-olive'); step('sold out as on their site', lambda: expect(f0.locator('.buyrow .btn')).to_be_disabled()); f0.close()
    cx = br.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True); pg = cx.new_page(); watch(pg, 'phone')
    pg.goto(B); expect(pg.get_by_role('heading', level=1)).to_be_visible(); pg.wait_for_timeout(1500); pg.screenshot(path=OUT + '/m-home.png')
    # every page fits a phone
    for u in ['/', '/shop', '/product/husun-camel', '/orders', '/saved', '/help']:
        pg.goto(B + u); pg.wait_for_load_state('load'); pg.wait_for_timeout(250); ok('no sideways scroll ' + u, wide(pg) <= 0, wide(pg)); ok('has a heading ' + u, pg.get_by_role('heading', level=1).count() == 1)
    pg.goto(B + '/shop'); pg.screenshot(path=OUT + '/m-shop.png')
    # search, filter, sort, and back button
    pg.get_by_label('Search shawls').fill('rust'); step('search', lambda: expect(pg.locator('.card')).to_have_count(1)); ok('search is in the link', 'q=rust' in pg.url)
    pg.get_by_label('Search shawls').fill('zzzz'); step('nothing found message', lambda: expect(pg.get_by_text('Nothing matches')).to_be_visible()); pg.get_by_role('button', name='Clear filters').click()
    pg.get_by_role('button', name='Women', exact=True).click(); step('women filter', lambda: expect(pg.locator('.card')).to_have_count(7)); pg.get_by_role('button', name='All', exact=True).click(); pg.get_by_role('button', name='Rukhsar', exact=True).click(); step('design filter', lambda: expect(pg.locator('.card')).to_have_count(5)); pg.get_by_role('button', name='Rukhsar', exact=True).click(); pg.get_by_role('button', name='All', exact=True).click()
    pg.get_by_label('Sort').select_option('low'); pr = [int(''.join(c for c in x if c.isdigit())) for x in pg.locator('.card .price').all_inner_texts()]; ok('sorted by price', pr == sorted(pr) and len(pr) == 19, pr)
    pg.get_by_role('button', name='Save: Zarqoon e Husun Navy').click(); pg.goto(B + '/saved'); step('saved shawl is kept', lambda: expect(pg.get_by_role('heading', name='Husun Navy')).to_be_visible())
    pg.goto(B + '/shop'); pg.get_by_role('heading', name='Shahi Rust').get_by_role('link').click(); step('opens the product page', lambda: pg.wait_for_url('**/product/shahi-rust')); step('starts at the top', lambda: until(pg, 'scrollY < 5')); pg.wait_for_timeout(300); pg.screenshot(path=OUT + '/m-product.png')
    pg.go_back(); step('back works', lambda: pg.wait_for_url('**/shop')); pg.go_forward()
    # bag
    pg.locator('.buyrow').get_by_role('button', name='One more').click(); pg.locator('.buyrow').get_by_role('button', name='Add to bag').click()
    bag = pg.get_by_role('dialog'); step('bag opens with 2', lambda: expect(bag.locator('.qty span')).to_have_text('2')); pg.wait_for_timeout(450); pg.screenshot(path=OUT + '/m-bag.png'); bag.get_by_role('button', name='One less').click(); step('bag count', lambda: expect(bag.locator('.qty span')).to_have_text('1'))
    pg.keyboard.press('Escape'); step('Escape closes the bag', lambda: expect(bag).to_be_hidden()); pg.reload(); step('bag survives a reload', lambda: expect(pg.get_by_role('button', name='Bag, 1 items')).to_be_visible())
    pg.get_by_role('button', name='Bag, 1 items').click(); bag.get_by_role('button', name='Checkout').click(); step('checkout page', lambda: pg.wait_for_url('**/checkout')); ok('checkout fits', wide(pg) <= 0)
    # checkout: errors, code, order
    pg.get_by_role('button', name='Place order').click(); step('asks for the name first', lambda: expect(pg.get_by_role('alert')).to_contain_text('name')); ok('cursor goes to the wrong field', pg.evaluate('document.activeElement.id') == 'f-name')
    fill(pg, '12'); pg.get_by_role('button', name='Place order').click(); step('bad phone message', lambda: expect(pg.get_by_role('alert')).to_contain_text('mobile number')); fill(pg)
    pg.get_by_label('Discount code').fill('wrong'); pg.get_by_role('button', name='Apply').click(); step('wrong code message', lambda: expect(pg.get_by_text('This code is not valid.')).to_be_visible())
    pg.get_by_label('Discount code').fill('winter10'); pg.get_by_role('button', name='Apply').click(); step('code applied', lambda: expect(pg.get_by_text('Code WINTER10 applied.')).to_be_visible()); pg.screenshot(path=OUT + '/m-checkout.png', full_page=True)
    total = pg.locator('.sums dd.t').inner_text()
    # connection drops: the shop must not claim the order is saved
    pg.route('**/api/orders', lambda r: r.abort()); pg.get_by_role('button', name='Place order').click(); step('offline: says not saved, offers WhatsApp', lambda: expect(pg.get_by_text('Your order is not saved yet.')).to_be_visible()); ok('details are still there', pg.get_by_label('Full name').input_value() == 'Ayesha Test'); ok('bag is still there', pg.locator('aside .sumline').count() == 1)
    pg.unroute('**/api/orders'); pg.get_by_role('button', name='Place order').click(); step('order page', lambda: pg.wait_for_url('**/order/ZQ-*')); step('thank you', lambda: expect(pg.get_by_role('heading', level=1)).to_have_text('Thank you, Ayesha')); pg.wait_for_timeout(300); pg.screenshot(path=OUT + '/m-order.png', full_page=True)
    ok('same total as checkout', pg.locator('.sums dd.t').inner_text() == total); oid = pg.url.split('/order/')[1].split('?')[0]
    link = unquote(pg.get_by_role('link', name='Confirm on WhatsApp').get_attribute('href')); ok('WhatsApp message', 'wa.me/923330220803' in link and oid in link and total in link and '?t=' in link, link); private = '/order/' + link.split('/order/')[1].strip()
    ok('order fits the phone', wide(pg) <= 0); ok('bag is empty now', pg.evaluate("localStorage['zq.cart']") == '{}')
    # comes back later, same phone
    pg2 = cx.new_page(); watch(pg2, 'return'); pg2.goto(B + '/orders'); step('past order is listed on return', lambda: expect(pg2.locator('.orderlist')).to_contain_text(oid)); pg2.screenshot(path=OUT + '/m-orders.png')
    api('admin/orders', {'id': oid, 'status': 'shipped', 'courier': 'Leopards', 'tracking': 'LP-5512'}, T, 'PATCH'); pg2.locator('.orderlist a').first.click(); step('sees courier and tracking', lambda: expect(pg2.get_by_text('LP-5512')).to_be_visible()); step('step is On its way', lambda: expect(pg2.locator('[aria-current=step]')).to_contain_text('On its way')); pg2.screenshot(path=OUT + '/m-track.png')
    ok('no cancel after shipping', pg2.get_by_role('button', name='Cancel order').count() == 0)
    pg2.goto(B + '/product/husun-black'); pg2.locator('.buyrow .btn').click(); pg2.get_by_role('dialog').get_by_role('button', name='Checkout').click(); step('details remembered for next time', lambda: expect(pg2.get_by_label('Full name')).to_have_value('Ayesha Test')); pg2.evaluate("localStorage['zq.cart']='{}'")
    # another device, by order number + phone, and by the private link
    c2 = br.new_context(viewport={'width': 1366, 'height': 820}); d = c2.new_page(); watch(d, 'desktop'); d.goto(B + '/orders'); d.get_by_label('Order number').fill(oid.lower()); d.get_by_label('Mobile number').fill('03000000000'); d.get_by_role('button', name='Find my order').click(); step('wrong phone is refused', lambda: expect(d.get_by_role('alert')).to_contain_text('could not find'))
    kit.problems[:] = [x for x in kit.problems if '/api/' not in x]  # the browser logs our deliberate 4xx answers
    d.get_by_label('Mobile number').fill('+92 301 5556677'); d.get_by_role('button', name='Find my order').click(); step('found on a new device', lambda: d.wait_for_url(f'**/order/{oid}')); step('shows items', lambda: expect(d.locator('.sumline').first).to_contain_text('Rust'))
    c3 = br.new_context(); e = c3.new_page(); watch(e, 'link'); e.goto(B + private); step('private link opens it', lambda: expect(e.get_by_text('LP-5512')).to_be_visible())
    # delivered: review and buy again
    api('admin/orders', {'id': oid, 'status': 'delivered'}, T, 'PATCH'); d.reload(); d.get_by_label('4 stars').check(); d.get_by_label('Your review of').fill('Very soft and warm.'); d.get_by_role('button', name='Send review').click(); step('review sent', lambda: expect(d.get_by_text('We publish reviews after a quick check.')).to_be_visible())
    api('admin/reviews', {'id': api('admin/reviews', tok=T)[0]['id'], 'approved': 1}, T, 'PATCH'); d.goto(B + '/product/shahi-rust'); step('review on the product page', lambda: expect(d.locator('.reviews')).to_contain_text('Very soft and warm.')); d.screenshot(path=OUT + '/d-product.png')
    d.goto(B + f'/order/{oid}'); d.get_by_role('button', name='Buy again').click(); step('buy again goes to checkout', lambda: d.wait_for_url('**/checkout')); fill(d); d.get_by_label('Remember my details').uncheck(); d.wait_for_timeout(200); d.screenshot(path=OUT + '/d-checkout.png'); d.locator('input[name=pay]').nth(1).check(); d.get_by_role('button', name='Place order').click(); step('second order', lambda: expect(d.get_by_role('heading', level=1)).to_contain_text('Thank you')); ok('details not kept when unticked', '"name":""' in (d.evaluate("localStorage['zq.me']") or ''))
    ok('card order asks for a payment link', 'payment link' in unquote(d.get_by_role('link', name='Confirm on WhatsApp').get_attribute('href')))
    d.get_by_role('button', name='Cancel order').click(); d.get_by_role('button', name='Yes, cancel it').click(); step('customer cancels', lambda: expect(d.locator('ol.line')).to_contain_text('Cancelled'))
    # new WhatsApp number reaches the shop
    api('admin/settings', {'whatsapp': '03211112222', 'announcement': 'Eid delivery open'}, T); d.goto(B); step('new WhatsApp number in the shop', lambda: expect(d.locator('.wabtn')).to_have_attribute('href', __import__('re').compile('923211112222'))); step('new top message', lambda: expect(d.locator('.ann')).to_have_text('Eid delivery open'))
    # desktop pages, sold out, 404, keyboard
    d.wait_for_timeout(1500); d.screenshot(path=OUT + '/d-home.png'); d.goto(B + '/shop'); d.wait_for_timeout(700); d.screenshot(path=OUT + '/d-shop.png')
    api('admin/products', {'id': 'husun-red', 'stock': 0}, T); d.goto(B + '/product/husun-red'); step('sold out button is off', lambda: expect(d.locator('.buyrow .btn')).to_be_disabled())
    d.goto(B + '/nope'); step('wrong address page', lambda: expect(d.get_by_role('heading', name='Not found')).to_be_visible())
    d.goto(B + '/help#returns'); step('help opens at returns', lambda: until(d, "(r=>r.top<300&&r.top>0)(document.getElementById('returns').getBoundingClientRect())")); d.goto(B + '/product/shahi-white'); d.get_by_text('Exchange and returns').first.click(); d.get_by_role('link', name='Read the full policy').click(); step('policy link lands on returns', lambda: until(d, "(r=>r.top<300&&r.top>=0)(document.getElementById('returns').getBoundingClientRect())"))
    miss = [x for x in kit.problems if '/api/' not in x and 'ERR_FAILED' not in x]; ok('no browser errors', not miss, miss[:5]); br.close()
finish('shop')
