// ⑤단계: 복습 책장 → 광장 위 복습 창. 1일 → 3일 → 7일, 틀리면 다시 1일.
Plaza.register('review', {
  title: '복습 책장',
  async render(body) {
    if (Plaza.role() !== 'student') { body.innerHTML = '<p class="msg info">복습 책장은 학생이 쓰는 곳이에요.</p>'; return; }
    const r = await BP.api('/api/review');
    const items = r.items; let i = 0;
    if (!items.length) { body.innerHTML = '<p class="msg info">오늘 복습할 문제가 없어요. 퀴즈 게시판에서 퀴즈를 풀어 보세요.</p>'; return; }
    body.innerHTML = `<p><b style="font-size:21px">오늘 복습할 문제 ${items.length}개</b></p>
      <p class="note">틀린 문제는 1일 → 3일 → 7일 간격으로 다시 나와요. 맞히면 다음 간격, 틀리면 다시 1일.</p><p><button class="btn big" id="r-go">복습 시작</button></p>`;
    const show = () => {
      const q = items[i];
      QUI.render(body, q, i, items.length, async (v, sec, btn) => {
        const a = await BP.api('/api/review/answer', { body: { questionId: q.id, chosen: v, seconds: sec } });
        const n = QUI.feedback(body, a, btn, `<div class="cheer">${BP.esc(a.next)}</div>`);
        n.textContent = i + 1 < items.length ? '다음 복습' : '끝';
        n.onclick = () => { i += 1; if (i < items.length) show(); else { body.innerHTML = '<div class="center"><h3>오늘 복습 끝!</h3><p><button class="btn" id="r-close">광장으로</button></p></div>'; BP.$('#r-close', body).onclick = () => Plaza.close(); } };
        Plaza.refreshHome();
      });
    };
    BP.$('#r-go', body).onclick = show;
  },
});
