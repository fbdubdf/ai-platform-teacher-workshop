// ⑨단계: 교무실 기록 책상 → 학생부 근거. 근거를 모아 보여 주고, 교사가 쓴 문장을 점검할 뿐 문장을 만들지 않는다.
Plaza.register('records', {
  title: '교무실 기록 책상 · 학생부 근거',
  onClose() { if (Plaza._recDirty && !confirm('저장하지 않은 문장이 있어요. 닫을까요?')) return false; Plaza._recDirty = false; },
  async render(body) {
    const [studs, stds, words0, set0] = await Promise.all([BP.api('/api/students'), BP.api('/api/standards'), BP.api('/api/caution-words'), BP.api('/api/settings')]);
    let WORDS = words0, SET = set0, STUD = null, EV = [], SENT = [], ACTIVE = 0;
    body.innerHTML = `<p class="notice" role="note">이 화면은 근거를 모아 보여 줄 뿐입니다. 학생부 문장은 선생님이 직접 씁니다. 기재 전 2026학년도 학교생활기록부 기재요령과 학교·교육청 지침을 확인하세요.</p>
      <div class="tabs"><button data-tab="ev" class="on">근거와 교사 작성</button><button data-tab="cfg">점검 설정 · 주의 표현</button></div><div id="rc-m" class="hidden"></div>
      <section data-pane="ev"><div class="row">
        <div><label for="rs-st">학생</label><select id="rs-st">${studs.map(s => `<option value="${s.id}">${s.number}. ${BP.esc(s.name)}</option>`).join('')}</select></div>
        <div><label for="rs-code">성취기준</label><select id="rs-code"><option value="">모두</option>${stds.map(s => `<option value="${BP.esc(s.code)}">${BP.esc(s.code)}</option>`).join('')}</select></div>
        <div><label for="rs-from">기간</label><input id="rs-from" type="date"> ~ <input id="rs-to" type="date" aria-label="기간 끝"></div>
        <div><label>&nbsp;</label><button class="btn small ghost" data-act="filter">거르기</button></div></div>
        <div class="recgrid"><div><h4>근거 <span id="rs-count" class="note"></span></h4><p class="note">날짜 순. 문장을 고른 뒤 근거의 [연결]을 누르면 이어져요.</p><div id="rs-ev" class="evlist"></div></div>
        <div><h4>교사 작성</h4><p class="note">빈칸에서 시작해요. 문장은 선생님이 직접 써요.</p><div id="rs-sent"></div>
          <p class="row"><button class="btn small ghost" data-act="add">+ 문장 칸</button><button class="btn small" data-act="save">저장</button><button class="btn small ghost" data-act="print">인쇄용 보기</button><span id="rs-saved" class="note"></span></p>
          <div id="rs-check" class="box"></div></div></div></section>
      <section data-pane="cfg" class="hidden"><form id="rs-bytes" class="box"><h4 style="margin-top:0">글자 수·바이트</h4><div class="row">
          <div><label for="b-h">한글 1자</label><input id="b-h" type="number" min="1" max="4" value="${SET.byteRule.hangul}" style="width:90px"></div>
          <div><label for="b-a">영문·숫자·공백</label><input id="b-a" type="number" min="1" max="4" value="${SET.byteRule.ascii}" style="width:90px"></div>
          <div><label for="b-e">그 밖의 문자</label><input id="b-e" type="number" min="1" max="4" value="${SET.byteRule.etc}" style="width:90px"></div>
          <div><label for="b-l">바이트 한도</label><input id="b-l" type="number" value="${SET.byteLimit}" style="width:110px"></div>
          <div><label for="b-s">긴 문장(자)</label><input id="b-s" type="number" value="${SET.longSentence}" style="width:90px"></div></div>
          <p><button class="btn small" type="submit">저장</button></p></form>
        <form id="rs-words" class="box"><h4 style="margin-top:0">주의 표현 목록</h4><p class="note">${BP.esc(WORDS.about || '')}</p><p class="note">한 줄에 묶음 하나: <b>묶음 이름: 낱말, 낱말</b></p>
          <textarea id="rs-w" rows="7">${BP.esc(WORDS.groups.map(g => g.name + ': ' + g.words.join(', ')).join('\n'))}</textarea><p><button class="btn small" type="submit">주의 표현 저장</button></p></form></section>
      <section id="rs-print" class="print-only"></section>`;
    const m = BP.$('#rc-m', body);
    const loadEv = async () => {
      const p = new URLSearchParams({ code: BP.$('#rs-code', body).value, from: BP.$('#rs-from', body).value, to: BP.$('#rs-to', body).value });
      const d = await BP.api('/api/records/' + encodeURIComponent(BP.$('#rs-st', body).value) + '?' + p);
      STUD = d.student; EV = d.evidence; drawEv();
    };
    const loadStudent = async () => {
      const d = await BP.api('/api/drafts/' + encodeURIComponent(BP.$('#rs-st', body).value));
      SENT = d.sentences.length ? d.sentences : [{ text: '', evidence: [] }]; ACTIVE = 0; Plaza._recDirty = false; // 빈칸에서 시작
      BP.$('#rs-saved', body).textContent = d.updatedAt ? '마지막 저장 ' + d.updatedAt.slice(0, 16).replace('T', ' ') : '';
      await loadEv(); drawSent();
    };
    const drawEv = () => {
      BP.$('#rs-count', body).textContent = `· ${STUD.number}. ${STUD.name} · ${EV.length}개`;
      const linked = new Set((SENT[ACTIVE] || {}).evidence || []);
      BP.$('#rs-ev', body).innerHTML = EV.length ? EV.map(e => `<div class="ev ${linked.has(e.id) ? 'linked' : ''}"><div class="meta"><b>${BP.esc(e.date)}</b><span class="tag src-${BP.esc(e.source.split(' ')[0])}">${BP.esc(e.source)}</span><span class="tag">${BP.esc(e.code)}</span><span>${BP.esc(e.kind)}</span>${e.selfCheck ? `<span>자기 평가: ${BP.esc(e.selfCheck)}</span>` : ''}</div>
        <div>${BP.esc(e.text)}</div><button class="btn small ghost" data-link="${BP.esc(e.id)}">${linked.has(e.id) ? '연결 풀기' : '연결'}</button></div>`).join('') : '<p class="note">조건에 맞는 근거가 없어요.</p>';
    };
    const drawSent = () => {
      BP.$('#rs-sent', body).innerHTML = SENT.map((s, i) => `<div class="sent ${i === ACTIVE ? 'active' : ''}" data-i="${i}"><label for="s${i}" class="note" style="margin:0">문장 ${i + 1}</label>
        <textarea id="s${i}" rows="2" placeholder="선생님이 직접 쓰는 문장">${BP.esc(s.text)}</textarea><div class="flags" id="f${i}"></div>
        <div class="note">연결한 근거: ${s.evidence.length ? s.evidence.map(id => { const e = EV.find(x => x.id === id); return `<span class="tag">${BP.esc(e ? e.date + ' ' + e.source : id)}</span>`; }).join(' ') : '없음'}</div></div>`).join('');
      check();
    };
    const check = () => {
      const r = CHECK.run(SENT, WORDS.groups, SET);
      r.per.forEach((p, i) => {
        const f = BP.$('#f' + i, body); if (!f) return;
        if (p.empty) { f.innerHTML = ''; return; }
        const fl = [];
        if (p.long) fl.push(`<span class="flag long">긴 문장 ${p.chars}자</span>`);
        if (p.noEvidence) fl.push('<span class="flag noev">근거 연결 안 됨</span>');
        p.caution.forEach(c => fl.push(`<span class="flag caution">확인: "${BP.esc(c.word)}" · ${BP.esc(c.group)}</span>`));
        p.repeats.forEach(t => fl.push(`<span class="flag rep">반복: "${BP.esc(t)}"</span>`));
        if (!fl.length) fl.push(`<span class="flag okf">${p.chars}자 · 점검 통과</span>`);
        f.innerHTML = fl.join('');
      });
      BP.$('#rs-check', body).innerHTML = `<b>점검 도움(규칙 기반 · 이 컴퓨터 안에서만)</b><div class="row" style="font-size:19px"><span>글자 수 <b>${r.chars}</b>자</span><span style="${r.bytes > r.limit ? 'color:var(--bad)' : ''}">바이트 <b>${r.bytes}</b> / ${r.limit}</span></div>
        <div>같은 표현 반복: ${r.repeats.length ? r.repeats.map(x => `<span class="flag rep">"${BP.esc(x.text)}" ${x.n}번</span>`).join(' ') : '없음'}</div><p class="note">점검은 표시만 해요. 문장을 고치는 것은 선생님이에요.</p>`;
    };
    body.addEventListener('input', e => { const b = e.target.closest('.sent'); if (!b) return; SENT[b.dataset.i].text = e.target.value; Plaza._recDirty = true; check(); });
    body.addEventListener('focusin', e => { const b = e.target.closest('.sent'); if (!b || Number(b.dataset.i) === ACTIVE) return; ACTIVE = Number(b.dataset.i); BP.$$('.sent', body).forEach(x => x.classList.toggle('active', Number(x.dataset.i) === ACTIVE)); drawEv(); });
    body.addEventListener('click', async e => {
      const tb = e.target.closest('[data-tab]'), a = e.target.closest('[data-act]'), ln = e.target.closest('[data-link]');
      if (tb) { BP.$$('[data-tab]', body).forEach(x => x.classList.toggle('on', x === tb)); BP.$$('[data-pane]', body).forEach(p => p.classList.toggle('hidden', p.dataset.pane !== tb.dataset.tab)); }
      if (ln) { const s = SENT[ACTIVE], id = ln.dataset.link; s.evidence = s.evidence.includes(id) ? s.evidence.filter(x => x !== id) : s.evidence.concat([id]); Plaza._recDirty = true; drawSent(); drawEv(); }
      if (!a) return;
      if (a.dataset.act === 'filter') loadEv();
      if (a.dataset.act === 'add') { SENT.push({ text: '', evidence: [] }); ACTIVE = SENT.length - 1; drawSent(); drawEv(); }
      if (a.dataset.act === 'save') { try { const r = await BP.api('/api/drafts/' + encodeURIComponent(STUD.id), { method: 'PUT', body: { sentences: SENT } }); Plaza._recDirty = false; BP.$('#rs-saved', body).textContent = '저장함 ' + r.updatedAt.slice(11, 16); } catch (err) { BP.msg(m, err.message, 'err'); } }
      if (a.dataset.act === 'print') {
        const r = CHECK.run(SENT, WORDS.groups, SET);
        BP.$('#rs-print', body).innerHTML = `<h2>${BP.esc(STUD.class)} ${STUD.number}번 ${BP.esc(STUD.name)} · 교사가 쓴 문장과 근거</h2><p>글자 수 ${r.chars}자 · 바이트 ${r.bytes}</p>
          ${SENT.filter(s => s.text.trim()).map((s, i) => `<div><b>${i + 1}.</b> ${BP.esc(s.text)}<ul>${s.evidence.map(id => { const e = EV.find(x => x.id === id); return e ? `<li>${BP.esc(e.date)} · ${BP.esc(e.source)} · ${BP.esc(e.code)} · ${BP.esc(e.text)}</li>` : ''; }).join('') || '<li>(연결한 근거 없음)</li>'}</ul></div>`).join('')}<p>NEIS에는 선생님이 직접 옮겨 적습니다.</p>`;
        window.print();
      }
    });
    BP.$('#rs-st', body).onchange = loadStudent;
    BP.$('#rs-bytes', body).onsubmit = async e => {
      e.preventDefault();
      await BP.api('/api/settings', { method: 'PUT', body: { byteRule: { hangul: BP.$('#b-h', body).value, ascii: BP.$('#b-a', body).value, etc: BP.$('#b-e', body).value }, byteLimit: BP.$('#b-l', body).value, longSentence: BP.$('#b-s', body).value } });
      SET = await BP.api('/api/settings'); BP.msg(m, '점검 설정을 저장했어요.', 'ok'); check();
    };
    BP.$('#rs-words', body).onsubmit = async e => {
      e.preventDefault();
      const groups = BP.$('#rs-w', body).value.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const i = l.indexOf(':'); return i < 0 ? { name: '내 목록', words: l.split(',') } : { name: l.slice(0, i), words: l.slice(i + 1).split(',') }; });
      await BP.api('/api/caution-words', { method: 'PUT', body: { groups } }); WORDS = await BP.api('/api/caution-words'); BP.msg(m, '주의 표현을 저장했어요.', 'ok'); check();
    };
    const want = Plaza._recStudent || 'S07'; if (studs.some(s => s.id === want)) BP.$('#rs-st', body).value = want;
    await loadStudent();
  },
});
