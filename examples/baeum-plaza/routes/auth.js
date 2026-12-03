const express = require('express');
const store = require('../lib/store');
const auth = require('../lib/auth');
const r = express.Router();

r.get('/setup-needed', (req, res) => res.json({ needed: !store.exists('teacher.json') }));

r.post('/setup', (req, res) => {
  if (store.exists('teacher.json')) return res.status(409).json({ error: '교사 비밀번호가 이미 정해져 있습니다.' });
  const pw = String((req.body || {}).password || '');
  if (pw.length < 8) return res.status(400).json({ error: '비밀번호는 8자 이상이어야 합니다.' });
  const { salt, hash } = auth.hash(pw);
  store.write('teacher.json', { name: '선생님', classes: ['1반'], salt, hash });
  res.json({ ok: true });
});

r.post('/login/teacher', (req, res) => {
  const t = store.read('teacher.json', null);
  if (!t) return res.status(409).json({ error: '먼저 교사 비밀번호를 정해 주세요.', setup: true });
  if (!auth.verify(String((req.body || {}).password || ''), t.salt, t.hash)) return res.status(401).json({ error: '비밀번호가 맞지 않습니다.' });
  auth.start(req, res, { role: 'teacher', id: 'T1', name: t.name, classes: t.classes || [], class: (t.classes || [])[0], label: t.name });
  res.json({ ok: true });
});

r.get('/classes', (req, res) => {
  res.json([...new Set(store.read('students.json', []).map(s => s.class))]);
});

r.post('/login/student', (req, res) => {
  const b = req.body || {};
  const s = store.read('students.json', []).find(x => x.class === b.class && Number(x.number) === Number(b.number));
  if (!s || !/^\d{4}$/.test(String(b.pin || '')) || !auth.verify(String(b.pin), s.salt, s.hash)) {
    return res.status(401).json({ error: '반, 번호, PIN을 다시 확인해 주세요.' });
  }
  auth.start(req, res, { role: 'student', id: s.id, name: s.name, class: s.class, number: s.number, label: `${s.class} ${s.number}번 ${s.name}` });
  res.json({ ok: true });
});

r.post('/logout', (req, res) => { auth.end(req, res); res.json({ ok: true }); });

r.get('/me', (req, res) => {
  if (!req.user) return res.json({ role: null });
  const u = req.user;
  res.json({ role: u.role, name: u.name, class: u.class, number: u.number, classes: u.classes, label: u.label });
});

module.exports = r;
