// Run with Playwright installed after desktop/build-windows.mjs.
const { _electron } = require('playwright');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { resolve, join } = require('node:path');
const assert = require('node:assert/strict');
(async () => {
  const profile = await mkdtemp(join(tmpdir(), 'bkr-play-'));
  let app;
  try {
    app = await _electron.launch({
      executablePath: resolve(
        process.env.KART_EXE || 'dist/Blessing-Kart-Windows-x64/Blessing Kart Racing.exe',
      ),
      args: ['--hidden-test', '--user-data-dir=' + profile],
      env: { ...process.env, PORT: '49173' },
      timeout: 25000,
    });
    const p = await app.firstWindow();
    const state = (s) => p.waitForFunction((s) => window.__game?.state === s, s, { timeout: 45000 });
    const run = (fn) => p.evaluate(fn);
    const snap = (tag) => p.screenshot({ path: '.work/desktop-' + tag + '.jpg' });
    const log = { errors: [] };
    p.on('pageerror', (err) => {
      console.error(err.message);
      log.errors.push(err.message);
    });
    await state('title');
    assert.equal(p.url(), 'http://127.0.0.1:49173/');
    assert.equal(await run(() => typeof require), 'undefined');
    console.log('PASS · Windows game opened, sandboxed renderer, local server');
    await run(() => __game.startRace({ laps: 4, format: 'TikTok Interactive' }));
    await state('intro');
    await run(() => __game.skipIntro());
    await state('racing');
    await p.waitForFunction(() => document.querySelector('#connect span').textContent === 'Connected');
    await require('./keys.cjs')({ p, run, snap, log, state });
    await p.keyboard.press('t');
    await p.getByRole('button', { name: 'Sabotage', exact: true }).click();
    await p.click('[data-bind="D02"]');
    await p.keyboard.press('F8');
    await p.click('#saveKey');
    await p.getByRole('button', { name: 'Special Cinematic', exact: true }).click();
    await p.click('[data-bind="C02"]');
    await p.keyboard.press('Control+7');
    await p.click('#saveKey');
    await p.click('#closeStudio');
    await p.keyboard.press('F8');
    await p.keyboard.press('Control+7');
    await p.waitForFunction(() => __game.teams.totals.Sabotage === 2);
    assert.deepEqual(await run(() => __game.errors()), []);
    console.log('PASS · Support, Sabotage and Special Cinematic activated in the desktop app');
  } finally {
    await app?.close();
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
