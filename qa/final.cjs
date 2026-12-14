const assert = require('node:assert/strict');
module.exports = async ({ p, run, state, log, snap, bench, sleep }) => {
  log.samples[0].preset = 'High';
  for (const name of ['Low', 'Medium', 'Ultra', 'Cinematic']) {
    await p.evaluate((n) => {
      __game.graphics.choose(n);
      __game.startRace({ format: 'Autopilot', laps: 1 });
    }, name);
    await state('intro');
    await run(() => __game.skipIntro());
    await state('racing');
    await sleep(900);
    await bench(name);
  }
  await run(() => __game.graphics.choose('High'));
  log.items = await run(() => {
    const g = __game,
      w = g.world,
      k = w.player;
    const used = [];
    const off = g.bus.on('item:use', (x) => {
      if (x.kart === k) used.push(x.item);
    });
    for (const id of [
      'mushroom',
      'triple_mushroom',
      'banana',
      'green_shell',
      'red_shell',
      'blue_shell',
      'star',
      'lightning',
    ]) {
      k.item = id;
      k.itemCount = id === 'triple_mushroom' ? 3 : 1;
      w.items._useItem(k);
    }
    off();
    return {
      used,
      star: k.starTimer,
      boost: k.boostTimer,
      shrink: w.karts.filter((x) => x.shrinkTimer > 0).length,
    };
  });
  console.log(log.items);
  assert.equal(log.items.used.length, 8);
  await p.keyboard.press('KeyB');
  await p.keyboard.down('w');
  await p.keyboard.down('a');
  await p.keyboard.down('Space');
  await sleep(510);
  log.drift = await run(() => __game.world.player.drifting);
  await p.keyboard.up('Space');
  await p.keyboard.up('a');
  await p.keyboard.up('w');
  await p.keyboard.press('KeyB');
  const q = await run(() => {
    const g = __game,
      k = g.world.player;
    k.starTimer = 0;
    k.invulnTimer = 0;
    const q = g.studio.queue;
    q.reset();
    const emit = (id) => g.studio.fire({ triggerId: id, eventId: crypto.randomUUID() });
    emit('D03');
    emit('D04');
    q.tick(0.02);
    q.tick(0.02);
    const damaged = k.flat;
    emit('S05');
    q.tick(0.02);
    const repaired = !k.flat;
    emit('S03');
    q.tick(0.02);
    emit('D06');
    q.tick(0.02);
    const protectedKart = k.guarded && !k.frozen && !k.applyHit('spin');
    q.reset();
    return { damaged, repaired, protectedKart, shieldCleared: !k.guarded };
  });
  log.integrity = q;
  console.log(q, log.drift);
  assert(Object.values(q).every(Boolean));
  await sleep(500);
  await snap('items');
  assert(!log.errors.length);
};
