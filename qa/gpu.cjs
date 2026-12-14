const { chromium } = require('playwright');
const fs = require('node:fs');
(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu'] });
  const report = [];
  try {
    for (const forced of [false, true]) {
      const p = await b.newPage({ viewport: { width: 960, height: 540 } }),
        errors = [];
      p.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(0, 360));
      });
      p.on('pageerror', (e) => errors.push(e.message));
      await p.route('http://127.0.0.1:4298/**', (r) => {
        const f = new URL(r.request().url()).pathname.slice(1);
        return r.fulfill({ path: f, contentType: f.endsWith('html') ? 'text/html' : 'text/javascript' });
      });
      await p.goto('http://127.0.0.1:4298/qa/gpu.html' + (forced ? '?gl' : ''));
      await p.waitForFunction(() => !!window.result, null, { timeout: 12000 }).catch(() => {});
      const res = await p.evaluate(() => window.result || null);
      await p.waitForTimeout(800);
      console.log(res, errors);
      report.push({ forced, res, errors });
      await p.screenshot({ path: 'docs/evidence/kart-' + (forced ? 'gl' : 'gpu') + '.jpg', quality: 94 });
      await p.close();
    }
  } finally {
    fs.writeFileSync('docs/evidence/kart-backends.json', JSON.stringify(report, null, 2));
    await b.close();
  }
})();
