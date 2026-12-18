import { spawn } from 'node:child_process';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';

const server = spawn(process.execPath, ['multiplayer/server.mjs'], {
  env: { ...process.env, PORT: '0', HOST: '127.0.0.1' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
const clients = [];
const until = async (fn) => {
  const end = Date.now() + 8000;
  while (!fn()) {
    if (Date.now() > end) throw Error('Timeout ' + fn);
    await sleep(10);
  }
};
try {
  const port = (await once(server.stdout, 'data'))[0].toString().match(/port: (\d+)/)[1];
  async function connect(code) {
    const ws = new WebSocket('ws://127.0.0.1:' + port);
    clients.push(ws);
    ws.msg = (type, data = {}) => ws.send(JSON.stringify({ type, ...data }));
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      ws[m.type] = m;
    };
    await once(ws, 'open');
    ws.msg(code ? 'join' : 'create', { code, character: 0, kit: 'Rally', course: 'bay', laps: 5 });
    return ws;
  }
  async function rejected(type, data, expectedCode) {
    const ws = new WebSocket('ws://127.0.0.1:' + port);
    clients.push(ws);
    await once(ws, 'open');
    ws.send(JSON.stringify({ type, character: 0, kit: 'Rally', course: 'bay', laps: 5, ...data }));
    const [event] = await once(ws, 'close');
    assert.equal(event.code, expectedCode);
  }
  await rejected('join', { code: '000000' }, 4101);
  await rejected('create', { laps: 11 }, 4104);
  const host = await connect();
  await until(() => host.room);
  const peers = await Promise.all([1, 2, 3].map(() => connect(host.room.code)));
  await until(() => peers.every((p) => p.room?.players.length === 4));
  const extra = await connect(host.room.code);
  await until(() => extra.readyState === 3);
  assert(!extra.room);
  const all = [host, ...peers];
  peers[0].msg('settings', { course: 'bay', laps: 9 });
  host.msg('settings', { course: 'bay', laps: 11 });
  host.msg('start');
  await sleep(100);
  assert(!host.load);
  assert.equal(host.room.laps, 5);
  host.msg('settings', { course: 'bay', laps: 1 });
  await until(() => all.every((p) => p.room.laps === 1));
  all.forEach((p) => p.msg('ready', { ready: true }));
  await until(() => host.room.players.every((p) => p.ready));
  host.msg('start');
  await until(() => all.every((p) => p.load));
  all.forEach((p) => p.msg('loaded'));
  await until(() => all.every((p) => p.go));
  assert(all.every((p) => p.go.start === host.go.start));
  await sleep(host.go.start - Date.now() + 50);
  host.msg('box', { index: 1 });
  await until(() => all.every((p) => p.box?.from === host.welcome.id));
  peers[0].msg('box', { index: 1 });
  await sleep(100);
  assert(all.every((p) => p.box.from === host.welcome.id));
  const drive = async (t) => {
    all.forEach((p, i) => p.msg('drive', { pose: [i, ...Array(15).fill(0)], t }));
    await sleep(80);
  };
  for (const t of [0.01, 0.25, 0.7, 0.99, 0.01]) await drive(t);
  assert(host.frame.rows.every((row) => row.count === 1 && !row.finish));
  host.msg('effect', { triggerId: 'C01', target: host.welcome.id });
  await until(() => peers.every((p) => p.effect?.triggerId === 'C01'));
  await drive(0.5);
  await until(() => host.frame.rows.every((row) => row.gate));
  all.pop().close();
  await until(() => host.left);
  await drive(0.99);
  await drive(0.01);
  await until(() => all.every((p) => p.frame.done));
  for (const p of all) assert.deepEqual(p.frame, host.frame);
  assert.equal(host.frame.rows.filter((r) => r.finish > 0).length, 3);
  assert(host.frame.rows.at(-1).dnf);
  console.log(
    'PASS · missing code, invalid settings, 4 sockets, full room, ready, start, checkpoint, relay, disconnect, shared results',
  );
} finally {
  clients.forEach((ws) => ws.close());
  server.kill();
}
