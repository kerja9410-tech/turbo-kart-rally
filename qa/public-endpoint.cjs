// A public default must replace the loopback URL saved by older Windows builds.
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const game = spawn(process.execPath, ['server.mjs'], { env: { ...process.env, PORT: '4343' } });
(async () => {
  let browser;
  try {
    await once(game.stdout, 'data');
    browser = await chromium.launch({
      executablePath: process.env.CHROME || '/usr/bin/chromium',
      args: ['--enable-unsafe-swiftshader'],
    });
    const page = await browser.newPage();
    await page.addInitScript(() => { localStorage.bkrServer = 'ws://127.0.0.1:4179/'; });
    await page.route('**/src/public-endpoint.mjs', (route) =>
      route.fulfill({ contentType: 'text/javascript', body: "export const PUBLIC_MULTIPLAYER_URL = 'wss://balap.example.com/';" }),
    );
    await page.route('**/src/main.js', async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, body: (await response.text()).replace('composer.render(dt);', '') });
    });
    await page.goto('http://127.0.0.1:4343/');
    await page.waitForFunction(() => window.__game?.state === 'title');
    await page.keyboard.press('Enter');
    await page.selectOption('#mode', 'Multiplayer');
    await page.click('.race-btn');
    assert.equal(await page.inputValue('#endpoint'), 'wss://balap.example.com/');
    assert.equal(await page.locator('#serverSettings').evaluate((e) => e.open), false);
    await page.locator('#serverSettings summary').click();
    assert(await page.locator('#endpoint').isVisible());
    console.log('PASS public default, saved loopback migration, optional server settings');
  } finally {
    await browser?.close();
    game.kill();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
