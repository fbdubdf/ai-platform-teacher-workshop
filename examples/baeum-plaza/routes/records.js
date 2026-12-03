// ⑦단계: 학생부 근거 모으기와 교사 작성 칸 저장. 문장을 만들어 주는 기능은 없다(AI 초안·자동 생성·근거 이어 붙이기 없음).
const express = require('express');
const store = require('../lib/store');
const L = require('../lib/level');
const { nowKst, addDays, today, dateOf } = require('../lib/time');
const { need } = require('../lib/auth');
const r = express.Router();
const T = need('teacher');

const DEFAULT_SETTINGS = { byteRule: { hangul: 3, ascii: 1, etc: 3 }, byteLimit: 1500, longSentence: 80 };
function settings() { return Object.assign({}, DEFAULT_SETTINGS, store.read('settings.json', {})); }
function myStudent(user, id) { return store.read('students.json', []).find(s => s.id === id && (user.classes || []).includes(s.class)); }

// 근거 모으기: 퀴즈(추정 단계 변화) · 수업 활동(제출·OX·지난 기록) · 교사 관찰 메모
function evidence(studentId) {
  const out = [];
  const stds = store.read('standards.json', []);
  const atts = store.read('attempts.json', []).filter(a => a.studentId === studentId);
  if (atts.length) {
    const first = atts.map(a => dateOf(a.at)).sort()[0];
    const d0 = new Date(first + 'T00:00:00Z');
    let w = addDays(first, -((d0.getUTCDay() + 6) % 7));
    const prev = {};
    for (; w <= today(); w = addDays(w, 7)) {
      const end = addDays(w, 6) > today() ? today() : addDays(w, 6);
      stds.forEach(s => {
        const c = L.estimate(atts, studentId, s.code, end);
        if (c.level === L.TOO_FEW || prev[s.code] === c.level) return;
        const n = atts.filter(a => a.standardCode === s.code && dateOf(a.at) >= w && dateOf(a.at) <= end).length;
        if (!n) return;
        out.push({ id: `quiz:${s.code}:${w}`, date: end, code: s.code, source: '퀴즈', kind: '추정 단계 변화',
          text: `${prev[s.code] ? prev[s.code] + ' → ' : ''}${c.level} (${L.LABEL}, 최근 ${c.n}번 정답률 ${c.rate}%, 이 주 풀이 ${n}번)` });
        prev[s.code] = c.level;
      });
    }
  }
  const acts = store.read('activities.json', []);
  store.read('submissions.json', []).filter(x => x.studentId === studentId).forEach(x => {
    const a = acts.find(y => y.id === x.activityId) || {};
    out.push({ id: 'sub:' + x.id, date: x.date, code: x.standardCode, source: '수업 활동', kind: x.kind === 'OX' ? '실시간 OX' : '제출한 글',
      text: x.kind === 'OX' ? `${a.name || 'OX'}: ${x.answer}를 고름${a.ox ? (a.ox.answer === x.answer ? '(정답)' : '(오답)') : ''}` : `${a.name || '글 제출'}: ${x.text}`,
      selfCheck: x.selfCheck || '' });
  });
  store.read('activity_logs.json', []).filter(x => x.studentId === studentId).forEach(x => {
    out.push({ id: 'log:' + x.id, date: x.date, code: x.standardCode, source: x.kind === '관찰' ? '교사 관찰' : '수업 활동', kind: `${x.kind} · ${x.activity}`,
      text: x.fact, selfCheck: x.selfCheck || '', by: x.recordedBy });
  });
  store.read('observations.json', []).filter(x => x.studentId === studentId).forEach(x => {
    out.push({ id: 'obs:' + x.id, date: x.date, code: x.standardCode, source: '교사 관찰', kind: '관찰 메모', text: x.fact, by: x.recordedBy });
  });
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

r.get('/records/:studentId', T, (req, res) => {
  const s = myStudent(req.user, req.params.studentId);
  if (!s) return res.status(403).json({ error: '내 반 학생이 아닙니다.' });
  const q = req.query;
  let list = evidence(s.id);
  if (q.code) list = list.filter(e => e.code === q.code);
  if (q.from) list = list.filter(e => e.date >= q.from);
  if (q.to) list = list.filter(e => e.date <= q.to);
  // ⑩ 열람 기록: 누가, 언제, 어느 학생의 근거를 봤는지(같은 교사·학생은 10분에 한 번만 남김)
  const log = store.read('access_log.json', []);
  const recent = log.slice(-200).reverse().find(x => x.studentId === s.id && x.teacher === req.user.name && x.screen === '학생부 근거');
  if (!recent || Date.now() - new Date(recent.at).getTime() > 10 * 60 * 1000) {
    store.write('access_log.json', log.concat([{ at: nowKst(), teacher: req.user.name, studentId: s.id, screen: '학생부 근거' }]));
  }
  res.json({ student: { id: s.id, class: s.class, number: s.number, name: s.name }, evidence: list });
});

r.get('/drafts/:studentId', T, (req, res) => {
  const s = myStudent(req.user, req.params.studentId);
  if (!s) return res.status(403).json({ error: '내 반 학생이 아닙니다.' });
  const d = store.read('drafts.json', {})[s.id];
  res.json(d || { sentences: [], updatedAt: null }); // 빈칸에서 시작(자동으로 채우지 않음)
});

r.put('/drafts/:studentId', T, (req, res) => {
  const s = myStudent(req.user, req.params.studentId);
  if (!s) return res.status(403).json({ error: '내 반 학생이 아닙니다.' });
  const sentences = (Array.isArray((req.body || {}).sentences) ? req.body.sentences : []).slice(0, 60).map(x => ({
    text: String(x.text || '').slice(0, 1000), evidence: (Array.isArray(x.evidence) ? x.evidence : []).map(String).slice(0, 30),
  }));
  const all = store.read('drafts.json', {});
  all[s.id] = { sentences, updatedAt: nowKst(), updatedBy: req.user.name };
  store.write('drafts.json', Object.assign({}, all));
  res.json({ ok: true, updatedAt: all[s.id].updatedAt });
});

r.get('/caution-words', T, (req, res) => res.json(store.read('caution_words.json', { groups: [] })));
r.put('/caution-words', T, (req, res) => {
  const groups = (Array.isArray((req.body || {}).groups) ? req.body.groups : []).slice(0, 30).map(g => ({
    name: String(g.name || '').trim().slice(0, 40) || '이름 없음',
    words: (Array.isArray(g.words) ? g.words : []).map(w => String(w).trim()).filter(Boolean).slice(0, 100),
  }));
  const cur = store.read('caution_words.json', {});
  store.write('caution_words.json', { about: cur.about || '', groups });
  res.json({ ok: true });
});

r.get('/settings', T, (req, res) => res.json(settings()));
r.put('/settings', T, (req, res) => {
  const b = req.body || {}, cur = settings();
  const num = (v, d, lo, hi) => { v = Number(v); return Number.isFinite(v) && v >= lo && v <= hi ? v : d; };
  const next = Object.assign({}, store.read('settings.json', {}), {
    byteRule: { hangul: num((b.byteRule || {}).hangul, cur.byteRule.hangul, 1, 4), ascii: num((b.byteRule || {}).ascii, cur.byteRule.ascii, 1, 4), etc: num((b.byteRule || {}).etc, cur.byteRule.etc, 1, 4) },
    byteLimit: num(b.byteLimit, cur.byteLimit, 100, 10000), longSentence: num(b.longSentence, cur.longSentence, 20, 300),
  });
  if (b.retentionMonths !== undefined) next.retentionMonths = num(b.retentionMonths, cur.retentionMonths || 12, 1, 60);
  store.write('settings.json', next);
  res.json({ ok: true });
});

module.exports = r;
