// Run with both local servers running. By default skip only the final GPU draw
// for software-only CI. Set DRAW=1 for a rendered run.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const count = Number(process.env.PLAYERS || 2);
const laps = Number(process.env.LAPS || 1);
const track = process.env.COURSE || 'bay';
const errors = [];
const pages = [];
async function setup(b, i) {
  const p = await b.newPage({ viewport: { width: 1100, height: 660 } });
  pages.push(p);
  p.setDefaultTimeout(60000);
  p.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e);
  });
  p.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text());
      console.log(m.text());
    }
  });
  if (!process.env.DRAW)
    await p.route('**/src/main.js', async (r) => {
      const response = await r.fetch();
      await r.fulfill({
        response,
        body: (await response.text()).replace(
          'composer.render(dt);',
          'window.capture=()=>{composer.render(dt);return canvas.toDataURL("image/jpeg",.94)}',
        ),
      });
    });
  await p.addInitScript(() => {
    localStorage.bkrTriggers = JSON.stringify({ S01: { key: 'F7' } });
    localStorage.bkrGraphics = JSON.stringify({
      name: 'Low',
      scale: 0.5,
      detail: 0,
      shadow: 0,
      bloom: 0,
      aa: 0,
      blur: 0,
      texture: 1,
    });
    localStorage['tkr-settings'] = JSON.stringify({ lapsIndex: 2 });
  });
  await p.goto('http://127.0.0.1:4177/');
  await p.waitForFunction(() => window.__game?.state === 'title');
  await p.keyboard.press('Enter');
  assert.equal(await p.evaluate(() => __game.menu.settings.laps), 5);
  await p.selectOption('#mode', 'Multiplayer');
  await p.locator('.card').nth(i).click();
  await p.click('.race-btn');
  if (process.env.ENDPOINT) await p.fill('#endpoint', process.env.ENDPOINT);
  return p;
}
async function all(fn) {
  return Promise.all(pages.map(fn));
}
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: [
      '--enable-unsafe-swiftshader',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
    ],
  });
  try {
    const host = await setup(b, 0);
    await host.click('#create');
    await host.waitForSelector('#number:visible');
    const code = await host.innerText('#number');
    for (let i = 1; i < count; i++) {
      const p = await setup(b, i);
      await p.fill('#code', code);
      await p.click('#enter');
      await p.waitForSelector('#room:visible');
    }
    await host.selectOption('#course', track);
    await host.selectOption('#laps', String(laps));
    await all((p) =>
      p.waitForFunction(
        ([n, c, total]) =>
          __game.online.room?.players.length === n &&
          __game.online.room.laps === total &&
          __game.online.room.course === c,
        [count, track, laps],
      ),
    );
    if (process.env.CAPTURE) {
      require('node:fs').mkdirSync('.work', { recursive: true });
      await host.screenshot({ path: '.work/lobby.png' });
    }
    await all((p) => p.click('#ready'));
    await host.click('#start');
    await all((p) => p.waitForFunction(() => __game.state === 'racing'));
    console.log(
      'GO',
      await all((p) =>
        p.evaluate(() => [__game.online.startTime, __game.world.player.index, __game.world.track.name]),
      ),
    );
    if (process.env.SWEEP) {
      const ids = await host.evaluate(async () => [...(await import('/src/catalog.mjs')).catalog.keys()]);
      assert.equal(ids.length, 25);
      for (const [i, id] of ids.entries()) {
        const source = i % count;
        const status = await pages[source].evaluate(
          (triggerId) => __game.studio.fire({ triggerId, duration: 1200, eventId: crypto.randomUUID() }),
          id,
        );
        assert.equal(status, 'queued');
        await all((p) =>
          p.waitForFunction((id) => __game.world.scene.getObjectByName('live-' + id) != null, id, {
            timeout: 9000,
          }),
        );
        const targets = await all((p) =>
          p.evaluate((source) => {
            const w = __game.world;
            return (w.karts[source].relay || w.queue).active[0].fx.k.index;
          }, source),
        );
        assert(targets.every((t) => t === targets[0]));
        await all((p) =>
          p.waitForFunction((id) => !__game.world.scene.getObjectByName('live-' + id), id, { timeout: 9000 }),
        );
        console.log('Created and cleared', id, source, '->', targets[0]);
      }
      assert.deepEqual(errors, []);
      await host.evaluate(() => __game.online.socket.close());
      await host.waitForFunction(() => __game.state === 'title' && document.querySelector('#online').open);
      assert.match(await host.innerText('#online output'), /terputus/);
      console.log('PASS 25 relay targets, cleanup and connection loss notice');
      return;
    }
    await all((p) => p.keyboard.down('w'));
    await all((p) => p.waitForFunction(() => __game.world.karts.every((k) => k.speed > 5)));
    await all((p) => p.keyboard.up('w'));
    console.log('moving', await all((p) => p.evaluate(() => __game.world.karts.map((k) => k.speed))));
    const trigger = async (id) => {
      console.log('Trigger', id);
      if (id === 'S01') await host.keyboard.press('F7');
      else
        assert.equal(
          await host.evaluate(
            (id) =>
              __game.studio.fire({
                triggerId: id,
                intensity: id === 'C01' ? 3 : 1,
                eventId: crypto.randomUUID(),
              }),
            id,
          ),
          'queued',
        );
      await all((p) => p.waitForFunction((id) => !!__game.world.scene.getObjectByName('live-' + id), id));
    };
    await trigger('S01');
    await all((p) => p.waitForFunction(() => __game.world.karts[0].boostTimer > 0));
    await trigger('S06');
    await all((p) => p.waitForFunction(() => __game.world.karts.some((k) => k.frozen)));
    // Dragon breath targets the racing line and can miss the outside lane.
    // Use normal recovery to put the host in its path for this hit test.
    await host.evaluate(() => __game.world.player.respawn());
    await trigger('C01');
    await all((p) => p.waitForFunction(() => __game.world.karts[0].spinTimer > 0));
    console.log(
      'PASS boost, freeze, dragon',
      await all((p) => p.evaluate(() => __game.world.karts[0].hitKind)),
    );
    if (process.env.CAPTURE && !process.env.DRAW)
      await all(async (p) => {
        const data = await p.evaluate(() => capture());
        require('node:fs').writeFileSync(
          '.work/dragon-' + pages.indexOf(p) + '.jpg',
          Buffer.from(data.split(',')[1], 'base64'),
        );
      });
    await all((p) => p.waitForFunction(() => !__game.world.scene.getObjectByName('live-C01')));
    await host.evaluate(() => {
      __game.world.player.item = 'lightning';
      __game.world.player.itemCount = 1;
    });
    await host.keyboard.press('e');
    await all((p) => p.waitForFunction(() => __game.world.karts[1].shrinkTimer > 0));
    console.log('PASS lightning');
    await all((p) => p.keyboard.press('b'));
    if (process.env.DROP) {
      await pages.pop().close();
      await all((p) => p.waitForFunction(() => __game.world.karts.some((k) => k.dnf)));
      console.log('PASS disconnect');
    }
    await all((p) =>
      p.waitForFunction(() => __game.world.karts.every((k) => k._checkpoint || k.dnf || k.finished), null, {
        timeout: 150000,
      }),
    );
    console.log('checkpoint');
    await all((p) => p.waitForFunction(() => __game.hud.resultsVisible, null, { timeout: 240000 }));
    const results = await all((p) =>
      p.evaluate(() => __game.world.race.results.map((r) => [r.name, r.time, r.dnf])),
    );
    for (const rows of results) assert.deepEqual(rows, results[0]);
    assert.equal(results[0].filter((row) => row[2]).length, process.env.DROP ? 1 : 0);
    assert(results[0].every((row) => row[1] > 0 || row[2]));
    for (const times of await all((p) => p.evaluate(() => __game.world.player.lapTimes)))
      assert.equal(times.length, laps);
    assert.deepEqual(errors, []);
    console.log('PASS', results[0]);
    await all((p) => p.click('[data-act=menu]'));
    await all((p) => p.waitForFunction(() => __game.state === 'title'));
  } catch (e) {
    console.error(
      await all((p) =>
        p
          .evaluate(() => [
            __game.state,
            __game.errors(),
            document.querySelector('#online output').textContent,
            __game.world?.karts.map((k) => [k.speed, k.trackT, k._lapCount, k._checkpoint]),
          ])
          .catch(() => null),
      ),
    );
    throw e;
  } finally {
    await b.close();
  }
})();
