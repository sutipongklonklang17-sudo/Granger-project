// Granger Asian Games 2026 – Volleyball live scoreboard (no dependencies, Node 18+)
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');

const PORT = +process.env.PORT || 3000;
const ADMIN_PIN = String(process.env.ADMIN_PIN || '201226');
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
const PUB = path.join(__dirname, 'public');
const FILE = path.join(DATA, 'state.json');
const SECRET_FILE = path.join(DATA, 'secret.txt');

fs.mkdirSync(DATA, { recursive: true });

const EMPTY = { sc: {}, live: {}, lot: {}, updated: null };
let state = { ...EMPTY };
try { state = { ...EMPTY, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) }; }
catch (_) {
  try { state = { ...EMPTY, ...JSON.parse(fs.readFileSync(path.join(__dirname, 'seed-state.json'), 'utf8')) }; } catch (_) {}
}

let secret = process.env.TOKEN_SECRET;
if (!secret) {
  try { secret = fs.readFileSync(SECRET_FILE, 'utf8').trim(); } catch (_) {}
  if (!secret) { secret = crypto.randomBytes(32).toString('hex'); fs.writeFileSync(SECRET_FILE, secret); }
}
const TOKEN = crypto.createHmac('sha256', secret).update('admin:' + ADMIN_PIN).digest('hex');
const safeEq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

function persist() {
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state));
  fs.renameSync(tmp, FILE);
}

// keep only well-formed data: match ids 1-18, up to 3 sets of [a,b] with ints 0-99 or ''
function clean(b) {
  const n = v => (v === '' || v == null) ? '' : (Number.isInteger(+v) && +v >= 0 && +v <= 99 ? +v : '');
  const out = { sc: {}, live: {}, lot: {} };
  for (let id = 1; id <= 18; id++) {
    const r = b.sc && b.sc[id];
    if (Array.isArray(r)) out.sc[id] = [0, 1, 2].map(i => [n(r[i] && r[i][0]), n(r[i] && r[i][1])]);
    if (b.live && b.live[id]) out.live[id] = true;
    if (b.lot && (b.lot[id] === 'a' || b.lot[id] === 'b')) out.lot[id] = b.lot[id];
  }
  return out;
}

const clients = new Set();
function broadcast() {
  const msg = 'data: ' + JSON.stringify(state) + '\n\n';
  for (const res of clients) res.write(msg);
}
setInterval(() => { for (const res of clients) res.write(': ping\n\n'); }, 25000).unref();

const fails = new Map(); // ip -> {n, t}
function limited(ip) { const f = fails.get(ip); return f && Date.now() - f.t < 60000 && f.n >= 10; }
function fail(ip) { const f = fails.get(ip); if (!f || Date.now() - f.t >= 60000) fails.set(ip, { n: 1, t: Date.now() }); else f.n++; }

function body(req, max = 200000) {
  return new Promise((ok, no) => {
    let d = '';
    req.on('data', c => { d += c; if (d.length > max) { no(new Error('big')); req.destroy(); } });
    req.on('end', () => { try { ok(JSON.parse(d || '{}')); } catch (e) { no(e); } });
    req.on('error', no);
  });
}
const json = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); };

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  try {
    if (url.pathname === '/api/state' && req.method === 'GET') return json(res, 200, state);

    if (url.pathname === '/api/stream' && req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive', 'x-accel-buffering': 'no' });
      res.write('retry: 3000\n\ndata: ' + JSON.stringify(state) + '\n\n');
      clients.add(res); req.on('close', () => clients.delete(res)); return;
    }

    if (url.pathname === '/api/login' && req.method === 'POST') {
      if (limited(ip)) return json(res, 429, { error: 'too_many' });
      const b = await body(req, 2000);
      if (safeEq(String(b.pin || '').trim(), ADMIN_PIN)) return json(res, 200, { token: TOKEN });
      fail(ip); return json(res, 401, { error: 'bad_pin' });
    }

    if (url.pathname === '/api/state' && req.method === 'POST') {
      if (!safeEq(req.headers['x-admin-token'] || '', TOKEN)) return json(res, 401, { error: 'unauthorized' });
      state = { ...clean(await body(req)), updated: new Date().toISOString() };
      persist(); broadcast(); return json(res, 200, state);
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'method' });
    let p = decodeURIComponent(url.pathname); if (p === '/') p = '/index.html';
    const f = path.normalize(path.join(PUB, p));
    if (!f.startsWith(PUB + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end('Not found'); }
    const ext = path.extname(f).toLowerCase();
    res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream', 'cache-control': ext === '.html' ? 'no-cache' : 'public, max-age=86400' });
    fs.createReadStream(f).pipe(res);
  } catch (e) { json(res, 400, { error: 'bad_request' }); }
}).listen(PORT, () => console.log(`Granger scoreboard on http://localhost:${PORT}  (admin PIN: ${ADMIN_PIN === '201226' ? 'default 201226 – change with ADMIN_PIN' : 'custom'})`));
