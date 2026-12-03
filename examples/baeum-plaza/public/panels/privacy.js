// ⑩단계: 안내판 → 개인정보 안내(누구나, 로그인 전에도) · 교무실 설정 금고 → 보관 기간·학년도 지우기·열람 기록(교사)
Plaza.register('privacy', {
  title: '안내판 · 개인정보 안내',
  onClose() { if (!Plaza.me) setTimeout(() => Plaza.open('login', { closable: false }), 0); },
  render(body) {
    body.innerHTML = `<p class="msg info" style="font-size:19px">배움광장이 학생과 보호자에게 알려 드려요. 지금 이 사이트는 <b>연수용 시제품</b>이라 모든 학생이 지어낸 가상 학생이에요.</p>
      <div class="box"><h3 style="margin-top:0">무엇을 모으나요?</h3><ul>
        <li><b>반, 번호, 이름(표시 이름)</b>과 로그인 PIN — PIN은 알아볼 수 없게 바꿔서 저장해요.</li>
        <li><b>퀴즈·복습 기록</b> — 어떤 문제를 풀었는지, 맞았는지, 무엇을 골랐는지, 언제 풀었는지.</li>
        <li><b>수업 활동 기록</b> — OX 답, 제출한 짧은 글과 자기 평가.</li>
        <li><b>선생님 관찰 메모</b> — 수업에서 한 일을 사실로 적은 한 줄(학생 화면에는 안 보여요).</li>
        <li><b>광장 안 자리</b> — 친구 화면에 내 아바타를 그리려고 광장 안 위치만 잠깐 주고받아요. 저장하지 않아요. 아바타 꾸미기는 내 기기에만 저장돼요.</li></ul>
        <p class="msg err">주민등록번호, 전화번호, 주소, 사진, 목소리, 실제 위치(GPS)는 모으지 않아요. 채팅·화상·화면 보기도 없어요.</p></div>
      <div class="box"><h3 style="margin-top:0">왜 모으나요?</h3><ul><li>내가 어떤 성취기준을 잘하고 어디서 막혔는지 보고, 복습할 문제를 알려 주려고요.</li>
        <li>선생님이 수업에서 누구를 어떻게 도울지 정하고, 학생부를 직접 쓸 때 사실 근거를 보려고요.</li>
        <li>화면의 단계는 퀴즈로 계산한 <b>추정(참고용)</b>이에요. 공식 성적이 아니에요.</li></ul></div>
      <div class="box"><h3 style="margin-top:0">누가 보나요?</h3><ul><li><b>학생</b>은 자기 기록만 봐요. 친구 기록이나 반 순위는 볼 수 없어요.</li>
        <li><b>담당 선생님</b>은 자기 반 기록만 봐요. 학생부 근거를 열면 누가 언제 봤는지 기록이 남아요.</li>
        <li>기록은 이 학교 컴퓨터(서버) 안에만 두고, 외부 AI나 다른 회사로 보내지 않아요.</li></ul></div>
      <div class="box"><h3 style="margin-top:0">얼마 동안 두나요?</h3><ul><li>학년도가 끝나면 선생님이 학습 기록을 모두 지워요(학교가 정한 보관 기간에 따라요).</li>
        <li>2시간 동안 쓰지 않으면 저절로 로그아웃돼요. 함께 쓰는 컴퓨터에서는 꼭 로그아웃하세요.</li></ul></div>
      <div class="box"><h3 style="margin-top:0">궁금하거나 지우고 싶으면?</h3><p>담임 선생님이나 학교 개인정보 보호 담당 선생님께 말씀해 주세요. 내 기록을 보여 달라고, 고치거나 지워 달라고 할 수 있어요.</p></div>
      <p class="note">학교에서 실제로 쓰기 전에는 개인정보 수집·이용 동의(만 14세 미만은 보호자 동의)를 받고, 이 안내를 학교 사정에 맞게 고쳐야 합니다.</p>`;
  },
});

Plaza.register('settings', {
  title: '교무실 설정 금고 · 개인정보',
  async render(body) {
    const s = await BP.api('/api/settings');
    body.innerHTML = `<div id="sg-m" class="hidden"></div>
      <form id="sg-keep" class="box"><h3 style="margin-top:0">보관 기간</h3><p>학습 기록은 <input id="k-m" type="number" min="1" max="60" value="${s.retentionMonths || 12}" style="width:90px"> 개월 보관하고, 학년도가 끝나면 지워요.</p>
        <p class="note">보관 기간과 지우는 방법은 학교 개인정보 보호 담당자와 정하세요(PRIVACY-CHECK.md).</p><p><button class="btn small" type="submit">보관 기간 저장</button></p></form>
      <form id="sg-purge" class="box" style="border-color:var(--bad)"><h3 style="margin-top:0;color:var(--bad)">학년도 기록 모두 지우기</h3>
        <p>퀴즈 풀이, 수업 활동·제출, 관찰 메모, 지난 수업 기록, 교사 작성 문장, 저장한 수업 질문을 모두 지워요. 성취기준·문항·학생 명단·설정은 남아요. <b>되돌릴 수 없어요.</b></p>
        <label for="p-c">확인: 아래 칸에 <b>지우기</b>를 직접 입력하세요</label><input id="p-c" autocomplete="off" style="width:200px"><p><button class="btn danger" type="submit">학년도 기록 모두 지우기</button></p></form>
      <section class="box"><h3 style="margin-top:0">열람 기록</h3><p class="note">교사가 학생부 근거를 열거나 학생 기록을 내려받은 기록(최근 100개)</p><div id="sg-log" class="scroll"></div></section>`;
    const m = BP.$('#sg-m', body);
    const log = async () => { const l = await BP.api('/api/access-log'); BP.$('#sg-log', body).innerHTML = l.length ? `<table><tr><th>언제</th><th>누가</th><th>무엇을</th><th>어느 학생</th></tr>${l.map(x => `<tr><td>${BP.esc(x.at.slice(0, 16).replace('T', ' '))}</td><td>${BP.esc(x.teacher)}</td><td>${BP.esc(x.screen || x.action)}</td><td>${BP.esc(x.student || '-')}</td></tr>`).join('')}</table>` : '<p class="note">아직 없어요.</p>'; };
    BP.$('#sg-keep', body).onsubmit = async e => { e.preventDefault(); try { await BP.api('/api/settings', { method: 'PUT', body: { retentionMonths: BP.$('#k-m', body).value } }); BP.msg(m, '보관 기간을 저장했어요.', 'ok'); } catch (err) { BP.msg(m, err.message, 'err'); } };
    BP.$('#sg-purge', body).onsubmit = async e => {
      e.preventDefault();
      if (BP.$('#p-c', body).value !== '지우기') return BP.msg(m, '확인 칸에 "지우기"를 그대로 입력하세요.', 'err');
      if (!confirm('학년도 기록을 모두 지웁니다. 되돌릴 수 없습니다. 계속할까요?')) return;
      try { const r = await BP.api('/api/purge', { body: { confirm: BP.$('#p-c', body).value } }); BP.$('#p-c', body).value = ''; BP.msg(m, '지웠어요: ' + Object.entries(r.counts).map(([k, v]) => k.replace('.json', '') + ' ' + v + '개').join(', '), 'ok'); log(); }
      catch (err) { BP.msg(m, err.message, 'err'); }
    };
    log();
  },
});

// 교탁 창: 학생 이름이 든 표 CSV는 확인 창을 거쳐 내려받는다
Plaza.hooks.dashboardTools = Plaza.hooks.dashboardTools || [];
Plaza.hooks.dashboardTools.push(el => {
  el.innerHTML = '<button class="btn small ghost" type="button">표 CSV 내려받기</button>';
  el.firstChild.onclick = () => { if (!confirm('개인정보가 들어 있습니다. 공유하지 마세요.\n\n내려받을까요?')) return; const a = document.createElement('a'); a.href = '/api/export/grid.csv'; a.download = '반_성취_추정표.csv'; a.click(); };
});
