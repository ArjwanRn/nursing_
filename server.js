// Arjwan's Library server: serves public/ and keeps accounts and progress in SQLite. Node 22.13+; no packages to install.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const scrypt = promisify(crypto.scrypt), brotli = promisify(zlib.brotliCompress), gzip = promisify(zlib.gzip);
const YEAR = 365 * 864e5, MAX_BODY = 1024 * 1024;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'";
const fail = (status, message) => Object.assign(new Error(message), { status });
const sha = s => crypto.createHash('sha256').update(s).digest('hex');

export async function hash(pass) {
  const salt = crypto.randomBytes(16);
  return salt.toString('hex') + ':' + (await scrypt(pass, salt, 64)).toString('hex');
}
async function matches(pass, stored) {
  const [salt, key] = stored.split(':');
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), await scrypt(pass, Buffer.from(salt, 'hex'), 64));
}

export function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL, uname TEXT NOT NULL UNIQUE, pass TEXT NOT NULL, state TEXT, rev INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);`);
  return db;
}

export function createApp({ db, trustProxy = false }) {
  const q = Object.fromEntries(Object.entries({
    byName: 'SELECT * FROM users WHERE uname=?', add: 'INSERT INTO users(name,uname,pass,created) VALUES(?,?,?,?)',
    session: 'SELECT u.*, s.token FROM sessions s JOIN users u ON u.id=s.user WHERE s.token=? AND s.expires>?',
    open: 'INSERT INTO sessions VALUES(?,?,?)', close: 'DELETE FROM sessions WHERE token=?', closeOthers: 'DELETE FROM sessions WHERE user=? AND token<>?', expire: 'DELETE FROM sessions WHERE expires<?',
    write: 'UPDATE users SET state=?, rev=rev+1 WHERE id=? AND rev=?', pass: 'UPDATE users SET pass=? WHERE id=?', drop: 'DELETE FROM users WHERE id=?',
  }).map(([k, sql]) => [k, db.prepare(sql)]));
  const decoy = hash('decoy'); // checked when the name is unknown, so timing does not reveal which names exist

  const hits = new Map();
  function limit(key, max, ms) {
    const now = Date.now();
    if (hits.size > 5000) for (const [k, h] of hits) if (h.until < now) hits.delete(k);
    let h = hits.get(key);
    if (!h || h.until < now) hits.set(key, h = { n: 0, until: now + ms });
    if (++h.n > max) throw fail(429, 'محاولات كثيرة. انتظري شوي وجربي مرة ثانية.');
  }

  const ipOf = req => (trustProxy && (req.headers['x-forwarded-for'] || '').split(',').at(-1).trim()) || req.socket.remoteAddress;
  const secure = req => trustProxy && req.headers['x-forwarded-proto'] === 'https';
  const cookie = (req, value, age) => `lib_session=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${secure(req) ? '; Secure' : ''}`;
  const token = req => /(?:^|;\s*)lib_session=([\w-]+)/.exec(req.headers.cookie || '')?.[1];
  const me = req => { const t = token(req); return t && q.session.get(sha(t), Date.now()); };

  async function body(req) {
    if (!(req.headers['content-type'] || '').startsWith('application/json')) throw fail(415, 'صيغة الطلب غلط.');
    if (req.headers.origin) {
      let host; try { host = new URL(req.headers.origin).host; } catch {}
      if (host !== req.headers.host) throw fail(403, 'الطلب من موقع ثاني.');
    }
    const parts = []; let size = 0;
    for await (const c of req) { if ((size += c.length) > MAX_BODY) throw fail(413, 'البيانات كبيرة.'); parts.push(c); }
    let o; try { o = JSON.parse(Buffer.concat(parts).toString()); } catch {}
    if (!o || typeof o !== 'object') throw fail(400, 'صيغة الطلب غلط.');
    return o;
  }
  const nameOf = v => { const n = String(v ?? '').normalize('NFKC').trim(); if (!/^[\p{L}\p{M}\p{N}_.-]{3,24}$/u.test(n)) throw fail(400, 'اسم المستخدم من ٣ إلى ٢٤ حرف أو رقم، بدون مسافات.'); return n; };
  const passOf = v => { if (typeof v !== 'string' || v.length < 8 || v.length > 128) throw fail(400, 'كلمة المرور لازم تكون ٨ خانات أو أكثر.'); return v; };
  const need = req => me(req) || (() => { throw fail(401, 'سجلي دخولك أول.'); })();

  function start(req, user) {
    const t = crypto.randomBytes(32).toString('base64url');
    q.expire.run(Date.now()); q.open.run(sha(t), user.id, Date.now() + YEAR);
    return [{ user: user.name }, cookie(req, t, YEAR / 1000)];
  }
  async function check(req, user, pass) {
    limit('pw:' + ipOf(req) + ':' + user.id, 10, 9e5);
    if (!await matches(String(pass ?? ''), user.pass)) throw fail(403, 'كلمة المرور غلط.');
  }

  const API = {
    'GET me': req => [{ user: me(req)?.name ?? null }],
    async 'POST register'(req) {
      const b = await body(req), name = nameOf(b.user), pass = passOf(b.pass);
      limit('reg:' + ipOf(req), 30, 36e5);
      const taken = fail(409, 'اسم المستخدم مأخوذ. جربي اسم ثاني.');
      if (q.byName.get(name.toLowerCase())) throw taken;
      const h = await hash(pass);
      try { q.add.run(name, name.toLowerCase(), h, Date.now()); } catch (e) { if (/UNIQUE/.test(e.message)) throw taken; throw e; }
      return start(req, q.byName.get(name.toLowerCase()));
    },
    async 'POST login'(req) {
      const b = await body(req), uname = String(b.user ?? '').normalize('NFKC').trim().toLowerCase().slice(0, 64);
      limit('in:' + ipOf(req) + ':' + uname, 10, 9e5); limit('in:' + ipOf(req), 100, 9e5);
      const u = q.byName.get(uname), ok = await matches(String(b.pass ?? '').slice(0, 128), u ? u.pass : await decoy);
      if (!u || !ok) throw fail(403, 'اسم المستخدم أو كلمة المرور غلط.');
      return start(req, u);
    },
    async 'POST logout'(req) { await body(req); const t = token(req); if (t) q.close.run(sha(t)); return [{}, cookie(req, '', 0)]; },
    'GET state': req => { const u = need(req); return [{ j: u.state, rev: u.rev }]; },
    async 'PUT state'(req) {
      const u = need(req), b = await body(req);
      let o; try { o = JSON.parse(b.j); } catch {}
      if (!o || typeof o !== 'object' || Array.isArray(o) || !Number.isInteger(b.rev)) throw fail(400, 'صيغة الطلب غلط.');
      if (!q.write.run(b.j, u.id, b.rev).changes) throw fail(409, 'فيه نسخة أحدث.');
      return [{ rev: b.rev + 1 }];
    },
    async 'POST password'(req) {
      const u = need(req), b = await body(req), next = passOf(b.next); await check(req, u, b.pass);
      q.pass.run(await hash(next), u.id); q.closeOthers.run(u.id, u.token); return [{}];
    },
    async 'POST delete'(req) { const u = need(req), b = await body(req); await check(req, u, b.pass); q.drop.run(u.id); return [{}, cookie(req, '', 0)]; },
  };

  const packed = new Map();
  async function file(req, res, url) {
    let rel; try { rel = decodeURIComponent(url.pathname); } catch { throw fail(400, 'Bad path'); }
    if (rel.endsWith('/')) rel += 'index.html';
    const full = path.join(ROOT, rel), type = TYPES[path.extname(full)];
    const st = full.startsWith(ROOT + path.sep) && type && !rel.includes('\0') && await fs.promises.stat(full).catch(() => 0);
    if (!st || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end('<meta charset="utf-8"><p dir="rtl">الصفحة غير موجودة. <a href="/">ارجعي للمكتبة</a></p>'); }
    const etag = `W/"${st.size}-${Math.round(st.mtimeMs)}"`;
    res.setHeader('ETag', etag); res.setHeader('Vary', 'Accept-Encoding');
    res.setHeader('Cache-Control', /^\/(bg|fonts|icons|intro)\//.test(rel) ? 'public, max-age=604800' : 'no-cache');
    if (req.headers['if-none-match'] === etag) { res.writeHead(304); return res.end(); }
    let data = null; const ae = req.headers['accept-encoding'] || '', enc = /text|manifest/.test(type) && (/\bbr\b/.test(ae) ? 'br' : /\bgzip\b/.test(ae) ? 'gzip' : '');
    if (enc) {
      const key = enc + rel; let c = packed.get(key);
      if (c?.etag !== etag) { const raw = await fs.promises.readFile(full); c = { etag, data: enc === 'br' ? await brotli(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } }) : await gzip(raw) }; packed.set(key, c); }
      data = c.data; res.setHeader('Content-Encoding', enc);
    } else data = await fs.promises.readFile(full);
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': data.length });
    res.end(req.method === 'HEAD' ? undefined : data);
  }

  return http.createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'same-origin'); res.setHeader('Content-Security-Policy', CSP);
    try {
      const url = new URL('http://x' + (req.url.startsWith('/') ? req.url : '/'));
      if (url.pathname.startsWith('/api/')) {
        const h = API[req.method + ' ' + url.pathname.slice(5)]; if (!h) throw fail(404, 'غير موجود.');
        const [out, set] = await h(req);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...(set ? { 'Set-Cookie': set } : {}) });
        return res.end(JSON.stringify(out));
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') throw fail(405, 'Method not allowed');
      await file(req, res, url);
    } catch (e) {
      if (!e.status) console.error(e);
      if (res.headersSent) return res.destroy();
      res.writeHead(e.status || 500, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...(e.status === 413 ? { Connection: 'close' } : {}) });
      res.end(JSON.stringify({ error: e.status ? e.message : 'صار خطأ في السيرفر.' }));
    }
  });
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const db = openDb(process.env.DB_FILE || path.join(ROOT, '..', 'storage', 'library.db'));
  if (process.argv[2] === 'reset-password') {
    const u = db.prepare('SELECT id,name FROM users WHERE uname=?').get(String(process.argv[3] || '').normalize('NFKC').toLowerCase());
    if (!u) { console.error('No such user'); process.exit(1); }
    const p = crypto.randomBytes(9).toString('base64url');
    db.prepare('UPDATE users SET pass=? WHERE id=?').run(await hash(p), u.id); db.prepare('DELETE FROM sessions WHERE user=?').run(u.id);
    console.log(`New password for ${u.name}: ${p}`);
  } else {
    const port = Number(process.env.PORT) || 3000;
    createApp({ db, trustProxy: process.env.TRUST_PROXY === '1' }).listen(port, () => console.log(`http://localhost:${port}`));
  }
}
