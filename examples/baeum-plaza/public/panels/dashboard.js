// ⑥단계: 교무실 교탁 → 성취 상태(교사). 모든 단계는 추정(참고용).
const LV = {
  key(l) { return { '도움 필요': 'help', '자료 부족': 'few' }[l] || l; },
  chip(l, extra) { return `<span class="lv lv-${LV.key(l)}">${BP.esc(l)}</span>${extra || ''}`; },
  legend(order) { return '<div class="legend"><span class="est">추정(참고용) 단계:</span>' + order.map(l => LV.chip(l)).join('') + '</div>'; },
  bars(items, title) { // 가로 막대그래프(SVG 직접, 외부 라이브러리 없음)
    const rowH = 36, labelW = 190, w = 560, barW = w - labelW - 70, h = items.length * rowH + 26;
    const low = Math.min(...items.filter(x => x.value != null).map(x => x.value));
    let s = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${BP.esc(title)}" style="width:100%;max-width:${w}px">`;
    [0, 50, 100].forEach(v => { const x = labelW + barW * v / 100; s += `<line x1="${x}" y1="0" x2="${x}" y2="${h - 22}" stroke="#e3d9c2"/><text x="${x}" y="${h - 5}" font-size="13" text-anchor="middle" fill="#5b6b62">${v}%</text>`; });
    items.forEach((it, i) => {
      const y = i * rowH + 4, v = it.value == null ? 0 : it.value;
      s += `<text x="${labelW - 8}" y="${y + 19}" font-size="15" text-anchor="end" fill="#1f2a24">${BP.esc(it.label)}</text><rect x="${labelW}" y="${y + 4}" width="${barW * v / 100}" height="22" rx="5" fill="${it.value === low ? '#c0362c' : '#3f9a6b'}"/>`;
      s += `<text x="${labelW + barW * v / 100 + 6}" y="${y + 20}" font-size="15" font-weight="700" fill="#1f2a24">${it.value == null ? '자료 없음' : it.value + '%'}</text>`;
    });
    return s + '</svg>';
  },
};

Plaza.register('dashboard', {
  title: '교무실 교탁 · 성취 상태',
  async render(body) {
    const D = await BP.api('/api/dashboard');
    body.innerHTML = `<p class="note">학습 기록(퀴즈·복습 풀이)으로 본 성취기준별 상태입니다. 모든 단계는 <b>추정(참고용)</b>이며 공식 성취도가 아닙니다.</p>
      <div class="row" style="justify-content:space-between"><h3 style="margin:6px 0">학생 × 성취기준 <span class="est">추정(참고용)</span></h3><span id="d-tools"></span></div>
      ${LV.legend(D.order)}
      <div class="scroll"><table class="grid"><thead><tr><th class="name">번호·이름</th>${D.standards.map(s => `<th title="${BP.esc(s.statement)}">${BP.esc(s.code.replace('예시', ''))}<br><span class="est">${BP.esc(s.area)}</span></th>`).join('')}</tr></thead>
      <tbody>${D.students.map(st => `<tr><td class="name"><button data-sid="${st.id}">${st.number}. ${BP.esc(st.name)}</button></td>${D.standards.map(s => { const c = st.cells[s.code]; return `<td title="${BP.esc(D.label)} · 최근 ${c.n}번">${LV.chip(c.level)}<span class="rate">${c.rate == null ? '-' : c.rate + '%'}</span></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
      <div id="d-student" class="box hidden"></div>
      <div class="two"><section><h3>성취기준별 반 평균 정답률</h3><div class="box">${LV.bars(D.avg.map(a => ({ label: a.code.replace('예시', '') + ' ' + a.area, value: a.rate })), '반 평균 정답률')}
        <p class="note">빨간 막대가 가장 낮은 성취기준. "자료 부족" 학생은 평균에서 뺐어요.</p></div></section>
        <section><h3>최근 7일 동안 퀴즈를 안 푼 학생</h3><div class="box">${D.inactive.length ? `<p class="note">${D.since} 뒤로 풀이 기록이 없는 학생(참여 여부만)</p><p>${D.inactive.map(s => `${s.number}. ${BP.esc(s.name)}`).join(', ')}</p>` : '<p>모두 최근 7일 안에 풀었어요.</p>'}</div></section></div>
      <h3>가장 많이 틀린 문항 5개 · 어디서 막혔나</h3>
      <div class="miss">${D.missed.map((q, i) => { const max = Math.max(1, ...q.options.map(o => o.count)); return `<div class="box"><div class="row"><b>${i + 1}. ${BP.esc(q.id)}</b><span class="tag">${BP.esc(q.standardCode)}</span><span>틀림 ${q.wrong} / 풀이 ${q.total}</span></div><p style="white-space:pre-wrap">${BP.esc(q.text)}</p>
        ${q.options.map(o => `<div class="orow"><span ${o.answer ? 'style="color:var(--good);font-weight:800"' : ''}>${BP.esc(o.text)}${o.answer ? ' (정답)' : ''}</span><span class="bar"><i style="width:${o.answer ? 0 : Math.round(o.count / max * 100)}%"></i></span><span>${o.answer ? '' : o.count}</span></div>`).join('')}</div>`; }).join('')}</div>
      <div class="rulebox"><b>계산 규칙</b> (lib/level.js)<br>${BP.esc(D.rule)}<br><b>${BP.esc(D.official)}</b></div>`;
    body.onclick = async e => {
      const b = e.target.closest('[data-sid]');
      if (!b) return;
      const w = await BP.api('/api/dashboard/student/' + encodeURIComponent(b.dataset.sid));
      const box = BP.$('#d-student', body);
      box.innerHTML = `<div class="row" style="justify-content:space-between"><h3 style="margin:0">${w.student.number}. ${BP.esc(w.student.name)} · 성취기준별 변화(주 단위) <span class="est">${BP.esc(w.label)}</span></h3></div>
        <div class="scroll"><table class="grid"><thead><tr><th class="name">성취기준</th>${w.weeks.map(k => `<th>${k.start.slice(5).replace('-', '/')} 주</th>`).join('')}</tr></thead>
        <tbody>${w.rows.map(r => `<tr><td class="name">${BP.esc(r.code)}</td>${r.cells.map(c => `<td>${LV.chip(c.level)}<span class="rate">${c.rate == null ? '-' : c.rate + '%'}</span></td>`).join('')}</tr>`).join('')}</tbody></table></div><div id="d-rec"></div>`;
      box.classList.remove('hidden'); box.scrollIntoView({ block: 'nearest' });
      Plaza.hooks.studentOpen && Plaza.hooks.studentOpen.forEach(f => f(w.student.id, BP.$('#d-rec', box)));
    };
    Plaza.hooks.dashboardTools && Plaza.hooks.dashboardTools.forEach(f => f(BP.$('#d-tools', body)));
  },
});

// 성취 전망대 → 내 성취(학생, 자기 것만)
Plaza.register('my', {
  title: '성취 전망대 · 내 성취',
  async render(body) {
    if (Plaza.role() !== 'student') { body.innerHTML = '<p class="msg info">성취 전망대는 학생이 자기 성취를 보는 곳이에요. 반 전체는 교무실 교탁에서 봐요.</p>'; return; }
    const d = await BP.api('/api/my');
    body.innerHTML = `<p class="note">내 퀴즈·복습 기록으로 계산한 <b>추정(참고용)</b> 단계예요. 나만 볼 수 있어요.</p>
      <div class="mycards">${d.standards.map(s => `<div class="box" style="margin:0"><div class="row"><b>${BP.esc(s.code)}</b><span class="tag">${BP.esc(s.area)}</span></div><p>${BP.esc(s.statement)}</p>
        <div class="row">${LV.chip(s.level)}<span class="est">${BP.esc(d.label)}</span><span class="note">${s.rate == null ? '' : '최근 ' + s.n + '번 정답률 ' + s.rate + '%'}</span></div>
        <p><b>다음에 하면 좋은 것:</b> ${BP.esc(s.next)}</p></div>`).join('')}</div>
      <div class="rulebox"><b>어떻게 계산하나요?</b><br>${BP.esc(d.rule)}<br><b>${BP.esc(d.official)}</b></div>`;
  },
});
