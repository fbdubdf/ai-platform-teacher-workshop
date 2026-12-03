// ⑤단계: 질문 추천(규칙 기반). 규칙은 이 파일 하나에 모았다. 외부 AI는 부르지 않는다.
// 숫자(40%, 60%)와 이유 문구는 data/recommend_rules.json(seed에서 가져옴)에 있고, 이 파일이 그 규칙을 읽어 쓴다.
// 규칙 파일이 없을 때 쓰는 기본값도 여기 적어 둔다(숫자를 바꾸려면 data/recommend_rules.json 또는 아래 DEFAULT를 고친다).
const store = require('./store');
const L = require('./level');
const review = require('./review');

const DEFAULT = {
  class: [
    { test: { levels: ['E', '도움 필요'], minRatio: 0.4 }, tier: '기초', reason: '반의 {ratio}%가 E 또는 도움 필요 → 개념을 자기 말로 설명하는 질문부터' },
    { test: { levels: ['A', 'B'], minRatio: 0.6 }, tier: '심화', reason: '반의 {ratio}%가 A 또는 B → 새로운 상황에 적용하는 심화 질문' },
    { test: null, tier: '적용', reason: '단계가 고르게 퍼져 있음 → 익숙한 상황에 적용하는 질문' },
  ],
  student: [
    { levels: ['도움 필요', 'E'], tier: '기초', questionDifficulty: '기초', reason: '기초 개념을 다시 다지기' },
    { levels: ['D', 'C'], tier: '적용', questionDifficulty: '보통', reason: '익숙한 문제에 적용해 보기' },
    { levels: ['B', 'A'], tier: '심화', questionDifficulty: '심화', reason: '새로운 상황으로 넓히기' },
    { levels: ['자료 부족'], tier: '기초', questionDifficulty: '기초', reason: '풀이가 3번 미만이라 기초 문항부터 3개' },
  ],
};
const NEXT_TIER = { 기초: '적용', 적용: '심화', 심화: '적용' }; // 질문 은행에 단계마다 2개라 3번째는 이웃 단계에서

function rules() { const r = store.read('recommend_rules.json', null); return r && r.class ? r : DEFAULT; }
function bank() { return store.read('question_prompts.json', {}); }
const pct = x => Math.round(x * 100);

// 반 분포: 자료 부족은 비율 계산에서 뺀다(단계를 알 수 없으므로)
function classDistribution(attempts, students, code) {
  const dist = {};
  L.ORDER.forEach(l => { dist[l] = 0; });
  students.forEach(s => { dist[L.estimate(attempts, s.id, code).level] += 1; });
  const known = students.length - dist[L.TOO_FEW];
  return { dist, total: students.length, known };
}

function forClass(attempts, students, code) {
  const d = classDistribution(attempts, students, code);
  const ratioOf = lv => (d.known ? lv.reduce((p, l) => p + (d.dist[l] || 0), 0) / d.known : 0);
  const rule = rules().class.find(c => !c.test || ratioOf(c.test.levels) >= c.test.minRatio);
  const ratio = rule.test ? pct(ratioOf(rule.test.levels)) : null;
  const reason = rule.reason.replace('{ratio}', ratio);
  const b = bank()[code] || {};
  const main = (b[rule.tier] || []).slice(0, 2).map(text => ({ text, tier: rule.tier, reason }));
  const nt = NEXT_TIER[rule.tier];
  const extra = (b[nt] || []).slice(0, 3 - main.length).map(text => ({ text, tier: nt, reason: `${rule.tier} 질문 뒤에 이어 갈 ${nt} 질문(질문 은행의 ${rule.tier} 질문이 ${main.length}개뿐이라 이웃 단계에서 하나)` }));
  return Object.assign(d, { rule: rule.when || rule.tier, tier: rule.tier, ratio, recommendations: main.concat(extra) });
}

const RANK = { '도움 필요': 0, E: 1, D: 2, C: 3, B: 4, A: 5, '자료 부족': 6 };
function weakest(attempts, studentId, standards) {
  const cells = standards.map(s => Object.assign({ code: s.code }, L.estimate(attempts, studentId, s.code)));
  cells.sort((a, b) => RANK[a.level] - RANK[b.level] || (a.rate || 0) - (b.rate || 0));
  return { cells, weak: cells[0] };
}

function forStudent(attempts, studentId, standards) {
  const { weak } = weakest(attempts, studentId, standards);
  if (!weak) return null;
  const rule = rules().student.find(x => x.levels.includes(weak.level)) || DEFAULT.student[0];
  const qs = (bank()[weak.code] || {})[rule.tier] || [];
  const text = qs[(studentId.charCodeAt(studentId.length - 1) || 0) % Math.max(1, qs.length)] || '(질문 은행에 질문이 없습니다)';
  return { code: weak.code, level: weak.level, rate: weak.rate, tier: rule.tier, text,
    reason: `${weak.code}가 ${weak.level}(${L.LABEL}${weak.rate == null ? '' : ', 최근 정답률 ' + weak.rate + '%'}) → ${rule.reason}` };
}

// 학생 화면: 퀴즈가 끝나면 "다음에 풀 문제"(복습함 + 약한 성취기준의 기초 문항)
function nextForStudent(attempts, studentId, standards, questions) {
  const out = [];
  review.due(attempts, studentId).slice(0, 2).forEach(x => {
    const q = questions.find(y => y.id === x.questionId);
    if (q) out.push({ kind: '복습', questionId: q.id, code: q.standardCode, text: q.text, reason: `전에 틀린 문제라 복습할 때가 됨(${x.due})` });
  });
  const { weak } = weakest(attempts, studentId, standards);
  if (weak) {
    const rule = rules().student.find(x => x.levels.includes(weak.level)) || DEFAULT.student[0];
    const recentOk = new Set(attempts.filter(a => a.studentId === studentId && a.correct).slice(-30).map(a => a.questionId));
    questions.filter(q => q.standardCode === weak.code && q.difficulty === rule.questionDifficulty && !recentOk.has(q.id) && !out.some(o => o.questionId === q.id))
      .slice(0, 3 - out.length).forEach(q => out.push({ kind: rule.questionDifficulty + ' 문항', questionId: q.id, code: q.standardCode, text: q.text,
        reason: `가장 약한 성취기준 ${weak.code}(${weak.level}, ${L.LABEL}) → ${rule.reason}` }));
  }
  return out;
}

module.exports = { forClass, forStudent, nextForStudent, classDistribution };
