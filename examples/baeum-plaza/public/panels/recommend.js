// ⑦단계: 질문 우체통. 교사 → 오늘 수업 질문 3개와 이유, 학생 → 다음에 풀 문제와 이유. 규칙과 질문 은행으로만(외부 AI 없음).
const DCOL = { A: '#1b6e4a', B: '#3f9a6b', C: '#bfe3b0', D: '#fde7a6', E: '#f8c08a', '도움 필요': '#c0362c', '자료 부족': '#eceeed' };
Plaza.register('recommend', {
  title: '질문 우체통 · 오늘 수업 질문',
  async render(body) {
    const list = await BP.api('/api/standards');
    body.innerHTML = `<p class="note">반의 추정 단계 분포를 보고, 정해 둔 규칙과 질문 은행에서 "오늘 수업 시작 질문"을 골라요. 외부 AI를 쓰지 않아요.</p>
      <div class="row" id="rc-codes">${list.map(s => `<button class="btn small ghost" data-code="${BP.esc(s.code)}" title="${BP.esc(s.statement)}">${BP.esc(s.code.replace('예시', ''))} · ${BP.esc(s.area)}</button>`).join('')}</div>
      <div id="rc-m" class="hidden"></div><div id="rc-out"></div>`;
    let CODE = null;
    const pick = async code => {
      CODE = code;
      BP.$$('#rc-codes button', body).forEach(b => { b.classList.toggle('ghost', b.dataset.code !== code); });
      const d = await BP.api('/api/recommend/class?code=' + encodeURIComponent(code));
      const bar = d.order.filter(l => d.dist[l]).map(l => `<span style="flex:${d.dist[l]};background:${DCOL[l]};color:${['A', 'B', '도움 필요'].includes(l) ? '#fff' : '#222'};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:15px;overflow:hidden;white-space:nowrap">${BP.esc(l)} ${d.dist[l]}</span>`).join('');
      BP.$('#rc-out', body).innerHTML = `<div class="box"><b>${BP.esc(code)} 반의 추정 단계 분포</b> <span class="est">${BP.esc(d.label)}</span>
          <div style="display:flex;height:40px;border-radius:10px;overflow:hidden;border:1px solid #e3d9c2;margin:8px 0" role="img" aria-label="분포">${bar}</div>
          <p class="note">전체 ${d.total}명 · 비율은 "자료 부족" ${d.dist['자료 부족']}명을 뺀 ${d.known}명으로 계산</p></div>
        <h3>오늘 수업 시작 질문 3개</h3>
        ${d.recommendations.map((r, i) => `<div class="box" style="border-left:6px solid var(--main)"><div class="row"><b>추천 ${i + 1}</b><span class="tag">${BP.esc(r.tier)}</span></div>
          <p style="background:#fff8e6;border-radius:10px;padding:6px 10px"><b style="color:#8a5a00">이유</b> · ${BP.esc(r.reason)}</p>
          <label for="rq${i}">질문(고쳐서 저장할 수 있어요)</label><textarea id="rq${i}" rows="2">${BP.esc(r.text)}</textarea>
          <p><button class="btn small" data-save="${i}" data-tier="${BP.esc(r.tier)}">수업 질문으로 저장</button></p></div>`).join('')}
        <h3>저장한 수업 질문</h3><div class="box">${d.saved.length ? '<ul>' + d.saved.map(q => `<li>${BP.esc(q.text)} <span class="note">· ${BP.esc(q.tier)} · ${BP.esc(q.savedAt.slice(0, 16).replace('T', ' '))}</span></li>`).join('') + '</ul>' : '<p class="note">아직 없어요.</p>'}</div>`;
    };
    body.onclick = async e => {
      const c = e.target.closest('[data-code]'), sv = e.target.closest('[data-save]');
      if (c) pick(c.dataset.code);
      if (sv) {
        try { await BP.api('/api/lesson-questions', { body: { code: CODE, text: BP.$('#rq' + sv.dataset.save, body).value, tier: sv.dataset.tier } }); BP.msg(BP.$('#rc-m', body), '수업 질문으로 저장했어요.', 'ok'); pick(CODE); }
        catch (err) { BP.msg(BP.$('#rc-m', body), err.message, 'err'); }
      }
    };
    pick(list[4] ? list[4].code : list[0].code);
  },
});

// 학생: 다음에 풀 문제(복습함 + 약한 성취기준의 기초 문항)와 이유
async function nextList(el) {
  const next = await BP.api('/api/recommend/next');
  el.innerHTML = next.length ? `<div class="box"><b>다음에 풀 문제</b><ul>${next.map(n => `<li><span class="tag">${BP.esc(n.kind)}</span> ${BP.esc(n.text)}<br><span class="note">이유: ${BP.esc(n.reason)}</span></li>`).join('')}</ul>
    <p class="note">복습은 도서관 앞 복습 책장, 새 문제는 퀴즈 게시판에서 풀어요.</p></div>` : '<p class="msg info">지금은 추천할 문제가 없어요. 퀴즈 게시판에서 새 퀴즈를 풀어 보세요.</p>';
}
Plaza.register('next', {
  title: '질문 우체통 · 다음에 풀 문제', narrow: false,
  async render(body) {
    if (Plaza.role() !== 'student') { body.innerHTML = '<p class="msg info">학생용 창이에요.</p>'; return; }
    await nextList(body);
  },
});
Plaza.hooks.quizEnd = Plaza.hooks.quizEnd || [];
Plaza.hooks.quizEnd.push(el => nextList(el));
// 교탁 창에서 학생을 누르면 "이 학생에게 줄 질문 1개"와 이유
Plaza.hooks.studentOpen = Plaza.hooks.studentOpen || [];
Plaza.hooks.studentOpen.push(async (id, el) => {
  const r = await BP.api('/api/recommend/student/' + encodeURIComponent(id));
  el.innerHTML = `<div class="box" style="border:2px solid var(--main)"><b>이 학생에게 줄 질문 1개</b> <span class="tag">${BP.esc(r.tier)}</span>
    <p style="font-size:20px;margin:6px 0">${BP.esc(r.text)}</p><div class="note"><b>이유</b> · ${BP.esc(r.reason)}</div></div>`;
});
