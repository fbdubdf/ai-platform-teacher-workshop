// ③단계: 퀴즈·복습(학생만). 채점은 서버에서 하고, 정답은 고르기 전에는 보내지 않는다.
const express = require('express');
const crypto = require('crypto');
const store = require('../lib/store');
const review = require('../lib/review');
const { nowKst, today, daysBetween } = require('../lib/time');
const { need } = require('../lib/auth');
const r = express.Router();
const S = need('student');

const quizzes = new Map(); // quizId → { studentId, ids, done:{}, streak, correct, at }
const qs = () => store.read('questions.json', []);
const attempts = () => store.read('attempts.json', []);

function publicQ(q) { // 정답·해설 빼고
  return { id: q.id, standardCode: q.standardCode, type: q.type, difficulty: q.difficulty, text: q.text, options: q.options };
}
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function answerText(q) { return q.type === 'OX' ? q.answer : q.options[Number(q.answer) - 1]; }
function record(studentId, q, chosen, correct, seconds, mode) {
  const list = attempts();
  const a = { id: 'A' + Date.now().toString(36) + crypto.randomBytes(2).toString('hex'), studentId, questionId: q.id, standardCode: q.standardCode,
    correct, chosen: String(chosen), seconds: Math.max(0, Math.min(3600, Math.round(Number(seconds) || 0))), at: nowKst(), mode };
  store.write('attempts.json', list.concat([a]));
  return a;
}
function cleanOld() { const t = Date.now() - 3 * 3600e3; for (const [k, v] of quizzes) if (v.at < t) quizzes.delete(k); }

r.get('/quiz/standards', S, (req, res) => {
  const all = qs();
  res.json(store.read('standards.json', []).map(s => ({ code: s.code, area: s.area, statement: s.statement, count: all.filter(q => q.standardCode === s.code).length }))
    .filter(s => s.count));
});

r.post('/quiz/start', S, (req, res) => {
  cleanOld();
  const b = req.body || {};
  let pool = qs();
  if (b.mode === 'standard') pool = pool.filter(q => q.standardCode === b.code);
  if (!pool.length) return res.status(400).json({ error: '풀 문제가 없습니다.' });
  let picked;
  if (b.mode === 'standard') picked = shuffle(pool).slice(0, 5);
  else { // 오늘의 퀴즈: 여러 성취기준에서 고르게 5문제
    const by = {};
    shuffle(pool).forEach(q => { (by[q.standardCode] = by[q.standardCode] || []).push(q); });
    picked = [];
    const codes = shuffle(Object.keys(by));
    while (picked.length < 5 && codes.some(c => by[c].length)) codes.forEach(c => { if (picked.length < 5 && by[c].length) picked.push(by[c].shift()); });
  }
  const quizId = crypto.randomBytes(12).toString('hex');
  quizzes.set(quizId, { studentId: req.user.id, ids: picked.map(q => q.id), done: {}, streak: 0, correct: 0, at: Date.now() });
  res.json({ quizId, questions: picked.map(publicQ) });
});

r.post('/quiz/answer', S, (req, res) => {
  const b = req.body || {};
  const z = quizzes.get(String(b.quizId || ''));
  if (!z || z.studentId !== req.user.id) return res.status(404).json({ error: '퀴즈를 찾을 수 없습니다. 다시 시작해 주세요.' });
  if (!z.ids.includes(b.questionId)) return res.status(400).json({ error: '이 퀴즈의 문제가 아닙니다.' });
  if (z.done[b.questionId]) return res.status(409).json({ error: '이미 답한 문제입니다.' });
  const q = qs().find(x => x.id === b.questionId);
  const chosen = String(b.chosen || '');
  const correct = chosen === q.answer;
  record(req.user.id, q, chosen, correct, b.seconds, 'quiz');
  z.done[q.id] = correct;
  z.streak = correct ? z.streak + 1 : 0;
  if (correct) z.correct += 1;
  const cheer = z.streak >= 2 ? `${z.streak}연속!` : correct ? '맞았어요!' : '괜찮아요, 복습함에 넣어 둘게요.';
  res.json({ correct, answer: q.answer, answerText: answerText(q), explanation: q.explanation, reviewHint: q.reviewHint, streak: z.streak, cheer });
});

r.post('/quiz/finish', S, (req, res) => {
  const z = quizzes.get(String((req.body || {}).quizId || ''));
  if (!z || z.studentId !== req.user.id) return res.status(404).json({ error: '퀴즈를 찾을 수 없습니다.' });
  quizzes.delete((req.body || {}).quizId);
  const total = z.ids.length, score = z.correct;
  const ratio = total ? score / total : 0;
  const stars = ratio >= 0.8 ? 3 : ratio >= 0.5 ? 2 : 1;
  const all = attempts();
  const before = new Set(review.badges(all.filter(a => a.at < new Date(z.at + 9 * 3600e3).toISOString().slice(0, 19) + '+09:00'), req.user.id).map(x => x.key));
  const now = review.badges(all, req.user.id);
  res.json({ score, total, stars, newBadges: now.filter(x => !before.has(x.key)), wrong: z.ids.filter(id => z.done[id] === false) });
});

r.get('/student/home', S, (req, res) => {
  const all = attempts();
  res.json({ reviewDue: review.due(all, req.user.id).length, badges: review.badges(all, req.user.id) });
});

r.get('/review', S, (req, res) => {
  const all = attempts(), list = qs(), d = today();
  const items = review.due(all, req.user.id).map(x => {
    const q = list.find(y => y.id === x.questionId);
    return q && Object.assign(publicQ(q), { step: x.step, due: x.due, late: daysBetween(x.due, d) });
  }).filter(Boolean);
  res.json({ items, intervals: review.INTERVALS });
});

r.post('/review/answer', S, (req, res) => {
  const b = req.body || {};
  const item = review.due(attempts(), req.user.id).find(x => x.questionId === b.questionId);
  if (!item) return res.status(400).json({ error: '오늘 복습할 문제가 아닙니다.' });
  const q = qs().find(x => x.id === b.questionId);
  const chosen = String(b.chosen || '');
  const correct = chosen === q.answer;
  record(req.user.id, q, chosen, correct, b.seconds, 'review');
  const after = review.box(attempts(), req.user.id).find(x => x.questionId === q.id);
  const next = !after ? '복습함에서 졸업했어요!' : `다음 복습: ${daysBetween(today(), after.due)}일 뒤(${after.due})`;
  res.json({ correct, answer: q.answer, answerText: answerText(q), explanation: q.explanation, reviewHint: q.reviewHint, next });
});

module.exports = r;
