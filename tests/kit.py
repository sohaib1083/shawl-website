import os, json, urllib.request
from playwright.sync_api import sync_playwright, expect
B = os.environ['BASE']; PW = os.environ['PW']; OUT = os.environ.get('OUT', '/tmp')
bad = []; done = 0; problems = []
def ok(name, cond, info=''):
    global done; done += 1
    if not cond: bad.append(name); print('FAIL', name, info)
def step(name, f):
    try: r = f(); ok(name, r is not False, r); return r
    except Exception as e: ok(name, False, str(e).split('Call log')[0][:300])
def api(path, d=None, tok=None, m=None):
    r = urllib.request.Request(B + '/api/' + path, json.dumps(d).encode() if d is not None else None, {'content-type': 'application/json', 'user-agent': 'shop-test', **({'authorization': 'Bearer ' + tok} if tok else {})}, method=m)
    return json.loads(urllib.request.urlopen(r, timeout=30).read())
def watch(pg, name=''):
    pg.set_default_timeout(8000)
    pg.on('pageerror', lambda e: problems.append(f'{name} pageerror {e}'))
    pg.on('console', lambda m: problems.append(f'{name} console {m.text} {m.location.get("url","")}') if m.type == 'error' else None)
def launch(p): return p.chromium.launch(args=['--mute-audio'])
def finish(name):
    print(f'{name}: {done - len(bad)} of {done} passed'); raise SystemExit(bool(bad))
def until(pg, js, ms=8000):  # polls from here, because the site's security policy blocks eval inside the page
    for _ in range(ms // 100):
        if pg.evaluate(js): return True
        pg.wait_for_timeout(100)
    return False
