// 공통 도움 함수(서버 부르기, 글자 안전하게 넣기)
const BP = {
  async api(url, opt) {
    opt = opt || {};
    const init = { method: opt.method || (opt.body !== undefined ? 'POST' : 'GET'), headers: {}, credentials: 'same-origin' };
    if (opt.body !== undefined) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(opt.body); }
    const res = await fetch(url, init);
    let data = null;
    try { data = await res.json(); } catch (e) { data = {}; }
    if (res.status === 401 && !opt.quiet && window.Plaza && Plaza.onLoggedOut) Plaza.onLoggedOut();
    if (!res.ok) { const err = new Error(data.error || ('오류 ' + res.status)); err.status = res.status; err.data = data; throw err; }
    return data;
  },
  esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },
  $(sel, el) { return (el || document).querySelector(sel); },
  $$(sel, el) { return Array.from((el || document).querySelectorAll(sel)); },
  msg(el, text, kind) { el.className = 'msg ' + (kind || 'info'); el.textContent = text; el.classList.remove('hidden'); },
  today() { return new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); },
};
