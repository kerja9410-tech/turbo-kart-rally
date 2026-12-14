const assert = require('node:assert/strict');
module.exports = async ({ p, run, snap, log, sleep }) => {
  const prefix = process.env.SERIES || 'S';
  log.effects = [];
  if (process.env.RECORD) {
    await run(() => {
      const g = __game,
        stream = g.renderer.domElement.captureStream(30);
      if (g.audio.ctx) {
        const dest = g.audio.ctx.createMediaStreamDestination();
        g.audio.comp.connect(dest);
        stream.addTrack(dest.stream.getAudioTracks()[0]);
      }
      const rec = new MediaRecorder(stream, {
          mimeType: 'video/webm;codecs=vp8,opus',
          videoBitsPerSecond: 4800000,
        }),
        chunks = [];
      window.movie = {
        rec,
        ready: new Promise(
          (resolve) =>
            (rec.onstop = () => {
              window.movie.file = new Blob(chunks, { type: 'video/webm' });
              resolve();
            }),
        ),
      };
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.start(500);
    });
  }

  for (const letter of prefix)
    for (let i = 1; i <= (letter === 'C' ? 5 : 10); i++) {
      const id = letter + String(i).padStart(2, '0');
      if (letter === 'C')
        await run(() => {
          __game.world.player.starTimer = 0;
        });
      const result = await p.evaluate((id) => {
        const g = __game,
          q = g.studio.queue;
        q.reset();
        const k = g.world.player;
        k.starTimer = k.invulnTimer = 0;
        k.item = null;
        if (id === 'S05') k.applyHit('spin');
        return g.studio.fire({
          triggerId: id,
          eventId: crypto.randomUUID(),
          duration: id[0] === 'C' ? 3900 : 1500,
          quantity: 3,
          username: 'Nusantara',
        });
      }, id);
      assert.equal(result, 'queued');
      const phase = letter === 'C' ? { C01: 0.42, C02: 0.21, C03: 0.48, C04: 0.49, C05: 0.49 }[id] : 0.35;
      await p.waitForFunction(
        ([id, phase]) => {
          const q = __game.studio.queue;
          return q.active.some((x) => x.e.id === id && 1 - (x.until - q.now) / x.e.duration >= phase);
        },
        [id, phase],
        { timeout: 8500 },
      );
      const row = await run(() => {
        const g = __game,
          k = g.world.player,
          x = g.studio.queue.active[0];
        return {
          id: x.e.id,
          objects: x.fx.root.children.length,
          subject: x.fx.k.character.name,
          speed: k.speed,
          progress: k.raceProgress,
          boost: k.boostTimer,
          shield: k.guarded,
          star: k.starTimer,
          frozen: x.fx.k.frozen,
          ghost: k.ghost,
          giant: k.giant,
          spin: k.spinTimer,
          lift: k.lift,
          steer: k.input.steer,
          flat: k.flat,
          failed: k.failed,
          storm: g.world.track.atmosphere.storm,
        };
      });
      console.log(id, row.speed, row.progress);
      log.effects.push(row);
      assert(Number.isFinite(row.speed) && Number.isFinite(row.progress) && row.objects > 0);
      await snap(id);
      if (letter === 'C' || id === 'S07' || letter === 'D')
        await p.waitForFunction(() => !__game.studio.queue.active.length);
    }
  await run(() => __game.studio.queue.reset());
  if (process.env.RECORD) {
    const bytes = await run(async () => {
      movie.rec.stop();
      await movie.ready;
      return movie.file.size;
    });
    const fs = require('node:fs'),
      fd = fs.openSync('docs/evidence/gameplay.webm', 'w');
    for (let i = 0; i < bytes; i += 524288) {
      const s = await p.evaluate(async (i) => {
        const u = new Uint8Array(await movie.file.slice(i, i + 524288).arrayBuffer());
        let s = '';
        for (let j = 0; j < u.length; j += 8192) s += String.fromCharCode(...u.slice(j, j + 8192));
        return btoa(s);
      }, i);
      fs.writeSync(fd, Buffer.from(s, 'base64'));
    }
    fs.closeSync(fd);
    console.log('recorded', bytes);
    const size = await run(
      () =>
        new Promise((res, rej) => {
          const v = document.createElement('video');
          v.onloadeddata = () => res([v.videoWidth, v.videoHeight]);
          v.onerror = () => rej(Error('video decode'));
          v.src = URL.createObjectURL(movie.file);
        }),
    );
    log.video = { bytes, size };
  }

  assert.deepEqual(await run(() => __game.errors()), []);
};
