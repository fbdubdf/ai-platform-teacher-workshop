// ⑧단계: 활동 기록대(교사: 활동 만들기·실시간 OX·관찰 메모 / 학생: OX·짧은 글) + OX 광장(구역으로 걸어가 답하기)
const STATE = { ready: '준비', live: '진행 중', revealed: '정답 공개됨', closed: '마감' };
let actTimer = null;

Plaza.register('activities', {
  title: '활동 기록대 · 수업 활동',
  onClose() { clearTimeout(actTimer); },
  async render(body) {
    const [stds, studs, qs, d0] = await Promise.all([BP.api('/api/standards'), BP.api('/api/students'), BP.api('/api/questions'), BP.api('/api/activities')]);
    const oxq = qs.filter(q => q.type === 'OX');
    const opts = stds.map(s => `<option value="${BP.esc(s.code)}">${BP.esc(s.code)} · ${BP.esc(s.area)}</option>`).join('');
    body.innerHTML = `<div class="tabs"><button data-tab="run" class="on">활동 진행</button><button data-tab="make">활동 만들기</button><button data-tab="obs">관찰 메모</button><button data-tab="past">지난 수업 기록</button></div>
      <div id="a-m" class="hidden"></div>
      <section data-pane="run"><div id="a-list"></div></section>
      <section data-pane="make" class="hidden"><form id="a-make">
        <div class="row"><div><label for="a-date">날짜</label><input id="a-date" type="date" value="${BP.today()}"></div>
        <div><label for="a-kind">종류</label><select id="a-kind">${d0.kinds.map(k => `<option>${k}</option>`).join('')}</select></div></div>
        <label for="a-name">활동 이름</label><input id="a-name" maxlength="60" style="width:100%" placeholder="예: 반복문 예측하기">
        <label for="a-code">연결 성취기준</label><select id="a-code" style="width:100%">${opts}</select>
        <div id="a-oxbox"><label for="a-bank">OX 문제(문항 은행에서 고르거나 직접 쓰기)</label><select id="a-bank" style="width:100%"></select>
          <textarea id="a-ox" rows="2" maxlength="300" placeholder="OX 문제"></textarea>
          <div class="row"><b>정답</b><label style="margin:0"><input type="radio" name="a-ans" value="O" checked> O</label><label style="margin:0"><input type="radio" name="a-ans" value="X"> X</label></div>
          <label for="a-exp">해설</label><input id="a-exp" maxlength="300" style="width:100%"></div>
        <p><button class="btn" type="submit">활동 만들기</button></p></form></section>
      <section data-pane="obs" class="hidden"><form id="a-obs">
        <label for="o-st">① 학생</label><select id="o-st" style="width:100%">${studs.map(s => `<option value="${s.id}">${s.number}. ${BP.esc(s.name)}</option>`).join('')}</select>
        <label for="o-code">② 성취기준</label><select id="o-code" style="width:100%">${opts}</select>
        <label for="o-fact">③ 사실 한 줄</label><input id="o-fact" maxlength="200" style="width:100%" aria-describedby="o-help">
        <p id="o-help" style="background:#fff8e6;border-radius:10px;padding:8px 12px;color:#6b4b00">무엇을 했는지 사실로 적기. 예: '반복문 오류 3개를 스스로 찾아 고침'. 성격 평가·추측은 쓰지 않기.</p>
        <p><button class="btn" type="submit">④ 저장</button></p></form><h4>최근 관찰 메모</h4><div id="o-list"></div></section>
      <section data-pane="past" class="hidden"><div class="scroll"><table><tr><th>날짜</th><th>활동</th><th>성취기준</th><th>종류</th><th>학생</th><th>사실</th><th>자기 평가</th></tr>
        ${d0.past.map(p => { const s = studs.find(x => x.id === p.studentId) || {}; return `<tr><td>${p.date}</td><td>${BP.esc(p.activity)}</td><td>${BP.esc(p.standardCode)}</td><td>${BP.esc(p.kind)}</td><td>${s.number || ''}. ${BP.esc(s.name || '')}</td><td>${BP.esc(p.fact)}</td><td>${BP.esc(p.selfCheck)}</td></tr>`; }).join('')}</table></div></section>`;
    const m = BP.$('#a-m', body);
    const fillBank = () => { const c = BP.$('#a-code', body).value; BP.$('#a-bank', body).innerHTML = '<option value="">직접 쓰기</option>' + oxq.filter(q => q.standardCode === c).map(q => `<option value="${q.id}">${BP.esc(q.id)} · ${BP.esc(q.text.slice(0, 36))}</option>`).join(''); };
    fillBank();
    BP.$('#a-code', body).onchange = fillBank;
    BP.$('#a-kind', body).onchange = () => BP.$('#a-oxbox', body).classList.toggle('hidden', BP.$('#a-kind', body).value !== '실시간 OX');
    BP.$('#a-bank', body).onchange = () => { const q = oxq.find(x => x.id === BP.$('#a-bank', body).value); if (!q) return; BP.$('#a-ox', body).value = q.text; BP.$('#a-exp', body).value = q.explanation; BP.$$('input[name="a-ans"]', body).forEach(r => { r.checked = r.value === q.answer; }); if (!BP.$('#a-name', body).value) BP.$('#a-name', body).value = 'OX: ' + q.text.slice(0, 18); };
    BP.$('#a-make', body).onsubmit = async e => {
      e.preventDefault();
      try {
        await BP.api('/api/activities', { body: { date: BP.$('#a-date', body).value, kind: BP.$('#a-kind', body).value, name: BP.$('#a-name', body).value, standardCode: BP.$('#a-code', body).value,
          ox: { text: BP.$('#a-ox', body).value, answer: (BP.$('input[name="a-ans"]:checked', body) || {}).value, explanation: BP.$('#a-exp', body).value } } });
        BP.msg(m, '활동을 만들었어요. [활동 진행]에서 시작하세요.', 'ok'); BP.$('#a-name', body).value = ''; load();
      } catch (err) { BP.msg(m, err.message, 'err'); }
    };
    BP.$('#a-obs', body).onsubmit = async e => {
      e.preventDefault();
      try { await BP.api('/api/observations', { body: { studentId: BP.$('#o-st', body).value, standardCode: BP.$('#o-code', body).value, fact: BP.$('#o-fact', body).value } }); BP.$('#o-fact', body).value = ''; BP.msg(m, '관찰 메모를 저장했어요.', 'ok'); obs(); }
      catch (err) { BP.msg(m, err.message, 'err'); }
    };
    let liveId = null;
    async function load() {
      const d = await BP.api('/api/activities');
      liveId = null;
      BP.$('#a-list', body).innerHTML = d.activities.length ? d.activities.map(a => {
        if (a.kind === '실시간 OX' && (a.state === 'live' || a.state === 'revealed')) liveId = a.id;
        let btns = '';
        if (a.kind === '실시간 OX') btns = a.state === 'ready' ? `<button class="btn small" data-do="start" data-id="${a.id}">시작</button>` : a.state === 'live' ? `<button class="btn small" data-do="reveal" data-id="${a.id}">정답 공개</button><button class="btn small ghost" data-do="close" data-id="${a.id}">마감</button>` : a.state === 'revealed' ? `<button class="btn small ghost" data-do="close" data-id="${a.id}">마감</button>` : '';
        else if (a.kind === '짧은 글 제출') btns = a.state === 'live' ? `<button class="btn small ghost" data-do="close" data-id="${a.id}">제출 닫기</button>` : a.state === 'ready' ? `<button class="btn small" data-do="start" data-id="${a.id}">제출 열기</button>` : '';
        if (a.submissions) btns += `<button class="btn small ghost" data-subs="${a.id}">제출 ${a.submissions}개 보기</button>`;
        return `<div class="box" style="border-left:6px solid ${a.state === 'live' ? '#e8590c' : a.state === 'revealed' ? 'var(--main)' : '#e3d9c2'}">
          <div class="row"><b style="font-size:19px">${BP.esc(a.name)}</b><span class="tag">${BP.esc(a.kind)}</span><span class="tag">${BP.esc(a.standardCode)}</span><span class="tag warn">${STATE[a.state]}</span><span class="note">${BP.esc(a.date)}</span></div>
          ${a.ox ? `<p style="font-size:21px;font-weight:800;margin:8px 0">${BP.esc(a.ox.text)}</p><p class="note">정답 ${a.ox.answer} · ${BP.esc(a.ox.explanation)}</p>` : ''}
          ${a.kind === '실시간 OX' && a.state !== 'ready' ? `<div class="tally" data-tally="${a.id}"><div class="o"><b>-</b>O</div><div class="x"><b>-</b>X</div><div><b>-</b>아직 안 고름</div></div>` : ''}
          <div class="row">${btns}</div><div data-sublist="${a.id}"></div></div>`;
      }).join('') : '<p class="note">아직 만든 활동이 없어요. [활동 만들기]에서 만드세요.</p>';
      poll();
    }
    async function poll() { // 2초마다 서버에 물어 O·X 수를 바꾼다(새 패키지 없이)
      clearTimeout(actTimer);
      if (!liveId || !Plaza.isOpen()) return;
      try { const t = await BP.api('/api/activities/' + liveId + '/tally'); const el = BP.$(`[data-tally="${liveId}"]`, body); if (el) el.innerHTML = `<div class="o"><b>${t.O}</b>O</div><div class="x"><b>${t.X}</b>X</div><div><b>${t.notYet}</b>아직 안 고름</div>`; } catch (e) { /* 다음에 */ }
      actTimer = setTimeout(poll, 2000);
    }
    async function obs() {
      const list = await BP.api('/api/observations');
      BP.$('#o-list', body).innerHTML = list.length ? list.slice(0, 8).map(o => `<div style="border-bottom:1px solid #eadfc4;padding:4px 0">${BP.esc(o.date)} · ${o.number}. ${BP.esc(o.name)} · <span class="tag">${BP.esc(o.standardCode)}</span> ${BP.esc(o.fact)}</div>`).join('') : '<p class="note">아직 없어요.</p>';
    }
    body.addEventListener('click', async e => {
      const tb = e.target.closest('[data-tab]'), dd = e.target.closest('[data-do]'), sb = e.target.closest('[data-subs]');
      if (tb) { BP.$$('[data-tab]', body).forEach(x => x.classList.toggle('on', x === tb)); BP.$$('[data-pane]', body).forEach(p => p.classList.toggle('hidden', p.dataset.pane !== tb.dataset.tab)); if (tb.dataset.tab === 'obs') obs(); }
      if (dd) { await BP.api(`/api/activities/${dd.dataset.id}/${dd.dataset.do}`, { body: {} }); load(); Plaza.pollLive(); }
      if (sb) { const list = await BP.api(`/api/activities/${sb.dataset.subs}/submissions`); BP.$(`[data-sublist="${sb.dataset.subs}"]`, body).innerHTML = list.map(x => `<div>${x.number}. ${BP.esc(x.name)} · ${x.kind === 'OX' ? '고른 답 ' + x.answer + ' <span class="note">(' + BP.esc(x.recordedBy) + ')</span>' : BP.esc(x.text) + ' <span class="tag">' + BP.esc(x.selfCheck) + '</span>'}</div>`).join(''); }
    });
    load();
  },
});

Plaza.register('activity', {
  title: '활동 기록대 · 수업 활동',
  async render(body) {
    if (Plaza.role() !== 'student') { body.innerHTML = '<p class="msg info">학생용 창이에요.</p>'; return; }
    const d = await BP.api('/api/live');
    const ox = d.ox;
    body.innerHTML = `<div id="ac-m" class="hidden"></div>
      ${ox ? `<div class="box"><div class="row"><b>${BP.esc(ox.name)}</b><span class="tag">${BP.esc(ox.standardCode)}</span><span class="tag warn">${ox.state === 'revealed' ? '정답 공개' : '진행 중'}</span></div>
        <p style="font-size:23px;font-weight:800">${BP.esc(ox.text)}</p>
        ${ox.state === 'revealed' ? `<p class="msg ${ox.myAnswer === ox.answer ? 'ok' : 'info'}">정답은 ${ox.answer}! ${BP.esc(ox.explanation)}</p>`
        : `<div class="opts ox">${['O', 'X'].map(v => `<button class="opt" data-ox="${v}" style="${ox.myAnswer === v ? 'border-color:var(--main);background:var(--soft)' : ''}">${v}</button>`).join('')}</div>
          <p class="note">${ox.myAnswer ? '골랐어요: ' + ox.myAnswer + ' (바꿀 수 있어요)' : '여기서 고르거나, 창을 닫고 광장의 O 구역·X 구역으로 걸어가 서 있어도 돼요.'}</p>`}</div>` : '<p class="note">지금 진행 중인 OX가 없어요. 선생님이 시작하면 화면 위에 문제 띠가 떠요.</p>'}
      ${d.writing.map(a => `<form class="box" data-w="${a.id}"><div class="row"><b style="font-size:19px">${BP.esc(a.name)}</b><span class="tag">${BP.esc(a.standardCode)}</span><span class="tag">짧은 글 제출</span></div>
        <label for="t-${a.id}">내 생각(500자까지)</label><textarea id="t-${a.id}" rows="4" maxlength="500">${BP.esc(a.mine ? a.mine.text : '')}</textarea>
        <div class="row"><b>자기 평가</b>${['잘함', '보통', '어려움'].map(v => `<label style="margin:0"><input type="radio" name="s-${a.id}" value="${v}" ${a.mine && a.mine.selfCheck === v ? 'checked' : ''}> ${v}</label>`).join('')}</div>
        <p><button class="btn" type="submit">${a.mine ? '다시 제출' : '제출'}</button></p></form>`).join('')}`;
    body.onclick = async e => {
      const b = e.target.closest('[data-ox]');
      if (!b) return;
      try { await BP.api('/api/live/answer', { body: { activityId: ox.id, answer: b.dataset.ox } }); Plaza.open('activity'); } catch (err) { BP.msg(BP.$('#ac-m', body), err.message, 'err'); }
    };
    body.onsubmit = async e => {
      e.preventDefault();
      const f = e.target, id = f.dataset.w, sel = BP.$(`input[name="s-${id}"]:checked`, f);
      try { await BP.api('/api/submissions', { body: { activityId: id, text: BP.$('#t-' + id, f).value, selfCheck: sel ? sel.value : '' } }); BP.msg(BP.$('#ac-m', body), '제출했어요.', 'ok'); }
      catch (err) { BP.msg(BP.$('#ac-m', body), err.message, 'err'); }
    };
  },
});

// 화면 위 OX 문제 띠(2초마다 확인). 학생은 O·X 구역으로 걸어가 서 있으면 답이 된다.
let liveTimer = null;
Plaza.pollLive = async function () {
  clearTimeout(liveTimer);
  if (!Plaza.me) return;
  const band = BP.$('#liveband');
  try {
    if (Plaza.role() === 'student') {
      const d = await BP.api('/api/live', { quiet: true });
      Plaza.live = d.ox;
      if (!d.ox) band.classList.add('hidden');
      else {
        const z = Plaza.zoneOf(Plaza.pos);
        band.innerHTML = d.ox.state === 'live' ? `OX: ${BP.esc(d.ox.text)}<br><span style="font-size:16px;font-weight:600">O 구역 또는 X 구역으로 걸어가 서 있으면 답이 돼요 · 지금: ${z ? `<span class="z z${z}">${z} 구역</span>` : '구역 밖'}</span>`
          : `정답은 <span class="z z${d.ox.answer}">${d.ox.answer}</span> · ${BP.esc(d.ox.explanation)}`;
        band.classList.remove('hidden');
      }
    } else {
      const d = await BP.api('/api/activities', { quiet: true });
      const a = d.activities.find(x => x.kind === '실시간 OX' && x.state === 'live');
      Plaza.live = a ? { state: 'live' } : null;
      if (a) { band.innerHTML = `OX 진행 중: ${BP.esc(a.ox.text)} <span style="font-size:16px;font-weight:600">· 집계는 활동 기록대에서</span>`; band.classList.remove('hidden'); } else band.classList.add('hidden');
    }
  } catch (e) { /* 다음에 */ }
  liveTimer = setTimeout(Plaza.pollLive, 2000);
};
Plaza.hooks.login.push(() => Plaza.pollLive());
Plaza.hooks.logout.push(() => { clearTimeout(liveTimer); Plaza.live = null; BP.$('#liveband').classList.add('hidden'); });
