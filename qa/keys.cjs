const assert = require('node:assert/strict');
module.exports = async ({ p, run, snap, log, state }) => {
  const press = (key) => p.keyboard.press(key);
  const bind = (id) => p.click('[data-bind="' + id + '"]');
  const set = async (id, key) => {
    await bind(id);
    await press(key);
    await p.click('#saveKey');
  };
  const history = () =>
    run(() => __game.studio.queue.history.filter((x) => x.status === 'queued').map((x) => x.id));
  await press('t');
  for (const [cat, n] of [
    ['Sabotage', 10],
    ['Special Cinematic', 5],
    ['Support', 10],
  ]) {
    await p.getByRole('button', { name: cat, exact: true }).click();
    assert.equal(await p.locator('[data-bind]').count(), n);
    assert.equal(await p.locator('.assigned').count(), 0);
  }
  await set('S01', 'a');
  await bind('S02');
  await press('a');
  assert.equal(await p.textContent('#saveKey'), 'Pindahkan');
  await p.click('#cancelKey');
  await bind('S02');
  await press('Control+Shift+k');
  assert.equal(await p.textContent('#keyPicker output'), 'CTRL+SHIFT+K');
  await snap('picker');
  await p.click('#saveKey');
  await bind('S03');
  await p.selectOption('#keyPicker select', 'NUM4');
  await p.click('#saveKey');
  await set('S04', 'F7');
  await set('S05', 'F7');
  assert.equal(await p.textContent('[data-bind="S04"]'), 'Pilih tombol');
  await bind('S05');
  await p.click('#unbind');
  assert.equal(await p.textContent('#keyCount'), '3 / 25 terhubung');
  assert.deepEqual(await history(), []);
  await snap('studio');
  await p.locator('#studio details').filter({ hasText: 'Simulation' }).locator('summary').click();
  await p.focus('#sender');
  await press('a');
  await p.locator('#sender').blur();
  const toggle = p.locator('.event input').first();
  await toggle.uncheck();
  await press('a');
  assert.deepEqual(await history(), []);
  await toggle.check();
  await p.click('#closeStudio');
  await p.keyboard.down('a');
  await p.keyboard.down('a');
  await p.keyboard.up('a');
  await press('Control+Shift+k');
  await press('Numpad4');
  await press('F7');
  assert.deepEqual(await history(), ['S03', 'S02', 'S01']);
  await press('Escape');
  await state('paused');
  await press('a');
  assert.equal((await history()).length, 3);
  await p.reload();
  await state('title');
  await press('t');
  assert.equal(await p.textContent('[data-bind="S02"]'), 'CTRL+SHIFT+K');
  await p.click('#closeStudio');
  await run(() => __game.startRace({ laps: 3 }));
  await state('intro');
  await run(() => __game.skipIntro());
  await state('racing');
  await press('a');
  await p.waitForFunction(() =>
    __game.studio.queue.history.some((x) => x.id === 'S01' && x.status === 'active'),
  );
  assert.equal(await run(() => __game.teams.totals.Support), 1);
  log.keystrokes = await history();
  assert.deepEqual(log.errors, []);
  console.log(
    'PASS · all 25 controls, capture, reassignment, removal, input focus, disabled, pause, persistence and scoring',
  );
};
