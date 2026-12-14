const { chromium } = require('playwright');
const fs = require('node:fs'),
  assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const token = randomUUID(),
  url = 'http://127.0.0.1:4299/';
process.env.BLESSFINITY_TOKEN = token;
process.env.PORT = 4299;
const log = { errors: [], posts: [], memory: [] };
const sleep = (t) => new Promise((r) => setTimeout(r, t));
async function event(id, code, options = {}, key = token) {
  const body = {
    eventId: randomUUID(),
    triggerId: id,
    username: 'Indah',
    giftName: 'Rose',
    giftId: null,
    quantity: 5,
    duration: 2600,
    intensity: 1,
    ...options,
  };
  const r = await fetch(url + 'api/events', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const row = { id, status: r.status, response: await r.json() };
  log.posts.push(row);
  console.log(row);
  assert.equal(r.status, code);
  return body;
}
let srv;
(async () => {
  srv = (await import(process.env.BUILD ? '../dist/Blessing-Kart/server.mjs' : '../server.mjs')).server;
  await event('S01', 401, {}, 'bad');
  await event('D01', 503);
  await event('S88', 422);
  await event('S01', 422, { quantity: 0 });
  const b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-gpu', '--enable-precise-memory-info'],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    const session = await p.context().newCDPSession(p);
    await session.send('Performance.enable');
    p.on('console', (m) => {
      if (m.type() === 'error') {
        console.log(m.text());
        log.errors.push(m.text());
      }
    });
    p.on('pageerror', (e) => {
      console.error(e);
      log.errors.push(e.message);
    });
    const run = (f) => p.evaluate(f),
      snap = (s) => p.screenshot({ path: 'docs/evidence/live-' + s + '.jpg', quality: 93 });
    const state = (s) => p.waitForFunction((s) => window.__game?.state === s, s);
    await p.goto(url);
    await state('title');
    await sleep(1800);
    await snap('title');
    await p.keyboard.press('Enter');
    await state('select');
    await p.selectOption('#mode', 'TikTok Interactive');
    await p.selectOption('#kit', 'Rally');
    await sleep(400);
    await snap('select');
    await p.click('.race-btn');
    await state('intro');
    await run(() => __game.skipIntro());
    await state('racing');
    assert.equal(await run(() => __game.bridge.active), true);
    await sleep(1100);
    await snap('start');
    const data = await event('S01', 202);
    await event('S01', 409, data);
    await p.waitForFunction(() => __game.teams.totals.Support === 5);
    await p.keyboard.press('KeyT');
    await p.click('#connect summary');
    await snap('dashboard');
    await p.keyboard.press('KeyT');
    await p.keyboard.press('Escape');
    await state('paused');
    await event('D01', 409);
    await p.keyboard.press('Escape');
    const metrics = async () =>
      Object.fromEntries((await session.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
    const begin = await metrics();
    await p.keyboard.press('KeyT');
    await p.click('#stress');
    await p.keyboard.press('KeyT');
    await sleep(900);
    await snap('stress');
    log.stress = await run(() => {
      const q = __game.studio.queue;
      return { active: q.active.length, pending: q.pending.length, events: __game.teams.events };
    });
    await sleep(5100);
    const end = await metrics();
    log.mainThreadBusyPct = Math.round(
      (100 * (end.TaskDuration - begin.TaskDuration)) / (end.Timestamp - begin.Timestamp),
    );
    await p.keyboard.press('KeyT');
    await p.click('#clear');
    await p.keyboard.press('KeyT');
    assert.equal(await run(() => __game.studio.queue.active.length + __game.studio.queue.pending.length), 0);
    await sleep(650);
    await snap('track');
    console.log(log.stress, log.mainThreadBusyPct);
    for (let i = 0; i < 4; i++) {
      await p.keyboard.press('Escape');
      await state('paused');
      await p.click('[data-a=restart]');
      await state('intro');
      await run(() => __game.skipIntro());
      await state('racing');
      await sleep(500);
      await session.send('HeapProfiler.collectGarbage');
      const m = await metrics(),
        memory = await run(() => {
          const g = __game;
          return {
            listeners: [...g.bus.handlers.values()].reduce((n, x) => n + x.size, 0),
            ...g.renderer.info.memory,
            errors: g.errors(),
            clean: g.teams.events === 0,
          };
        });
      memory.heapMB = Math.round(m.JSHeapUsedSize / 104857.6) / 10;
      memory.nodes = m.Nodes;
      log.memory.push(memory);
      console.log(memory);
    }
    assert(log.memory.every((x) => x.clean && x.listeners === log.memory[0].listeners));
    assert(!log.errors.length);
  } finally {
    fs.writeFileSync('docs/evidence/live.json', JSON.stringify(log, null, 2));
    await b.close();
  }
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => srv?.close());
