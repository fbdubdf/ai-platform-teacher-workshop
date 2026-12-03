"""실습지·진행자 체크리스트(docx) 만들기: python3 -B make_handouts.py
글꼴은 발표 자료와 같은 맑은 고딕, 색은 키트 '수업' 테마(진한 청록·남색)."""
import pathlib
from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Pt, RGBColor, Cm
from content import *  # noqa

ROOT = pathlib.Path(__file__).resolve().parent.parent
FONT = '맑은 고딕'
TEAL, NAVY, INK, MUTED = '0F766E', '1F3A5F', '1F2937', '4B5563'
SURFACE, SOFT, NOTE, DANGER = 'F3F6FA', 'E6F2F0', 'FEF3C7', 'B91C1C'


def set_font(run, size=None, bold=None, color=None):
    run.font.name = FONT
    rpr = run._element.get_or_add_rPr()
    rf = rpr.find(qn('w:rFonts'))
    if rf is None:
        rf = OxmlElement('w:rFonts')
        rpr.insert(0, rf)
    for k in ('w:ascii', 'w:hAnsi', 'w:eastAsia', 'w:cs'):
        rf.set(qn(k), FONT)
    if size:
        run.font.size = Pt(size)
    if bold is not None:
        run.bold = bold
    if color:
        run.font.color.rgb = RGBColor.from_string(color)
    return run


def new_doc(title):
    d = Document()
    sec = d.sections[0]
    sec.page_height, sec.page_width = Cm(29.7), Cm(21.0)
    sec.left_margin = sec.right_margin = Cm(2.0)
    sec.top_margin, sec.bottom_margin = Cm(1.8), Cm(1.8)
    st = d.styles['Normal']
    st.font.name = FONT
    st.font.size = Pt(12)
    rpr = st.element.get_or_add_rPr()
    rf = rpr.find(qn('w:rFonts'))
    if rf is None:
        rf = OxmlElement('w:rFonts')
        rpr.insert(0, rf)
    for k in ('w:ascii', 'w:hAnsi', 'w:eastAsia', 'w:cs'):
        rf.set(qn(k), FONT)
    st.paragraph_format.space_after = Pt(4)
    st.paragraph_format.line_spacing = 1.25
    d.core_properties.title = title
    d.core_properties.author = '배움 플랫폼 만들기 연수'
    # 바닥글: 연수 이름 + 쪽 번호
    fp = sec.footer.paragraphs[0]
    set_font(fp.add_run(FOOTER + '   ·   '), 9, color=MUTED)
    r = fp.add_run()
    set_font(r, 9, color=MUTED)
    for tag, text in (('begin', None), (None, 'PAGE'), ('end', None)):
        if tag:
            el = OxmlElement('w:fldChar')
            el.set(qn('w:fldCharType'), tag)
        else:
            el = OxmlElement('w:instrText')
            el.set(qn('xml:space'), 'preserve')
            el.text = text
        r._element.append(el)
    return d


def para(d, text='', size=12, bold=False, color=INK, before=0, after=4, keep=False, indent=None, runs=None):
    p = d.add_paragraph()
    pf = p.paragraph_format
    pf.space_before, pf.space_after = Pt(before), Pt(after)
    if keep:
        pf.keep_with_next = True
    if indent is not None:
        pf.left_indent = Cm(indent)
    for t, b, c in (runs or [(text, bold, color)]):
        set_font(p.add_run(t), size, b, c)
    return p


def heading(d, text, level=1, page_break=False):
    if page_break:
        d.add_paragraph().add_run().add_break(WD_BREAK.PAGE)
    size, color = {0: (22, NAVY), 1: (17, NAVY), 2: (13.5, TEAL)}[level]
    p = para(d, text, size, True, color, before=12 if level else 0, after=6, keep=True)
    if level == 1:   # 제목 밑줄(키트의 제목 밑줄과 같은 느낌)
        pPr = p._p.get_or_add_pPr()
        bdr = OxmlElement('w:pBdr')
        b = OxmlElement('w:bottom')
        for k, v in (('w:val', 'single'), ('w:sz', '12'), ('w:space', '4'), ('w:color', TEAL)):
            b.set(qn(k), v)
        bdr.append(b)
        pPr.append(bdr)
    return p


def bullets(d, items, mark='•', size=12, color=INK, indent=0.6, keep=False):
    for it in items:
        p = d.add_paragraph()
        pf = p.paragraph_format
        pf.keep_with_next = keep
        pf.left_indent, pf.first_line_indent = Cm(indent), Cm(-0.55)
        pf.space_after = Pt(3)
        set_font(p.add_run(mark + '  '), size, False, TEAL if mark != '□' else INK)
        set_font(p.add_run(it), size, False, color)


def shade(cell, fill):
    tcPr = cell._tc.get_or_add_tcPr()
    sh = OxmlElement('w:shd')
    sh.set(qn('w:val'), 'clear')
    sh.set(qn('w:color'), 'auto')
    sh.set(qn('w:fill'), fill)
    tcPr.append(sh)


def borders(table, color='D9E2EC'):
    tblPr = table._tbl.tblPr
    b = OxmlElement('w:tblBorders')
    for side in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        e = OxmlElement('w:' + side)
        for k, v in (('w:val', 'single'), ('w:sz', '6'), ('w:space', '0'), ('w:color', color)):
            e.set(qn(k), v)
        b.append(e)
    tblPr.append(b)


def no_split(table):
    for row in table.rows:
        trPr = row._tr.get_or_add_trPr()
        cs = OxmlElement('w:cantSplit')
        trPr.append(cs)


def table(d, rows, widths, header=True, size=11, first_bold=False, fills=None):
    t = d.add_table(rows=len(rows), cols=len(rows[0]))
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.autofit = False
    borders(t)
    for i, w in enumerate(widths):   # 표 격자 너비(LibreOffice·Pages는 이것을 본다)
        t.columns[i].width = Cm(w)
    for ri, r in enumerate(rows):
        for ci, val in enumerate(r):
            c = t.cell(ri, ci)
            c.width = Cm(widths[ci])
            c.paragraphs[0].paragraph_format.space_after = Pt(2)
            head = header and ri == 0
            set_font(c.paragraphs[0].add_run(str(val)), size, head or (first_bold and ci == 0), 'FFFFFF' if head else INK)
            if head:
                shade(c, TEAL)
            elif fills:
                shade(c, fills(ri, ci) or 'FFFFFF')
            elif ri % 2 == 0:
                shade(c, SURFACE)
    no_split(t)
    d.add_paragraph().paragraph_format.space_after = Pt(2)
    return t


def callout(d, head, lines, fill=SOFT, head_color=TEAL, size=12, mark='•'):
    """한 칸 표로 만든 색 상자"""
    t = d.add_table(rows=1, cols=1)
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    borders(t, fill)
    t.columns[0].width = Cm(17)
    c = t.cell(0, 0)
    c.width = Cm(17)
    shade(c, fill)
    p = c.paragraphs[0]
    p.paragraph_format.space_after = Pt(3)
    set_font(p.add_run(head), size + 0.5, True, head_color)
    for ln in lines:
        q = c.add_paragraph()
        q.paragraph_format.space_after = Pt(2)
        if mark:
            q.paragraph_format.left_indent, q.paragraph_format.first_line_indent = Cm(0.5), Cm(-0.45)
            set_font(q.add_run(mark + ' '), size, False, TEAL)
        set_font(q.add_run(ln), size, False, INK)
    no_split(t)
    d.add_paragraph().paragraph_format.space_after = Pt(2)
    return t


def memo(d, n=2, label='메모'):
    para(d, label, 11, True, MUTED, before=2, after=0, keep=True)
    for _ in range(n):
        para(d, '_' * 62, 11, False, 'B8C2CC', after=2)


# ══════════════════════════════════════════════════════════════════════════
# 실습지
# ══════════════════════════════════════════════════════════════════════════
d = new_doc('배움 플랫폼 만들기 연수 실습지')
heading(d, '배움 플랫폼 만들기 — 실습지', 0)
para(d, '성취평가제와 이어지는 학습 플랫폼을 AI 코딩 도구로 한 단계씩 만들어 봅니다.', 12.5, color=MUTED, after=8)
para(d, runs=[('이름  ', True, INK), ('_' * 22, False, 'B8C2CC'), ('     학교  ', True, INK), ('_' * 22, False, 'B8C2CC')], after=10)

callout(d, '오늘의 규칙 세 가지', [
    '한 번에 한 단계만 붙여 넣습니다. 프롬프트는 「' + PROMPT_DIR + '」의 txt 파일을 통째로 복사합니다.',
    '단계가 끝나면 "직접 눌러 확인"을 하고 □에 표시합니다. 안 되면 맨 뒤 "고칠 때 쓰는 말"을 씁니다.',
    '실제 학생 정보는 절대 넣지 않습니다. 오늘 자료는 모두 가상 학생입니다.',
])

heading(d, '오늘의 흐름 (3시간)', 1)
table(d, [['시작', '시간', '할 일', '끝']] + [[a, b, c, '□'] for a, b, c in TIMETABLE], [1.8, 1.8, 11.4, 1.6])

heading(d, '광장 속 물건 지도', 1)
table(d, [['물건', '누가', '여는 창', '단계']] + [list(r) for r in OBJECTS], [4.6, 1.6, 8.6, 1.8], first_bold=True, size=11)

heading(d, '시작 전 확인', 1)
bullets(d, ['충전기 연결, 와이파이 연결',
            '터미널(⌘+스페이스 → "터미널")에서  node -v  → 숫자가 나온다 (v22 이상 권장)',
            'AI 코딩 도구에 로그인되어 있다',
            '바탕화면에 연수 자료 폴더가 있다'], mark='□')

heading(d, '좋은 프롬프트의 네 가지', 1)
table(d, [['요소', '예'], ['무엇을', '퀴즈 5문제, 고르면 바로 해설'], ['어떤 화면에', '학생 화면, 한 화면에 한 문제, 단추 크게'],
          ['어떤 데이터로', 'seed/questions.json의 문항'], ['하면 안 되는 것', '정답을 화면에 미리 보내지 않기, 순위표 만들지 않기']],
      [4.0, 12.6], first_bold=True)
para(d, '연습: 아래 흐린 말을 분명한 말로 바꿔 보세요.', 12, True, TEAL, keep=True)
para(d, '흐린 말: "학생 관리 기능 만들어 줘"', 12, keep=True)
memo(d, 2, '분명한 말')


def do_lines(file):
    return [f'「{PROMPT_DIR}」 폴더에서 「{file}」를 엽니다.',
            '⌘A(전체 선택) → ⌘C(복사) → AI 도구 대화창에 ⌘V → 보내기.',
            'AI가 끝났다고 말할 때까지 기다립니다(보통 3~10분). 그동안 아래 "프롬프트 핵심"을 읽습니다.',
            '브라우저에서 http://localhost:3000 을 새로 고치고, 광장에서 그 물건 앞으로 걸어가 F를 누릅니다.']


heading(d, '0단계  기획 프롬프트 (10분)', 1, page_break=True)
para(d, runs=[('목표  ', True, TEAL), ('AI가 코드를 쓰기 전에 계약서(SPEC.md)와 단계 계획(PLAN.md)을 먼저 만들게 합니다.', False, INK)])
heading(d, '이제 할 것', 2)
bullets(d, [f'바탕화면에 {PROJECT_DIR} 폴더를 만듭니다(영문 이름).',
            f'「{DATA_DIR}」 안의 파일을 모두 {PROJECT_DIR}/seed 폴더로 복사합니다.',
            f'AI 코딩 도구에서 {PROJECT_DIR} 폴더를 엽니다.',
            f'「{PLAN_FILE}」를 열어 통째로 복사 → 붙여 넣기 → 보내기.'], mark='→')
callout(d, '프롬프트 핵심', ['코드는 쓰지 말고 SPEC.md · PLAN.md만 만든다', '화면은 하나: 모든 기능은 광장 속 물건 앞에서 F → 광장 위에 뜨는 창(페이지 이동 없음)', '모니터링 = 학습·성취 상태(성취기준 달성 정도, 정답률, 막힌 곳)를 보는 것',
                         'AI가 학생부 문장을 쓰지 않는다', '퀴즈로 계산한 단계는 "추정(참고용)"'], fill=SURFACE)
heading(d, '직접 눌러 확인', 2)
bullets(d, ['SPEC.md, PLAN.md 두 파일이 생겼다', 'SPEC.md에 화면 목록 · 데이터 · 권한 · 하지 말 것이 있다', '"모니터링"의 뜻과 "추정(참고용)"이 적혀 있다'], mark='□')

EXTRA = {
    'standards': lambda: (para(d, '활동: 내 교과 성취기준 하나를 교육과정 문서에서 찾아 적고, 플랫폼에 직접 넣어 보세요(출처: 교육과정 문서).', 12, True, TEAL, before=6, keep=True),
                          table(d, [['코드', '성취기준 문구 (문서 그대로)', '출처(문서·쪽)'], ['', '', ''], ['', '', '']], [2.8, 10.0, 3.8])),
    'dashboard': lambda: (para(d, '읽어 보기: 예시 자료에서 가장 낮은 성취기준은 무엇이고, 가장 많이 틀린 문항에서 학생들은 어떤 오답을 골랐나요?', 12, True, TEAL, before=6, keep=True),
                          memo(d, 2, '내가 찾은 것')),
    'recommend': lambda: (para(d, '생각해 보기: 추천 질문 가운데 내 수업에 바로 쓸 질문 하나를 골라 내 말로 고쳐 적어 보세요.', 12, True, TEAL, before=6, keep=True),
                          memo(d, 2, '내 질문')),
    'activity': lambda: (para(d, '연습: 평가어를 사실 기록으로 바꿔 보세요.', 12, True, TEAL, before=6, keep=True),
                         table(d, [['평가어·추측 (쓰지 않기)', '사실 기록 (이렇게 쓰기)'],
                                   ['"성실하다"', '"반복문 오류 3개를 스스로 찾아 고침"'],
                                   ['"리더십이 있다"', ''], ['"이해력이 뛰어나다"', '']], [6.0, 10.6])),
    'record': lambda: callout(d, '생활기록부 주의', [RECORD_RULE, RECORD_CHECK,
                                                 '플랫폼은 근거를 모으고 점검만 돕습니다. 문장은 선생님이 직접 쓰고, NEIS에는 직접 옮겨 적습니다.'],
                              fill=NOTE, head_color=DANGER),
    'privacy': lambda: (para(d, '우리 학교에서 확인할 것 (PRIVACY-CHECK.md를 보며 적기)', 12, True, TEAL, before=6, keep=True),
                        table(d, [['확인할 것', '누구에게 / 결과'], ['개인정보 보호 담당자', ''], ['수집·이용 동의 필요 여부 (만 14세 미만 법정대리인 동의)', ''],
                                  ['보관 기간과 파기 방법', ''], ['서버를 둘 곳 · 외부 서비스 사용 여부', '']], [8.0, 8.6], first_bold=True)),
    'deploy': lambda: (para(d, '목적에 맞는 방법 고르기 (도메인이 없어도 됩니다)', 12, True, TEAL, before=6, keep=True),
                       table(d, [['목적', '방법', '꼭 알 것']] + [[a, b.replace('\n', ' '), dd] for a, b, _c, dd in DEPLOY_NOW]
                             + [['학기 내내 ' + a, b, dd] for a, b, _c, dd in DEPLOY_TERM], [3.6, 5.2, 7.8], size=10, first_bold=True),
                       para(d, DEPLOY_CHECKED, 10.5, color=MUTED),
                       callout(d, '학교 밖 서버에 두면', DEPLOY_PRIVACY + [DEPLOY_LAW], fill=NOTE, head_color=DANGER),
                       para(d, '다른 방법 프롬프트: ' + ' · '.join('「' + f + '」' for f, _t, _p in DEPLOY_PROMPTS), 11, color=MUTED)),
    'plaza': lambda: callout(d, '다른 회사 제품과 겹치지 않게', ['"ZEP과 비슷한 기능"을 우리 방식으로 만듭니다.', '다른 회사의 이름·로고·지도·화면 구성을 흉내 내지 않습니다.',
                                                          '사진·카메라·마이크·위치 정보는 쓰지 않습니다.'], fill=NOTE, head_color=NAVY),
}

for st in STEPS:
    heading(d, f"{st['no']}  {st['title']} ({st['minutes']}분)", 1)
    para(d, runs=[('목표  ', True, TEAL), (st['goal'], False, INK)], keep=True)
    heading(d, '이제 할 것', 2)
    bullets(d, do_lines(st['file']), mark='→', keep=True)
    callout(d, '프롬프트 핵심 (전체는 txt 파일에)', st['core'], fill=SURFACE)
    heading(d, '이렇게 되면 성공', 2)
    bullets(d, st['expected'])
    heading(d, '직접 눌러 확인', 2)
    bullets(d, st['checks'], mark='□')
    if st['key'] in EXTRA:
        EXTRA[st['key']]()
    memo(d, 1)

heading(d, '고칠 때 쓰는 말', 1, page_break=True)
para(d, '막히면 빈칸만 채워 AI에게 붙여 넣습니다. 같은 틀이 「' + FIX_FILE + '」에도 있습니다.', 12, color=MUTED)
table(d, [['틀', '내 상황 적기'], ['무엇을 했더니', ''], ['이렇게 나왔다 (오류 글은 그대로 복사)', ''], ['원래는', ''],
          ['끝에 붙이기', '다른 기능은 바꾸지 말고 이것만 고쳐 줘. 고친 뒤 직접 실행해 확인해 줘.']], [6.0, 10.6], first_bold=True)
heading(d, '막힐 때', 1)
table(d, [['이런 일이 생기면', '이렇게 하세요']] + [list(r) for r in TROUBLES], [6.6, 10.0])

heading(d, '꼭 지킬 것', 1)
callout(d, '생활기록부 · 개인정보 · 성취평가제', [
    'AI가 학생부 문장을 대신 쓰지 않습니다. 근거를 모으고, 선생님이 쓴 문장을 점검하는 것만 돕습니다. ' + RECORD_CHECK,
    '실제 학생 이름·학번·성적은 넣지 않습니다. 학교에서 쓰기 전에 동의·접근 권한·보관 기간을 학교 담당자와 확인합니다.',
    '예시 성취기준(예시정보-01 등)은 연수용입니다. 실제로는 교육부 고시 교과 교육과정 문서에서 가져옵니다.',
    '플랫폼의 추정 단계는 참고용입니다. 공식 성취도는 학교 평가 계획과 학업성적관리규정에 따라 산출합니다.',
], fill=NOTE, head_color=NAVY)
heading(d, '나의 다음 걸음', 1)
para(d, '오늘 만든 것을 내 수업에서 쓰려면 무엇부터 할까요? 하나만 적어 보세요.', 12, color=MUTED)
memo(d, 3, '')
d.save(ROOT / '03_실습지.docx')

# ══════════════════════════════════════════════════════════════════════════
# 진행자 체크리스트
# ══════════════════════════════════════════════════════════════════════════
d = new_doc('배움 플랫폼 만들기 연수 진행자 체크리스트')
heading(d, '진행자 체크리스트', 0)
para(d, '배움 플랫폼 만들기 연수 — 사전 준비 · 시간표 · 막힐 때 대처', 12.5, color=MUTED, after=8)

heading(d, '1. 연수 한눈에', 1)
table(d, [['항목', '내용'],
          ['대상', '코딩 경험이 없어도 되는 선생님(맥북 사용)'],
          ['시간', '기본 3시간(⑩은 짧게, ⑪은 강사 시연). 6시간이면 ⑧~⑪까지 충분히'],
          ['인원', '진행자 1명당 15명 안팎 권장. 20명이 넘으면 도우미 1명'],
          ['방식', '짝 활동(두 명이 한 조). 한 명이 막혀도 옆 노트북으로 함께 진행'],
          ['결과', f'각자 노트북에서 돌아가는 연수용 시제품 "{PLATFORM}"(가상 데이터)'],
          ['자료', '01 개발 프롬프트 · 02 발표 자료 · 03 실습지 · 05 예시 자료 · 06 프롬프트 복사용']],
      [3.2, 13.4], first_bold=True)

heading(d, '2. 사전 준비 일정', 1)
PREP = [
    ('2주 전', ['연수 공지와 함께 사전 설치 안내 보내기(아래 3번 표)',
              'AI 코딩 도구 사용과 비용(유료 요금제 필요 여부)을 학교·연수 담당자와 확인',
              '참가자 노트북의 macOS 업데이트를 미리 하도록 안내']),
    ('1주 전', ['자료 묶음(zip) 공유',
              '참가자에게 node -v 결과(숫자)와 AI 도구 로그인 여부 회신 받기',
              '진행자 노트북으로 0단계~⑪단계를 처음부터 끝까지 한 번 해 보기(걸린 시간 적기)',
              f'강사 리허설 결과 보기: 시험 사이트 {SITE_URL} (가상 자료)']),
    ('3일 전', ['연수 장소 와이파이에서 npm install과 AI 도구 접속이 되는지 시험(학교 방화벽)',
              '동시 접속 인원이 많을 때를 대비해 휴대폰 핫스팟 또는 예비 공유기 준비',
              '⑪ 시연 시험: 연수 장소 와이파이에서 cloudflared tunnel --url http://localhost:3000 → trycloudflare 주소가 생기고 휴대폰(데이터)으로 열리는지. 막히면 핫스팟으로 다시',
              '같은 와이파이에서 노트북 IP(http://192.168.…:3000)로 휴대폰이 들어오는지(기기끼리 막는 학교망이 많음)']),
    ('1일 전', ['실습지 인쇄(1인 1부), 발표 자료를 PowerPoint로 열어 확인(Keynote 쓰지 않기)',
              '리허설에서 만든 완성본 폴더를 준비(막힌 참가자에게 결과를 보여 줄 때)',
              '멀티탭·충전기, 예시 자료를 담은 USB 하나']),
    ('당일 30분 전', ['프로젝터 연결, 발표 자료 글꼴이 맑은 고딕으로 보이는지',
                   '와이파이 이름·비밀번호를 칠판에', '첫 장(시작 전 확인)을 띄워 두기']),
]
for when, items in PREP:
    heading(d, when, 2)
    bullets(d, items, mark='□')

heading(d, '3. 설치할 것', 1)
table(d, [['무엇', '확인 방법', '참고'],
          ['Node.js (LTS)', '터미널에서 node -v, npm -v → 숫자가 나오면 통과', 'nodejs.org에서 macOS 설치 파일(LTS) 받기. 설치 뒤 터미널을 다시 열기'],
          ['AI 코딩 도구 1개', '로그인 뒤 "안녕"을 보내 답이 오는지', '파일을 만들고 명령을 실행할 수 있는 도구(예: Codex, Claude Code, Cursor). 요금제·학교 정책 확인, 계정 돌려쓰기 금지'],
          ['브라우저', 'Chrome 또는 Safari로 http://localhost:3000 이 열리는지(실습 중)', '개발자 도구: Chrome ⌥⌘I'],
          ['git (선택)', '터미널에서 git --version', '처음 치면 "개발자 도구 설치" 창이 떠서 오래 걸림 → 미리 설치'],
          ['cloudflared (진행자 필수, 참가자 선택)', '터미널에서 cloudflared --version', '⑪ 시연용. 맥: brew install cloudflared / 윈도: winget install --id Cloudflare.cloudflared'],
          ['PowerPoint · Word (진행자)', '발표 자료와 실습지가 열리는지', 'Keynote·Pages로 열면 글꼴이 바뀔 수 있음 → PDF 사용']],
      [3.6, 6.0, 7.0], first_bold=True, size=10.5)

heading(d, '4. 계정 · 인터넷 · 안전', 1)
bullets(d, ['AI 도구 계정은 참가자 본인 계정을 씁니다. 대화창에 실제 학생 정보를 넣지 않도록 처음에 안내합니다.',
            '학교망에서 막히기 쉬운 곳: npm 저장소(registry.npmjs.org), nodejs.org, 쓰는 AI 도구의 주소. 3일 전 시험에서 확인합니다.',
            '오늘 자료는 모두 가상 학생입니다. 실제 명단을 넣으려는 분이 있으면 바로 멈추게 합니다.',
            '연수가 끝나면 참가자에게 data/ 폴더를 지우는 방법(폴더째 휴지통)을 안내합니다.',
            'ZEP은 다른 회사 제품입니다. "비슷한 기능"이라고만 말하고, 이름·로고·디자인을 흉내 낸 화면을 만들지 않게 합니다.'], mark='□')

heading(d, '5. 시간표와 진행 포인트 (3시간)', 1)
POINT = ['픽셀광장과 시험 사이트(광장 전체 사진)를 보여 주며 "이런 걸 말로 시켜서 만들었다"',
         '모니터링 = 학습 기록. 추정 단계 ≠ 공식 성취도',
         'SPEC.md를 함께 열어 "광장 위의 창"과 "하지 말 것"을 확인',
         'npm install 동안 물건 표 읽기. 주소창이 바뀌면 "광장 위의 창으로" 말하기',
         '학생 창 하나는 시크릿 창으로. 친구 아바타가 보이는지',
         '서류함은 교사만 열리는지',
         '정답이 소스에 보이지 않는지, 창을 닫으면 게시판 앞 그 자리인지',
         '막힌 분을 이때 돕기',
         '위쪽 막대 "오늘 복습 N개"가 줄어드는지',
         '가장 낮은 성취기준(반복문)과 많이 틀린 문항을 함께 읽기. "7일 안 푼 학생"이 많아도 정상',
         '추천마다 이유가 있는지. 교사·학생이 다른 창을 보는지',
         '교사 창·학생 창(시크릿)을 나란히, 학생이 O 구역으로 걸어가면 O 수가 느는지',
         '"AI 초안" 단추가 생겼으면 바로 지우게 함. 기재요령 확인 안내',
         '학생 A로 학생 B 기록을 불러 403 확인. 나머지는 과제',
         '강사가 퀵 터널을 띄워 참가자 휴대폰으로 광장 접속 시연. 고르기 표와 "학생 기록이 어디에 저장되나"',
         '실습지 "나의 다음 걸음" 적기, 설문']
table(d, [['시작', '시간', '할 일', '진행 포인트']] + [[a, b, c, POINT[i]] for i, (a, b, c) in enumerate(TIMETABLE)],
      [1.4, 1.4, 5.6, 8.2], size=10.5)
heading(d, '6시간으로 늘릴 때', 2)
bullets(d, ['1부(3시간): 0단계 ~ ⑥ 교탁 대시보드까지 천천히, 단계마다 짝과 결과 비교',
            '2부(3시간): ⑦ 질문 우체통 ~ ⑩ 개인정보, ⑪ 각자 퀵 터널로 짝의 휴대폰에서 광장 열어 보기, 마지막 30분 서로 시연',
            '각 단계 뒤 5분: "내 교과라면 무엇을 바꿀까" 나누기'])

heading(d, '6. 단계별로 자주 막히는 곳', 1)
STUCK = [
    ('0단계', 'AI가 바로 코드를 쓰기 시작함', '"멈춰. 코드는 지우고 SPEC.md와 PLAN.md만 만들어 줘"'),
    ('①', '기능이 새 페이지·새 탭으로 열려 광장이 사라짐', '"이 기능을 광장 위에 겹쳐 뜨는 창으로 바꿔 줘. 닫으면 그 자리 그대로"(강사 1차 리허설에서 실제로 생김)'),
    ('①', '창이 열려 있는데 아바타가 움직임', '"창이 열려 있는 동안은 걷지 않게 해 줘"'),
    ('②', '교사 창과 학생 창이 서로 로그아웃시킴', '같은 브라우저는 로그인을 함께 씀 → 학생은 시크릿 창(⌘+Shift+N)'),
    ('②', '친구 아바타가 처음 자리에 서 있음', '"socket 연결이 끝난 뒤 내 위치를 한 번 더 보내 줘"(강사 공개 주소 시험에서 실제로 생김)'),
    ('③', '엑셀 CSV 한글 깨짐', '"CSV를 UTF-8 BOM으로 내보내고, 가져올 때 BOM을 처리해 줘"'),
    ('④', '학생으로 로그인하니 퀴즈가 403', '"교사 전용 검사가 /api 전체에 걸렸는지 보고, 교사 기능 주소에만 걸어 줘"(강사 리허설에서 실제로 생김)'),
    ('④', '정답이 화면 소스에 들어 있음', '"정답은 서버에만 두고 채점도 서버에서 하게 고쳐 줘"'),
    ('⑥', '색만 있고 글자가 없음', '"칸마다 단계 글자를 함께 쓰고 추정(참고용) 표시를 넣어 줘"'),
    ('⑦', '추천에 이유가 없음', '"추천마다 규칙에 따른 이유를 한 줄로 보여 줘"'),
    ('⑧', 'OX 수가 바뀌지 않음', '"교사 창이 2초마다 집계를 다시 불러오고, 광장 구역에 선 학생도 세게 해 줘"'),
    ('⑨', '"AI 초안" 같은 단추가 생김', '"그 단추와 기능을 지워 줘. 교사 작성 칸은 빈칸에서 시작해야 해"'),
    ('⑩', '권한 검사 빠진 API', '"모든 API를 표로 정리하고 권한 검사가 없는 곳을 고쳐 줘"'),
    ('⑪', '퀵 터널 주소가 안 생김·안 열림', '학교망이 막는 경우 → 휴대폰 핫스팟, 안 되면 교실 IP 방법(강사 장비에서도 실패함)'),
    ('⑪', '다른 기기에서 교실 IP로 안 열림', '같은 와이파이인지, 방화벽 허용, 학교망이 기기끼리 막는지 → 막으면 퀵 터널'),
]
table(d, [['단계', '이런 일이 생기면', '이렇게 말하세요']] + [list(r) for r in STUCK], [1.6, 5.4, 9.6], size=10.5)

heading(d, '7. 막힐 때 공통 대처', 1)
table(d, [['이런 일이 생기면', '이렇게 하세요']] + [list(r) for r in TROUBLES]
      + [['AI가 10분 넘게 끝나지 않음', '"지금까지 한 것을 요약하고 남은 일을 알려 줘" → 남은 일을 하나씩'],
         ['AI 도구 사용 한도에 걸림', '짝의 노트북으로 함께 진행, 진행자 완성본으로 결과 보여 주기'],
         ['참가자가 실제 학생 정보를 넣으려 함', '바로 멈추고 가상 자료만 쓰도록 안내(개인정보)']], [6.6, 10.0], size=10.5)

heading(d, '8. 끝난 뒤', 1)
bullets(d, ['설문(만족도, 어려웠던 단계, 더 듣고 싶은 것)',
            '참가자에게 data/ 폴더 정리 안내, 자료 묶음 다시 공유',
            '실제 교과 성취기준을 넣은 버전으로 후속 모임 잡기',
            '학교에서 실제로 쓰려는 분은 개인정보 담당자·학업성적관리위원회와 먼저 상의하도록 안내'], mark='□')
callout(d, '생활기록부 안내 (연수 중 꼭 말하기)', [RECORD_RULE, RECORD_CHECK, '이 플랫폼은 근거를 모으고 점검만 돕습니다. AI가 학생부 문장을 대신 쓰지 않습니다.'],
        fill=NOTE, head_color=DANGER)
d.save(ROOT / '04_진행자 체크리스트.docx')
print('ok')
