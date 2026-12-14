const { chromium } = require('playwright'),
  fs = require('node:fs'),
  http = require('node:http'),
  path = require('node:path');
const { execFileSync } = require('node:child_process');
const name = process.argv[2] || 'before';
const root = path.resolve(process.env.GAME_ROOT || '.');
fs.mkdirSync('docs/evidence', { recursive: true });
const server = http.createServer((req, res) => {
  const f = path.resolve(root, '.' + (req.url === '/' ? '/index.html' : req.url.split('?')[0]));
  if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile())
    return res.writeHead(404).end();
  res.setHeader(
    'Content-Type',
    { mjs: 'text/javascript', js: 'text/javascript', html: 'text/html', css: 'text/css' }[f.split('.').pop()] ||
      'application/octet-stream',
  );
  fs.createReadStream(f).pipe(res);
});
const sleep = (t) => new Promise((r) => setTimeout(r, t));
const gpu = () => {
  try {
    return execFileSync(
      'nvidia-smi',
      ['--query-gpu=name,utilization.gpu,memory.used', '--format=csv,noheader'],
      { windowsHide: true },
    )
      .toString()
      .trim();
  } catch {
    return null;
  }
};
(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-gpu', '--disable-background-timer-throttling'],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    const log = { errors: [], samples: [] };
    p.on('console', (m) => {
      if (m.type() === 'error') {
        log.errors.push(m.text());
        console.log(m.text().slice(0, 500));
      }
    });
    p.on('pageerror', (e) => {
      log.errors.push(e.message);
      console.error(e);
    });
    if (name === 'before')
      await p.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', (r) =>
        r.fulfill({
          path: '.work/package/' + r.request().url().split('0.170.0/')[1],
          headers: { 'access-control-allow-origin': '*' },
        }),
      );
    await p.goto('http://127.0.0.1:' + server.address().port + '/');
    if (name === 'effects') await p.evaluate(() => (location.hash = 'long'));
    const state = (s) => p.waitForFunction((s) => window.__game?.state === s, s, { timeout: 50000 });
    const snap = (tag) => p.screenshot({ path: 'docs/evidence/' + name + '-' + tag + '.jpg', quality: 91 });
    const run = (fn) => p.evaluate(fn);
    await state('title');
    await sleep(1000);
    log.device = await run(async () => {
      let gl = __game.renderer.getContext();
      return [
        navigator.userAgent,
        gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
        !!(await navigator.gpu?.requestAdapter()),
      ];
    });
    console.log(log.device);
    await snap('title');
    await p.keyboard.press('Enter');
    await state('select');
    await sleep(450);
    await snap('select');
    if (name === 'race') {
      await p.selectOption('#mode', 'Autopilot');
      await p.selectOption('#kit', 'Sprint');
      await p.click('.opt[data-i="1"] .l');
      await p.click('.race-btn');
    } else
      await run(() => {
        __game.debug.autopilot = true;
        __game.startRace({ laps: location.hash === '#long' ? 5 : 1 });
      });
    await state('intro');
    await run(() => __game.skipIntro());
    await state('racing');
    await sleep(800);
    await snap('race');
    const bench = async (preset) => {
      const stats = await run(
        () =>
          new Promise((resolve) => {
            const t0 = performance.now();
            let last = t0,
              ms = [];
            function tick() {
              const t = performance.now();
              ms.push(t - last);
              last = t;
              if (t - t0 < 5000) return requestAnimationFrame(tick);
              const g = __game;
              resolve({
                fps: Math.round(((1000 * ms.length) / (t - t0)) * 10) / 10,
                frames: ms.length,
                p95ms: Math.round(ms.sort((a, b) => a - b)[Math.floor(ms.length * 0.95)] * 10) / 10,
                heapMB: Math.round(performance.memory.usedJSHeapSize / 1048576),
                ...g.renderer.info.memory,
                speed: g.world.player.speed,
                place: g.world.player.place,
                errors: g.errors(),
              });
            }
            requestAnimationFrame(tick);
          }),
      );
      const row = { preset, ...stats, gpu: gpu() };
      console.log(row);
      log.samples.push(row);
    };
    await bench('default');
    await snap('track');
    await p.keyboard.press('Escape');
    await state('paused');
    await p.keyboard.press('Escape');
    await state('racing');
    if (name !== 'before') await require('./' + name + '.cjs')({ p, run, state, snap, log, bench, sleep });
    fs.writeFileSync('docs/evidence/' + name + '.json', JSON.stringify(log, null, 2));
  } finally {
    await b.close();
  }
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => server.close());
