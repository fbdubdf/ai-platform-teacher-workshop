// 한국 시간(KST) 날짜 도움 함수
function nowKst() {
  const d = new Date(Date.now() + 9 * 3600e3);
  return d.toISOString().slice(0, 19) + '+09:00';
}
function dateOf(at) { // 'YYYY-MM-DD' (KST)
  if (/\+09:00$/.test(at)) return at.slice(0, 10);
  return new Date(new Date(at).getTime() + 9 * 3600e3).toISOString().slice(0, 10);
}
function today() { return dateOf(nowKst()); }
function addDays(date, n) {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function daysBetween(a, b) { return Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 86400e3); }
module.exports = { nowKst, dateOf, today, addDays, daysBetween };
