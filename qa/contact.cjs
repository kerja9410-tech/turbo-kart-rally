// Controlled arena probes for collisions that the AI can dodge in a live race.
const { chromium } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu'] });
  const errors = [];
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await p.goto('http://127.0.0.1:4177/');
    await p.waitForFunction(() => window.__game?.state === 'title');
    await p.keyboard.press('Enter');
    await p.selectOption('#mode', 'Manual');
    await p.click('.race-btn');
    await p.waitForFunction(() => __game.state === 'intro');
    await p.keyboard.press('Enter');
    await p.waitForFunction(() => __game.state === 'racing');
    const result = await p.evaluate(() => {
      const g = __game,
        w = g.world,
        k = w.player,
        q = w.queue;
      const out = {};
      const dt = 1 / 60;
      function clean() {
        q.reset();
        k.reset(w.track.getPointAt(0.12), 0);
        k.controlsLocked = false;
        k.input.steer = 0.42;
        k.lateral = 0;
        for (const r of w.karts) {
          r.starTimer = r.invulnTimer = r.spinTimer = 0;
        }
      }
      function start(id) {
        clean();
        q.push({ triggerId: id, eventId: crypto.randomUUID(), duration: 3000 });
        q.tick(dt);
        return q.active[0].fx;
      }
      for (const id of ['D01', 'D02', 'D07', 'D08', 'D09', 'C01', 'C02', 'C05']) {
        const fx = start(id);
        let impact = false;
        for (let i = 0; i < 179; i++) {
          if (['D01', 'D02', 'D08'].includes(id)) {
            k.position.copy(fx.root.children[0].position);
            k.position.y = w.track.getSurfaceInfo(k.position).height;
          }
          q.tick(dt);
          if (k.spinTimer > 0) {
            impact = true;
            break;
          }
        }
        out[id] = impact;
      }
      start('D04');
      out.D04 = k.input.steer === -0.42;
      start('D03');
      out.D03 = k.model.parts.wheels[0].scale.y < 0.6;
      start('D05');
      out.D05 = !!k.failed;
      start('D06');
      out.D06 = !!k.frozen;
      for (const id of ['D10', 'S08']) {
        start(id);
        const prev = k.trackT;
        for (let i = 0; i < 60; i++) q.tick(dt);
        out[id] = id === 'S08' ? k.trackT > prev : k.trackT < prev;
      }
      const target = start('S07').k;
      for (let i = 0; i < 155; i++) q.tick(dt);
      out.S07 = target.spinTimer > 0;
      start('C03');
      for (let i = 0; i < 45; i++) q.tick(dt);
      out.C03 = k.velocity.length() > 0;
      start('C04');
      for (let i = 0; i < 90; i++) q.tick(dt);
      out.C04 = k.lift > 1;
      clean();
      out.cleaned =
        !k.flat && !k.failed && !k.frozen && !k.lift && !q.active.length && !w.track.atmosphere.storm;
      return out;
    });
    console.log(result, errors);
    fs.writeFileSync('docs/evidence/contact.json', JSON.stringify({ result, errors }, null, 2));
    assert(Object.values(result).every(Boolean) && !errors.length);
  } finally {
    await b.close();
  }
})();
