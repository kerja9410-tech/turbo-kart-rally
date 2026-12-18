// Browser regression for a room code that does not belong to this server.
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const game = spawn(process.execPath, ['server.mjs'], { env: { ...process.env, PORT: '4341' } });
const rooms = spawn(process.execPath, ['multiplayer/server.mjs'], {
  env: { ...process.env, PORT: '4342', HOST: '127.0.0.1' },
});
async function lobby(browser) {
  const page = await browser.newPage();
  await page.route('**/src/main.js', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replace('composer.render(dt);', '') });
  });
  await page.goto('http://127.0.0.1:4341/');
  await page.waitForFunction(() => window.__game?.state === 'title');
  await page.keyboard.press('Enter');
  await page.selectOption('#mode', 'Multiplayer');
  await page.click('.race-btn');
  await page.fill('#endpoint', 'ws://127.0.0.1:4342');
  return page;
}
(async () => {
  let browser;
  try {
    await Promise.all([once(game.stdout, 'data'), once(rooms.stdout, 'data')]);
    browser = await chromium.launch({
      executablePath: process.env.CHROME || '/usr/bin/chromium',
      args: ['--enable-unsafe-swiftshader'],
    });
    const guest = await lobby(browser);
    await guest.fill('#code', '000000');
    await guest.click('#enter');
    await guest.waitForFunction(() => document.querySelector('#online output').textContent.includes('tidak ditemukan'));
    assert(await guest.locator('#entry').isVisible());
    assert.match(await guest.locator('#online output').innerText(), /komputer Anda sendiri/);
    const host = await lobby(browser);
    await host.click('#create');
    await host.waitForSelector('#number:visible');
    const code = await host.innerText('#number');
    assert.match(code, /^[0-9]{6}$/);
    await guest.fill('#code', code);
    await guest.click('#enter');
    await guest.waitForSelector('#room:visible');
    await host.waitForFunction(() => __game.online.room?.players.length === 2);
    assert.equal(await guest.evaluate(() => __game.online.room?.players.length), 2);
    console.log('PASS missing local room guidance, new room, 2 browser clients joined');
  } finally {
    await browser?.close();
    game.kill();
    rooms.kill();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
