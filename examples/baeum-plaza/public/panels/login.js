// ②단계: 로그인도 광장 위에 뜨는 창. 로그인 전에는 닫을 수 없다.
Plaza.register('login', {
  title: '배움광장에 들어가기', narrow: true,
  async render(body) {
    const setup = (await BP.api('/api/setup-needed', { quiet: true })).needed;
    const home = () => {
      body.innerHTML = `<p class="center" style="font-size:20px;margin-top:4px">성취기준과 이어지는 배움 광장</p>
        ${setup ? '<p class="msg info">처음 실행입니다. 교사 비밀번호부터 정해 주세요.</p>' : ''}
        <p class="center"><button class="btn big" data-role="teacher">교사로 들어가기</button></p>
        <p class="center"><button class="btn big ghost" data-role="student">학생으로 들어가기</button></p>
        <p class="center note"><button class="btn small ghost" data-role="privacy">개인정보 안내</button></p>`;
    };
    const teacher = () => {
      body.innerHTML = setup
        ? `<h3>교사 비밀번호 정하기</h3><p class="note">처음 한 번만. 8자 이상. 바꾼 값(scrypt)만 저장하고 원래 글자는 남기지 않아요.</p>
           <form id="l-form"><label for="l-pw">새 비밀번호</label><input id="l-pw" type="password" minlength="8" required autocomplete="new-password" style="width:100%">
           <label for="l-pw2">한 번 더</label><input id="l-pw2" type="password" minlength="8" required autocomplete="new-password" style="width:100%">
           <div id="l-m" class="hidden"></div><p class="row"><button class="btn" type="submit">정하고 들어가기</button><button class="btn ghost" type="button" data-role="back">뒤로</button></p></form>`
        : `<h3>교사 로그인</h3><form id="l-form"><label for="l-pw">교사 비밀번호</label><input id="l-pw" type="password" required autocomplete="current-password" style="width:100%">
           <div id="l-m" class="hidden"></div><p class="row"><button class="btn" type="submit">들어가기</button><button class="btn ghost" type="button" data-role="back">뒤로</button></p></form>`;
      BP.$('#l-form', body).onsubmit = async e => {
        e.preventDefault();
        const m = BP.$('#l-m', body), pw = BP.$('#l-pw', body).value;
        try {
          if (setup) {
            if (pw.length < 8) return BP.msg(m, '8자 이상으로 정해 주세요.', 'err');
            if (pw !== BP.$('#l-pw2', body).value) return BP.msg(m, '두 번 쓴 비밀번호가 다릅니다.', 'err');
            await BP.api('/api/setup', { body: { password: pw }, quiet: true });
          }
          await BP.api('/api/login/teacher', { body: { password: pw }, quiet: true });
          Plaza.afterLogin();
        } catch (err) { BP.msg(m, err.message, 'err'); }
      };
    };
    const student = async () => {
      const classes = await BP.api('/api/classes', { quiet: true });
      body.innerHTML = `<h3>학생 로그인</h3><form id="l-form"><div class="row">
          <div><label for="l-cls">반</label><select id="l-cls">${classes.map(c => `<option>${BP.esc(c)}</option>`).join('')}</select></div>
          <div><label for="l-num">번호</label><input id="l-num" type="number" min="1" max="40" required inputmode="numeric" style="width:110px"></div>
          <div><label for="l-pin">PIN(숫자 4자리)</label><input id="l-pin" type="password" inputmode="numeric" pattern="\\d{4}" maxlength="4" required autocomplete="off" style="width:150px"></div></div>
        <div id="l-m" class="hidden"></div>
        <p class="row"><button class="btn" type="submit">광장으로 들어가기</button><button class="btn ghost" type="button" data-role="back">뒤로</button></p>
        <p class="note">연수용 가상 학생입니다. 이름·연락처 같은 정보는 받지 않아요.</p></form>`;
      BP.$('#l-form', body).onsubmit = async e => {
        e.preventDefault();
        try {
          await BP.api('/api/login/student', { body: { class: BP.$('#l-cls', body).value, number: BP.$('#l-num', body).value, pin: BP.$('#l-pin', body).value }, quiet: true });
          Plaza.afterLogin();
        } catch (err) { BP.msg(BP.$('#l-m', body), err.message, 'err'); }
      };
      BP.$('#l-num', body).focus();
    };
    body.onclick = e => {
      const r = e.target.closest('[data-role]');
      if (!r) return;
      if (r.dataset.role === 'teacher') teacher();
      if (r.dataset.role === 'student') student();
      if (r.dataset.role === 'back') home();
      if (r.dataset.role === 'privacy') { if (Plaza.panels.privacy) Plaza.open('privacy', { back: 'login' }); else Plaza.toast('개인정보 안내는 ⑩단계에서 만듭니다.'); }
    };
    home();
  },
});

// 로그인 상태 잇기
Plaza.afterLogin = async function () {
  const me = await BP.api('/api/me', { quiet: true });
  if (!me.role) return;
  Plaza.me = me;
  Plaza.close(true);
  BP.$('#who').textContent = me.role === 'teacher' ? `${me.label} · ${(me.classes || []).join(', ')} 담당` : me.label;
  BP.$('#btn-logout').classList.remove('hidden');
  Plaza.hooks.login.forEach(f => f(me));
};
Plaza.onLoggedOut = function () {
  if (!Plaza.me) return;
  Plaza.me = null;
  BP.$('#who').textContent = ''; BP.$('#chips').innerHTML = ''; BP.$('#btn-logout').classList.add('hidden');
  Plaza.hooks.logout.forEach(f => f());
  Plaza.close(true);
  Plaza.open('login', { closable: false });
};
BP.$('#btn-logout').onclick = async () => { await BP.api('/api/logout', { body: {}, quiet: true }); Plaza.onLoggedOut(); };
(async () => {
  const me = await BP.api('/api/me', { quiet: true });
  if (me.role) Plaza.afterLogin(); else Plaza.open('login', { closable: false });
})();
