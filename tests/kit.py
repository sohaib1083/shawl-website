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
# ---- used by the app and offline parts ----
LAPTOP = dict(viewport={'width': 1366, 'height': 768}); PHONE = dict(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
CACHED = "caches.keys().then(ks=>Promise.all(ks.map(k=>caches.open(k).then(c=>c.keys()).then(l=>l.map(r=>new URL(r.url).pathname))))).then(a=>a.flat())"
ASK = "const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=async()=>{window.__asked=1};e.userChoice=Promise.resolve({outcome:'accepted'});dispatchEvent(e)"
def ready(pg): pg.evaluate('navigator.serviceWorker.ready.then(()=>1)'); return until(pg, '!!navigator.serviceWorker.controller') and until(pg, f"{CACHED}.then(l=>l.includes('/')&&l.includes('/api/store')&&l.some(p=>p.endsWith('.js'))&&l.some(p=>p.endsWith('.css')))")
