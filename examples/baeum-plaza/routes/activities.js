// ⑥단계: 수업 활동(실시간 OX, 짧은 글 제출, 모둠 활동, 발표)과 교사 관찰 메모.
// 모든 기록에는 날짜, 성취기준 코드, 기록한 사람이 붙는다. 사진·음성·위치는 받지 않는다. 관찰 메모는 교사만 본다.
const express = require('express');
const store = require('../lib/store');
const { nowKst, today } = require('../lib/time');
const { need } = require('../lib/auth');
const plaza = () => require('./plaza'); // ⑧ 광장 OX(구역에 선 학생)
const r = express.Router();
const T = need('teacher'), S = need('student');

const KINDS = ['실시간 OX', '짧은 글 제출', '모둠 활동', '발표'];
const SELF = ['잘함', '보통', '어려움'];
const acts = () => store.read('activities.json', []);
const subs = () => store.read('submissions.json', []);
const obs = () => store.read('observations.json', []);
const stdCodes = () => new Set(store.read('standards.json', []).map(s => s.code));
function myStudents(user) { return store.read('students.json', []).filter(s => (user.classes || []).includes(s.class)); }
function saveAct(a) { store.write('activities.json', acts().map(x => (x.id === a.id ? a : x))); }
function findAct(id) { return acts().find(a => a.id === id); }

// ⑨ 광장 OX: 마감(또는 정답 공개) 때 O·X 구역에 선 학생의 답을 수업 활동 기록으로 저장
function savePlazaAnswers(a, user) {
  if (a.kind !== '실시간 OX' || a.state !== 'live') return;
  const ans = plaza().zoneAnswers(user.classes);
  if (!ans.size) return;
  const list = subs();
  for (const [studentId, answer] of ans) {
    if (list.some(x => x.activityId === a.id && x.studentId === studentId)) continue;
    list.push({ id: store.newId('SUB'), activityId: a.id, studentId, standardCode: a.standardCode, date: today(), kind: 'OX', answer, recordedBy: '광장 OX(구역)', at: nowKst() });
  }
  store.write('submissions.json', list.slice());
}

// ── 교사 ──
r.get('/activities', T, (req, res) => {
  const s = subs();
  res.json({
    kinds: KINDS,
    activities: acts().slice().reverse().map(a => Object.assign({}, a, { submissions: s.filter(x => x.activityId === a.id).length })),
    past: store.read('activity_logs.json', []).slice().sort((a, b) => (a.date < b.date ? 1 : -1)),
  });
});

r.post('/activities', T, (req, res) => {
  const b = req.body || {};
  const a = {
    id: store.newId('ACT'), date: /^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : today(),
    name: String(b.name || '').trim().slice(0, 60), standardCode: String(b.standardCode || ''), kind: b.kind,
    state: 'ready', createdBy: req.user.name, createdAt: nowKst(),
  };
  if (!a.name) return res.status(400).json({ error: '활동 이름을 써 주세요.' });
  if (!stdCodes().has(a.standardCode)) return res.status(400).json({ error: '연결할 성취기준을 골라 주세요.' });
  if (!KINDS.includes(a.kind)) return res.status(400).json({ error: '활동 종류를 골라 주세요.' });
  if (a.kind === '실시간 OX') {
    const ox = b.ox || {};
    a.ox = { text: String(ox.text || '').trim().slice(0, 300), answer: ox.answer === 'X' ? 'X' : 'O', explanation: String(ox.explanation || '').trim().slice(0, 300) };
    if (!a.ox.text) return res.status(400).json({ error: 'OX 문제를 써 주세요.' });
  }
  store.write('activities.json', acts().concat([a]));
  res.json({ ok: true, id: a.id });
});

// 상태 바꾸기: start(시작/열기) · reveal(정답 공개) · close(마감)
r.post('/activities/:id/:action', T, (req, res, next) => {
  const a = findAct(req.params.id);
  if (!a) return res.status(404).json({ error: '없는 활동입니다.' });
  const act = req.params.action;
  if (act === 'start') {
    if (a.kind === '실시간 OX') acts().filter(x => x.kind === '실시간 OX' && x.state === 'live' && x.id !== a.id).forEach(x => saveAct(Object.assign(x, { state: 'closed' })));
    a.state = 'live';
  } else if (act === 'reveal' && a.kind === '실시간 OX') { savePlazaAnswers(a, req.user); a.state = 'revealed'; }
  else if (act === 'close') { if (a.state === 'live') savePlazaAnswers(a, req.user); a.state = 'closed'; }
  else return next();
  saveAct(a);
  res.json({ ok: true, state: a.state });
});

r.get('/activities/:id/tally', T, (req, res) => {
  const a = findAct(req.params.id);
  if (!a) return res.status(404).json({ error: '없는 활동입니다.' });
  const list = subs().filter(x => x.activityId === a.id);
  const total = myStudents(req.user).length;
  let O = list.filter(x => x.answer === 'O').length, X = list.filter(x => x.answer === 'X').length;
  if (a.state === 'live') for (const [sid, z] of plaza().zoneAnswers(req.user.classes)) if (!list.some(x => x.studentId === sid)) { if (z === 'O') O++; else X++; }
  res.json({ state: a.state, O, X, notYet: Math.max(0, total - O - X), total });
});

r.get('/activities/:id/submissions', T, (req, res) => {
  const studs = myStudents(req.user);
  res.json(subs().filter(x => x.activityId === req.params.id).map(x => {
    const s = studs.find(y => y.id === x.studentId) || {};
    return Object.assign({ number: s.number, name: s.name }, x);
  }));
});

r.get('/observations', T, (req, res) => {
  const studs = myStudents(req.user);
  res.json(obs().slice(-30).reverse().map(o => { const s = studs.find(y => y.id === o.studentId) || {}; return Object.assign({ number: s.number, name: s.name }, o); }));
});

r.post('/observations', T, (req, res) => {
  const b = req.body || {};
  if (!myStudents(req.user).some(s => s.id === b.studentId)) return res.status(400).json({ error: '학생을 골라 주세요.' });
  if (!stdCodes().has(b.standardCode)) return res.status(400).json({ error: '성취기준을 골라 주세요.' });
  const fact = String(b.fact || '').trim();
  if (!fact) return res.status(400).json({ error: '사실 한 줄을 써 주세요.' });
  if (fact.length > 200) return res.status(400).json({ error: '200자 안으로 짧게 써 주세요.' });
  const o = { id: store.newId('OBS'), studentId: b.studentId, standardCode: b.standardCode, date: /^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : today(),
    fact, recordedBy: req.user.name, at: nowKst() };
  store.write('observations.json', obs().concat([o]));
  res.json({ ok: true });
});

r.get('/students', T, (req, res) => {
  res.json(myStudents(req.user).sort((a, b) => a.number - b.number).map(s => ({ id: s.id, class: s.class, number: s.number, name: s.name })));
});

// ── 학생 ──
r.get('/live', S, (req, res) => {
  const all = acts();
  const ox = all.filter(a => a.kind === '실시간 OX' && (a.state === 'live' || a.state === 'revealed')).pop();
  const mine = subs().filter(x => x.studentId === req.user.id);
  const out = { ox: null, writing: [] };
  if (ox) {
    const my = mine.find(x => x.activityId === ox.id);
    out.ox = { id: ox.id, name: ox.name, standardCode: ox.standardCode, text: ox.ox.text, state: ox.state, myAnswer: my ? my.answer : null };
    if (ox.state === 'revealed') Object.assign(out.ox, { answer: ox.ox.answer, explanation: ox.ox.explanation });
  }
  out.writing = all.filter(a => a.kind === '짧은 글 제출' && a.state === 'live').map(a => {
    const my = mine.find(x => x.activityId === a.id);
    return { id: a.id, name: a.name, standardCode: a.standardCode, date: a.date, mine: my ? { text: my.text, selfCheck: my.selfCheck } : null };
  });
  res.json(out);
});

r.post('/live/answer', S, (req, res) => {
  const b = req.body || {};
  const a = findAct(b.activityId);
  if (!a || a.kind !== '실시간 OX' || a.state !== 'live') return res.status(400).json({ error: '지금은 답할 수 없습니다.' });
  if (!['O', 'X'].includes(b.answer)) return res.status(400).json({ error: 'O 또는 X를 골라 주세요.' });
  const list = subs();
  const old = list.find(x => x.activityId === a.id && x.studentId === req.user.id);
  if (old) { old.answer = b.answer; old.at = nowKst(); store.write('submissions.json', list.slice()); }
  else store.write('submissions.json', list.concat([{ id: store.newId('SUB'), activityId: a.id, studentId: req.user.id, standardCode: a.standardCode, date: today(),
    kind: 'OX', answer: b.answer, recordedBy: '학생 제출', at: nowKst() }]));
  res.json({ ok: true });
});

r.post('/submissions', S, (req, res) => {
  const b = req.body || {};
  const a = findAct(b.activityId);
  if (!a || a.kind !== '짧은 글 제출' || a.state !== 'live') return res.status(400).json({ error: '지금은 제출할 수 없습니다.' });
  const text = String(b.text || '').trim();
  if (!text) return res.status(400).json({ error: '글을 써 주세요.' });
  if ([...text].length > 500) return res.status(400).json({ error: '500자까지 쓸 수 있어요.' });
  if (!SELF.includes(b.selfCheck)) return res.status(400).json({ error: '자기 평가(잘함·보통·어려움)를 골라 주세요.' });
  const list = subs();
  const old = list.find(x => x.activityId === a.id && x.studentId === req.user.id);
  if (old) { Object.assign(old, { text, selfCheck: b.selfCheck, at: nowKst() }); store.write('submissions.json', list.slice()); }
  else store.write('submissions.json', list.concat([{ id: store.newId('SUB'), activityId: a.id, studentId: req.user.id, standardCode: a.standardCode, date: today(),
    kind: '글', text, selfCheck: b.selfCheck, recordedBy: '학생 제출', at: nowKst() }]));
  res.json({ ok: true });
});

module.exports = r;
