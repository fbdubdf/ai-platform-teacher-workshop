// ④단계: 퀴즈 게시판 → 광장 위 퀴즈 창(학생). 채점은 서버에서, 정답은 고르기 전에는 안 온다.
const QUI = {
  render(el, q, idx, total, onPick) {
    const ox = q.type === 'OX';
    el.innerHTML = `<div class="qhead"><span>${idx + 1} / ${total}</span><span class="tag">${BP.esc(q.standardCode)}</span><span class="tag">${BP.esc(q.difficulty)}</span></div>
      <div class="qbar" aria-hidden="true"><i style="width:${Math.round(idx / total * 100)}%"></i></div>
      <div class="qtext">${BP.esc(q.text)}</div>
      <div class="opts ${ox ? 'ox' : ''}">${q.options.map((o, k) => `<button class="opt" data-v="${ox ? BP.esc(o) : k + 1}">${ox ? '' : (k + 1) + '. '}${BP.esc(o)}</button>`).join('')}</div><div class="fb"></div>`;
    const t0 = Date.now();
    BP.$$('.opt', el).forEach(b => b.addEventListener('click', () => { BP.$$('.opt', el).forEach(x => { x.disabled = true; }); onPick(b.dataset.v, Math.round((Date.now() - t0) / 1000), b); }));
    const f = BP.$('.opt', el); if (f) f.focus();
  },
  feedback(el, r, btn, extra) {
    BP.$$('.opt', el).forEach(x => { if (x.dataset.v === r.answer) x.classList.add('right'); });
    if (!r.correct) btn.classList.add('wrong');
    BP.$('.fb', el).innerHTML = `<div class="feedback ${r.correct ? 'ok' : 'no'}" role="status"><div class="big">${r.correct ? '맞음 ⭕' : '틀림 ✖'}</div>
      ${r.correct ? '' : `<div>정답: <b>${BP.esc(r.answerText)}</b></div>`}<div>${BP.esc(r.explanation)}</div>
      ${r.reviewHint ? `<div class="note">기억할 것: ${BP.esc(r.reviewHint)}</div>` : ''}${extra || ''}<p><button class="btn next">다음</button></p></div>`;
    const n = BP.$('.next', el); n.focus(); return n;
  },
  stars(n) { return '<div class="stars" aria-label="별 ' + n + '개">' + [1, 2, 3].map(i => i <= n ? '★' : '<span class="off">★</span>').join('') + '</div>'; },
};

Plaza.register('quiz', {
  title: '퀴즈 게시판',
  async render(body) {
    if (Plaza.role() !== 'student') { body.innerHTML = '<p class="msg info">퀴즈 게시판은 학생이 푸는 곳이에요. 문항 관리는 교무실 서류함에서 해요.</p>'; return; }
    const list = await BP.api('/api/quiz/standards');
    body.innerHTML = `<p><button id="q-today" class="btn big" style="width:100%">오늘의 퀴즈 5문제</button></p><h3>성취기준을 골라 풀기</h3>
      <div class="pick">${list.map(s => `<button class="btn ghost" data-code="${BP.esc(s.code)}"><span><b>${BP.esc(s.code)}</b><br><span class="note">${BP.esc(s.statement)}</span></span></button>`).join('')}</div>
      <p class="note">시간 제한은 없어요. 천천히 생각하고 골라요.</p>`;
    let Z = null, i = 0;
    const start = async b => {
      try { Z = await BP.api('/api/quiz/start', { body: b }); } catch (err) { body.innerHTML = `<p class="msg err">${BP.esc(err.message)}</p>`; return; }
      i = 0; show();
    };
    const show = () => {
      const q = Z.questions[i];
      QUI.render(body, q, i, Z.questions.length, async (v, sec, btn) => {
        const r = await BP.api('/api/quiz/answer', { body: { quizId: Z.quizId, questionId: q.id, chosen: v, seconds: sec } });
        const n = QUI.feedback(body, r, btn, `<div class="cheer">${BP.esc(r.cheer)}</div>`);
        n.textContent = i + 1 < Z.questions.length ? '다음 문제' : '결과 보기';
        n.onclick = () => { i += 1; if (i < Z.questions.length) show(); else finish(); };
      });
    };
    const finish = async () => {
      const r = await BP.api('/api/quiz/finish', { body: { quizId: Z.quizId } });
      body.innerHTML = `<div class="center"><h3>${r.score} / ${r.total} 맞았어요</h3>${QUI.stars(r.stars)}
        ${r.newBadges.length ? `<p>새 배지! ${r.newBadges.map(b => `<span class="badge">${b.icon} ${BP.esc(b.name)}</span>`).join('')}</p>` : ''}
        ${r.wrong.length ? `<p>틀린 문제 ${r.wrong.length}개는 복습 책장에 꽂혔어요(내일부터 복습).</p>` : '<p>모두 맞혔어요!</p>'}</div>
        <div id="q-next"></div><p class="row" style="justify-content:center"><button class="btn" id="q-again">한 번 더</button><button class="btn ghost" id="q-close">광장으로</button></p>`;
      BP.$('#q-again', body).onclick = () => Plaza.open('quiz', { object: null });
      BP.$('#q-close', body).onclick = () => Plaza.close();
      Plaza.refreshHome && Plaza.refreshHome();
      Plaza.hooks.quizEnd && Plaza.hooks.quizEnd.forEach(f => f(BP.$('#q-next', body)));
    };
    BP.$('#q-today', body).onclick = () => start({ mode: 'today' });
    BP.$('.pick', body).onclick = e => { const b = e.target.closest('[data-code]'); if (b) start({ mode: 'standard', code: b.dataset.code }); };
  },
});

// 위쪽 막대: 내 배지(배지는 나만 본다)
Plaza.register('badges', {
  title: '내 배지', narrow: true,
  async render(body) {
    const h = await BP.api('/api/student/home');
    body.innerHTML = h.badges.length ? h.badges.map(b => `<span class="badge">${b.icon} ${BP.esc(b.name)}</span>`).join(' ') : '<p class="note">아직 배지가 없어요. 퀴즈 게시판에서 첫 퀴즈를 풀어 보세요!</p>';
    body.innerHTML += '<p class="note">배지: 첫 퀴즈 · 5연속 정답 · 복습 10개 완료. 순위표는 없어요(비교 대신 내 성장).</p>';
  },
});
Plaza.refreshHome = async function () {
  if (Plaza.role() !== 'student') return;
  const h = await BP.api('/api/student/home', { quiet: true });
  const chips = [`<button class="chip" id="chip-badge" type="button">내 배지 ${h.badges.length}</button>`];
  if (Plaza.panels.review) chips.unshift(`<button class="chip" id="chip-review" type="button">오늘 복습 ${h.reviewDue}개</button>`);
  BP.$('#chips').innerHTML = chips.join('');
  BP.$('#chip-badge').onclick = () => Plaza.open('badges');
  const r = BP.$('#chip-review'); if (r) r.onclick = () => Plaza.toast('복습은 왼쪽 위 도서관 앞 "복습 책장"에서 열어요.', 3000);
};
Plaza.hooks.login.push(() => Plaza.refreshHome());
