// ③단계: 교무실 서류함 → 성취기준·문항(교사). 성취기준 코드·문구는 seed와 교사가 입력한 것만.
Plaza.register('standards', {
  title: '교무실 서류함 · 성취기준과 문항',
  async render(body) {
    const LV = ['A', 'B', 'C', 'D', 'E'];
    let LIST = [], tab = 'std', pendingCsv = '';
    body.innerHTML = `<div class="tabs"><button data-tab="std" class="on">성취기준</button><button data-tab="q">문항</button></div><div id="st-m" class="hidden"></div><div id="st-main"></div>`;
    const main = BP.$('#st-main', body), m = BP.$('#st-m', body);
    async function stdTab() {
      LIST = await BP.api('/api/standards');
      main.innerHTML = `<p class="note">줄을 누르면 성취수준 A~E가 펼쳐집니다. 실제 수업에서는 교육과정 문서의 성취기준을 그대로 넣으세요(AI가 지어내지 않음).</p>
        <div class="row"><button class="btn small" data-act="add">추가</button><button class="btn small ghost" data-act="csvin">CSV 가져오기</button><input id="st-file" type="file" accept=".csv,text/csv" class="hidden"><button class="btn small ghost" data-act="csvout">CSV 내보내기</button></div>
        <div id="st-prev" class="box hidden"></div><form id="st-form" class="box hidden"></form>
        <div class="scroll"><table id="st-tbl"><thead><tr><th>코드</th><th>영역</th><th>성취기준</th><th>문항 수</th><th>출처</th></tr></thead><tbody>
        ${LIST.map((s, i) => `<tr class="main" data-i="${i}" tabindex="0" style="cursor:pointer"><td><b>${BP.esc(s.code)}</b></td><td>${BP.esc(s.area)}</td><td>${BP.esc(s.statement)}</td><td>${s.questionCount}</td>
          <td>${s.source === '예시' ? '<span class="tag ex">예시</span>' : '<span class="tag">교육과정 문서</span>'}</td></tr>
          <tr class="detail hidden" data-d="${i}"><td colspan="5">${LV.map(l => `<div><b class="tag" style="min-width:34px;text-align:center">${l}</b> ${BP.esc(s.levels[l] || '(비어 있음)')}</div>`).join('')}
          ${s.note ? `<p class="note">${BP.esc(s.note)}</p>` : ''}<p class="row"><button class="btn small ghost" data-edit="${i}">고치기</button><button class="btn small danger" data-del="${i}">지우기</button></p></td></tr>`).join('')}</tbody></table></div>`;
      BP.$('#st-file', main).onchange = csvPreview;
    }
    function form(s) {
      const f = BP.$('#st-form', main), editing = !!s;
      s = s || { code: '', subject: '', area: '', statement: '', levels: {}, source: '교육과정 문서', note: '' };
      f.innerHTML = `<h4>${editing ? '성취기준 고치기' : '성취기준 추가'}</h4><div class="row">
        <div><label for="f-code">코드</label><input id="f-code" value="${BP.esc(s.code)}" ${editing ? 'readonly' : ''}></div>
        <div><label for="f-src">출처</label><select id="f-src"><option ${s.source === '교육과정 문서' ? 'selected' : ''}>교육과정 문서</option><option ${s.source === '예시' ? 'selected' : ''}>예시</option></select></div>
        <div><label for="f-sub">과목</label><input id="f-sub" value="${BP.esc(s.subject)}"></div><div><label for="f-area">영역</label><input id="f-area" value="${BP.esc(s.area)}"></div></div>
        <label for="f-st">성취기준(교육과정 문서 그대로)</label><textarea id="f-st" rows="2">${BP.esc(s.statement)}</textarea>
        ${LV.map(l => `<label for="f-${l}">성취수준 ${l}</label><input id="f-${l}" value="${BP.esc((s.levels || {})[l] || '')}" style="width:100%">`).join('')}
        <p class="row"><button class="btn" type="submit">저장</button><button class="btn ghost" type="button" data-act="fclose">닫기</button></p>`;
      f.classList.remove('hidden');
      f.onsubmit = async e => {
        e.preventDefault();
        const b = { code: BP.$('#f-code', f).value, source: BP.$('#f-src', f).value, subject: BP.$('#f-sub', f).value, area: BP.$('#f-area', f).value, statement: BP.$('#f-st', f).value, note: s.note, levels: {} };
        LV.forEach(l => { b.levels[l] = BP.$('#f-' + l, f).value; });
        try { await BP.api(editing ? '/api/standards/' + encodeURIComponent(s.code) : '/api/standards', { method: editing ? 'PUT' : 'POST', body: b }); BP.msg(m, '저장했습니다.', 'ok'); stdTab(); }
        catch (err) { BP.msg(m, err.message, 'err'); }
      };
    }
    async function csvPreview() {
      const file = BP.$('#st-file', main).files[0]; if (!file) return;
      pendingCsv = await file.text();
      const box = BP.$('#st-prev', main);
      try {
        const p = await BP.api('/api/standards/import-preview', { body: { csv: pendingCsv } });
        box.innerHTML = `<h4>가져오기 미리 보기</h4><p>가져올 줄 <b>${p.ok}</b>개 · <span style="color:var(--bad)">잘못된 줄 <b>${p.bad}</b>개(빨간색, 가져오지 않음)</span></p>
          <div class="scroll"><table><tr><th>줄</th><th>코드</th><th>성취기준</th><th>문제</th></tr>${p.rows.map(r => `<tr style="${r.error ? 'background:var(--bad-bg);color:var(--bad)' : ''}"><td>${r.line}</td><td>${BP.esc(r.item.code)}</td><td>${BP.esc(r.item.statement)}</td><td>${BP.esc(r.error || '좋음')}</td></tr>`).join('')}</table></div>
          <p class="row"><button class="btn small" data-act="import" ${p.ok ? '' : 'disabled'}>좋은 줄 ${p.ok}개 가져오기</button><button class="btn small ghost" data-act="pclose">그만두기</button></p>`;
        box.classList.remove('hidden');
      } catch (err) { BP.msg(m, err.message, 'err'); }
    }
    async function qTab() {
      if (!LIST.length) LIST = await BP.api('/api/standards');
      const code = (BP.$('#q-code', main) || {}).value || LIST[0].code;
      const qs = await BP.api('/api/questions?code=' + encodeURIComponent(code));
      main.innerHTML = `<div class="row"><label for="q-code" style="margin:0">성취기준</label><select id="q-code">${LIST.map(s => `<option ${s.code === code ? 'selected' : ''}>${BP.esc(s.code)}</option>`).join('')}</select>
        <button class="btn small" data-act="qadd">문항 추가</button></div><form id="q-form" class="box hidden"></form>
        ${qs.map((q, i) => `<div class="box"><div class="row"><b>${BP.esc(q.id)}</b><span class="tag">${BP.esc(q.type)}</span><span class="tag">${BP.esc(q.difficulty)}</span><button class="btn small ghost" data-qedit="${i}">고치기</button></div>
          <p>${BP.esc(q.text)}</p><ol>${q.options.map((o, k) => `<li${(q.type === 'OX' ? o === q.answer : String(k + 1) === q.answer) ? ' style="font-weight:800;color:var(--good)"' : ''}>${BP.esc(o)}</li>`).join('')}</ol>
          <p class="note">해설: ${BP.esc(q.explanation)}</p></div>`).join('')}`;
      BP.$('#q-code', main).onchange = qTab;
      main.qs = qs;
    }
    function qForm(q) {
      const f = BP.$('#q-form', main), editing = !!q;
      q = q || { standardCode: BP.$('#q-code', main).value, type: '객관식', difficulty: '기초', text: '', options: ['', '', '', ''], answer: '1', explanation: '', reviewHint: '' };
      f.innerHTML = `<h4>${editing ? q.id + ' 고치기' : '문항 추가'}</h4><div class="row">
        <div><label for="qf-code">성취기준</label><select id="qf-code">${LIST.map(s => `<option ${s.code === q.standardCode ? 'selected' : ''}>${BP.esc(s.code)}</option>`).join('')}</select></div>
        <div><label for="qf-type">종류</label><select id="qf-type"><option ${q.type === '객관식' ? 'selected' : ''}>객관식</option><option ${q.type === 'OX' ? 'selected' : ''}>OX</option></select></div>
        <div><label for="qf-diff">난이도</label><select id="qf-diff">${['기초', '보통', '심화'].map(d => `<option ${d === q.difficulty ? 'selected' : ''}>${d}</option>`).join('')}</select></div>
        <div><label for="qf-ans">정답(번호 또는 O/X)</label><input id="qf-ans" value="${BP.esc(q.answer)}" style="width:120px"></div></div>
        <label for="qf-text">문제</label><textarea id="qf-text" rows="2">${BP.esc(q.text)}</textarea>
        <label for="qf-opts">보기(한 줄에 하나, 객관식만)</label><textarea id="qf-opts" rows="4">${BP.esc(q.type === 'OX' ? '' : q.options.join('\n'))}</textarea>
        <label for="qf-exp">해설</label><input id="qf-exp" value="${BP.esc(q.explanation)}" style="width:100%">
        <p class="row"><button class="btn" type="submit">저장</button></p>`;
      f.classList.remove('hidden');
      f.onsubmit = async e => {
        e.preventDefault();
        const b = { standardCode: BP.$('#qf-code', f).value, type: BP.$('#qf-type', f).value, difficulty: BP.$('#qf-diff', f).value, answer: BP.$('#qf-ans', f).value.trim(),
          text: BP.$('#qf-text', f).value, options: BP.$('#qf-opts', f).value.split('\n'), explanation: BP.$('#qf-exp', f).value, reviewHint: q.reviewHint };
        try { await BP.api(editing ? '/api/questions/' + q.id : '/api/questions', { method: editing ? 'PUT' : 'POST', body: b }); BP.msg(m, '저장했습니다.', 'ok'); qTab(); }
        catch (err) { BP.msg(m, err.message, 'err'); }
      };
    }
    body.onclick = async e => {
      const t = e.target;
      const tb = t.closest('[data-tab]');
      if (tb) { tab = tb.dataset.tab; BP.$$('[data-tab]', body).forEach(x => x.classList.toggle('on', x === tb)); return tab === 'std' ? stdTab() : qTab(); }
      const a = t.closest('[data-act]'), ed = t.closest('[data-edit]'), del = t.closest('[data-del]'), qe = t.closest('[data-qedit]');
      if (ed) return form(LIST[ed.dataset.edit]);
      if (qe) return qForm(main.qs[qe.dataset.qedit]);
      if (del) {
        const s = LIST[del.dataset.del];
        if (!confirm(`성취기준 ${s.code}를 정말 지울까요?\n지운 뒤에는 되돌릴 수 없습니다.`)) return;
        try { await BP.api('/api/standards/' + encodeURIComponent(s.code), { method: 'DELETE' }); BP.msg(m, '지웠습니다.', 'ok'); stdTab(); } catch (err) { BP.msg(m, err.message, 'err'); }
        return;
      }
      if (a) {
        const k = a.dataset.act;
        if (k === 'add') form(null);
        if (k === 'fclose') BP.$('#st-form', main).classList.add('hidden');
        if (k === 'csvin') BP.$('#st-file', main).click();
        if (k === 'csvout') { const l = document.createElement('a'); l.href = '/api/standards.csv'; l.download = '성취기준.csv'; l.click(); } // 내려받기(페이지는 그대로)
        if (k === 'pclose') BP.$('#st-prev', main).classList.add('hidden');
        if (k === 'import') { const r = await BP.api('/api/standards/import', { body: { csv: pendingCsv } }); BP.msg(m, `${r.added}개를 가져왔습니다(건너뜀 ${r.skipped}개).`, 'ok'); stdTab(); }
        if (k === 'qadd') qForm(null);
        return;
      }
      const tr = t.closest('tr.main');
      if (tr) BP.$(`tr[data-d="${tr.dataset.i}"]`, main).classList.toggle('hidden');
    };
    stdTab();
  },
});
