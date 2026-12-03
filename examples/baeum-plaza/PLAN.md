# 배움광장 PLAN (광장 중심)

| 단계 | 만들 파일 | 끝났는지 확인 |
|---|---|---|
| ① 광장과 아바타 | package.json, server.js, public/index.html·app.css·plaza.js·common.js | 걸어 다님, 물건 앞 "F: 열기", 창 열고 닫아도 주소·자리 그대로 |
| ② 로그인 창·친구 | lib/store.js, lib/auth.js, routes/auth.js, routes/plaza.js(socket.io), public/panels/login.js | 창으로 로그인, 교무실은 교사만, 시크릿 창으로 친구 아바타 보임 |
| ③ 서류함 | lib/csv.js, routes/standards.js, public/panels/standards.js | 서류함 F → 성취기준 표·A~E·CSV |
| ④ 퀴즈 게시판 | lib/time.js, routes/quiz.js, public/panels/quiz.js | 게시판 F → 퀴즈, 정답 미리 안 옴, 별·배지 |
| ⑤ 복습 책장 | lib/review.js, public/panels/review.js | 책장 F → 오늘 복습, 다음 간격 |
| ⑥ 교탁·전망대 | lib/level.js, routes/dashboard.js, public/panels/dashboard.js·my.js | 30×6 표·막대·오답 분포, 내 성취 |
| ⑦ 우체통 | lib/recommend.js, routes/recommend.js, public/panels/recommend.js | 질문 3개+이유, 학생 다음 문제 |
| ⑧ 기록대·OX 광장 | routes/activities.js, public/panels/activity.js | OX 띠, 구역 집계, 정답 공개 때 저장, 관찰 메모 |
| ⑨ 기록 책상 | routes/records.js, public/check.js, public/panels/records.js | 근거 날짜 순, 빈칸 시작, 점검 |
| ⑩ 안내판·금고 | routes/privacy.js, public/panels/privacy.js·settings.js, FIELDS.md, PRIVACY-CHECK.md | B 기록 403, 지우기 입력, 열람 기록 |
| ⑪ 배포 | (코드 거의 없음) Secure 쿠키 | 퀵 터널 주소로 휴대폰 접속 |
