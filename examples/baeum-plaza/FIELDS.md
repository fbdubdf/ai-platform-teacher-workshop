# 저장하는 필드 정리(⑩ 최소 수집 점검)

모든 파일은 `data/` 에 있고 git에 올리지 않는다(.gitignore). 학생 정보는 반·번호·표시 이름뿐이다.

| 파일 | 필드 | 왜 필요한지 |
|---|---|---|
| teacher.json | name, classes | 화면에 누가 들어왔는지, 볼 수 있는 반(자기 반만) |
| teacher.json | salt, hash | 비밀번호 확인(scrypt로 바꾼 값만, 원래 글자 없음) |
| students.json | id, class, number, name | 로그인과 기록을 학생에게 잇기(표시 이름만) |
| students.json | salt, hash | PIN 확인(scrypt, 원래 PIN 없음) |
| standards.json | code, subject, area, statement, levels, source, note | 성취기준과 성취수준 A~E, 출처(예시/교육과정 문서) |
| questions.json | id, standardCode, type, difficulty, text, options, answer, explanation, reviewHint | 문항과 서버 채점·해설 |
| attempts.json | id, studentId, questionId, standardCode, correct, chosen, at, mode | 추정 단계 계산, 복습함, 많이 틀린 문항·오답 분포 |
| attempts.json | seconds | 문항이 지나치게 오래 걸리는지 교사가 볼 때(지금 화면에서는 안 씀 · 학교에서 필요 없으면 지워도 됨) |
| activities.json | id, date, name, standardCode, kind, ox, state, createdBy, createdAt | 수업 활동과 실시간 OX 진행 |
| submissions.json | id, activityId, studentId, standardCode, date, kind, answer, text, selfCheck, recordedBy, at | OX 답·짧은 글·자기 평가(근거) |
| observations.json | id, studentId, standardCode, date, fact, recordedBy, at | 교사 관찰 메모(사실 한 줄, 교사만 봄) |
| activity_logs.json | id, date, studentId, activity, standardCode, kind, fact, selfCheck, recordedBy | 지난 수업 기록(예시 자료) |
| drafts.json | sentences(text, evidence), updatedAt, updatedBy | 교사가 직접 쓴 문장과 연결한 근거 |
| lesson_questions.json | id, standardCode, text, tier, savedAt, savedBy | 교사가 저장한 수업 질문(학생 정보 없음) |
| caution_words.json | about, groups | 주의 표현 목록 |
| settings.json | byteRule, byteLimit, longSentence, retentionMonths | 점검 기준과 보관 기간 |
| access_log.json | at, teacher, studentId, screen / action, counts | 열람 기록(누가 언제 어느 학생 근거를 봤는지), 지우기·내려받기 기록 |

## 지운 필드
- students.json의 `pin`(원래 PIN), `fake` → 가져올 때 저장하지 않음(①부터).
- observations.json의 `activityId` → 쓰지 않음.
- activities.json의 `startedAt` → 쓰지 않음.

## 세션
- 로그인 정보는 서버 메모리에만(쿠키에는 무작위 세션 번호만, HttpOnly). 2시간 동안 쓰지 않으면 지운다.

## 광장(②·⑧)
- 아바타 꾸미기(피부색·머리 모양·머리색·옷 색): 서버에 저장하지 않음. 브라우저 localStorage에만.
- 광장 안 자리(x, y, 방향): socket.io로 같은 반에만 0.1초마다 묶어 보냄. 서버 메모리에만 있고 파일에 저장하지 않음. 접속을 끊으면 지워짐.
- OX 광장 답: [정답 공개]·[마감] 때 구역에 선 학생의 O/X만 submissions.json에 "광장 OX(구역)"으로 저장.
