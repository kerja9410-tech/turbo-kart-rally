// Optional UI smoke test: install Playwright and Chromium before running.
const { once } = require('node:events');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const { startMultiplayer, stopMultiplayer } = await import('../multiplayer/server.mjs');
  const { attachPlayitClient, startPlayitRelay } = await import('../multiplayer/playit.mjs');
  process.env.PORT = '4344';
  const { server } = await import('../server.mjs');
  if (!server.listening) await once(server, 'listening');
  const origin = 'http://127.0.0.1:4344';
  const roomServer = await startMultiplayer({host:'127.0.0.1',port:0});
  const relay = await startPlayitRelay({port:0,roomPort:roomServer.address().port});
  const stopProxy = attachPlayitClient(server, origin);
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/chromium', args: ['--no-sandbox', '--enable-unsafe-swiftshader'] });
    const lobby = async () => {
      const page = await browser.newPage();
      await page.route('**/src/main.js', async route => {
        const response = await route.fetch();
        await route.fulfill({ response, body: (await response.text()).replace('composer.render(dt);', '') });
      });
      await page.goto(origin);
      await page.waitForFunction(() => window.__game?.state === 'title');
      await page.keyboard.press('Enter');
      await page.selectOption('#mode', 'Multiplayer');
      await page.click('.race-btn');
      await page.selectOption('#connectionType', 'udp');
      await page.fill('#endpoint', '127.0.0.1:' + relay.address().port);
      return page;
    };
    const host = await lobby(), guest = await lobby();
    await host.click('#create');
    await host.waitForSelector('#number:visible');
    const code = await host.innerText('#number');
    assert.match(code, /^\d{6}$/);
    await guest.fill('#code', code); await guest.click('#enter');
    await guest.waitForSelector('#room:visible');
    await host.waitForFunction(() => __game.online.room?.players.length === 2);
    assert.equal(await guest.evaluate(() => __game.online.room.players.length), 2);
    await host.selectOption('#laps', '5');
    await guest.waitForFunction(() => __game.online.room.laps === 5);
    await guest.click('#leave');
    await guest.reload();
    await guest.waitForFunction(() => window.__game?.state === 'title');
    await guest.keyboard.press('Enter'); await guest.selectOption('#mode','Multiplayer'); await guest.click('.race-btn');
    assert.equal(await guest.inputValue('#connectionType'),'udp');
    assert.equal(await guest.inputValue('#endpoint'),'127.0.0.1:' + relay.address().port);
    await guest.selectOption('#connectionType','ws');
    assert.equal(await guest.inputValue('#endpoint'),'ws://127.0.0.1:4179');
    console.log('PASS Playit UI, two browser renderers through native bridge, five laps, persistent UDP/WS settings');
  } finally {
    await browser?.close();
    stopProxy(); relay.close(); stopMultiplayer(); server.close(); server.closeAllConnections();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
