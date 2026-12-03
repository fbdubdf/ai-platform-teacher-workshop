// ⑤단계: 질문 추천 API. 규칙과 질문 은행으로만 추천하고, 추천마다 이유를 붙인다.
const express = require('express');
const store = require('../lib/store');
const rec = require('../lib/recommend');
const L = require('../lib/level');
const { nowKst } = require('../lib/time');
const { need } = require('../lib/auth');
const r = express.Router();

const attempts = () => store.read('attempts.json', []);
const standards = () => store.read('standards.json', []);
function myStudents(user) { return store.read('students.json', []).filter(s => (user.classes || []).includes(s.class)); }

r.get('/recommend/class', need('teacher'), (req, res) => {
  const code = String(req.query.code || '');
  const st = standards().find(s => s.code === code);
  if (!st) return res.status(404).json({ error: '성취기준을 골라 주세요.' });
  const out = rec.forClass(attempts(), myStudents(req.user), code);
  out.saved = store.read('lesson_questions.json', []).filter(q => q.standardCode === code).slice(-10).reverse();
  out.order = L.ORDER; out.label = L.LABEL;
  res.json(out);
});

r.post('/lesson-questions', need('teacher'), (req, res) => {
  const b = req.body || {};
  const text = String(b.text || '').trim();
  if (!text || text.length > 300) return res.status(400).json({ error: '질문은 1~300자로 써 주세요.' });
  if (!standards().some(s => s.code === b.code)) return res.status(400).json({ error: '없는 성취기준입니다.' });
  const list = store.read('lesson_questions.json', []);
  list.push({ id: store.newId('LQ'), standardCode: b.code, text, tier: String(b.tier || ''), savedAt: nowKst(), savedBy: req.user.name });
  store.write('lesson_questions.json', list);
  res.json({ ok: true });
});

r.get('/recommend/student/:id', need('teacher'), (req, res) => {
  const s = myStudents(req.user).find(x => x.id === req.params.id);
  if (!s) return res.status(403).json({ error: '내 반 학생이 아닙니다.' });
  res.json(rec.forStudent(attempts(), s.id, standards()));
});

r.get('/recommend/next', need('student'), (req, res) => {
  res.json(rec.nextForStudent(attempts(), req.user.id, standards(), store.read('questions.json', [])));
});

module.exports = r;
