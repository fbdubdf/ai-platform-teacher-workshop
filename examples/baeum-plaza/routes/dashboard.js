// ④단계: 성취 상태 대시보드(교사: 자기 반) · 내 성취(학생: 자기 것만)
const express = require('express');
const store = require('../lib/store');
const L = require('../lib/level');
const { today, addDays, dateOf } = require('../lib/time');
const { need } = require('../lib/auth');
const r = express.Router();

const std = () => store.read('standards.json', []);
const attempts = () => store.read('attempts.json', []);
function myStudents(user) { return store.read('students.json', []).filter(s => (user.classes || []).includes(s.class)).sort((a, b) => a.number - b.number); }

function grid(user) {
  const all = attempts(), stds = std(), studs = myStudents(user);
  const ids = new Set(studs.map(s => s.id));
  const mine = all.filter(a => ids.has(a.studentId));
  const students = studs.map(s => {
    const cells = {};
    stds.forEach(st => { cells[st.code] = L.estimate(mine, s.id, st.code); });
    return { id: s.id, class: s.class, number: s.number, name: s.name, cells };
  });
  // 반 평균 정답률: "자료 부족"이 아닌 학생들의 최근 정답률 평균
  const avg = stds.map(st => {
    const rates = students.map(x => x.cells[st.code]).filter(c => c.level !== L.TOO_FEW).map(c => c.rate);
    return { code: st.code, area: st.area, rate: rates.length ? Math.round(rates.reduce((p, c) => p + c, 0) / rates.length * 10) / 10 : null, n: rates.length };
  });
  return { all: mine, stds, students, avg };
}

r.get('/dashboard', need('teacher'), (req, res) => {
  const { all, stds, students, avg } = grid(req.user);
  const qs = store.read('questions.json', []);
  // 가장 많이 틀린 문항 5개 + 학생들이 고른 오답 분포
  const stat = {};
  all.forEach(a => {
    const s = stat[a.questionId] = stat[a.questionId] || { total: 0, wrong: 0, picks: {} };
    s.total += 1;
    if (!a.correct) { s.wrong += 1; s.picks[a.chosen] = (s.picks[a.chosen] || 0) + 1; }
  });
  const missed = Object.entries(stat).sort((a, b) => b[1].wrong - a[1].wrong).slice(0, 5).map(([id, s]) => {
    const q = qs.find(x => x.id === id) || { text: '(지운 문항)', options: [], type: '' };
    const opts = q.options.map((o, k) => {
      const key = q.type === 'OX' ? o : String(k + 1);
      return { key, text: o, count: s.picks[key] || 0, answer: key === q.answer };
    });
    return { id, standardCode: q.standardCode, text: q.text, total: s.total, wrong: s.wrong, options: opts };
  });
  // 최근 7일 동안 퀴즈를 안 푼 학생(참여 여부만)
  const since = addDays(today(), -7);
  const last = {};
  all.forEach(a => { const d = dateOf(a.at); if (!last[a.studentId] || last[a.studentId] < d) last[a.studentId] = d; });
  const inactive = students.filter(s => !last[s.id] || last[s.id] <= since).map(s => ({ id: s.id, number: s.number, name: s.name, last: last[s.id] || null }));
  res.json({
    standards: stds.map(s => ({ code: s.code, area: s.area, statement: s.statement, source: s.source })),
    students, avg, missed, inactive, since, today: today(),
    rule: L.ruleText(), label: L.LABEL, official: L.OFFICIAL, order: L.ORDER,
  });
});

// 학생 한 명의 성취기준별 변화(주 단위: 그 주 일요일까지의 기록으로 계산)
function weekly(all, studentId, stds) {
  const mine = all.filter(a => a.studentId === studentId);
  if (!mine.length) return { weeks: [], rows: [] };
  const first = mine.map(a => dateOf(a.at)).sort()[0];
  const d0 = new Date(first + 'T00:00:00Z');
  const monday = addDays(first, -((d0.getUTCDay() + 6) % 7));
  const weeks = [];
  for (let w = monday; w <= today(); w = addDays(w, 7)) weeks.push({ start: w, end: addDays(w, 6) });
  const rows = stds.map(st => ({ code: st.code, cells: weeks.map(w => L.estimate(mine, studentId, st.code, w.end)) }));
  return { weeks, rows };
}

r.get('/dashboard/student/:id', need('teacher'), (req, res) => {
  const s = myStudents(req.user).find(x => x.id === req.params.id);
  if (!s) return res.status(403).json({ error: '내 반 학생이 아닙니다.' });
  const stds = std();
  res.json(Object.assign({ student: { id: s.id, number: s.number, name: s.name, class: s.class }, label: L.LABEL }, weekly(attempts(), s.id, stds)));
});

function tip(c) {
  if (c.level === L.TOO_FEW) return `이 성취기준 퀴즈를 ${L.MIN_ATTEMPTS}번 이상 풀어 보기`;
  if (c.level === L.BELOW || c.level === 'E') return '기초 문항부터 다시 풀고, 복습함을 먼저 비우기';
  if (c.level === 'D' || c.level === 'C') return '보통 문항에 도전해 보기';
  return '심화 문항으로 새로운 상황에 적용해 보기';
}

r.get('/my', need('student'), (req, res) => {
  const all = attempts().filter(a => a.studentId === req.user.id);
  res.json({
    standards: std().map(s => {
      const c = L.estimate(all, req.user.id, s.code);
      return { code: s.code, area: s.area, statement: s.statement, level: c.level, rate: c.rate, n: c.n, next: tip(c) };
    }),
    rule: L.ruleText(), label: L.LABEL, official: L.OFFICIAL,
  });
});

module.exports = r;
