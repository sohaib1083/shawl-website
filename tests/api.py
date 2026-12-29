"""API tests. Run through tests/run.sh, which gives each part its own server and database."""
import os, json, uuid, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor
B = os.environ['BASE']; PW = os.environ['PW']; bad = []; done = 0
def ok(name, cond, info=''):
    global done; done += 1
    if not cond: bad.append(name); print('FAIL', name, info)
def req(path, data=None, method=None, tok=None, ip='10.0.0.1', raw=None, more={}):
    h = {'cf-connecting-ip': ip, 'user-agent': 'shop-test', **more}
    if tok: h['authorization'] = 'Bearer ' + tok
    d = raw if raw is not None else (json.dumps(data).encode() if data is not None else None)
    if raw is None and d: h['content-type'] = 'application/json'
    try:
        r = urllib.request.urlopen(urllib.request.Request(B + path, d, h, method=method or ('POST' if d is not None else 'GET')), timeout=30); s = r.status
    except urllib.error.HTTPError as e: r = e; s = e.code
    b = r.read()
    try: return s, json.loads(b), r.headers
    except ValueError: return s, b, r.headers
def body(**k):
    d = dict(name='Test Buyer', phone='0300 1234567', city='Lahore', address='House 1, Street 2, Gulberg', note='', pay='cod', coupon='', idem=str(uuid.uuid4()), items=[{'id': 'shahi-grey', 'qty': 1}]); d.update(k); return d
stock = lambda i: next(p['stock'] for p in req('/api/store')[1]['products'] if p['id'] == i)

# --- store and admin lock ---
s, st, _ = req('/api/store'); P = {p['id']: p for p in st['products']}
ok('store lists 19', s == 200 and len(P) == 19); ok('settings public', st['settings']['whatsapp'] == '923330220803'); ok('mail settings stay private', 'mail_' not in json.dumps(st))
for path, m in [('orders', 'GET'), ('orders', 'PATCH'), ('products', 'GET'), ('products', 'POST'), ('products', 'DELETE'), ('coupons', 'GET'), ('reviews', 'GET'), ('settings', 'GET'), ('settings', 'POST'), ('photo', 'POST')]:
    ok(f'admin {m} {path} needs sign-in', req('/api/admin/' + path, None if m == 'GET' else {}, m)[0] == 401)
ok('fake token refused', req('/api/admin/orders', tok='9999999999999.' + 'a' * 64)[0] == 401)
ok('wrong password', req('/api/admin/login', {'password': 'x'})[0] == 401)
T = req('/api/admin/login', {'password': PW})[1]['token']; A = lambda p, d=None, m=None, **k: req('/api/admin/' + p, d, m, tok=T, **k)
ok('signed in', A('orders')[0] == 200)
codes = [req('/api/admin/login', {'password': 'no'}, ip='10.9.9.9')[0] for _ in range(9)]; ok('9th wrong password is locked', codes == [401] * 8 + [429], codes)
ok('right password also waits when locked', req('/api/admin/login', {'password': PW}, ip='10.9.9.9')[0] == 429)

# --- placing an order ---
for k, v, f in [('phone', '12345', 'phone'), ('phone', '0211234567', 'phone'), ('name', ' ', 'name'), ('city', '', 'city'), ('address', 'x', 'address')]:
    s, d, _ = req('/api/orders', body(**{k: v})); ok(f'refuses bad {k}', s == 400 and d.get('field') == f, d)
ok('empty bag', req('/api/orders', body(items=[]))[0] == 400); ok('unknown item', req('/api/orders', body(items=[{'id': 'zzz', 'qty': 1}]))[0] == 409)
ok('negative qty', req('/api/orders', body(items=[{'id': 'shahi-grey', 'qty': -3}]))[0] == 400); ok('bot field', req('/api/orders', body(website='x'))[0] == 400)
ok('garbage body', req('/api/orders', raw=b'not json')[0] == 400)
ok('nothing was sold by bad orders', stock('shahi-grey') == 5)
b = body(items=[{'id': 'shahi-grey', 'qty': 2, 'price': 1}], total=1); s, o, _ = req('/api/orders', b); pr = P['shahi-grey']['price']
want = pr * 2 + (0 if pr * 2 >= 5000 else 250)
ok('order made, price from server', s == 200 and o['total'] == want and o['id'].startswith('ZQ-') and len(o['token']) == 32, o); ok('stock went down', stock('shahi-grey') == 3)
ok('phone cleaned', o['phone'] == '923001234567')
s, o2, _ = req('/api/orders', b); ok('same checkout sent again gives the same order', o2['id'] == o['id'] and stock('shahi-grey') == 3)
b = body(items=[{'id': 'rukhsar-camel', 'qty': 1}])
with ThreadPoolExecutor(6) as ex: r = list(ex.map(lambda _: req('/api/orders', b), range(6)))
ok('6 taps at once make 1 order', len({x[1].get('id') for x in r}) == 1 and stock('rukhsar-camel') == 4, [x[0] for x in r])
with ThreadPoolExecutor(12) as ex: r = list(ex.map(lambda i: req('/api/orders', body(items=[{'id': 'husun-red', 'qty': 1}]), ip=f'10.1.0.{i}')[0], range(12)))
ok('12 buyers, 5 pieces: exactly 5 sold', r.count(200) == 5 and r.count(409) == 7 and stock('husun-red') == 0, r)

# --- tracking ---
t = lambda ip='10.0.0.2', **k: req('/api/track', k, ip=ip)
ok('track by token', t(id=o['id'], token=o['token'])[1]['status'] == 'new'); ok('track by phone, any format', t(id=o['id'].lower().replace('zq-', ''), phone='+92 300 123 4567')[1].get('id') == o['id'])
ok('wrong phone', t(id=o['id'], phone='03009999999')[0] == 404); ok('no proof', t(id=o['id'])[0] == 404); ok('wrong token', t(id=o['id'], token='0' * 32)[0] == 404)
ok('order number alone is not enough', t(id=o['id'], phone='')[0] == 404)
ok('guessing is slowed', [t(ip='10.8.8.8', id='AAAAAA', phone='03001234567')[0] for _ in range(41)][-1] == 429)
ok('no review before delivery', t(id=o['id'], token=o['token'], action='review', product='shahi-grey', rating=5)[0] == 409)

# --- admin moves an order ---
pt = lambda **k: A('orders', k, 'PATCH')
ok('ship with tracking', pt(id=o['id'], status='shipped', courier='TCS', tracking='779001')[0] == 200); d = t(id=o['id'], token=o['token'])[1]
ok('customer sees courier and tracking', (d['status'], d['courier'], d['tracking']) == ('shipped', 'TCS', '779001') and [e['status'] for e in d['events']] == ['new', 'shipped'], d)
ok('customer cannot cancel after shipping', t(id=o['id'], token=o['token'], action='cancel')[0] == 409)
ok('mark paid keeps tracking', pt(id=o['id'], paid=1)[0] == 200 and t(id=o['id'], token=o['token'])[1]['tracking'] == '779001'); ok('unknown status', pt(id=o['id'], status='lost')[0] == 400)
pt(id=o['id'], status='delivered')
ok('review', t(id=o['id'], token=o['token'], action='review', product='shahi-grey', rating=4, text='<b>Soft</b>')[1]['reviewed'] == ['shahi-grey']); ok('only one review', t(id=o['id'], token=o['token'], action='review', product='shahi-grey', rating=1)[0] == 409)
ok('cannot review what was not bought', t(id=o['id'], token=o['token'], action='review', product='husun-red', rating=1)[0] == 400); ok('6 stars refused', t(id=o['id'], token=o['token'], action='review', product='shahi-grey', rating=6)[0] == 400)
ok('review hidden until approved', req('/api/reviews?product=shahi-grey')[1] == []); rid = A('reviews')[1][0]['id']; A('reviews', {'id': rid, 'approved': 1}, 'PATCH')
ok('review shown, first name only', req('/api/reviews?product=shahi-grey')[1][0]['name'] == 'Test'); ok('rating average', next(p for p in req('/api/store')[1]['products'] if p['id'] == 'shahi-grey')['rating'] == {'n': 1, 'avg': 4})
c = req('/api/orders', body(items=[{'id': 'husun-navy', 'qty': 5}]))[1]; ok('sold out now', stock('husun-navy') == 0)
ok('customer cancels a new order', t(id=c['id'], token=c['token'], action='cancel')[1]['status'] == 'cancelled' and stock('husun-navy') == 5); t(id=c['id'], token=c['token'], action='cancel'); ok('second cancel adds no stock', stock('husun-navy') == 5)
with ThreadPoolExecutor(5) as ex: r = list(ex.map(lambda _: pt(id=c['id'], status='new')[0], range(5)))
ok('reopen takes stock once', stock('husun-navy') == 0, r)
pt(id=c['id'], status='cancelled'); e = req('/api/orders', body(items=[{'id': 'husun-navy', 'qty': 3}]))[1]
ok('reopen refused when the stock is sold', pt(id=c['id'], status='new')[0] == 409 and stock('husun-navy') == 2 and t(id=c['id'], token=c['token'])[1]['status'] == 'cancelled')

# --- coupons ---
cp = lambda **k: A('coupons', k)[0]
ok('make codes', cp(code='ten', kind='percent', value=10, min_total=2000) == 200 and cp(code='ONCE', kind='fixed', value=500, max_uses=1) == 200 and cp(code='OLD', kind='fixed', value=500, expires=1000) == 200)
ok('bad codes refused', cp(code='X', kind='percent', value=10) == 400 and cp(code='BIG', kind='percent', value=95) == 400)
ck = lambda code, sub: req('/api/coupon', {'code': code, 'subtotal': sub}); ok('10 percent', ck('TEN', 5000)[1]['off'] == 500); ok('below minimum', ck('TEN', 1000)[0] == 400); ok('expired', 'expired' in ck('OLD', 5000)[1]['error']); ok('unknown', ck('NOPE', 5000)[0] == 400)
o3 = req('/api/orders', body(coupon='ten'))[1]; ok('discount on the order', o3['discount'] == round(pr * .1) and o3['total'] == pr - round(pr * .1) + (0 if pr * .9 >= 5000 else 250), o3)
with ThreadPoolExecutor(4) as ex: r = list(ex.map(lambda i: req('/api/orders', body(coupon='ONCE', items=[{'id': 'shahi-white', 'qty': 1}]), ip=f'10.2.0.{i}')[0], range(4)))
ok('one-use code used once', r.count(200) == 1 and stock('shahi-white') == 4, r); u = next(x for x in A('orders')[1] if x['coupon'] == 'ONCE'); pt(id=u['id'], status='cancelled'); ok('cancel gives the code back', next(x for x in A('coupons')[1] if x['code'] == 'ONCE')['used'] == 0)

# --- settings: WhatsApp number and the rest ---
se = lambda **k: A('settings', k); ok('new WhatsApp number', se(whatsapp='0321-7654321')[1]['whatsapp'] == '923217654321' and req('/api/store')[1]['settings']['whatsapp'] == '923217654321')
ok('bad number refused, old one kept', se(whatsapp='12')[0] == 400 and req('/api/store')[1]['settings']['whatsapp'] == '923217654321'); ok('bad fee', se(delivery_fee='abc')[0] == 400 and se(delivery_fee='')[0] == 400)
se(delivery_fee='450', free_over='0'); o4 = req('/api/orders', body(items=[{'id': 'husun-black', 'qty': 1}]))[1]; ok('new fee, never free', o4['delivery'] == 450)
se(card='0'); ok('card off', req('/api/orders', body(pay='card', items=[{'id': 'husun-black', 'qty': 1}]))[1]['pay'] == 'cod'); se(paused='1'); ok('paused shop takes no orders', req('/api/orders', body())[0] == 409); se(paused='0')
ok('wrong mail address refused', se(mail_user='abc')[0] == 400)

# --- products and photos ---
jpg = open(os.path.dirname(__file__) + '/../public/shawls/shahi-grey.jpg', 'rb').read()
s, d, _ = A('photo', raw=jpg); ok('photo saved', s == 200, d); s, back, h = req(d['url']); ok('photo comes back the same', back == jpg and h['content-type'] == 'image/jpeg')
ok('not a photo', A('photo', raw=b'<svg onload=alert(1)>')[0] == 400); ok('photo too big', A('photo', raw=jpg[:3] + b'0' * 1600000)[0] == 413)
s, n, _ = A('products', dict(name='Test Shawl "Q" <i>', category='Gents', price=1500, was=2000, stock=1, grp='Shahi', colour='Plum', swatch='javascript:1', care='Dry clean', photos=[d['url'], 'https://evil.example/x.jpg'])); ok('product added', s == 200, n)
p = next(x for x in req('/api/store')[1]['products'] if x['id'] == n['id']); ok('only our photos kept', p['photos'] == [d['url']] and p['was'] == 2000); ok('design and colour kept, bad colour code dropped', (p['grp'], p['colour'], p['swatch'], p['care']) == ('Shahi', 'Plum', '', 'Dry clean')); ok('sold out like their site', P['rukhsar-olive']['stock'] == 0)
ok('bad price', A('products', dict(name='A', category='B', price=0))[0] == 400 and A('products', dict(name='A', category='B', price=100, was=50))[0] == 400)
s, h, _ = req('/product/' + n['id']); h = h.decode(); ok('share page title, price and picture', s == 200 and 'Rs 1,500 | Zarqoon</title>' in h and d['url'] in h and 'application/ld+json' in h and '"Q" <i>' not in h.split('</title>')[0], h[:600])
A('products', dict(id=n['id'], hidden=1)); ok('hidden from the shop, and cannot be ordered', all(x['id'] != n['id'] for x in req('/api/store')[1]['products']) and req('/product/' + n['id'])[0] == 404 and req('/api/orders', body(items=[{'id': n['id'], 'qty': 1}]))[0] == 409)
ok('delete', A('products', {'id': n['id']}, 'DELETE')[0] == 200 and A('products', {'id': n['id']}, 'DELETE')[0] == 404)
ok('an order from before the new name still opens', all(t(ip='10.6.6.6', **k)[0] == 200 for k in [dict(id='ZB-T3STAB', phone='0300 1112233'), dict(id='zbt3stab', phone='03001112233'), dict(id='ZB-T3STAB', token='0123456789abcdef0123456789abcdef')]))
s, x, _ = req('/product/shahi-rust'); ok('shared links name the public address', b'https://zarqoon-preview.vercel.app/product/shahi-rust' in x)
fr = lambda who, key='test-front': req('/api/track', {'id': 'AAAAAA', 'phone': '03001234567'}, ip='10.7.7.7', more={'x-front-key': key, 'x-vercel-forwarded-for': who})[0]
ok('front address: one visitor is limited', [fr('5.5.5.5') for _ in range(41)][-1] == 429); ok('front address: the next visitor is not', fr('6.6.6.6') == 404)
ok('a made-up visitor address is ignored', [fr(f'7.7.7.{i}', 'wrong') for i in range(41)][-1] == 429)
s, x, _ = req('/sitemap.xml'); ok('sitemap', s == 200 and b'/product/shahi-white' in x); ok('page links work directly', all(req(u)[0] == 200 for u in ['/shop', '/checkout', '/orders', '/order/ZQ-AAAAAA', '/help', '/admin/']))
s, _, h = req('/'); ok('security headers', "script-src 'self'" in (h['content-security-policy'] or '') and h['x-frame-options'] == 'DENY')
print(f'api: {done - len(bad)} of {done} passed'); raise SystemExit(bool(bad))
