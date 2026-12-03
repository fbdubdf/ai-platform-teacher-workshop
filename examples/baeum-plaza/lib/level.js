// ④단계: 성취 단계 "추정" 계산 규칙. 숫자를 바꾸면 대시보드와 내 성취가 함께 바뀐다.
// 이것은 퀴즈 정답률로 계산한 참고 값이며 공식 성취도가 아니다.
const RECENT_N = 10;      // 학생 × 성취기준마다 최근 몇 번의 풀이를 볼지
const MIN_ATTEMPTS = 3;   // 이보다 적으면 "자료 부족"
const CUTS = [            // 정답률(%) 이상이면 그 단계
  { level: 'A', min: 90 },
  { level: 'B', min: 80 },
  { level: 'C', min: 70 },
  { level: 'D', min: 60 },
  { level: 'E', min: 40 },
];
const BELOW = '도움 필요';
const TOO_FEW = '자료 부족';
const LABEL = '추정(참고용)';
const OFFICIAL = '공식 성취도는 학교 평가 계획(지필·수행평가)에 따라 산출합니다.';
const ORDER = ['A', 'B', 'C', 'D', 'E', BELOW, TOO_FEW];

function byTime(a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; }

// list: 한 학생·한 성취기준의 풀이 기록(시간 순)
function levelOf(list) {
  const recent = list.slice(-RECENT_N);
  const n = recent.length;
  if (n < MIN_ATTEMPTS) return { level: TOO_FEW, rate: n ? Math.round(recent.filter(a => a.correct).length / n * 100) : null, n };
  const rate = Math.round(recent.filter(a => a.correct).length / n * 1000) / 10;
  const cut = CUTS.find(c => rate >= c.min);
  return { level: cut ? cut.level : BELOW, rate, n };
}

// until: 'YYYY-MM-DD' 까지의 기록만(주 단위 변화를 볼 때)
function estimate(attempts, studentId, code, until) {
  const list = attempts.filter(a => a.studentId === studentId && a.standardCode === code && (!until || a.at.slice(0, 10) <= until)).sort(byTime);
  return levelOf(list);
}

function ruleText() {
  return `학생 × 성취기준마다 최근 ${RECENT_N}번 풀이의 정답률로 계산합니다. 풀이가 ${MIN_ATTEMPTS}번 미만이면 "${TOO_FEW}". `
    + CUTS.map(c => `${c.min}% 이상 ${c.level}`).join(', ') + `, ${CUTS[CUTS.length - 1].min}% 미만 "${BELOW}". 모든 단계는 ${LABEL}입니다.`;
}

module.exports = { RECENT_N, MIN_ATTEMPTS, CUTS, BELOW, TOO_FEW, LABEL, OFFICIAL, ORDER, levelOf, estimate, ruleText };
