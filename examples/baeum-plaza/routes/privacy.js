// ⑩단계: 개인정보 보호 — 학년도 기록 지우기, 열람 기록 보기, 학생 기록 CSV(확인 창은 화면에서)
const express = require('express');
const store = require('../lib/store');
const csv = require('../lib/csv');
const L = require('../lib/level');
const { nowKst } = require('../lib/time');
const { need } = require('../lib/auth');
const r = express.Router();
const T = need('teacher');

// 학년도가 끝나면 지우는 학습 기록(성취기준·문항·명단·설정은 남긴다)
const RECORD_FILES = ['attempts.json', 'submissions.json', 'observations.json', 'activities.json', 'activity_logs.json', 'drafts.json', 'lesson_questions.json'];

r.post('/purge', T, (req, res) => {
  if ((req.body || {}).confirm !== '지우기') return res.status(400).json({ error: '확인 칸에 "지우기"를 그대로 입력해야 지워집니다.' });
  const counts = {};
  RECORD_FILES.forEach(f => {
    const cur = store.read(f, []);
    counts[f] = Array.isArray(cur) ? cur.length : Object.keys(cur || {}).length;
    store.write(f, f === 'drafts.json' ? {} : []);
  });
  const log = store.read('access_log.json', []);
  log.push({ at: nowKst(), teacher: req.user.name, action: '학년도 기록 모두 지우기', counts });
  store.write('access_log.json', log);
  res.json({ ok: true, counts });
});

r.get('/access-log', T, (req, res) => {
  const studs = store.read('students.json', []);
  res.json(store.read('access_log.json', []).slice(-100).reverse().map(x => {
    const s = studs.find(y => y.id === x.studentId);
    return Object.assign({}, x, s ? { student: `${s.class} ${s.number}번 ${s.name}` } : {});
  }));
});

// 반 성취 표 CSV(학생 이름이 들어 있으므로 화면에서 확인 창을 먼저 띄운다)
r.get('/export/grid.csv', T, (req, res) => {
  const stds = store.read('standards.json', []);
  const all = store.read('attempts.json', []);
  const studs = store.read('students.json', []).filter(s => (req.user.classes || []).includes(s.class)).sort((a, b) => a.number - b.number);
  const rows = [['반', '번호', '이름'].concat(stds.map(s => s.code + ' ' + L.LABEL))].concat(
    studs.map(s => [s.class, s.number, s.name].concat(stds.map(st => L.estimate(all, s.id, st.code).level))));
  rows.push([]);
  rows.push(['※ ' + L.OFFICIAL + ' 개인정보가 들어 있습니다. 공유하지 마세요.']);
  const log = store.read('access_log.json', []);
  log.push({ at: nowKst(), teacher: req.user.name, action: '반 성취 표 CSV 내려받기' });
  store.write('access_log.json', log);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', "attachment; filename*=UTF-8''" + encodeURIComponent('반_성취_추정표.csv'));
  res.send(csv.stringify(rows));
});

module.exports = r;
