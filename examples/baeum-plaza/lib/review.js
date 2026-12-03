// ③단계: 복습함과 배지는 풀이 기록(attempts.json)에서 계산한다(따로 저장하지 않음).
// 틀리면 복습함에 들어가 1일 뒤. 복습에서 맞히면 다음 간격(3일 → 7일), 7일 간격도 맞히면 복습함에서 나감. 틀리면 다시 1일.
const { dateOf, addDays, today } = require('./time');
const INTERVALS = [1, 3, 7];

function mine(attempts, studentId) {
  return attempts.filter(a => a.studentId === studentId).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
}

function box(attempts, studentId) {
  const m = new Map();
  for (const a of mine(attempts, studentId)) {
    const d = dateOf(a.at);
    if (!a.correct) m.set(a.questionId, { questionId: a.questionId, standardCode: a.standardCode, step: 0, due: addDays(d, INTERVALS[0]) });
    else if (a.mode === 'review' && m.has(a.questionId)) {
      const st = m.get(a.questionId);
      st.step += 1;
      if (st.step >= INTERVALS.length) m.delete(a.questionId);
      else st.due = addDays(d, INTERVALS[st.step]);
    }
  }
  return [...m.values()];
}

function due(attempts, studentId, day) {
  day = day || today();
  return box(attempts, studentId).filter(x => x.due <= day).sort((a, b) => (a.due < b.due ? -1 : 1));
}

function badges(attempts, studentId) {
  const list = mine(attempts, studentId);
  const out = [];
  const quiz = list.filter(a => a.mode === 'quiz');
  if (quiz.length) out.push({ key: 'first', name: '첫 퀴즈', icon: '🌱' });
  let run = 0, best = 0;
  quiz.forEach(a => { run = a.correct ? run + 1 : 0; best = Math.max(best, run); });
  if (best >= 5) out.push({ key: 'streak5', name: '5연속 정답', icon: '🔥' });
  if (list.filter(a => a.mode === 'review' && a.correct).length >= 10) out.push({ key: 'review10', name: '복습 10개 완료', icon: '📚' });
  return out;
}

module.exports = { INTERVALS, box, due, badges };
