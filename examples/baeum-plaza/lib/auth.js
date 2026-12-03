// 로그인과 세션. 비밀번호·PIN은 crypto.scrypt로 바꿔 저장하고 원래 글자는 남기지 않는다.
const crypto = require('crypto');
const store = require('./store');

const COOKIE = 'bp_sid';
const sessions = new Map(); // sid → { role, id, name, classes, last }
const IDLE_MS = 2 * 60 * 60 * 1000; // ⑩ 2시간 동안 쓰지 않으면 자동 로그아웃
setInterval(() => { const t = Date.now() - IDLE_MS; for (const [k, v] of sessions) if (v.last < t) sessions.delete(k); }, 10 * 60 * 1000).unref();

function hash(secret, salt) {
  salt = salt || crypto.randomBytes(16).toString('hex');
  const h = crypto.scryptSync(String(secret), salt, 32).toString('hex');
  return { salt, hash: h };
}

function verify(secret, salt, expected) {
  const h = crypto.scryptSync(String(secret), salt, 32);
  const e = Buffer.from(expected, 'hex');
  return e.length === h.length && crypto.timingSafeEqual(h, e);
}

function seedStudents() {
  store.seed('students.json', list => list.map(s => {
    const { salt, hash: h } = hash(s.pin);
    return { id: s.id, class: s.class, number: s.number, name: s.name, salt, hash: h };
  }));
}

function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach(p => {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}

function session(req, res, next) {
  const sid = parseCookies(req)[COOKIE];
  const s = sid && sessions.get(sid);
  if (s && Date.now() - s.last > IDLE_MS) sessions.delete(sid);
  else if (s) { s.last = Date.now(); req.user = s; req.sid = sid; }
  next();
}

function start(req, res, user) {
  const sid = crypto.randomBytes(24).toString('hex');
  sessions.set(sid, Object.assign({ last: Date.now() }, user));
  const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE}=${sid}; HttpOnly; SameSite=Lax; Path=/${secure}`);
}

function end(req, res) {
  if (req.sid) sessions.delete(req.sid);
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
}

function need(role) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: '로그인이 필요합니다.' });
    if (role && req.user.role !== role) return res.status(403).json({ error: '이 기능을 쓸 권한이 없습니다.' });
    next();
  };
}

module.exports = { hash, verify, seedStudents, session, start, end, need, sessions, IDLE_MS };
