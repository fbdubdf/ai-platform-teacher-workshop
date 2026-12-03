// ⑦단계: 교사가 쓴 문장 점검(규칙 기반, 이 브라우저 안에서만 계산. 아무 데도 보내지 않음)
const CHECK = {
  bytes(text, rule) {
    let n = 0;
    for (const ch of text) {
      if (/[가-힣ㄱ-ㆎ]/.test(ch)) n += rule.hangul;
      else if (ch.charCodeAt(0) < 128) n += rule.ascii;
      else n += rule.etc;
    }
    return n;
  },
  chars(text) { return [...text].length; },
  words(text) { return text.replace(/[.,!?·()"'“”‘’:;]/g, ' ').split(/\s+/).filter(w => [...w].length >= 2); },
  // 같은 표현 반복: 두 낱말 묶음이 2번 이상, 같은 낱말(2자 이상)이 3번 이상
  repeats(sentences) {
    const pair = {}, one = {};
    sentences.forEach(s => {
      const w = CHECK.words(s);
      w.forEach(x => { one[x] = (one[x] || 0) + 1; });
      for (let i = 0; i + 1 < w.length; i++) { const k = w[i] + ' ' + w[i + 1]; pair[k] = (pair[k] || 0) + 1; }
    });
    const out = Object.keys(pair).filter(k => pair[k] >= 2).map(k => ({ text: k, n: pair[k] }));
    Object.keys(one).filter(k => one[k] >= 3 && !out.some(o => o.text.includes(k))).forEach(k => out.push({ text: k, n: one[k] }));
    return out.sort((a, b) => b.n - a.n);
  },
  caution(text, groups) {
    const hits = [];
    (groups || []).forEach(g => g.words.forEach(w => { if (w && text.toLowerCase().includes(w.toLowerCase())) hits.push({ word: w, group: g.name }); }));
    return hits;
  },
  run(sentences, groups, set) {
    const texts = sentences.map(s => s.text.trim());
    const all = texts.filter(Boolean).join(' ');
    const rep = CHECK.repeats(texts.filter(Boolean));
    return {
      chars: CHECK.chars(all), bytes: CHECK.bytes(all, set.byteRule), limit: set.byteLimit, repeats: rep,
      per: sentences.map(s => {
        const t = s.text.trim();
        return { empty: !t, chars: CHECK.chars(t), long: CHECK.chars(t) > set.longSentence, noEvidence: !!t && !(s.evidence || []).length,
          caution: CHECK.caution(t, groups), repeats: rep.filter(r => t.includes(r.text)).map(r => r.text) };
      }),
    };
  },
};
