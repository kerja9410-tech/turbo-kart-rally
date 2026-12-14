// Only activated events earn points. Text and avatar URLs are treated as untrusted.
function badge(e) {
  const b = document.createElement('span');
  b.className = 'avatar';
  b.textContent = e.username.slice(0, 1).toUpperCase();
  if (e.avatar) {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.onload = () => b.replaceChildren(img);
    img.src = e.avatar;
  }
  return b;
}
function entry(e, label) {
  const row = document.createElement('div');
  row.className = 'fan';
  row.append(badge(e), document.createTextNode(label));
  return row;
}
export function Teams(studio, getState, auto) {
  const live = document.createElement('div');
  live.className = 'live-board';
  live.innerHTML =
    '<div class="side help"></div><div class="side harm"></div><div class="active-gifts"></div><div class="ticker"></div><button class="nitrous"></button>';
  live.querySelector('.nitrous').onclick = studio.toggle;
  document.body.append(live);
  const board = document.createElement('aside');
  board.className = 'drawer leaders';
  board.hidden = true;
  document.body.append(board);
  const toggle = document.createElement('button');
  toggle.textContent = 'Leaderboard · L';
  document.querySelector('.dock').append(toggle);
  const close = () => (board.hidden = true);
  toggle.onclick = () => {
    board.hidden = !board.hidden;
    if (!board.hidden) draw();
  };
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyL' && !e.repeat) toggle.click();
    if (e.code === 'Escape') close();
  });
  let ranks = {},
    totals = {},
    announced = 0,
    dirty = true,
    lastState,
    events = 0;
  function reset() {
    ranks = { Support: new Map(), Sabotage: new Map() };
    totals = { Support: 0, Sabotage: 0 };
    dirty = true;
    events = 0;
    live.querySelector('.ticker').replaceChildren();
    close();
  }
  function sorted(team) {
    return [...ranks[team].values()].sort((a, b) => b.points - a.points);
  }
  function draw() {
    board.innerHTML =
      '<header>Leaderboard<button>×</button></header><small>' + events + ' ACTIVATIONS · RACE TOTALS</small>';
    board.querySelector('button').onclick = close;
    for (const team of ['Support', 'Sabotage']) {
      const h = document.createElement('h3');
      h.textContent = 'Team ' + team + '  ·  ' + totals[team];
      board.append(h);
      sorted(team)
        .slice(0, 20)
        .forEach((u, i) =>
          board.append(
            entry(
              u,
              (i ? i + 1 + '. ' : team === 'Support' ? 'Top supporter · ' : 'Top saboteur · ') +
                u.username +
                '   +' +
                u.points,
            ),
          ),
        );
    }
  }
  reset();
  studio.onPlay((e) => {
    const map = ranks[e.team];
    if (!map) return;
    const prev = map.get(e.username),
      points = (prev?.points || 0) + e.quantity;
    if (prev || map.size < 5000)
      map.set(e.username, { username: e.username, avatar: e.avatar || prev?.avatar, points });
    totals[e.team] += e.quantity;
    events++;
    dirty = true;
    const toast = live.querySelector('.ticker');
    toast.replaceChildren(
      entry(e, e.username + '  ×' + e.quantity + '  ·  ' + (e.giftName ? e.giftName + '   /   ' : '') + e.name),
    );
    toast.classList.toggle('bad', e.team === 'Sabotage');
    announced = performance.now();
    toast.hidden = false;
  });
  studio.onFrame((q) => {
    const state = getState(),
      p = auto();
    live.hidden = !['countdown', 'racing', 'finished'].includes(state);
    if (state !== lastState) {
      if (state === 'loading' || state === 'intro') close();
      lastState = state;
    }
    if (!q || live.hidden) return;
    if (dirty) {
      dirty = false;
      for (const team of ['Support', 'Sabotage']) {
        const first = team === 'Support',
          side = live.querySelector(first ? '.help' : '.harm'),
          top = sorted(team)[0];
        side.textContent = team.toUpperCase() + '   ' + totals[team];
        if (top) side.append(entry(top, top.username + ' · ' + top.points));
      }
      if (!board.hidden) draw();
    }
    live.querySelector('.ticker').hidden = performance.now() - announced > 3000;
    const names = q.active.map((x) => x.e.name + '  ' + Math.ceil((x.until - q.now) / 1000) + 's');
    live.querySelector('.active-gifts').textContent = names.join('   /   ');
    live.querySelector('.nitrous').textContent =
      (p.auto ? 'AUTO' : 'MANUAL') +
      '   ·   NITRO ' +
      (p.k?.boostTimer > 0 ? p.k.boostTimer.toFixed(1) + 's' : '—') +
      (studio.bound('T') ? '   ·   STUDIO' : '   ·   T  STUDIO');
  });
  function results(root) {
    const stats = document.createElement('button');
    stats.className = 'fan-stats';
    stats.textContent =
      'SUPPORT  ' +
      totals.Support +
      '    /    SABOTAGE  ' +
      totals.Sabotage +
      '    ·    ' +
      events +
      ' ACTIVATIONS    ›    LEADERBOARD';
    stats.onclick = toggle.onclick;
    root.querySelector('.res-sub')?.after(stats);
  }
  return {
    reset,
    results,
    close,
    get totals() {
      return totals;
    },
    get events() {
      return events;
    },
  };
}
