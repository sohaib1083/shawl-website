# The shop and admin as installable apps, in real Chrome.
from kit import *
def bare(name, cx, pg, path):  # what Chrome itself says about installing
    c = cx.new_cdp_session(pg); m = c.send('Page.getAppManifest'); d = json.loads(m['data']); ok(name + ': manifest has no errors', not m['errors'], m['errors'])
    e = [x['errorId'] for x in c.send('Page.getInstallabilityErrors')['installabilityErrors'] if x['errorId'] != 'in-incognito']; ok(name + ': Chrome can install it', not e, e); ok(name + ': own app id', c.send('Page.getAppId')['appId'].endswith(path), path)
    for i in d['icons'] + d.get('screenshots', []) + [y for x in d.get('shortcuts', []) for y in x['icons']]:
        r = pg.evaluate("u=>new Promise(ok=>{const i=new Image();i.onload=()=>ok(i.naturalWidth+'x'+i.naturalHeight);i.onerror=()=>ok('missing');i.src=u})", i['src']); ok(name + ': ' + i['src'], r == i['sizes'], r)
    return d
with sync_playwright() as p:
    br = p.chromium.launch(channel='chrome', args=['--mute-audio'])
    cx = br.new_context(**PHONE); pg = cx.new_page(); watch(pg, 'phone'); pg.goto(B + '/'); ok('ready for offline after one visit', ready(pg), pg.evaluate(CACHED)); d = bare('shop', cx, pg, '/')
    for x in d['shortcuts']: pg.goto(B + x['url']); step('shortcut ' + x['name'], lambda: expect(pg.locator('h1')).not_to_contain_text('Something'))
    ad = cx.new_page(); watch(ad, 'admin'); ad.goto(B + '/admin/'); ad.get_by_label('Password').fill(PW); ad.get_by_role('button', name='Sign in').click(); step('admin opens', lambda: expect(ad.locator('#tabs')).to_be_visible()); a = bare('admin', cx, ad, '/admin/'); ok('two apps with different names and icons', a['name'] != d['name'] and a['icons'][0]['src'] != d['icons'][0]['src'])
    ad.locator('nav').get_by_role('button', name='Settings').click(); b1 = ad.get_by_role('button', name='Install admin as an app'); ok('admin: no dead install button', b1.count() == 0 or not b1.is_visible()); ad.evaluate(ASK); step('admin: install button', lambda: b1.click()); ok('admin: install window asked for', ad.evaluate('window.__asked') == 1)
    # ---- the page that explains it ----
    pg.goto(B + '/'); pg.get_by_role('button', name='Menu').click(); pg.locator('.head nav').get_by_role('link', name='Get the app').click(); step('app page', lambda: expect(pg.locator('h1')).to_have_text('Zarqoon as an app')); ok('no dead install button', pg.get_by_role('button', name='Install Zarqoon').count() == 0); ok('fits the phone', pg.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    pg.evaluate(ASK); step('install button', lambda: pg.get_by_role('button', name='Install Zarqoon').click()); ok('install window asked for', pg.evaluate('window.__asked') == 1); step('says what happens next', lambda: expect(pg.get_by_text('is being added to this device')).to_be_visible()); cx.close()
    for name, k, first in (('iphone', dict(PHONE, user_agent=IOS), 'iPhone and iPad'), ('android', dict(PHONE, user_agent='Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36'), 'Android'), ('laptop', LAPTOP, 'Laptop')):
        cx = br.new_context(**k); pg = cx.new_page(); watch(pg, name); pg.goto(B + '/app'); step(name + ': own steps come first', lambda: expect(pg.locator('section h2').first).to_have_text(first)); pg.screenshot(path=OUT + f'/app-{name}.png'); cx.close()
    cx = br.new_context(**dict(PHONE, user_agent=IOS + ' Instagram 390.0.0.0')); pg = cx.new_page(); pg.goto(B + '/app'); step('inside Instagram: told to open the browser', lambda: expect(pg.get_by_text('You are inside another app')).to_be_visible()); cx.close()
    cx = br.new_context(**dict(PHONE, user_agent=IOS)); cx.add_init_script("Object.defineProperty(Navigator.prototype,'standalone',{get:()=>true})"); pg = cx.new_page(); pg.goto(B + '/app'); step('inside the app: no install steps', lambda: expect(pg.get_by_text('You are using the app now')).to_be_visible()); ok('inside the app: no Get the app link', pg.get_by_role('link', name='Get the app').count() == 0); cx.close()
    miss = [x for x in problems if 'status of 4' not in x and 'nope.js' not in x]; ok('no browser errors', not miss, miss[:4]); br.close()
finish('app')
