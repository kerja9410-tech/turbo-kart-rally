// Local browser integration test. Run node server.mjs first. Accelerate only
// the simulation clock, with optional single-frame draws for software WebGL.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1152, height: 648 } });
    p.setDefaultTimeout(90000);
    const errors = [];
    p.on('pageerror', (e) => {
      console.error(e);
      errors.push(e.message);
    });
    p.on('console', (m) => {
      if (m.type() === 'error') {
        console.error(m.text());
        errors.push(m.text());
      }
    });
    await p.route('**/src/main.js', async (r) => {
      const response = await r.fetch();
      await r.fulfill({
        response,
        body: (await response.text()).replace(
          'composer.render(dt);',
          `
        window.drive=()=>simulate(world,1/30);
        window.draw=()=>{composer.render(1/30);return canvas.toDataURL('image/jpeg',.93)};`,
        ),
      });
    });
    await p.addInitScript(() => {
      localStorage.bkrGraphics = JSON.stringify({
        name: 'Low',
        scale: 0.7,
        detail: 0,
        shadow: 0,
        bloom: 0,
        aa: 0,
        blur: 0,
        texture: 1,
      });
    });
    await p.goto('http://127.0.0.1:4177/');
    await p.waitForFunction(() => window.__game?.state === 'title' && window.drive);
    await p.keyboard.press('t');
    await p.waitForSelector('#studio:visible');
    let ids = [];
    for (const tab of await p.locator('#studio nav button').all()) {
      await tab.click();
      ids.push(...(await p.locator('[data-bind]').evaluateAll((a) => a.map((el) => el.dataset.bind))));
    }
    assert.equal(new Set(ids).size, 25);
    await p.click('#closeStudio');
    for (const [course, laps] of [
      ['desa', 1],
      ['bay', 5],
      ['desa', 10],
      ['bay', Infinity],
    ]) {
      await p.keyboard.press('Enter');
      await p.selectOption('#mode', laps === Infinity ? 'Endless' : 'Autopilot');
      await p.selectOption('#track', course);
      if (laps !== Infinity)
        for (let n = 0; n < 10 && (await p.evaluate(() => __game.menu.settings.laps)) !== laps; n++)
          await p.click('.opt[data-i="1"] .r');
      await p.click('.race-btn');
      await p.waitForFunction(() => __game.state === 'intro');
      await p.keyboard.press('Enter');
      const info = await p.evaluate(() => {
        const w = __game.world,
          t = w.track;
        for (let i = 0; i < 1000; i++) {
          const s = i / 1000,
            pos = t.getPointAt(s);
          const f = t.getSurfaceInfo(pos);
          if (!f.onRoad || Math.abs(f.lateral) > 0.35 || t.resolveWall(pos, 1.3))
            throw Error('Bad centerline ' + s);
        }
        for (let i = 0; i < 120; i++) drive();
        return [t.name, t.length, t.itemBoxPositions.length, w.race.laps, w.ais.length];
      });
      console.log('Race', info);
      assert.equal(info[3], laps);
      assert.equal(info[4], 7);
      if (laps === Infinity) {
        await p.keyboard.press('b');
        assert(
          await p.evaluate(() => {
            for (let i = 0; i < 4000; i++) drive();
            return __game.world.player.lap >= 2 && !__game.world.player.finished;
          }),
        );
        break;
      }
      if (laps === 1) {
        await p.evaluate(() => {
          __game.world.player.respawn();
          __game.studio.fire({ triggerId: 'S01', eventId: crypto.randomUUID() });
        });
        if (process.env.DRAW) {
          fs.mkdirSync('.work', { recursive: true });
          for (const t of [0.04, 0.11, 0.36]) {
            await p.evaluate((t) => {
              const k = __game.world.player;
              for (let i = 0; i < 4000 && (k.trackT < t || k._lapCount === 0); i++) drive();
              __game.world.chase.snap(k);
            }, t);
            const url = await p.evaluate(() => draw());
            fs.writeFileSync('.work/course-' + t + '.jpg', Buffer.from(url.split(',')[1], 'base64'));
          }
        }
      }
      const stats = await p.evaluate((laps) => {
        const w = __game.world;
        let boxes = 0,
          used = 0,
          gate = false;
        const off = __game.bus.on('item:got', () => boxes++);
        const stop = __game.bus.on('item:use', () => used++);
        for (let i = 0; i < laps * 7000 && !w.race.ended; i++) {
          drive();
          if (w.player._checkpoint) gate = true;
        }
        off();
        stop();
        return {
          gate,
          boxes,
          used,
          ended: w.race.ended,
          times: w.player.lapTimes.length,
          finish: w.player.finishTime,
          ai: w.ais.map((a) => a.kart.raceProgress),
        };
      }, laps);
      console.log(stats);
      assert(stats.gate && stats.ended && stats.used > 0 && stats.boxes > 0 && stats.ai.every((t) => t > 1));
      assert.equal(stats.times, laps);
      await p.waitForFunction(() => __game.hud.resultsVisible);
      await p.click('[data-act=menu]');
      await p.waitForFunction(() => __game.state === 'title');
    }
    assert.deepEqual(errors, []);
    console.log('PASS studio, 1/5/10 laps and Endless');
  } finally {
    await b.close();
  }
})();
