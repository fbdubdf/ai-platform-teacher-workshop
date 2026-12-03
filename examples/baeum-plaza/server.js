// 배움광장 서버(연수용 시제품). 실행: npm start → http://localhost:3000
// 화면은 public/index.html 하나(광장). 기능은 광장 위에 겹쳐 뜨는 창으로 연다.
const express = require('express');
const path = require('path');
const store = require('./lib/store');
const auth = require('./lib/auth');

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';
const app = express();
app.disable('x-powered-by');

// seed/ → data/ (파일마다 없을 때만)
auth.seedStudents();
store.seed('standards.json');
store.seed('questions.json');
store.seed('attempts.json');
store.seed('question_prompts.json');
store.seed('recommend_rules.json');
store.seed('activity_logs.json');
store.seed('caution_words.json');

app.use(express.json({ limit: '200kb' }));
app.use(auth.session);
app.use('/api', require('./routes/auth'));
app.use('/api', require('./routes/standards')); // ③ 교무실 서류함
app.use('/api', require('./routes/quiz')); // ④ 퀴즈 게시판 · ⑤ 복습 책장
app.use('/api', require('./routes/dashboard')); // ⑥ 교탁 · 성취 전망대
app.use('/api', require('./routes/recommend')); // ⑦ 질문 우체통
app.use('/api', require('./routes/activities')); // ⑧ 활동 기록대 · OX 광장
app.use('/api', require('./routes/records')); // ⑨ 교무실 기록 책상
app.use('/api', require('./routes/privacy')); // ⑩ 교무실 설정 금고

app.use(express.static(path.join(__dirname, 'public')));
app.use('/api', (req, res) => res.status(404).json({ error: '없는 주소입니다.' }));
app.use((req, res) => res.redirect('/')); // 다른 주소는 모두 광장으로(페이지는 하나)
app.use((err, req, res, next) => {
  console.error(err);
  const status = err.status || err.statusCode || 500;
  res.status(status).json({ error: status === 413 ? '보낸 내용이 너무 큽니다.' : '서버에서 문제가 생겼습니다.' });
});

const server = app.listen(PORT, HOST, () => console.log(`배움광장: http://localhost:${PORT}`));
require('./routes/plaza').attach(server); // ② 같은 반 친구 아바타(socket.io)
