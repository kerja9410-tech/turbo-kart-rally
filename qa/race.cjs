const assert = require('node:assert/strict');
module.exports = async ({ p, run, snap, log, sleep, state }) => {
  const send = async (id) =>
    p.evaluate(
      (id) =>
        __game.studio.fire({
          eventId: id,
          triggerId: id,
          username: id[0] === 'S' ? 'Ayu' : 'Seno',
          quantity: 5,
          duration: 2300,
        }),
      id,
    );
  assert.equal(await send('S01'), 'queued');
  assert.equal(await send('S01'), 'duplicate');
  await send('D03');
  await send('C04');
  await sleep(1200);
  await snap('combo');
  await send('D06');
  await sleep(1600);
  await send('S05');
  await sleep(1800);
  await p.keyboard.press('KeyL');
  await snap('leaders');
  await p.keyboard.press('KeyL');
  log.race = await run(() => ({
    totals: __game.teams.totals,
    format: __game.world.format,
    kit: __game.world.player.model.character.kit,
    pilot: __game.debug.autopilot,
  }));
  console.log(log.race);
  assert.equal(log.race.pilot, true);
  await p.waitForFunction(() => __game.hud.resultsVisible, null, { timeout: 160000 });
  await sleep(650);
  await snap('results');
  log.finish = await run(() => {
    const g = __game;
    return {
      seconds: g.world.player.finishTime,
      order: g.world.player.place,
      errors: g.errors(),
      laps: g.world.player.lapTimes,
    };
  });
  console.log(log.finish);
  await p.keyboard.press('Enter');
  await state('intro');
  await run(() => __game.skipIntro());
  await state('racing');
  await p.keyboard.press('Escape');
  await state('paused');
  await p.click('[data-a=quit]');
  await state('title');
  await p.keyboard.press('Enter');
  await state('select');
  await p.selectOption('#mode', 'Endless');
  await p.click('.race-btn');
  await state('intro');
  await run(() => __game.skipIntro());
  await state('racing');
  await p.keyboard.down('w');
  await sleep(1500);
  await p.keyboard.up('w');
  log.endless = await run(() => ({
    format: __game.world.format,
    unlimited: __game.world.race.laps === Infinity,
    speed: __game.world.player.speed,
    clean: __game.teams.events === 0,
    errors: __game.errors(),
  }));
  console.log(log.endless);
  await snap('endless');
  assert(log.endless.unlimited && log.endless.clean && log.endless.speed > 0);
};
