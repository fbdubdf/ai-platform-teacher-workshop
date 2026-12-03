// ①단계: 늘 바탕에 있는 2D 광장. 그림 파일 없이 코드로 픽셀 그림을 그린다(우리 학교 느낌의 독자 디자인).
// 기능은 광장 속 물건이다. 물건 앞에서 F(또는 화면 단추) → 광장 위에 겹쳐 뜨는 창. 페이지 이동은 없다.
const TS = 32, COLS = 40, ROWS = 26;
const cv = BP.$('#cv'), ctx = cv.getContext('2d');

// ── 지도 ──
const M = Array.from({ length: ROWS }, () => Array(COLS).fill('g'));
const fill = (x0, y0, x1, y1, t) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) M[y][x] = t; };
for (let x = 0; x < COLS; x++) { M[0][x] = 'T'; M[ROWS - 1][x] = 'T'; }
for (let y = 0; y < ROWS; y++) { M[y][0] = 'T'; M[y][COLS - 1] = 'T'; }
fill(1, 12, 38, 13, 'p');            // 동서 큰길
fill(19, 1, 20, 17, 'p');            // 남북 큰길
fill(14, 9, 25, 16, 's');            // 가운데 광장(돌바닥)
fill(3, 2, 11, 5, 'L');              // 도서관 건물
fill(6, 8, 7, 11, 'p');              // 도서관 앞길
fill(26, 2, 37, 8, 'w');             // 교무실 바닥
fill(26, 2, 37, 2, 'H'); fill(26, 2, 26, 8, 'H'); fill(37, 2, 37, 8, 'H'); fill(26, 8, 37, 8, 'H');
fill(30, 8, 31, 8, 'w'); fill(30, 9, 31, 11, 'p'); // 교무실 문과 문 앞길
fill(3, 17, 8, 22, 'O'); fill(10, 17, 15, 22, 'X'); fill(3, 15, 15, 16, 'p'); fill(9, 14, 9, 14, 'p'); // OX 광장
fill(24, 18, 27, 21, 'W');           // 연못
[[2, 8], [13, 4], [15, 3], [23, 4], [17, 21], [16, 23], [22, 23], [29, 15], [35, 12], [36, 16], [28, 22], [2, 14], [12, 9], [37, 22], [23, 9]]
  .forEach(([x, y]) => { if (M[y][x] === 'g') M[y][x] = 'T'; });
for (let i = 0; i < 46; i++) { const x = (i * 7 + 3) % 38 + 1, y = (i * 11 + 5) % 24 + 1; if (M[y][x] === 'g') M[y][x] = 'f'; }

// 물건: who = all | student | teacher. panel = 창 이름(역할마다 다르면 {student, teacher})
const OBJECTS = [
  { id: 'quiz', name: '퀴즈 게시판', draw: 'board', x: 18, y: 7, w: 4, h: 1, spot: [20, 8.6], who: 'student', panel: 'quiz' },
  { id: 'review', name: '복습 책장', draw: 'shelf', x: 5, y: 7, w: 4, h: 1, spot: [7, 8.6], who: 'student', panel: 'review' },
  { id: 'tower', name: '성취 전망대', draw: 'tower', x: 31, y: 16, w: 3, h: 4, spot: [32.5, 20.7], who: 'student', panel: 'my' },
  { id: 'mailbox', name: '질문 우체통', draw: 'mailbox', x: 26, y: 11, w: 1, h: 1, spot: [26.5, 12.6], who: 'all', panel: { student: 'next', teacher: 'recommend' } },
  { id: 'desk', name: '활동 기록대', draw: 'desk', x: 18, y: 19, w: 4, h: 1, spot: [20, 18.3], who: 'all', panel: { student: 'activity', teacher: 'activities' } },
  { id: 'sign', name: '안내판', draw: 'sign', x: 13, y: 10, w: 1, h: 1, spot: [13.5, 11.6], who: 'all', panel: 'privacy' },
  { id: 'cabinet', name: '서류함', draw: 'cabinet', x: 34, y: 3, w: 2, h: 1, spot: [35, 4.6], who: 'teacher', panel: 'standards', room: true },
  { id: 'podium', name: '교탁', draw: 'podium', x: 28, y: 4, w: 2, h: 1, spot: [29, 5.6], who: 'teacher', panel: 'dashboard', room: true },
  { id: 'records', name: '기록 책상', draw: 'table', x: 31, y: 4, w: 2, h: 1, spot: [32, 5.6], who: 'teacher', panel: 'records', room: true },
  { id: 'safe', name: '설정 금고', draw: 'safe', x: 35, y: 6, w: 1, h: 1, spot: [34, 6.6], who: 'teacher', panel: 'settings', room: true },
];
OBJECTS.forEach(o => fill(o.x, o.y, o.x + o.w - 1, o.y + o.h - 1, 'o'));
const BLOCK = new Set(['T', 'L', 'H', 'W', 'o']);
const ZONES = { O: { x0: 3, y0: 17, x1: 8, y1: 22 }, X: { x0: 10, y0: 17, x1: 15, y1: 22 } };

// ── 바닥 그림(한 번 그려 두고 다시 씀) ──
const bg = document.createElement('canvas'); bg.width = COLS * TS; bg.height = ROWS * TS;
const b = bg.getContext('2d');
const px = (c, x, y, w, h) => { b.fillStyle = c; b.fillRect(x, y, w, h); };
function grass(X, Y, x, y) { px('#7cc36b', X, Y, TS, TS); for (let i = 0; i < 5; i++) { const k = (x * 31 + y * 17 + i * 13) % 28; px(i % 2 ? '#6db55c' : '#8fd17c', X + k, Y + ((k * 7 + i * 5) % 28), 3, 3); } }
for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
  const X = x * TS, Y = y * TS, t = M[y][x];
  if (t === 'p') { px('#e2d3ae', X, Y, TS, TS); px('#d2c096', X + ((x * 5) % 20), Y + ((y * 9) % 22), 6, 4); }
  else if (t === 's') { px((x + y) % 2 ? '#ece4d4' : '#ddd2bd', X, Y, TS, TS); px('#c9bea8', X, Y + 31, TS, 1); px('#c9bea8', X + 31, Y, 1, TS); }
  else if (t === 'w' || t === 'o' && x >= 27 && x <= 36 && y >= 3 && y <= 7) { px((x % 2) ? '#c99a6b' : '#c08f60', X, Y, TS, TS); px('#a97a4c', X, Y + 15, TS, 1); }
  else if (t === 'H') { px('#7a8b8f', X, Y, TS, TS); px('#93a4a8', X, Y, TS, 6); px('#5f6f73', X, Y + 28, TS, 4); }
  else if (t === 'W') { px('#4f9fe0', X, Y, TS, TS); px('#8cc8f5', X + (x * 9) % 18, Y + 8, 10, 2); px('#8cc8f5', X + 4 + (y * 5) % 16, Y + 20, 8, 2); }
  else if (t === 'O' || t === 'X') { px(t === 'O' ? '#cfe2fb' : '#f9d4d1', X, Y, TS, TS); px(t === 'O' ? '#a9c9f2' : '#f0b2ac', X, Y + 31, TS, 1); px(t === 'O' ? '#a9c9f2' : '#f0b2ac', X + 31, Y, 1, TS); }
  else if (t === 'L') grass(X, Y, x, y);
  else grass(X, Y, x, y);
  if (t === 'f') [['#f2c94c', 6, 8], ['#eb5757', 20, 6], ['#ffffff', 12, 20], ['#bb6bd9', 24, 22]].forEach(([c, a, d]) => { px(c, X + a, Y + d, 4, 4); px('#4e8f3f', X + a + 1, Y + d + 4, 2, 4); });
  if (t === 'T') { px('#6b4a2b', X + 13, Y + 18, 6, 12); px('#2f7d3b', X + 4, Y + 4, 24, 18); px('#3e9a4b', X + 8, Y + 2, 16, 8); px('#24642f', X + 6, Y + 16, 20, 4); }
}
// 도서관(벽돌 건물)
(function library() {
  const X = 3 * TS, Y = 2 * TS, W = 9 * TS, H = 4 * TS;
  px('#8c3b2f', X - 6, Y - 4, W + 12, 30); px('#a5493a', X - 6, Y + 20, W + 12, 6);
  px('#d8956f', X, Y + 26, W, H - 26);
  for (let r = 0; r < 6; r++) for (let c = 0; c < 18; c++) px('#c98262', X + c * 16 + (r % 2) * 8, Y + 30 + r * 14, 14, 1);
  [0, 1, 2, 3, 5, 6, 7, 8].forEach(i => { px('#5b7fa6', X + 8 + i * 31, Y + 50, 18, 22); px('#cfe3f5', X + 10 + i * 31, Y + 52, 6, 8); });
  px('#5a3a22', X + 4 * TS + 2, Y + H - 40, 28, 40);
})();
// 물건 그리기
function drawObj(o) {
  const X = o.x * TS, Y = o.y * TS, W = o.w * TS, H = o.h * TS;
  switch (o.draw) {
    case 'board': px('#7a5230', X + 8, Y + 18, 6, 14); px('#7a5230', X + W - 14, Y + 18, 6, 14); px('#a8743f', X, Y - 10, W, 30); px('#8a5c2f', X, Y - 10, W, 4);
      [['#fff7b0', 8], ['#c9f0d6', 38], ['#ffd6e0', 68], ['#d6e6ff', 98]].forEach(([c, dx]) => { px(c, X + dx, Y - 3, 22, 18); px('#c0362c', X + dx + 9, Y - 5, 4, 4); px('#9aa', X + dx + 4, Y + 4, 14, 2); }); break;
    case 'shelf': px('#6b4423', X, Y - 14, W, H + 12); for (let r = 0; r < 2; r++) { px('#4e3119', X + 3, Y - 10 + r * 14, W - 6, 2);
      for (let k = 0; k < 15; k++) px(['#c0362c', '#2f7dd1', '#f0b429', '#2f9e6b', '#8a4fd1'][(k + r) % 5], X + 5 + k * 8, Y - 8 + r * 14, 6, 11); } break;
    case 'tower': px('#8b9198', X + 6, Y + 6, W - 12, H - 6); px('#a3a9b0', X + 6, Y + 6, 10, H - 6); for (let r = 0; r < 7; r++) px('#767c83', X + 6, Y + 20 + r * 16, W - 12, 2);
      px('#5c6168', X, Y, W, 10); for (let i = 0; i < 6; i++) px('#5c6168', X + i * 16, Y - 8, 10, 8); px('#4a3a2a', X + 46, Y - 34, 3, 28); px('#f0b429', X + 49, Y - 34, 18, 12); px('#3b2b1b', X + 36, Y + H - 30, 24, 30); break;
    case 'mailbox': px('#6b4a2b', X + 14, Y + 16, 4, 16); px('#c0362c', X + 4, Y + 2, 24, 18); px('#e05a4c', X + 4, Y + 2, 24, 4); px('#2b1d14', X + 9, Y + 9, 14, 3); break;
    case 'desk': px('#8a5c2f', X, Y + 4, W, 22); px('#a8743f', X, Y + 2, W, 8); px('#fff', X + 14, Y + 4, 20, 12); px('#fff7b0', X + 46, Y + 3, 18, 14); px('#2f7dd1', X + 80, Y + 6, 30, 8); px('#6b4423', X + 4, Y + 26, 6, 6); px('#6b4423', X + W - 10, Y + 26, 6, 6); break;
    case 'sign': px('#6b4a2b', X + 14, Y + 14, 4, 18); px('#2f6e57', X + 1, Y, 30, 18); px('#fff', X + 5, Y + 4, 22, 2); px('#fff', X + 5, Y + 9, 16, 2); break;
    case 'cabinet': px('#6d7f86', X + 2, Y - 10, W - 4, H + 8); for (let i = 0; i < 3; i++) { px('#57676d', X + 6, Y - 6 + i * 11, W - 12, 9); px('#d9d9d9', X + W / 2 - 4, Y - 3 + i * 11, 8, 2); } break;
    case 'podium': px('#7a5230', X + 6, Y + 2, W - 12, 28); px('#a8743f', X + 2, Y, W - 4, 8); px('#1f3b46', X + 20, Y + 12, 24, 10); break;
    case 'table': px('#a8743f', X, Y + 2, W, 18); px('#7a5230', X + 4, Y + 20, 6, 10); px('#7a5230', X + W - 10, Y + 20, 6, 10); px('#fff', X + 10, Y + 5, 16, 11); px('#fff', X + 34, Y + 6, 18, 10); px('#2b3a33', X + 36, Y + 8, 12, 1); break;
    case 'safe': px('#4b555a', X + 2, Y, 28, 30); px('#6b777d', X + 4, Y + 2, 24, 26); px('#f0b429', X + 13, Y + 11, 6, 6); break;
  }
}
OBJECTS.forEach(drawObj);
b.font = 'bold 96px sans-serif'; b.textAlign = 'center'; b.textBaseline = 'middle';
b.fillStyle = 'rgba(28,100,194,.5)'; b.fillText('O', 6 * TS, 20 * TS);
b.fillStyle = 'rgba(192,54,44,.5)'; b.fillText('X', 13 * TS, 20 * TS);
function label(text, cx, cy, strong) {
  b.font = (strong ? 'bold 17px' : 'bold 15px') + ' sans-serif';
  const w = b.measureText(text).width + 16;
  b.fillStyle = strong ? 'rgba(31,59,70,.92)' : 'rgba(255,253,246,.94)'; b.fillRect(cx - w / 2, cy - 12, w, 24);
  b.strokeStyle = '#1f3b46'; b.lineWidth = 2; b.strokeRect(cx - w / 2, cy - 12, w, 24);
  b.fillStyle = strong ? '#fff' : '#1f2a24'; b.fillText(text, cx, cy + 1);
}
label('도서관', 7.5 * TS, 1.6 * TS, true);
label('교무실 (선생님)', 31.5 * TS, 1.45 * TS, true);
label('OX 광장', 9.5 * TS, 15.5 * TS, true);
OBJECTS.forEach(o => label(o.name, (o.x + o.w / 2) * TS, o.y * TS - (o.draw === 'board' || o.draw === 'shelf' || o.draw === 'tower' ? 28 : o.draw === 'cabinet' ? 22 : 12)));

// ── 아바타(16×16 픽셀을 2배로) ──
const AVATAR_OPT = { skin: ['#f6d3b3', '#e0ac7e', '#b97a4b', '#7a4b2a'], hair: ['short', 'long', 'bun', 'cap'], hairColor: ['#2b1d14', '#6b3e1f', '#c98f3c', '#3c3c46', '#a83a3a'], shirt: ['#2f7dd1', '#2f9e6b', '#e0703a', '#8a4fd1', '#d14f7a', '#3b3b3b'] };
let AVA = { skin: AVATAR_OPT.skin[0], hair: 'short', hairColor: AVATAR_OPT.hairColor[0], shirt: AVATAR_OPT.shirt[0] };
try { AVA = Object.assign(AVA, JSON.parse(localStorage.getItem('bp-avatar') || '{}')); } catch (e) { /* 저장 안 됨 */ }
function drawAvatar(g, cx, cy, a, dir, step) {
  const s = 2, X = Math.round(cx - 8 * s), Y = Math.round(cy - 14 * s);
  const r = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(X + x * s, Y + y * s, w * s, h * s); };
  g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(cx, cy + 1, 10, 4, 0, 0, Math.PI * 2); g.fill();
  const lg = step ? 1 : 0;
  r('#33384a', 5, 12, 2, 3 - lg); r('#33384a', 9, 12, 2, 2 + lg);
  r(a.shirt, 4, 8, 8, 5); r(a.skin, 3, 9, 1, 3); r(a.skin, 12, 9, 1, 3); r(a.skin, 4, 2, 8, 6);
  const hc = a.hair === 'cap' ? a.shirt : a.hairColor;
  if (a.hair === 'short' || a.hair === 'cap') { r(hc, 4, 1, 8, 2); r(hc, 3, 2, 1, 3); r(hc, 12, 2, 1, 3); }
  if (a.hair === 'long') { r(hc, 4, 1, 8, 2); r(hc, 3, 2, 1, 7); r(hc, 12, 2, 1, 7); }
  if (a.hair === 'bun') { r(hc, 4, 1, 8, 2); r(hc, 6, -1, 4, 2); r(hc, 3, 2, 1, 2); r(hc, 12, 2, 1, 2); }
  if (a.hair === 'cap') { r('#ffffff', 4, 3, 8, 1); if (dir !== 'up') r(hc, dir === 'left' ? 2 : dir === 'right' ? 10 : 5, 3, 4, 1); }
  if (dir === 'up') r(hc, 4, 2, 8, 5);
  else { const e = '#1f1f28'; if (dir === 'down') { r(e, 6, 5, 1, 1); r(e, 9, 5, 1, 1); r('#d98a7a', 7, 7, 2, 1); } if (dir === 'left') r(e, 5, 5, 1, 1); if (dir === 'right') r(e, 10, 5, 1, 1); }
}
function nameTag(g, x, y, text, mine) {
  g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = g.measureText(text).width + 10;
  g.fillStyle = mine ? 'rgba(31,122,90,.94)' : 'rgba(25,30,28,.78)'; g.fillRect(x - w / 2, y - 9, w, 18);
  g.fillStyle = '#fff'; g.fillText(text, x, y);
}

// ── 광장 상태와 창(패널) ──
const Plaza = {
  me: null,                       // ② 로그인하면 { role, name, ... }
  pos: { x: 20, y: 14.6, dir: 'down', moving: false },
  avatar: AVA, others: [], live: null,
  panels: {},
  register(key, def) { this.panels[key] = def; },
  role() { return this.me ? this.me.role : null; },
  panelFor(o) { return typeof o.panel === 'string' ? o.panel : (o.panel[this.role() || 'student']); },
  canOpen(o) { const r = this.role(); return !r || o.who === 'all' || o.who === r; },
  current: null,
  async open(key, opt) {
    opt = opt || {};
    const def = this.panels[key] || { title: (opt.object ? (opt.object.room ? '교무실 ' : '') + opt.object.name + ' · ' : '') + '준비 중', render: body => { body.innerHTML = '<p class="msg info">준비 중입니다. 뒤 단계에서 이 물건에 기능을 붙입니다.</p>'; } };
    const ov = BP.$('#overlay'), box = BP.$('.pbox', ov);
    this.current = { key, closable: opt.closable !== false };
    BP.$('#ptitle').textContent = def.title || opt.title || '';
    BP.$('#pclose').classList.toggle('hidden', opt.closable === false);
    box.classList.toggle('narrow', !!def.narrow);
    const body = BP.$('#pbody'); body.innerHTML = '';
    ov.classList.remove('hidden');
    for (const k in keys) keys[k] = false;
    box.focus();
    try { await def.render(body, opt); } catch (err) { body.innerHTML = `<p class="msg err">${BP.esc(err.message)}</p>`; }
    const first = BP.$('button, input, select, textarea', body); if (first && opt.focus !== false) first.focus();
  },
  close(force) {
    if (!this.current || (!this.current.closable && !force)) return;
    const def = this.panels[this.current.key];
    if (def && def.onClose && def.onClose() === false && !force) return;
    BP.$('#overlay').classList.add('hidden'); BP.$('#pbody').innerHTML = ''; this.current = null; cv.focus();
  },
  isOpen() { return !!this.current; },
  toast(text, ms) { const t = BP.$('#toast'); t.textContent = text; t.classList.remove('hidden'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.add('hidden'), ms || 2200); },
  openObject(o) {
    if (!this.canOpen(o)) return this.toast(o.who === 'teacher' ? '선생님만 열 수 있어요.' : '학생만 여는 곳이에요.');
    this.open(this.panelFor(o), { object: o });
  },
  goTo(o) { this.pos.x = o.spot[0]; this.pos.y = o.spot[1]; this.pos.dir = 'up'; target = null; },
  zoneOf(p) { const tx = Math.floor(p.x), ty = Math.floor(p.y); for (const k in ZONES) { const z = ZONES[k]; if (tx >= z.x0 && tx <= z.x1 && ty >= z.y0 && ty <= z.y1) return k; } return null; },
  hooks: { frame: [], login: [], logout: [] },
};
window.Plaza = Plaza;
BP.$('#pclose').onclick = () => Plaza.close();
BP.$('#overlay').addEventListener('mousedown', e => { if (e.target.id === 'overlay') Plaza.close(); });
document.addEventListener('keydown', e => {
  if (!Plaza.current) return;
  if (e.key === 'Escape') { e.preventDefault(); Plaza.close(); }
  if (e.key === 'Tab') { // 창 안에서만 돌기
    const list = BP.$$('button:not([disabled]):not(.hidden), input, select, textarea, a[href]', BP.$('.pbox')).filter(x => x.offsetParent);
    if (!list.length) return;
    const f = list[0], l = list[list.length - 1];
    if (e.shiftKey && document.activeElement === f) { e.preventDefault(); l.focus(); } else if (!e.shiftKey && document.activeElement === l) { e.preventDefault(); f.focus(); }
  }
});

// 장소 목록(걷기 어려울 때: 그 물건 앞으로 옮겨 가서 창을 연다)
Plaza.register('places', {
  title: '장소 목록', narrow: true,
  render(body) {
    const list = OBJECTS.filter(o => Plaza.canOpen(o));
    body.innerHTML = '<p class="note">누르면 그 물건 앞으로 옮겨 가서 창을 엽니다.</p>' + list.map(o => `<p><button class="btn ghost" data-go="${o.id}" style="width:100%;justify-content:flex-start">${BP.esc(o.room ? '교무실 ' + o.name : o.name)}</button></p>`).join('');
    body.addEventListener('click', e => { const bt = e.target.closest('[data-go]'); if (!bt) return; const o = OBJECTS.find(x => x.id === bt.dataset.go); Plaza.close(true); Plaza.goTo(o); Plaza.openObject(o); });
  },
});
BP.$('#btn-places').onclick = () => Plaza.open('places');
BP.$('#btn-avatar').onclick = () => Plaza.open('avatar');

// ── 걷기 ──
const keys = {};
let joyV = { x: 0, y: 0 }, target = null, near = null;
function blocked(x, y) {
  const R = 0.28;
  return [[x - R, y - R], [x + R, y - R], [x - R, y + R], [x + R, y + R]].some(([a, c]) => {
    const tx = Math.floor(a), ty = Math.floor(c);
    return tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS || BLOCK.has(M[ty][tx]);
  });
}
addEventListener('keydown', e => {
  if (Plaza.isOpen() || e.target.matches('input,textarea,select')) return;
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if ((k === 'f' || k === ' ') && near) { Plaza.openObject(near); return; }
  keys[k] = true; target = null;
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
BP.$('#act').onclick = () => { if (near) Plaza.openObject(near); };

// 휴대폰 조이스틱
(function joystick() {
  const joy = BP.$('#joy'), knob = BP.$('#knob');
  let id = null;
  const moveTo = t => {
    const r = joy.getBoundingClientRect();
    let dx = t.clientX - r.left - 62, dy = t.clientY - r.top - 62;
    const d = Math.hypot(dx, dy), m = 46;
    if (d > m) { dx = dx / d * m; dy = dy / d * m; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`; joyV = { x: dx / m, y: dy / m }; target = null;
  };
  joy.addEventListener('pointerdown', e => { id = e.pointerId; joy.setPointerCapture(id); moveTo(e); });
  joy.addEventListener('pointermove', e => { if (e.pointerId === id) moveTo(e); });
  const end = () => { id = null; joyV = { x: 0, y: 0 }; knob.style.transform = ''; };
  joy.addEventListener('pointerup', end); joy.addEventListener('pointercancel', end);
})();

// 카메라·크기
let dpr = 1, Z = 1, camX = 0, camY = 0, VW = 0, VH = 0;
function resize() {
  const r = cv.getBoundingClientRect();
  dpr = window.devicePixelRatio || 1; VW = r.width; VH = r.height;
  cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
  Z = Math.max(0.8, Math.min(2.2, VW / (24 * TS)));
}
addEventListener('resize', resize); resize();
// 누른 곳으로 걷기(물건을 누르면 그 앞으로 가서 창을 연다)
cv.addEventListener('pointerdown', e => {
  if (Plaza.isOpen()) return;
  const r = cv.getBoundingClientRect();
  const wx = (camX + (e.clientX - r.left) / Z) / TS, wy = (camY + (e.clientY - r.top) / Z) / TS;
  const o = OBJECTS.find(o2 => wx >= o2.x - 0.3 && wx <= o2.x + o2.w + 0.3 && wy >= o2.y - 1.2 && wy <= o2.y + o2.h + 0.3);
  target = o ? { x: o.spot[0], y: o.spot[1], obj: o, t: 0 } : { x: wx, y: wy, t: 0 };
});

// ── 그리기 반복 ──
let lastT = performance.now();
function frame(t) {
  const dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
  const p = Plaza.pos;
  let vx = 0, vy = 0;
  if (!Plaza.isOpen()) {
    vx = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0) + joyV.x;
    vy = (keys.arrowdown || keys.s ? 1 : 0) - (keys.arrowup || keys.w ? 1 : 0) + joyV.y;
    if (!vx && !vy && target) {
      const dx = target.x - p.x, dy = target.y - p.y, d = Math.hypot(dx, dy);
      target.t += dt;
      if (d < 0.12 || target.t > 8) { const o = target.obj; target = null; if (o && d < 0.6) { p.dir = 'up'; Plaza.openObject(o); } }
      else { vx = dx / d; vy = dy / d; }
    }
  }
  const len = Math.hypot(vx, vy);
  p.moving = len > 0.15;
  if (p.moving) {
    vx /= Math.max(1, len); vy /= Math.max(1, len);
    const sp = 4.4 * dt, ox = p.x, oy = p.y;
    if (!blocked(p.x + vx * sp, p.y)) p.x += vx * sp;
    if (!blocked(p.x, p.y + vy * sp)) p.y += vy * sp;
    p.dir = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : (vy > 0 ? 'down' : 'up');
    if (target && ox === p.x && oy === p.y) target.t += 0.5; // 막히면 곧 멈춤
  }
  // 가까운 물건
  near = Plaza.isOpen() ? null : OBJECTS.find(o => Math.hypot(o.spot[0] - p.x, o.spot[1] - p.y) < 1.5) || null;
  const hint = BP.$('#hint'), act = BP.$('#act');
  if (near) {
    hint.innerHTML = Plaza.canOpen(near) ? `<kbd>F</kbd> ${BP.esc(near.room ? '교무실 ' + near.name : near.name)} 열기` : `${BP.esc(near.name)} · ${near.who === 'teacher' ? '선생님만 열 수 있어요' : '학생만 여는 곳이에요'}`;
    hint.classList.remove('hidden'); act.classList.toggle('hidden', !Plaza.canOpen(near));
  } else { hint.classList.add('hidden'); act.classList.add('hidden'); }
  Plaza.hooks.frame.forEach(f => f(t));

  // 카메라가 아바타를 따라간다
  const vw = VW / Z, vh = VH / Z;
  camX = COLS * TS <= vw ? (COLS * TS - vw) / 2 : Math.max(0, Math.min(COLS * TS - vw, p.x * TS - vw / 2));
  camY = ROWS * TS <= vh ? (ROWS * TS - vh) / 2 : Math.max(0, Math.min(ROWS * TS - vh, p.y * TS - vh / 2));
  ctx.setTransform(dpr * Z, 0, 0, dpr * Z, -camX * dpr * Z, -camY * dpr * Z);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#5a9a4d'; ctx.fillRect(camX, camY, vw, vh);
  ctx.drawImage(bg, 0, 0);
  if (Plaza.live && Plaza.live.state === 'live') { ctx.strokeStyle = '#f0b429'; ctx.lineWidth = 4; for (const k in ZONES) { const z = ZONES[k]; ctx.strokeRect(z.x0 * TS, z.y0 * TS, (z.x1 - z.x0 + 1) * TS, (z.y1 - z.y0 + 1) * TS); } }
  const step = Math.floor(t / 180) % 2;
  const all = Plaza.others.map(o => { o.rx += (o.x - o.rx) * 0.25; o.ry += (o.y - o.ry) * 0.25; return { x: o.rx, y: o.ry, dir: o.dir, moving: o.moving, avatar: o.avatar, label: o.label, mine: false }; })
    .concat([{ x: p.x, y: p.y, dir: p.dir, moving: p.moving, avatar: Plaza.avatar, label: Plaza.me ? Plaza.me.label : '나', mine: true }])
    .sort((a, c) => a.y - c.y);
  all.forEach(a => drawAvatar(ctx, a.x * TS, a.y * TS, a.avatar, a.dir, a.moving ? step : 0));
  all.forEach(a => nameTag(ctx, a.x * TS, a.y * TS - 38, a.label, a.mine));
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
cv.tabIndex = 0;
