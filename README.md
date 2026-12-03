# ai-platform-teacher-workshop

교사가 AI 코딩 도구에 프롬프트를 차례로 붙여 넣어, 2022 개정 교육과정 성취평가제와 이어지는
학습 플랫폼("배움광장")을 직접 만들어 보는 연수 자료입니다.
2D 광장에서 아바타로 걸어 다니며 퀴즈·복습·성취 상태·질문 추천·활동 기록·학생부 근거 모으기를 하는
웹앱을 0단계(기획)부터 ⑪단계(학생이 들어오게 하기)까지 만듭니다.
자료 속 학생·성취기준·풀이 기록은 모두 연수용으로 지어낸 가상 자료입니다.

## 들어 있는 것

| 파일·폴더 | 내용 |
|---|---|
| `00_먼저 읽어 주세요.md` | 자료 안내, 준비물, 진행 순서 |
| `01_개발 프롬프트.md` | 0단계 기획 + ①~⑪ 단계 프롬프트와 확인 방법을 한 문서로 |
| `02_연수 발표자료.pptx` / `.pdf` | 진행자용 발표 자료(84쪽) |
| `03_실습지.docx` / `.pdf` | 참가자 단계별 실습지(20쪽) |
| `04_진행자 체크리스트.docx` / `.pdf` | 사전 준비·시간표·막힐 때 대처(6쪽) |
| `05_예시 자료/` | 가상 학생 30명, 예시 성취기준 6개, 문항 30개, 풀이 기록 약 1,100개(JSON과 CSV) |
| `06_프롬프트 복사용/` | 단계별 프롬프트 txt 18개(붙여 넣기용) |
| `_build/` | 위 문서를 모두 다시 만드는 스크립트(글 원본은 `content.py` 한 곳)와 그림 |
| `examples/baeum-plaza/` | 강사가 이 프롬프트를 그대로 따라 만든 결과 예시 앱(Node.js, Express + Socket.IO) |

## 쓰는 법

연수 진행은 `00_먼저 읽어 주세요.md`부터 봅니다. 참가자는 `06_프롬프트 복사용/`의 txt를 단계마다
AI 코딩 도구에 붙여 넣고, `05_예시 자료/`의 파일을 자기 프로젝트의 `seed/` 폴더로 복사해 씁니다.

예시 앱 실행(Node.js 22 이상 권장):

```bash
cd examples/baeum-plaza
npm install
npm start          # http://localhost:3000
```

처음 교사로 들어갈 때 비밀번호를 정합니다. 학생 PIN은 `1000 + 번호`(가상)입니다. 실행 중에 생기는
`data/` 폴더는 저장소에 넣지 않습니다.

## 자료 다시 만들기

`_build/content.py`의 글을 고친 뒤 다시 만듭니다. 발표 자료는
[web-design-kit](https://github.com/fbdubdf/web-design-kit)의 `pptx-kit`을 씁니다
(이 저장소 옆에 받아 두거나 `PPTX_KIT` 환경 변수로 경로를 줍니다).

```bash
cd _build
pip install python-pptx python-docx
python3 -B make_docs.py        # 00·01 문서, 06 프롬프트 txt, 05 설명
python3 -B make_handouts.py    # 03 실습지, 04 체크리스트(docx)
python3 -B make_deck.py        # 02 발표 자료(pptx)
cd .. && soffice --headless --convert-to pdf "02_연수 발표자료.pptx" "03_실습지.docx" "04_진행자 체크리스트.docx"
```

`make_data.py`는 `05_예시 자료/`의 가상 자료를 만드는 스크립트입니다(`python3 make_data.py <출력 폴더>`).

## 라이선스

| 대상 | 라이선스 |
|---|---|
| 연수 문서·발표 자료·실습지·체크리스트·프롬프트·예시 자료·그림 (`00_`~`06_`, `_build/img/`, `_build/content.py`의 글) | CC BY-NC-SA 4.0 (`LICENSE-CONTENT`) |
| 스크립트와 예시 앱 코드 (`_build/*.py`, `examples/`) | MIT (`LICENSE`) |

만든 사람: https://cmhong95.com

---

## English summary

Workshop materials (Korean) for teachers who build a small achievement-standards-linked learning
platform ("Baeum Plaza", a 2D plaza web app) by pasting step-by-step prompts into an AI coding tool.
Includes the prompt set (steps 0–11), an 84-slide deck, a 20-page participant handout, a 6-page
facilitator checklist, fictional sample data (30 students, ~1,100 quiz attempts), the Python scripts
that regenerate all documents, and `examples/baeum-plaza/`, the app produced by following the prompts.
All student data is fictional. Content: CC BY-NC-SA 4.0; code: MIT.
