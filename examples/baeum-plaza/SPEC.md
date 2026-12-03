# 배움광장 SPEC (연수용 시제품 · 광장 중심)

2D 광장에서 아바타로 걸어 다니며 쓰는, 성취평가제 성취기준과 이어지는 학습 플랫폼. 모든 자료는 가상(seed/).

## 화면 구조(가장 중요)
- 화면은 index.html 하나. 2D 광장(Canvas)이 늘 바탕. 페이지 이동·새 탭·새 창 없음.
- 기능 = 광장 속 물건. 가까이 가면 "F: ○○ 열기"(+ 화면 단추) → 광장 위에 겹쳐 뜨는 창(패널). 닫으면 그 자리 그대로.
- 창이 열려 있으면 걷지 않는다. Esc·[닫기]로 닫는다. 로그인도 창.
- 위쪽 막대: 이름, [내 아바타], [장소 목록], (학생) 오늘 복습 N개·[내 배지], [로그아웃]. 맨 위 "연수용 시제품 · 가상 데이터" 띠.

## 맵과 물건(타일 32px, 40×26)
| 물건 | 누가 | 창 | 단계 |
|---|---|---|---|
| 퀴즈 게시판 | 학생 | 퀴즈 | ④ |
| 복습 책장 | 학생 | 복습 | ⑤ |
| 성취 전망대 | 학생 | 내 성취 | ⑥ |
| 질문 우체통 | 모두 | 학생: 다음에 풀 문제 / 교사: 오늘 수업 질문 | ⑦ |
| 활동 기록대 | 모두 | 학생: OX·글 제출 / 교사: 수업 활동·관찰 메모 | ⑧ |
| OX 광장(O·X 구역) | 모두 | 걸어가 서 있으면 답 | ⑧ |
| 교무실 서류함 | 교사 | 성취기준·문항 | ③ |
| 교무실 교탁 | 교사 | 성취 상태 대시보드 | ⑥ |
| 교무실 기록 책상 | 교사 | 학생부 근거 | ⑨ |
| 교무실 설정 금고 | 교사 | 보관 기간·지우기·열람 기록 | ⑩ |
| 안내판 | 모두(로그인 전에도) | 개인정보 안내 | ⑩ |

## 데이터(data/, seed/에서 파일마다 없을 때만 가져옴)
teacher.json(name, classes, salt, hash) · students.json(id, class, number, name, salt, hash) · standards.json · questions.json ·
attempts.json · question_prompts.json · recommend_rules.json · lesson_questions.json · activities.json · submissions.json ·
observations.json · activity_logs.json · drafts.json · caution_words.json · settings.json · access_log.json.
아바타 꾸미기는 브라우저(localStorage)에만. 복습함·배지는 attempts.json에서 계산.

## API(교사 전용 검사는 교사 기능 주소에만)
인증: /api/me, /api/setup-needed, /api/setup, /api/login/teacher, /api/login/student, /api/logout, /api/classes ·
③ /api/standards(…csv, import-preview, import), /api/questions · ④⑤ /api/quiz/*, /api/review, /api/student/home ·
⑥ /api/dashboard, /api/dashboard/student/:id, /api/my · ⑦ /api/recommend/*, /api/lesson-questions ·
⑧ /api/activities/*, /api/live, /api/live/answer, /api/submissions, /api/observations, /api/students ·
⑨ /api/records/:id, /api/drafts/:id, /api/caution-words, /api/settings · ⑩ /api/purge, /api/access-log, /api/export/grid.csv ·
실시간: socket.io(위치·방향·아바타 모양·이름표만).

## 권한
교사: 자기 반(teacher.json classes)만. 학생: 자기 기록만. 학생이 교사 API → 403. 교무실 물건은 교사만 열림.

## 하지 말 것
AI 학생부 문장(초안·자동 생성·예시 채우기·근거 이어 붙이기), NEIS 자동 입력 · 실제 학생 정보, 주민번호·전화·주소·사진 ·
추정 단계를 공식 성취도처럼 · seed에 없는 성취기준 지어내기 · 다른 회사 메타버스 흉내 · 순위표·시간 압박 ·
채팅·음성·화상·화면 공유·다른 사람 화면 보기 · 외부 CDN·글꼴·AI · 페이지 이동·새 탭.
