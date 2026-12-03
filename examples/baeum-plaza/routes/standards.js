// ②단계: 성취기준·문항 관리(교사만). 성취기준 코드·문구는 seed와 교사가 입력한 것만 쓴다.
const express = require('express');
const store = require('../lib/store');
const csv = require('../lib/csv');
const { need } = require('../lib/auth');
const r = express.Router();
// 이 라우터가 맡은 주소만 교사로 막는다(r.use(need)만 쓰면 /api 아래 다른 기능까지 막혀 학생이 403을 받는다)
r.use((req, res, next) => (/^\/(standards|questions)/.test(req.path) ? need('teacher')(req, res, next) : next()));

const LEVELS = ['A', 'B', 'C', 'D', 'E'];
const SOURCES = ['예시', '교육과정 문서'];
const HEAD = ['코드', '과목', '영역', '성취기준', '수준A', '수준B', '수준C', '수준D', '수준E', '출처', '메모'];

const standards = () => store.read('standards.json', []);
const questions = () => store.read('questions.json', []);

function clean(b) {
  const levels = {};
  LEVELS.forEach(l => { levels[l] = String((b.levels || {})[l] || '').trim(); });
  return {
    code: String(b.code || '').trim(), subject: String(b.subject || '').trim(), area: String(b.area || '').trim(),
    statement: String(b.statement || '').trim(), levels,
    source: SOURCES.includes(b.source) ? b.source : '교육과정 문서', note: String(b.note || '').trim(),
  };
}
function problem(s) {
  if (!s.code) return '코드가 비어 있습니다.';
  if (s.code.length > 40) return '코드가 너무 깁니다.';
  if (!s.area) return '영역이 비어 있습니다.';
  if (!s.statement) return '성취기준 문장이 비어 있습니다.';
  return null;
}

r.get('/standards', (req, res) => {
  const qs = questions();
  res.json(standards().map(s => Object.assign({}, s, { questionCount: qs.filter(q => q.standardCode === s.code).length })));
});

r.post('/standards', (req, res) => {
  const s = clean(req.body || {});
  const p = problem(s);
  if (p) return res.status(400).json({ error: p });
  const list = standards();
  if (list.some(x => x.code === s.code)) return res.status(409).json({ error: `코드 ${s.code}는 이미 있습니다.` });
  store.write('standards.json', list.concat([s]));
  res.json({ ok: true });
});

r.put('/standards/:code', (req, res) => {
  const list = standards();
  const i = list.findIndex(x => x.code === req.params.code);
  if (i < 0) return res.status(404).json({ error: '없는 성취기준입니다.' });
  const s = clean(Object.assign({}, req.body, { code: req.params.code })); // 코드는 바꾸지 않는다(문항·기록이 코드에 이어져 있음)
  const p = problem(s);
  if (p) return res.status(400).json({ error: p });
  list[i] = s;
  store.write('standards.json', list.slice());
  res.json({ ok: true });
});

r.delete('/standards/:code', (req, res) => {
  const n = questions().filter(q => q.standardCode === req.params.code).length;
  if (n) return res.status(409).json({ error: `이 성취기준에 문항 ${n}개가 이어져 있어 지울 수 없습니다. 문항을 먼저 다른 성취기준으로 옮기세요.` });
  const list = standards().filter(x => x.code !== req.params.code);
  store.write('standards.json', list);
  res.json({ ok: true });
});

r.get('/standards.csv', (req, res) => {
  const rows = [HEAD].concat(standards().map(s => [s.code, s.subject, s.area, s.statement].concat(LEVELS.map(l => s.levels[l] || ''), [s.source, s.note || ''])));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', "attachment; filename*=UTF-8''" + encodeURIComponent('성취기준.csv'));
  res.send(csv.stringify(rows));
});

function preview(text) {
  const rows = csv.parse(text);
  if (!rows.length) return { error: '빈 파일입니다.' };
  const head = rows[0].map(h => h.trim());
  const idx = name => head.indexOf(name);
  if (idx('코드') < 0 || idx('성취기준') < 0) return { error: '첫 줄(머리글)에 "코드"와 "성취기준"이 있어야 합니다. 내보내기 한 파일 모양을 따라 주세요.' };
  const have = new Set(standards().map(s => s.code));
  const seen = new Set();
  const out = rows.slice(1).map((r, k) => {
    const g = name => (idx(name) >= 0 ? (r[idx(name)] || '').trim() : '');
    const s = clean({ code: g('코드'), subject: g('과목'), area: g('영역'), statement: g('성취기준'), source: g('출처') || '교육과정 문서', note: g('메모'),
      levels: { A: g('수준A'), B: g('수준B'), C: g('수준C'), D: g('수준D'), E: g('수준E') } });
    let error = problem(s);
    if (!error && have.has(s.code)) error = '이미 있는 코드(중복)';
    if (!error && seen.has(s.code)) error = '파일 안에서 코드 중복';
    seen.add(s.code);
    return { line: k + 2, item: s, error };
  });
  return { rows: out, ok: out.filter(x => !x.error).length, bad: out.filter(x => x.error).length };
}

r.post('/standards/import-preview', (req, res) => {
  const p = preview((req.body || {}).csv);
  if (p.error) return res.status(400).json(p);
  res.json(p);
});

r.post('/standards/import', (req, res) => {
  const p = preview((req.body || {}).csv);
  if (p.error) return res.status(400).json(p);
  const add = p.rows.filter(x => !x.error).map(x => x.item);
  store.write('standards.json', standards().concat(add));
  res.json({ ok: true, added: add.length, skipped: p.bad });
});

// 문항
function cleanQ(b) {
  const type = b.type === 'OX' ? 'OX' : '객관식';
  let options = type === 'OX' ? ['O', 'X'] : (Array.isArray(b.options) ? b.options : []).map(o => String(o).trim()).filter(Boolean);
  return {
    standardCode: String(b.standardCode || '').trim(), type,
    difficulty: ['기초', '보통', '심화'].includes(b.difficulty) ? b.difficulty : '기초',
    text: String(b.text || '').trim(), options, answer: String(b.answer || '').trim(),
    explanation: String(b.explanation || '').trim(), reviewHint: String(b.reviewHint || '').trim(),
  };
}
function qProblem(q) {
  if (!standards().some(s => s.code === q.standardCode)) return '있는 성취기준 코드 하나에 연결해야 합니다.';
  if (!q.text) return '문제 글이 비어 있습니다.';
  if (q.type === 'OX' && !['O', 'X'].includes(q.answer)) return 'OX 문항의 정답은 O 또는 X입니다.';
  if (q.type === '객관식') {
    if (q.options.length < 2) return '보기를 2개 이상 넣어 주세요.';
    const n = Number(q.answer);
    if (!Number.isInteger(n) || n < 1 || n > q.options.length) return '정답은 보기 번호(1부터)로 넣어 주세요.';
  }
  return null;
}

r.get('/questions', (req, res) => {
  const code = req.query.code;
  res.json(questions().filter(q => !code || q.standardCode === code));
});

r.post('/questions', (req, res) => {
  const q = cleanQ(req.body || {});
  const p = qProblem(q);
  if (p) return res.status(400).json({ error: p });
  const list = questions();
  let n = list.length + 1;
  while (list.some(x => x.id === 'Q' + String(n).padStart(2, '0'))) n++;
  q.id = 'Q' + String(n).padStart(2, '0');
  store.write('questions.json', list.concat([q]));
  res.json({ ok: true, id: q.id });
});

r.put('/questions/:id', (req, res) => {
  const list = questions();
  const i = list.findIndex(x => x.id === req.params.id);
  if (i < 0) return res.status(404).json({ error: '없는 문항입니다.' });
  const q = cleanQ(req.body || {});
  const p = qProblem(q);
  if (p) return res.status(400).json({ error: p });
  q.id = req.params.id;
  list[i] = q;
  store.write('questions.json', list.slice());
  res.json({ ok: true });
});

module.exports = r;
