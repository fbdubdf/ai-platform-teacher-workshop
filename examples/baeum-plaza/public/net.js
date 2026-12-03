// ②단계: 같은 반 친구 아바타(socket.io). 위치·방향·아바타 모양만 주고받는다.
(function () {
  let socket = null, myId = null, lastSend = 0, lastKey = '';
  function start() {
    if (socket) return;
    socket = io({ transports: ['websocket', 'polling'] });
    socket.on('connect', () => socket.emit('join', { avatar: Plaza.avatar, x: Plaza.pos.x, y: Plaza.pos.y, dir: Plaza.pos.dir }));
    socket.on('me', m => { myId = m.id; lastKey = ''; }); // 접속이 느려 앞서 보낸 위치가 버려졌을 수 있으니 다시 보낸다
    socket.on('state', list => {
      const prev = new Map(Plaza.others.map(o => [o.id, o]));
      Plaza.others = list.filter(o => o.id !== myId).map(o => { const p = prev.get(o.id); return Object.assign(o, { rx: p ? p.rx : o.x, ry: p ? p.ry : o.y }); });
    });
  }
  function stop() { if (socket) { socket.disconnect(); socket = null; } Plaza.others = []; }
  Plaza.hooks.login.push(start);
  Plaza.hooks.logout.push(stop);
  Plaza.hooks.avatar = Plaza.hooks.avatar || [];
  Plaza.hooks.avatar.push(() => { if (socket) socket.emit('avatar', Plaza.avatar); });
  Plaza.hooks.frame.push(t => { // 움직일 때 1초에 10번 안쪽으로 보내기
    if (!socket) return;
    const p = Plaza.pos, k = [p.x.toFixed(2), p.y.toFixed(2), p.dir, p.moving].join('|');
    if (k === lastKey || t - lastSend < 100) return;
    lastKey = k; lastSend = t;
    socket.emit('move', { x: p.x, y: p.y, dir: p.dir, moving: p.moving });
  });
})();
