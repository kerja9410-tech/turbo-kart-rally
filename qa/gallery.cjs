const { chromium } = require('playwright');
const { pathToFileURL } = require('url');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 850 } });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await p.goto(pathToFileURL(require('path').resolve('docs/GALERI.html')).href);
    for (const [i, count] of [5, 10, 10].entries()) {
      await p.locator('#tabs button').nth(i).click();
      await p.evaluate(() => Promise.all([...document.images].map((x) => x.decode())));
      assert.equal(await p.locator('#shots img').count(), count);
    }
    await p.locator('#slider').focus();
    await p.keyboard.press('ArrowRight');
    console.log(
      'gallery',
      await p.evaluate(() => ({
        divider: document.querySelector('#divider').style.left,
        video: document.querySelector('video').videoWidth,
      })),
      errors,
    );
    assert.equal(errors.length, 0);
  } finally {
    await b.close();
  }
})();
