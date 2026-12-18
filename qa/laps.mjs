import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({
  resolve(name, ctx, next) {
    return next(name === 'three' ? new URL('../vendor/three.module.min.js', import.meta.url).href : name, ctx);
  },
});
const { RaceManager } = await import('../src/race.js');
for (let laps = 1; laps <= 10; laps++) {
  const player = { trackT: .99 };
  const race = new RaceManager({ laps, karts: [player], player, silent: true });
  race.startImmediately();
  const drive = t => { player.trackT = t; race.update(.1); };
  [.99,.01,.25,.65,.99,.01].forEach(drive);
  assert.equal(player.finished, false, 'missing checkpoint');
  for (let lap = 1; lap <= laps; lap++) {
    assert.equal(player.lap, lap);
    [.25,.5,.75,.99,.01].forEach(drive);
    assert.equal(player.finished, lap === laps);
  }
  race.update(4);
  assert.equal(player.lapTimes.length, laps);
  assert.equal(race.results[0].time, player.finishTime);
}
console.log('PASS · 1–10 laps, checkpoint guard and results');
