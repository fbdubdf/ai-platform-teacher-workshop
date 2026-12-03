// ① 내 아바타 꾸미기(사진 없이, 이 기기에만 저장)
Plaza.register('avatar', {
  title: '내 아바타 꾸미기', narrow: true,
  render(body) {
    const HAIR = { short: '짧은 머리', long: '긴 머리', bun: '올린 머리', cap: '모자' };
    const draw = () => {
      const row = (title, key, list, names) => `<div class="row" style="margin:10px 0"><b style="width:90px">${title}</b>${list.map(v => `<button type="button" data-k="${key}" data-v="${v}" aria-pressed="${Plaza.avatar[key] === v}" aria-label="${title} ${names ? names[v] : v}"
        style="min-width:46px;min-height:46px;border-radius:10px;border:3px solid ${Plaza.avatar[key] === v ? '#1f3b46' : '#dccfae'};background:${names ? '#fff' : v};font:inherit;font-size:16px;cursor:pointer">${names ? names[v] : ''}</button>`).join('')}</div>`;
      body.innerHTML = '<p class="note">사진은 쓰지 않아요. 꾸민 모습은 이 기기(브라우저)에만 저장돼요.</p>'
        + row('피부색', 'skin', AVATAR_OPT.skin) + row('머리 모양', 'hair', AVATAR_OPT.hair, HAIR) + row('머리색', 'hairColor', AVATAR_OPT.hairColor) + row('옷 색', 'shirt', AVATAR_OPT.shirt);
    };
    body.onclick = e => {
      const bt = e.target.closest('[data-k]');
      if (!bt) return;
      Plaza.avatar[bt.dataset.k] = bt.dataset.v;
      try { localStorage.setItem('bp-avatar', JSON.stringify(Plaza.avatar)); } catch (err) { /* 저장 안 됨 */ }
      Plaza.hooks.avatar && Plaza.hooks.avatar.forEach(f => f());
      draw();
    };
    draw();
  },
});
