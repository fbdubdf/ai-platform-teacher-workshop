// ②단계: 같은 반 친구 아바타가 함께 보인다(socket.io). 주고받는 것은 위치·방향·아바타 모양·이름표뿐.
// 채팅·음성·화상·화면 공유는 없다. 다른 사람 화면을 보는 기능은 없다.
const { Server } = require('socket.io');
const auth = require('../lib/auth');

const COLS = 40, ROWS = 26;
// ⑧ OX 광장 구역(타일 좌표, 화면 plaza.js의 ZONES와 같게)
const ZONES = { O: { x0: 3, y0: 17, x1: 8, y1: 22 }, X: { x0: 10, y0: 17, x1: 15, y1: 22 } };
const players = new Map(); // socket.id → { userId, role, class, label, x, y, dir, moving, avatar }
const AV = { skin: ['#f6d3b3', '#e0ac7e', '#b97a4b', '#7a4b2a'], hair: ['short', 'long', 'bun', 'cap'], hairColor: ['#2b1d14', '#6b3e1f', '#c98f3c', '#3c3c46', '#a83a3a'], shirt: ['#2f7dd1', '#2f9e6b', '#e0703a', '#8a4fd1', '#d14f7a', '#3b3b3b'] };
function cleanAvatar(a) { a = a || {}; const pick = (k, v) => (AV[k].includes(v) ? v : AV[k][0]); return { skin: pick('skin', a.skin), hair: pick('hair', a.hair), hairColor: pick('hairColor', a.hairColor), shirt: pick('shirt', a.shirt) }; }

function attach(server) {
  const io = new Server(server, { serveClient: true, maxHttpBufferSize: 4096, cors: { origin: false } });
  io.use((socket, next) => { // 쿠키 세션으로 로그인한 사람만
    const req = { headers: socket.request.headers };
    auth.session(req, null, () => {});
    if (!req.user) return next(new Error('로그인이 필요합니다.'));
    socket.user = req.user;
    next();
  });
  io.on('connection', socket => {
    const u = socket.user, room = 'class:' + u.class;
    let budget = 30, last = Date.now();
    socket.join(room);
    socket.on('join', data => {
      const jx = Number(data && data.x), jy = Number(data && data.y);
      players.set(socket.id, { id: socket.id, userId: u.id, role: u.role, class: u.class, label: u.label,
        x: Number.isFinite(jx) ? Math.max(0.5, Math.min(COLS - 0.5, jx)) : 20, y: Number.isFinite(jy) ? Math.max(0.5, Math.min(ROWS - 0.5, jy)) : 14.6,
        dir: 'down', moving: false, avatar: cleanAvatar(data && data.avatar) });
      socket.emit('me', { id: socket.id });
    });
    socket.on('move', m => {
      const now = Date.now();
      budget = Math.min(30, budget + (now - last) / 50); last = now; // 1초에 20번까지
      if (budget < 1) return;
      budget -= 1;
      const p = players.get(socket.id);
      if (!p || !m) return;
      const x = Number(m.x), y = Number(m.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      p.x = Math.max(0.5, Math.min(COLS - 0.5, x)); p.y = Math.max(0.5, Math.min(ROWS - 0.5, y));
      p.dir = ['up', 'down', 'left', 'right'].includes(m.dir) ? m.dir : p.dir;
      p.moving = !!m.moving;
    });
    socket.on('avatar', a => { const p = players.get(socket.id); if (p) p.avatar = cleanAvatar(a); });
    socket.on('disconnect', () => players.delete(socket.id));
  });
  // 0.1초마다 반마다 묶어서 보낸다(30명이어도 1초에 10번)
  setInterval(() => {
    const byRoom = {};
    for (const p of players.values()) (byRoom['class:' + p.class] = byRoom['class:' + p.class] || []).push({ id: p.id, label: p.label, x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100, dir: p.dir, moving: p.moving, avatar: p.avatar });
    for (const k of Object.keys(byRoom)) io.to(k).emit('state', byRoom[k]);
  }, 100).unref();
  return io;
}

function zoneOf(p) {
  const tx = Math.floor(p.x), ty = Math.floor(p.y);
  for (const k of Object.keys(ZONES)) { const z = ZONES[k]; if (tx >= z.x0 && tx <= z.x1 && ty >= z.y0 && ty <= z.y1) return k; }
  return null;
}
// 지금 O·X 구역에 서 있는 학생(교사의 반만): Map studentId → 'O' | 'X'
function zoneAnswers(classes) {
  const out = new Map();
  for (const p of players.values()) if (p.role === 'student' && (!classes || classes.includes(p.class))) { const z = zoneOf(p); if (z) out.set(p.userId, z); }
  return out;
}

module.exports = { attach, players, zoneAnswers };
