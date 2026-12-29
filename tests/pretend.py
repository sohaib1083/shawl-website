# The outside world for the alert tests: a push service that can decrypt, and a mail server.
import base64, email, email.header, email.policy, re, socketserver, threading, time, hmac, hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from cryptography.hazmat.primitives.asymmetric import ec, utils
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from kit import *; import kit
PORT = int(os.environ['PORT']); un = lambda s: base64.urlsafe_b64decode(s + '=' * (-len(s) % 4)); to = lambda b: base64.urlsafe_b64encode(b).rstrip(b'=').decode()
got = []; mails = []; tries = []

class Dev:  # one phone or computer
    def __init__(s, name): s.k = ec.generate_private_key(ec.SECP256R1()); s.auth = os.urandom(16); s.pub = s.k.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint); s.url = f'http://127.0.0.1:{PORT + 3000}/{name}'; s.sub = {'endpoint': s.url, 'keys': {'p256dh': to(s.pub), 'auth': to(s.auth)}}
    def read(s, b):
        hk = lambda salt, ikm, info, n: hmac.new(hmac.new(salt, ikm, hashlib.sha256).digest(), info + b'\1', hashlib.sha256).digest()[:n]
        salt, idl = b[:16], b[20]; pub = b[21:21 + idl]; box = b[21 + idl:]; sh = s.k.exchange(ec.ECDH(), ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), pub)); ikm = hk(s.auth, sh, b'WebPush: info\0' + s.pub + pub, 32)
        t = AESGCM(hk(salt, ikm, b'Content-Encoding: aes128gcm\0', 16)).decrypt(hk(salt, ikm, b'Content-Encoding: nonce\0', 12), box, None); assert t[-1] == 2; return json.loads(t[:-1])
    def all(s): return [s.read(b) for u, h, b in list(got) if u == s.url]
class Push(BaseHTTPRequestHandler):
    def do_POST(s): b = s.rfile.read(int(s.headers['content-length'])); got.append((f'http://127.0.0.1:{PORT + 3000}{s.path}', dict((k.lower(), v) for k, v in s.headers.items()), b)); s.send_response(410 if 'gone' in s.path else 201); s.end_headers()
    def log_message(s, *a): pass
class Smtp(socketserver.StreamRequestHandler):
    def handle(s):
        say = lambda t: s.wfile.write((t + '\r\n').encode()); say('220 hi'); rc = ''
        while True:
            l = s.rfile.readline().decode().strip()
            if not l: return
            if l.startswith('EHLO'): say('250-hi'); say('250 AUTH PLAIN')
            elif l.startswith('AUTH'): _, u, pw = base64.b64decode(l.split()[2]).decode().split('\0'); tries.append(u); say('235 ok' if pw == 'goodgoodgoodgood' else '535 5.7.8 BadCredentials')
            elif l.startswith('RCPT'): rc = l[9:-1]; say('550 no such user' if rc.startswith('bounce') else '250 ok')
            elif l == 'DATA':
                say('354 go'); raw = b''
                while not raw.endswith(b'\r\n.\r\n'): raw += s.rfile.readline()
                m = email.message_from_bytes(raw[:-3], policy=email.policy.default); mails.append((rc, m['subject'], m.get_body(('plain',)).get_content(), m.get_body(('html',)).get_content(), m)); say('250 ok')
            elif l == 'QUIT': say('221 bye'); return
            else: say('250 ok')
socketserver.ThreadingTCPServer.allow_reuse_address = True; socketserver.ThreadingTCPServer.daemon_threads = True
for srv in (ThreadingHTTPServer(('127.0.0.1', PORT + 3000), Push), socketserver.ThreadingTCPServer(('127.0.0.1', PORT + 2000), Smtp)): threading.Thread(target=srv.serve_forever, daemon=True).start()
def soon(f, s=6):
    for _ in range(s * 20):
        try:
            if f(): return True
        except (IndexError, StopIteration): pass
        time.sleep(.05)
    return False
def tryapi(*a):
    try: return api(*a)
    except urllib.error.HTTPError as e: return {'code': e.code, **json.loads(e.read())}

