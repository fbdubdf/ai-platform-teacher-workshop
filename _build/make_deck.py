"""연수 발표 자료 만들기(시나브로 PPTX 디자인 키트 사용): python3 -B make_deck.py
키트는 읽기만 한다(PPTX_KIT 환경 변수, 없으면 이 저장소 옆에 받은 web-design-kit/pptx-kit). 글이 넘치면 글자를 줄이지 않고 다음 장으로 넘긴다."""
import json, os, pathlib, sys
sys.dont_write_bytecode = True
KIT = pathlib.Path(os.environ.get('PPTX_KIT') or pathlib.Path(__file__).resolve().parents[2] / 'web-design-kit' / 'pptx-kit')
sys.path.insert(0, str(KIT))
import pptx_kit as kit  # noqa: E402
from pptx.util import Pt  # noqa: E402
from pptx.dml.color import RGBColor  # noqa: E402
from content import *  # noqa: E402,F401

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
IMG = HERE / 'img'
EMU = kit.EMU
X, Y, W, H = kit.BODY
GUT = kit.GUT
SUMMARY = json.loads((HERE / 'summary.json').read_text(encoding='utf-8'))
DATA = ROOT / DATA_DIR

prs, th = kit.new_presentation('lesson', title='배움 플랫폼 만들기 연수', author='배움 플랫폼 만들기 연수')
HANG = 0.45 * EMU   # 글머리표 들여쓰기만큼 넉넉히 빼고 크기를 계산한다


def slide(kind, title, notes, number=True):
    return kit.add_slide(prs, kind, title=title, footer=FOOTER, number=number, notes=notes)


def fill_ph(s, idx, items, hi=30, lo=24, bullets=None, pad=HANG):
    """개체 틀에 쓴다. 들어가면 크기, 안 들어가면 None"""
    ph = kit.placeholder(s, idx)
    size, ok = kit.fit_size(kit.para_texts(items), ph.width - pad, ph.height, hi, lo)
    if not ok:
        return None
    kit.write(ph.text_frame, items, size=size, th=th, bullets=bullets)
    return size


def content(title, items, notes, hi=30, lo=24, bullets=None):
    """제목과 내용. 한 장에 안 들어가면 다음 장으로 넘긴다(글자를 lo 아래로 줄이지 않음)."""
    ph_w, ph_h = W - HANG, H
    pages = kit.paginate(items, ph_w, ph_h, hi, lo)
    out = []
    for k, (chunk, size) in enumerate(pages):
        t = title if k == 0 else title + ' (계속)'
        s = slide('content', t, notes)
        kit.write(kit.placeholder(s, 1).text_frame, chunk, size=size, th=th, bullets=bullets)
        out.append(s)
    return out


def box(s, x, y, w, h, head, items, hi=28, lo=22, fill=None, bullet='•', head_color=None, line=None, name=None):
    """머리말 + 항목(글머리표 내어쓰기)이 든 둥근 상자. 들어가는 가장 큰 크기를 고른다."""
    inset = (int(0.18 * EMU), int(0.12 * EMU))
    texts = ([head] if head else []) + list(items)
    size, ok = kit.fit_size(texts, w - int(0.4 * EMU), h, hi, lo, inset=inset)
    assert ok, ('상자에 안 들어감', head, items)
    paras = []
    if head:
        paras.append({'text': head, 'bold': True, 'color': head_color or th['accentInk'], 'bullet': False, 'size': size})
    for it in items:
        paras.append({'text': it, 'bullet': bullet, 'size': size, 'space_before': size * 0.35})
    shp, _, _ = kit.text_box(s, x, y, w, h, paras, size=size, th=th, fill=fill or th['surface'], line=line, geom='round',
                             inset=inset, color=th['ink'], name=name or (head or '상자'))
    shp.adjustments[0] = 0.06
    return shp, size


def line_text(s, x, y, w, h, text, size=20, color=None, bold=False, align=None, name='안내'):
    size_fit, ok = kit.fit_size([text], w, h, size, min(size, 18), bold=bold)
    assert ok, ('한 줄 안내가 안 들어감', text)
    kit.text_box(s, x, y, w, h, [{'text': text, 'bold': bold, 'color': color or th['muted'], 'align': align, 'space_before': 0}],
                 size=size_fit, th=th, bullets=False, name=name)


def bar(s, text, y=Y, h=int(1.0 * EMU)):
    """'이제 할 것' 띠: 진한 강조색 바탕 + 흰 굵은 글자 한 줄"""
    inset = (int(0.25 * EMU), int(0.08 * EMU))
    size, ok = kit.fit_size([text], W, h, 30, 22, inset=inset, bold=True)
    assert ok, text
    shp, _, _ = kit.text_box(s, X, y, W, h, [{'text': text, 'bold': True, 'color': 'FFFFFF'}], size=size, th=th,
                             fill=th['accentInk'], geom='round', inset=inset, anchor='m', bullets=False, name='이제 할 것')
    shp.adjustments[0] = 0.15
    return shp


def table_pages(title, rows, notes, hi=24, lo=20, first_col=False, labels=None):
    """표가 한 장에 안 들어가면(글자 lo 아래로 줄이지 않음) 머리 행을 되풀이하며 다음 장으로 넘긴다"""
    head, body = rows[0], rows[1:]
    pages, cur = [], []
    for r in body:
        trial = cur + [r]
        if cur and not kit.table_layout([head] + trial, W, H, hi, lo)[3]:
            pages.append(cur)
            cur = [r]
        else:
            cur = trial
    pages.append(cur)
    if len(pages) > 1:   # 고르게 다시 나누기(들어가는지 다시 확인)
        n = len(pages)
        per = -(-len(body) // n)
        even = [body[i:i + per] for i in range(0, len(body), per)]
        if all(kit.table_layout([head] + c, W, H, hi, lo)[3] for c in even):
            pages = even
    for k, chunk in enumerate(pages):
        t = title if len(pages) == 1 else '%s %s' % (title, (labels or ['(%d/%d)' % (i + 1, len(pages)) for i in range(len(pages))])[k])
        s = slide('titleonly', t, notes)
        _, _, ok = kit.add_table(s, [head] + chunk, X, Y, W, H, th, hi=hi, lo=lo, first_col=first_col)
        assert ok, t


# ── 1. 여는 장 ──────────────────────────────────────────────────────────────
s = slide('cover', '성취평가제와 이어지는 배움 플랫폼 직접 만들기',
          '인사. 오늘 3시간 동안 플랫폼 하나를 단계별로 직접 만듭니다. 코드를 몰라도 됩니다. '
          '선생님이 할 일은 "무엇을 만들지 분명하게 말하기"와 "직접 눌러 확인하기" 두 가지입니다.', number=False)
kit.write(kit.placeholder(s, 1).text_frame, ['AI 코딩 도구로 따라 하는 단계별 연수 · 2026년 11월'], size=24, bullets=False)

s = slide('quote', '오늘의 약속', '오늘의 핵심은 프로그래밍 문법이 아니라 요구를 분명하게 말하는 힘입니다. 네 가지 요소를 오늘 내내 되풀이합니다.')
kit.write(kit.placeholder(s, 1).text_frame, ['코드를 외우지 않습니다.', '무엇을 만들지 분명하게 말하는 법을 익힙니다.'], size=32, bold=True, bullets=False, color=th['ink2'])
kit.write(kit.placeholder(s, 13).text_frame, ['좋은 프롬프트 = 무엇을 · 어떤 화면에 · 어떤 데이터로 · 하면 안 되는 것'], size=20, bullets=False, color=th['muted'])

s = slide('titleonly', f'오늘 만들 플랫폼: {PLATFORM}(가칭)',
          '2D 광장에서 아바타로 걸어 다니다 물건 앞에서 기능을 엽니다. 학생 활동이 기록되고, 그 기록이 교사의 판단을 돕는 근거가 되는 흐름입니다. '
          '마지막의 학생부 근거는 "교사가 직접 쓰도록 돕는 것"이지 AI가 쓰는 것이 아닙니다.')
kit.add_flow(s, ['광장 걷기', '퀴즈·복습', '성취 상태 보기', '질문 추천', '수업 활동 기록', '학생부 근거'], X, Y, W, H - int(0.9 * EMU), th,
             details=['아바타로 물건 앞까지', '게시판 · 책장', '교탁 · 전망대', '우체통', '기록대 · OX 광장', '기록 책상 (교사가 씀)'], max_per_row=3)
line_text(s, X, Y + H - int(0.7 * EMU), W, int(0.6 * EMU), '모든 기능은 광장 속 물건: 가까이 가서 F → 광장 위에 겹쳐 뜨는 창 (페이지 이동 없음)', size=22)


def picture(title, img, items, notes, url=None):
    s = slide('picture', title, notes)
    kit.placeholder(s, 1).insert_picture(str(IMG / img))
    paras = list(items)
    size = fill_ph(s, 2, paras, hi=24, lo=20, bullets=True)
    assert size, (title, '설명이 안 들어감')
    if url:
        tf = kit.placeholder(s, 2).text_frame
        p = tf.add_paragraph()
        kit._ppr_korean(p, False)
        p.space_before = Pt(10)
        kit._run(p, url, size=18, color=th['accentInk'], bold=True)
    return s


picture('실제 예: 픽셀광장', 'plaza-map.png',
        ['강의자가 AI 코딩 도구로 만든 2D 공간', '광장 · 강당 · 회의실 · 게시판 · 자료실'],
        '강의자가 직접 만든 사이트입니다. AI 코딩 도구에 말로 시켜 가며 만들었습니다. 오늘은 이 가운데 학습과 성취에 필요한 부분을 작게 만들어 봅니다.',
        url=None)
picture('걸어 다니며 만나는 아바타', 'plaza-avatars.png',
        ['직접 꾸미는 픽셀 캐릭터', '장소에 가까이 가면 기능이 열림', 'OX 퀴즈: O·X 구역으로 걸어가 답하기'],
        '방향키로 걸어 다니다가 게시판이나 퀴즈 장소에 가까이 가면 기능이 열립니다. OX 퀴즈는 O 구역과 X 구역으로 걸어가서 답하는 방식입니다. 이름은 모두 시험용 가짜 이름입니다.')
picture('수업 보드: 함께 쓰는 게시판', 'plaza-board.png',
        ['글 · 링크 · 파일을 붙이는 보드', '좋아요 · 댓글이 바로 반영', '투표 · 출석 기록도 있음'],
        '수업 보드는 패들렛처럼 글과 파일을 함께 올리는 곳입니다. 오늘 만드는 플랫폼에서는 이런 활동 기록을 성취기준과 이어 줍니다.')
picture('실제로 만들어 본 시험 사이트', 'shot2-s0-overview.png',
        ['오늘 프롬프트를 그대로 따라 강사가 만든 광장', '모든 자료는 가상 · 매일 새벽 처음으로', '강사는 자기 도메인으로 했지만, 도메인이 없어도 ⑪단계 방법으로 됩니다'],
        '강사가 연수 자료의 프롬프트를 0단계부터 차례로 붙여 넣어 만든 시험 사이트입니다(2026-11-12 리허설, 광장 중심 2차). 학생은 1반 1~30번, PIN은 1000+번호(가상)로 들어갈 수 있고, '
        '교사 시연 계정은 강사만 씁니다. 주소를 아는 누구나 들어올 수 있으므로 모든 자료는 가상이고 매일 새벽 처음 상태로 되돌립니다. '
        '강사는 자기 도메인과 Cloudflare 터널로 열었지만, 도메인이 없는 선생님도 ⑪단계(Quick Tunnel·교실 IP 등)로 학생을 들어오게 할 수 있습니다.',
        url=SITE_URL.replace('https://', ''))
table_pages('광장 속 물건과 단계', [['물건', '누가', '여는 창', '단계']] + [list(r) for r in OBJECTS],
            '모든 기능은 광장 속 물건입니다. 물건 앞에서 F(또는 화면 단추)를 누르면 광장 위에 창이 뜨고, 닫으면 그 자리 그대로입니다. 교무실 물건은 교사만 엽니다. 이 표가 SPEC.md의 첫 부분이 됩니다.',
            hi=22, lo=20, first_col=True)

content('픽셀광장을 만든 방법', [
    '① 계약서(SPEC)를 먼저 쓴다',
    '② 한 번에 한 조각씩 시킨다',
    '③ 조각마다 직접 눌러 확인한다',
    '④ 막히면 "무엇이 어떻게 다른지" 말한다',
    {'text': '오늘도 이 순서 그대로 합니다', 'bold': True, 'color': th['accentInk'], 'space_before': 14},
], '큰 기능을 한 번에 시키면 AI가 엉뚱한 것을 만들거나 앞에서 만든 것을 망가뜨립니다. 계약서를 먼저 쓰고, 한 조각씩, 매번 확인하는 것이 핵심입니다.',
    hi=32, lo=26, bullets=False)

table_pages('오늘의 시간표', [['시작', '시간', '할 일']] + [list(r) for r in TIMETABLE],
            '3시간 기본형입니다. 시간이 모자라면 ⑥과 ⑧은 시연으로 보여 주고 과제로 돌립니다. ⑨ 공간·아바타는 심화 과제입니다.', hi=24, lo=22)

content('시작 전 확인', [
    {'text': '이제 할 것: 네 가지를 확인하고 손을 들어 주세요', 'bold': True, 'color': th['accentInk'], 'bullet': False},
    {'text': '충전기 연결, 와이파이 연결', 'bullet': '□'},
    {'text': '터미널에서 node -v → 숫자가 나오나요? (v22 이상 권장)', 'bullet': '□'},
    {'text': 'AI 코딩 도구에 로그인되어 있나요?', 'bullet': '□'},
    {'text': '바탕화면에 연수 자료 폴더가 있나요?', 'bullet': '□'},
], '터미널은 Spotlight(⌘+스페이스)에서 "터미널"을 찾아 엽니다. node -v에서 오류가 나면 nodejs.org에서 LTS를 설치하고 터미널을 다시 엽니다. 안 되는 분은 짝과 함께 합니다.',
    hi=30, lo=26)

# ── 2. 성취평가제 ────────────────────────────────────────────────────────────
s = slide('section', '성취평가제와 "모니터링"', '먼저 오늘 만들 플랫폼이 무엇과 이어지는지, 그리고 "모니터링"이 무엇을 뜻하는지 분명히 합니다.')
kit.write(kit.placeholder(s, 1).text_frame, ['01'], bullets=False)

content('성취평가제 한눈에', [
    {'runs': [{'t': '성취기준', 'bold': True, 'color': th['accentInk']}, {'t': ': 배워서 할 수 있어야 할 것'}]},
    {'runs': [{'t': '성취수준', 'bold': True, 'color': th['accentInk']}, {'t': ': 성취기준에 도달한 정도를 나눈 단계'}]},
    {'runs': [{'t': '성취도', 'bold': True, 'color': th['accentInk']}, {'t': ': 보통 A~E 5단계 (체육·예술 A~C, 교양 P)'}]},
    {'runs': [{'t': '정확한 기준', 'bold': True, 'color': th['accentInk']}, {'t': ': 교육과정 문서 · 학교 학업성적관리규정'}]},
], '2022 개정 교육과정에서 고등학교는 성취평가제를 바탕으로 성취도를 매깁니다. 과목 유형마다 단계가 다르고 이수 기준도 바뀌고 있으니, 정확한 것은 교육과정 문서와 학교 규정에서 확인하라고 안내합니다.',
    hi=30, lo=26)

s = slide('titleonly', '성취도 구간 (흔히 쓰는 예)', '성취율 40% 이상 60% 미만이 E이고, 40% 미만은 최소 성취수준에 이르지 못한 것으로 봅니다. 공통과목은 보충 지도 대상입니다. 선택과목의 이수 기준은 최근 바뀌는 중이니 학교·교육청 안내를 확인하세요.')
kit.add_table(s, [['성취도', '성취율', '뜻 (예시)'],
                  ['A', '90 이상', '새로운 상황에도 적용하고 설명'],
                  ['B', '80 이상 90 미만', '스스로 하고 익숙한 상황에 적용'],
                  ['C', '70 이상 80 미만', '기본 방법을 알고 따라 함'],
                  ['D', '60 이상 70 미만', '일부를 하며 안내가 필요'],
                  ['E', '40 이상 60 미만', '도움을 받아 기초를 함'],
                  ['40 미만', '최소 성취수준 미도달', '보충 지도 (학교·교육청 기준 확인)']],
              X, Y, W, H - int(0.8 * EMU), th, hi=24, lo=20, first_col=True)
line_text(s, X, Y + H - int(0.65 * EMU), W, int(0.6 * EMU), '구간과 이수 기준은 과목·학교 규정마다 다를 수 있습니다. 학교 학업성적관리규정을 확인하세요.', size=20)

s = slide('quote', '이 연수에서 "모니터링"은', '모니터링은 학습 기록을 보는 것입니다. 누가 어떤 성취기준을 얼마나 달성했는지, 어디서 막혔는지를 퀴즈와 활동 기록으로 봅니다.')
kit.write(kit.placeholder(s, 1).text_frame, ['누가 어떤 성취기준을 얼마나 달성했는지,', '어디서 막혔는지를 학습 기록으로 봅니다.'], size=32, bold=True, bullets=False, color=th['ink2'])
kit.write(kit.placeholder(s, 13).text_frame, ['퀴즈 정답률 · 성취기준별 추정 단계 · 많이 틀린 문항과 오답'], size=20, bullets=False, color=th['muted'])

s = slide('two', '플랫폼 단계와 공식 성취도는 다릅니다',
          '플랫폼이 퀴즈로 계산한 단계는 수업 중에 도울 곳을 찾는 참고 자료입니다. 공식 성취도는 학교 평가 계획에 따라 산출하며, 플랫폼 숫자로 대신하지 않습니다.')
for idx, head, items in ((1, '플랫폼의 추정 단계', ['퀴즈 정답률로 계산', '수업에서 도울 곳 찾기', '"추정(참고용)" 표시']),
                         (2, '공식 성취도', ['학교 평가 계획으로 산출', '지필·수행평가, 성적 규정', '플랫폼 숫자로 대신하지 않음'])):
    paras = [{'text': head, 'bold': True, 'color': th['accentInk'], 'bullet': False}] + [{'text': t, 'bullet': True} for t in items]
    assert fill_ph(s, idx, paras, hi=28, lo=24), head

s = slide('quote', '오늘 성취기준은 모두 "예시"', '연수에서 쓰는 성취기준과 코드는 일부러 공식 코드처럼 보이지 않게 만든 예시입니다. ②단계에서 자기 교과 성취기준을 교육과정 문서에서 하나 찾아 넣어 보게 합니다.')
kit.write(kit.placeholder(s, 1).text_frame, ['실제 수업에서는 교육부 고시 교과 교육과정 문서의 성취기준을 그대로 가져와 넣으세요.'], size=32, bold=True, bullets=False, color=th['ink2'])
kit.write(kit.placeholder(s, 13).text_frame, ['예시 코드 형식: 예시정보-01 (공식 코드처럼 보이지 않게 일부러 바꿈)'], size=20, bullets=False, color=th['muted'])

# ── 3. 좋은 프롬프트와 기획 ──────────────────────────────────────────────────
s = slide('section', '좋은 프롬프트와 기획', '이제 AI에게 말하는 법을 연습합니다.')
kit.write(kit.placeholder(s, 1).text_frame, ['02'], bullets=False)

s = slide('titleonly', '좋은 프롬프트의 네 가지', '네 가지가 다 들어가면 AI가 짐작할 일이 줄어듭니다. 특히 "하면 안 되는 것"을 꼭 넣습니다. 오늘 모든 단계 프롬프트가 이 틀을 따릅니다.')
cw, chh = (W - GUT) // 2, (H - GUT) // 2
for k, (head, body) in enumerate([('무엇을', '퀴즈 5문제, 고르면 바로 해설'), ('어떤 화면에', '학생 화면, 한 화면에 한 문제'),
                                  ('어떤 데이터로', 'seed/questions.json의 문항'), ('하면 안 되는 것', '정답을 화면에 미리 보내지 않기')]):
    r, c = divmod(k, 2)
    box(s, X + c * (cw + GUT), Y + r * (chh + GUT), cw, chh, head, [body], hi=30, lo=24, bullet=False,
        fill=th['soft'] if k % 3 == 0 else th['surface'], name=head)

s = slide('two', '흐린 말과 분명한 말', '왼쪽처럼 말하면 AI가 마음대로 정합니다. 오른쪽처럼 화면·데이터·제한을 말하면 원하는 결과에 가까워집니다.')
for idx, head, items in ((1, '흐린 말', ['퀴즈 기능 만들어 줘', '예쁘게 해 줘', '학생 관리도 되게']),
                         (2, '분명한 말', ['학생 화면에 5문제, 한 화면에 한 문제', '글자 18px 이상, 단추 크게', '학생은 자기 기록만 보게'])):
    paras = [{'text': head, 'bold': True, 'color': th['danger'] if idx == 1 else th['accentInk'], 'bullet': False}] + [{'text': t, 'bullet': True} for t in items]
    assert fill_ph(s, idx, paras, hi=28, lo=24), head

content('0단계 준비: 프로젝트 폴더', [
    {'text': '이제 할 것', 'bold': True, 'color': th['accentInk']},
    f'1. 바탕화면에 {PROJECT_DIR} 폴더 만들기',
    f'2. 「{DATA_DIR}」 안의 파일을 {PROJECT_DIR}/seed 로 복사',
    f'3. AI 코딩 도구에서 {PROJECT_DIR} 폴더 열기',
], '폴더 이름은 영어로 합니다(일부 도구가 한글 경로에서 말썽을 부릴 수 있음). seed 폴더 안에 standards.json, questions.json 등이 바로 보여야 합니다.',
    hi=30, lo=26, bullets=False)


def step_do(no, title, file, core, minutes, notes):
    s = slide('titleonly', f'{no} {title}', notes)
    bar(s, f'이제 할 것: 「{file}」 복사 → 붙여 넣기')
    top = Y + int(1.0 * EMU) + int(0.2 * EMU)
    meta_h = int(0.55 * EMU)
    box(s, X, top, W, Y + H - top - meta_h - int(0.1 * EMU), '프롬프트 핵심 · txt 파일을 통째로 붙여 넣으세요', core, hi=28, lo=22, name='프롬프트 핵심')
    line_text(s, X, Y + H - meta_h, W, meta_h, f'시간 {minutes}분 · 실습지 {no} · 다 되면 다음 장 "확인할 것"', size=20)
    return s


def step_check(no, title, expected, checks, notes, img=None):
    """성공 모습과 직접 확인을 각각 한 장에(나란히 두면 글자가 너무 작아져서 다음 장으로 넘긴다).
    img가 있으면 강사 리허설에서 찍은 실제 화면을 넣고, 성공 목록이 옆 칸에 안 들어가면 다음 장으로 넘긴다."""
    if img:
        s = slide('picture', f'{no} 이렇게 되면 성공', notes + ' 사진은 강사 리허설에서 프롬프트대로 만든 실제 화면입니다(가상 자료).')
        kit.placeholder(s, 1).insert_picture(str(IMG / img))
        paras = [{'text': t, 'bullet': True} for t in expected] + [{'text': '강사 리허설 화면 · 가상 자료', 'bullet': False, 'color': th['muted'], 'space_before': 12}]
        if not fill_ph(s, 2, paras, hi=24, lo=20, bullets=True):
            assert fill_ph(s, 2, [{'text': '강사 리허설 화면 · 가상 자료', 'bullet': False, 'color': th['muted']}], hi=24, lo=20, bullets=False)
            content(f'{no} 이렇게 되면 성공 (계속)', [{'text': t, 'bullet': True} for t in expected], notes, hi=30, lo=26)
    else:
        content(f'{no} 이렇게 되면 성공', [{'text': t, 'bullet': True} for t in expected], notes, hi=30, lo=26)
    content(f'{no} 직접 눌러 확인', [{'text': t, 'bullet': '□'} for t in checks]
            + [{'text': f'안 되면: 「{FIX_FILE}」의 빈칸을 채워 붙여 넣기', 'bullet': False, 'color': th['muted'], 'space_before': 18}],
            notes, hi=30, lo=26)


s = slide('quote', '가장 중요한 한 줄', '강사 1차 리허설에서는 기능마다 새 페이지가 열려, 걸어 다니던 광장이 사라졌습니다. 그래서 기획 프롬프트에 화면 구조를 한 줄로 못 박고, 단계마다 "이 기능은 맵의 ○○ 물건"이라고 적었습니다.')
kit.write(kit.placeholder(s, 1).text_frame, ['모든 기능은 광장 위에 겹쳐 뜨는 창으로 엽니다.', '페이지 이동·새 탭은 없습니다.'], size=32, bold=True, bullets=False, color=th['ink2'])
kit.write(kit.placeholder(s, 13).text_frame, ['1차 리허설: 기능마다 새 페이지 → 광장이 사라짐 → 기획에 한 줄로 막음'], size=20, bullets=False, color=th['muted'])

step_do('0단계', '기획 프롬프트', PLAN_FILE,
        ['코드는 쓰지 말고 SPEC.md · PLAN.md만', '화면은 하나: 기능은 광장 위에 뜨는 창', '모니터링 = 학습·성취 상태를 보는 것', 'AI가 학생부 문장을 쓰지 않는다'],
        10, '기획 프롬프트는 코드를 쓰지 말고 계획 문서만 만들게 합니다. 이 계약서(SPEC.md)가 있어야 뒤 단계에서 AI가 앞에서 정한 것(광장 위의 창, 하지 말 것)을 지킵니다.')
step_check('0단계', '기획 프롬프트',
           ['SPEC.md, PLAN.md 두 파일이 생김', 'AI가 10줄 요약을 보여 주고 멈춤', '아직 코드 파일은 없음'],
           ['SPEC.md에 맵·물건·창 목록이 있나요?', '"페이지 이동·새 탭 없음"이 적혀 있나요?', '빠졌으면: "SPEC.md에 ○○ 더해 줘"'],
           'SPEC.md를 열어 함께 훑어봅니다. 화면 구조(광장 위의 창), 물건 목록, 하지 말 것(학생부 문장 생성 금지, 가상 데이터, 추정(참고용))이 있는지 봅니다.')

TIPS = {
    'plaza': '처음 실행은 npm install이 필요해 몇 분 걸립니다. 광장이 뜨면 방향키로 걸어 보고, 물건 앞에서 F를 눌러 창이 광장 위에 뜨는지, 주소창이 그대로인지 봅니다. 강사 리허설에서 가장 큰 단계였습니다.',
    'login': '학생 PIN은 1000+번호(1번은 1001)입니다. 친구 아바타는 학생 창 하나를 시크릿 창(맥 ⌘+Shift+N, 윈도 Ctrl+Shift+N)으로 열어 확인합니다. 채팅·화상은 만들지 않습니다.',
    'standards': '자기 교과 성취기준을 교육과정 문서에서 하나 찾아 직접 넣어 보게 하면 좋습니다. 출처는 "교육과정 문서"로 고릅니다. 교무실 물건은 교사만 열립니다.',
    'quiz': '개발자 도구에서 정답이 미리 보이지 않는지 꼭 봅니다. 퀴즈 창을 닫으면 게시판 앞 그 자리여야 합니다.',
    'review': '예시 자료의 지난 오답이 들어 있어 학생마다 오늘 복습이 몇 개씩 보입니다. 위쪽 막대의 "오늘 복습 N개"가 줄어드는지 봅니다.',
    'dashboard': '예시 자료는 반복문(예시정보-05)이 가장 낮게 만들어져 있습니다. 표가 나오면 "어디서 막혔는지"를 함께 읽어 봅니다. 예시 기록은 11월 6일까지라 "최근 7일 안 푼 학생"에 거의 모두 나와도 정상입니다.',
    'recommend': '추천에 이유가 붙는 것이 핵심입니다. 이유가 없는 추천은 교사가 믿고 쓸 수 없습니다. 같은 우체통이 교사와 학생에게 다른 창을 엽니다.',
    'activity': '관찰 메모는 사실로 씁니다. "성실함" 같은 평가어 대신 "무엇을 했는지"를 씁니다. 이 기록이 ⑨의 근거가 됩니다. 교사 창과 학생 창(시크릿)을 나란히 띄우고, 학생이 O 구역으로 걸어가면 교사 창의 O 수가 느는지 봅니다.',
    'record': '이 단계에서 AI 초안 단추가 생기면 바로 지우게 합니다. 기재요령 확인 안내 문장이 늘 보여야 합니다.',
    'privacy': '학생 A로 학생 B의 기록 주소를 직접 불러 403이 나오는지 같이 시험합니다. 안내판은 로그인 전에도 열립니다. PRIVACY-CHECK.md는 학교 담당자와 볼 목록입니다.',
    'deploy': '강사가 먼저 퀵 터널을 띄워 참가자 휴대폰으로 광장에 들어오게 시연합니다. 학교망이 막으면 휴대폰 핫스팟으로 합니다(연수 전날 꼭 시험). 주소를 아는 누구나 들어오므로 가상 자료만, 끝나면 Ctrl+C. 학기 내내 쓰려면 고르기 표를 보고, 학생 기록이 학교 밖으로 나가는지부터 확인합니다.',
}
SHOT = {'plaza': 'shot2-s1-near-quiz.png', 'login': 'shot2-s2-login.png', 'standards': 'shot2-s3-standards-open.png', 'quiz': 'shot2-s4-quiz.png',
        'review': 'shot2-s5-review.png', 'dashboard': 'shot2-s6-dashboard.png', 'recommend': 'shot2-s7-recommend.png', 'activity': 'shot2-s8-ox-student.png',
        'record': 'shot2-s9-records.png', 'privacy': 'shot2-s10-privacy.png', 'deploy': 'shot2-pub-ox-student.png'}


def do_step(st):
    step_do(st['no'], st['title'], st['file'], st['core'], st['minutes'], f"목표: {st['goal']} " + TIPS[st['key']])
    step_check(st['no'], st['title'], st['expected'], st['checks'], f"목표: {st['goal']} 확인이 끝나면 다음 단계로 갑니다. 안 되면 '고칠 때 쓰는 말'을 씁니다.", img=SHOT.get(st['key']))


S = {st['key']: st for st in STEPS}

# ── 4. 광장 먼저 ─────────────────────────────────────────────────────────────
s = slide('section', '광장 먼저 만들기 ①~②', '먼저 걸어 다닐 광장을 만들고, 로그인도 광장 위의 창으로 붙입니다. 이 뼈대 위에 기능을 하나씩 물건으로 붙입니다.')
kit.write(kit.placeholder(s, 1).text_frame, ['03'], bullets=False)
content('ZEP과 비슷한 경험, 우리만의 디자인', [
    '광장이 늘 바탕, 물건 앞에서 F → 광장 위에 창',
    '아바타는 사진 없이 직접 꾸미기',
    'OX 광장: O·X 구역으로 걸어가 답하기',
    '다른 회사의 이름·로고·지도·그림을 흉내 내지 않기',
    '채팅·음성·화상·다른 사람 화면 보기는 없음',
], 'ZEP은 다른 회사 제품입니다. 비슷한 경험을 우리 방식으로 만들고, 이름·로고·디자인은 흉내 내지 않습니다. 시험 사이트도 그림 파일 없이 코드로 직접 그린 독자 디자인입니다.',
    hi=30, lo=26)
do_step(S['plaza'])
content('막히면 이렇게 말하세요', [
    {'runs': [{'t': '무엇을 했더니 → ', 'bold': True, 'color': th['accentInk']}, {'t': '게시판 앞에서 F를 눌렀더니'}]},
    {'runs': [{'t': '이렇게 나왔다 → ', 'bold': True, 'color': th['accentInk']}, {'t': '오류 글을 그대로 붙이기'}]},
    {'runs': [{'t': '원래는 → ', 'bold': True, 'color': th['accentInk']}, {'t': '퀴즈 창이 광장 위에 떠야 한다'}]},
    {'text': '다른 기능은 바꾸지 말고 이것만 고쳐 줘', 'bold': True, 'space_before': 14},
], f'오류가 나면 당황하지 말고 이 틀을 씁니다. 「{FIX_FILE}」에 틀이 들어 있습니다. 같은 실수를 되풀이하면 새 대화를 열고 "SPEC.md와 PLAN.md를 읽고 이어서"라고 말합니다.',
    hi=30, lo=26, bullets=False)
content('기능이 새 페이지로 열리면', [
    {'runs': [{'t': '증상 → ', 'bold': True, 'color': th['danger']}, {'t': '누르니 광장이 사라지고 새 페이지·새 탭'}]},
    {'text': '"이 기능을 새 페이지가 아니라 광장 위에 겹쳐 뜨는 창으로 바꿔 줘"', 'bold': True, 'space_before': 10},
    '"닫으면 그 자리 그대로 광장이어야 해"',
    '"다른 창은 건드리지 마"',
], '강사 1차 리허설에서 실제로 생긴 일입니다. 프롬프트에 "광장 위의 창"이 있어도 AI가 익숙한 방식(페이지마다 하나)으로 만들 수 있습니다. 주소창이 바뀌면 바로 이 말을 씁니다.',
    hi=30, lo=26, bullets=False)
do_step(S['login'])

# ── 5. 물건에 기능 붙이기 ────────────────────────────────────────────────────
s = slide('section', '물건에 기능 붙이기 ③~⑦', '이제부터 단계마다 같은 리듬입니다: 복사해 붙이기 → 기다리기 → 물건 앞에서 F → 직접 눌러 확인하기.')
kit.write(kit.placeholder(s, 1).text_frame, ['04'], bullets=False)
do_step(S['standards'])
do_step(S['quiz'])
do_step(S['review'])

# 대시보드 예시 그래프(가상 데이터)
names = {'예시정보-01': '01 표 정리', '예시정보-02': '02 그래프', '예시정보-03': '03 알고리즘', '예시정보-04': '04 조건문', '예시정보-05': '05 반복문', '예시정보-06': '06 개인정보'}
vals = [SUMMARY[c]['avg'] for c in names]
low = min(range(len(vals)), key=lambda i: vals[i])
attempts = json.loads((DATA / 'attempts.json').read_text(encoding='utf-8'))
qs = {q['id']: q for q in json.loads((DATA / 'questions.json').read_text(encoding='utf-8'))}
top_q, miss, total = SUMMARY['_most_missed'][0]
picked = {}
for a in attempts:
    if a['questionId'] == top_q and not a['correct']:
        picked[a['chosen']] = picked.get(a['chosen'], 0) + 1
best_wrong = max(picked, key=picked.get)
wrong_text = qs[top_q]['options'][int(best_wrong) - 1]
s = slide('titleonly', '⑥에서 볼 화면 예 (가상 데이터)',
          f'예시 자료로 계산한 반 평균 정답률입니다(학생별 최근 10번). 반복문이 {vals[low]:.0f}%로 가장 낮고, 가장 많이 틀린 문항은 {top_q}입니다. '
          f'오답 {miss}번 가운데 {picked[best_wrong]}번이 "{wrong_text}"를 골랐습니다. 끝 값을 포함한다고 생각하는 오개념이 보입니다. 이것이 ⑦ 질문 우체통으로 이어집니다.')
chart_w = int(W * 0.55)
gf = kit.add_bar_chart(s, list(names.values()), [('반 평균 정답률', vals)], X, Y, chart_w, H, th, unit='%', horizontal=True, number_format='0"%"')
pale = kit.mix(th['muted'], th['bg'], 0.55)
for i, p in enumerate(gf.chart.plots[0].series[0].points):
    p.format.fill.solid()
    p.format.fill.fore_color.rgb = RGBColor.from_string(th['accentInk'] if i == low else pale)
bx = X + chart_w + GUT
box(s, bx, Y, W - chart_w - GUT, H, '어디서 막혔나', [f'가장 낮은 곳: 반복문 {vals[low]:.0f}%', '가장 많이 틀린 문항: range(1, 5)의 출력',
                                                  '오답 대부분: "%s"' % wrong_text.replace(' ', ' '), '→ ⑦ 질문 우체통으로'], hi=26, lo=22, bullet='•', name='해석')
do_step(S['dashboard'])
do_step(S['recommend'])

# ── 6. 수업 기록과 생활기록부 ────────────────────────────────────────────────
s = slide('section', '수업 기록과 생활기록부 근거 ⑧~⑨', '수업 중 활동을 성취기준과 이어 기록하고, 그 기록을 교사가 학생부를 쓸 때 보는 근거로 모읍니다.')
kit.write(kit.placeholder(s, 1).text_frame, ['05'], bullets=False)
do_step(S['activity'])
picture('⑧ 교사 창: 광장 OX 집계', 'shot2-s8-ox-teacher.png',
        ['학생이 O·X 구역에 서면 수가 바뀜 (2초마다)', '[정답 공개] 때 구역 답이 기록으로 남음', '교사도 광장에 "선생님"으로 보임'],
        '강사 리허설 화면입니다(가상 학생 5명). 교사 창의 O 3 · X 2는 광장 구역에 선 학생 수입니다. 정답 공개를 누르면 이 답이 수업 활동 기록(광장 OX)으로 저장되어 ⑨ 근거로 이어집니다.')

s = slide('quote', '학생부 문장은 선생님이 씁니다', RECORD_RULE + ' ' + RECORD_CHECK + ' 그래서 이 플랫폼은 근거를 모으고 점검만 돕습니다.')
kit.write(kit.placeholder(s, 1).text_frame, ['AI는 근거를 모아 정리할 뿐,', '학생부 문장을 대신 쓰지 않습니다.'], size=32, bold=True, bullets=False, color=th['ink2'])
kit.write(kit.placeholder(s, 13).text_frame, ['플랫폼은 사실 기록을 모으고, 선생님이 쓴 문장의 글자 수·표현만 점검합니다'], size=20, bullets=False, color=th['muted'])

s = slide('titleonly', '⑨ 생활기록부 기록 보조의 흐름', '가운데 "교사가 직접 쓰기"가 핵심입니다. 기록 책상 창의 작성 칸은 빈칸에서 시작하고 자동으로 채우지 않습니다. NEIS에는 교사가 직접 옮겨 적습니다.')
kit.add_flow(s, ['기록 모으기', '근거 정리', '교사가 직접 쓰기', '점검', 'NEIS 입력'], X, Y, W, H - int(0.8 * EMU), th,
             details=['퀴즈 · 활동 · 관찰 메모', '날짜 · 성취기준별로', '빈칸에서 시작', '글자 수 · 반복 · 근거', '교사가 직접 옮겨 적기'], max_per_row=3)
line_text(s, X, Y + H - int(0.65 * EMU), W, int(0.6 * EMU), 'AI 초안 쓰기 · 문장 자동 생성 · 예시 문장 채우기 단추는 만들지 않습니다', size=22, color=th['danger'], bold=True)

content('기재 전에 꼭 확인', [
    '사전 조사: 2026학년도 기재요령은 AI가 만든 글을 서술형 항목에 그대로 넣지 않도록 안내 (윤문 등 보조만)',
    '교육청마다 지침이 더 있을 수 있음',
    {'text': '기재 전: 최신 기재요령 원문 · 학교·교육청 지침 · NEIS 규정 확인', 'bold': True, 'color': th['accentInk']},
    '근거는 사실로: "성실함" 대신 "오류 3개를 스스로 고침"',
], '여기 적은 기재요령 내용은 연수 준비 때 조사한 것입니다. 해마다 바뀌고 교육청 지침이 더해지므로 기재 전 원문을 꼭 확인하라고 안내합니다. 단정하지 않습니다.',
    hi=30, lo=26)
do_step(S['record'])

# ── 7. 개인정보 ──────────────────────────────────────────────────────────────
s = slide('section', '개인정보 지키기 ⑩', '플랫폼에 학생 기록이 쌓이므로 개인정보 보호를 한 단계로 따로 점검합니다.')
kit.write(kit.placeholder(s, 1).text_frame, ['06'], bullets=False)
table_pages('개인정보 점검표', [['점검할 것', '이 플랫폼에서는'],
                            ['최소 수집', '반·번호·표시 이름만. 사진·연락처 받지 않음'],
                            ['접근 권한', '학생은 자기 기록만, 교사는 자기 반만'],
                            ['광장 자리', '같은 반에만 잠깐 주고받고 저장하지 않음'],
                            ['보관 기간', '학년도 끝에 한꺼번에 지우기(설정 금고)'],
                            ['열람 기록', '누가 언제 어느 학생을 봤는지 남김'],
                            ['외부 전송', '외부 AI·외부 서버로 학생 기록을 보내지 않음'],
                            ['동의', '수집·이용 동의, 만 14세 미만 법정대리인 동의 → 학교와 확인']],
            '실제 학교에서 쓰려면 동의 여부, 보관 기간, 서버 위치를 학교 개인정보 담당자와 확인해야 합니다. 오늘은 가상 학생으로만 시험합니다.', hi=24, lo=20, first_col=True)
do_step(S['privacy'])

# ── 8. 학생들이 들어오게 하기(배포) ──────────────────────────────────────────
s = slide('section', '학생들이 들어오게 하기 ⑪', '지금까지는 내 노트북(localhost)에서만 열립니다. 도메인이 없어도 목적에 맞는 방법으로 학생과 다른 선생님이 들어오게 할 수 있습니다.')
kit.write(kit.placeholder(s, 1).text_frame, ['07'], bullets=False)
content('도메인이 없어도 됩니다', [
    {'runs': [{'t': '오늘 하루 시연', 'bold': True, 'color': th['accentInk']}, {'t': ' → Quick Tunnel (무료, 계정 없이)'}]},
    {'runs': [{'t': '같은 교실 잠깐', 'bold': True, 'color': th['accentInk']}, {'t': ' → 교사 노트북 IP'}]},
    {'runs': [{'t': '학기 내내', 'bold': True, 'color': th['accentInk']}, {'t': ' → 학교 서버 · 구글 학교 계정 · 무료 호스팅 · 내 도메인'}]},
    {'text': '어느 길이든: 학생 기록이 어디에 저장되는지 먼저', 'bold': True, 'space_before': 14},
], '강사는 자기 도메인과 Cloudflare 터널로 시험 사이트를 열었지만, 대부분의 선생님은 도메인이 없습니다. 목적별로 고르는 표를 다음 장에 두었습니다. ' + DEPLOY_CHECKED,
    hi=30, lo=26, bullets=False)
table_pages('어떤 방법을 고를까: 오늘 · 교실', [['목적', '방법', '비용·준비', '꼭 알 것']] + [list(r) for r in DEPLOY_NOW],
            'Quick Tunnel은 Cloudflare가 시험·개발용으로 내놓은 것이라 가동 보장이 없고, 켤 때마다 주소가 바뀝니다. 주소를 아는 누구나 들어올 수 있으니 로그인을 꼭 두고 가상 자료로만 씁니다. '
            '교실 IP 방법은 https가 아니라 카메라·마이크는 안 되지만 광장·퀴즈·대시보드는 됩니다. 학교 와이파이가 기기끼리 통신을 막아 두면 안 됩니다. ' + DEPLOY_CHECKED, hi=22, lo=20, first_col=True)
table_pages('어떤 방법을 고를까: 학기 내내', [['방법', '무엇으로', '무료 조건·비용', '꼭 알 것']] + [list(r) for r in DEPLOY_TERM],
            '이 플랫폼은 data/ 폴더의 파일에 저장하므로, 파일이 사라지는 무료 호스팅에서는 그대로 쓸 수 없고 외부 DB가 필요합니다. 그러면 학생 기록이 그 회사(대개 나라 밖)에 저장됩니다. '
            '구글 워크스페이스 학교라면 Apps Script 웹앱이 자료를 학교 계정 안에 두는 다른 길입니다. 가장 안전한 것은 학교·교육청 서버입니다. ' + DEPLOY_CHECKED, hi=22, lo=20, first_col=True)
content('학교 밖 서버에 두면', DEPLOY_PRIVACY, DEPLOY_LAW + ' 연수와 시연은 가상 자료로만 합니다.', hi=30, lo=26)
do_step(S['deploy'])
content('다른 방법은 이 프롬프트로', [{'runs': [{'t': f'「{f}」', 'bold': True, 'color': th['accentInk']}, {'t': ' ' + t}]} for f, t, _ in DEPLOY_PROMPTS],
        f'「{PROMPT_DIR}」 폴더에 방법마다 프롬프트 파일이 있습니다. 무료 호스팅은 점검표만 만들게 하고, 실제로 올리기 전에 학교 개인정보 담당자와 확인합니다.', hi=26, lo=22, bullets=False)

# ── 9. 마무리 ────────────────────────────────────────────────────────────────
content('강사가 직접 해 보니 (리허설)', REHEARSAL,
        '2026년 11월 12일 강사가 이 자료의 프롬프트를 그대로 붙여 넣어 시험 사이트를 두 번 만들었습니다. 1차는 "페이지를 하나씩 만들기" 순서라 기능마다 새 페이지가 열려 광장이 사라졌고, '
        '2차는 "광장 먼저 → 물건에 기능 붙이기" 순서로 한 화면에서 다 되게 만들었습니다. 공개 주소로 올린 뒤에야 드러난 버그(접속이 느릴 때 첫 위치가 안 가는 문제)도 있었으니, 배포 뒤에도 직접 눌러 확인합니다.', hi=30, lo=24)

content('학교에서 쓰기 전에', [
    {'text': '실제 교과 성취기준 넣기 (교육과정 문서)', 'bullet': '□'},
    {'text': '학교 개인정보 담당자와 상의 (동의 · 보관 기간)', 'bullet': '□'},
    {'text': '학교 서버 · HTTPS · 백업 정하기', 'bullet': '□'},
    {'text': '기재요령 · 학교 지침 다시 확인', 'bullet': '□'},
    {'text': '동료 교사와 작게 시범 운영', 'bullet': '□'},
], '오늘 만든 것은 연수용 시제품입니다. 실제 학생과 쓰려면 이 다섯 가지를 먼저 해야 합니다.', hi=30, lo=26)

s = slide('closing', '질문 있나요?', '질문을 받고, 실습지 마지막 쪽의 "나의 다음 걸음"을 적게 합니다.')
kit.write(kit.placeholder(s, 1).text_frame, ['자료: 01 개발 프롬프트 · 03 실습지 · 05 예시 자료 · 06 프롬프트 복사용'], size=22, bullets=False)

for sl in prs.slides:
    kit.drop_empty_placeholders(sl)
problems = kit.check(prs)
out = ROOT / '02_연수 발표자료.pptx'
prs.save(out)
titles = []
for i, sl in enumerate(prs.slides, 1):
    t = sl.shapes.title.text_frame.text.replace('\n', ' ') if sl.shapes.title is not None else '(제목 없음)'
    titles.append('%2d. %s [%s]' % (i, t, sl.slide_layout.name))
print('\n'.join(titles))
print('장 수:', len(prs.slides))
print('넘침·겹침 점검:', problems or '문제 없음')
