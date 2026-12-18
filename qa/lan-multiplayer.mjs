import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { WebSocket } from '../multiplayer/node_modules/ws/wrapper.mjs';
import { createHostController, probeWs } from '../multiplayer/host-controller.mjs';
import { parseServerAddress } from '../src/multiplayer-endpoint.mjs';

async function until(test, description, timeout = 8000) {
  const deadline = Date.now() + timeout;
  while (!test()) {
    if (Date.now() > deadline) throw Error('Timeout: ' + description);
    await sleep(20);
  }
}
assert.equal(parseServerAddress('192.168.1.100:4180').address, 'ws://192.168.1.100:4180/');
assert.equal(parseServerAddress('192.168.1.100').address, 'ws://192.168.1.100:4179/');
assert.equal(parseServerAddress('room.tun.ply.gg:3056').mode, 'udp');

// Occupy a TCP port to exercise fallback. Reserve a range below 65535.
let occupied, first;
for (let i = 0; i < 10; i++) {
  occupied = createServer(socket => socket.destroy());
  occupied.listen(0, '0.0.0.0'); await once(occupied, 'listening');
  first = occupied.address().port;
  if (first < 65526) break;
  await new Promise(resolve => occupied.close(resolve));
}
const host = createHostController({ roomPort:first });
const clients = [];
try {
  const [state, same] = await Promise.all([host.start(), host.start()]);
  assert(state.active && same.port === state.port && state.port !== first, 'port conflict fallback');
  assert(state.warning.includes(String(first)));
  const endpoint = state.lanAddresses[0] ? 'ws://' + state.lanAddresses[0] : state.localAddress;
  assert((await probeWs(endpoint)).ok, 'wildcard listener must accept the selected LAN address');
  console.log(state.lanAddresses.length ? 'PASS · local IPv4 LAN connection' : 'SKIP · no private LAN adapter; loopback tested');

  async function connect(code, name) {
    const ws = new WebSocket(endpoint);
    clients.push(ws);
    ws.messages = [];
    ws.on('message', data => ws.messages.push(JSON.parse(data.toString())));
    ws.on('error', () => {});
    ws.msg = (type, data = {}) => ws.send(JSON.stringify({ type, ...data }));
    ws.last = type => ws.messages.findLast(m => m.type === type);
    await once(ws, 'open');
    ws.msg(code ? 'join' : 'create', { code, name, character:0, kit:'Classic', course:'bay', laps:1 });
    await until(() => !!ws.last('room'), 'room ' + name);
    return ws;
  }
  const groups = [];
  for (let room = 0; room < 4; room++) {
    const leader = await connect(null, 'R' + room + ' P0');
    const code = leader.last('room').code;
    const guests = await Promise.all([1,2,3].map(i => connect(code, 'R' + room + ' P' + i)));
    groups.push([leader, ...guests]);
  }
  assert.equal(host.status().rooms.length, 4);
  assert.equal(host.status().players, 16);
  const codes = groups.map(g => g[0].last('room').code);
  assert.equal(new Set(codes).size, 4);
  const extra = new WebSocket(endpoint); clients.push(extra);
  await once(extra, 'open');
  extra.send(JSON.stringify({ type:'create', character:0, kit:'Classic', course:'bay', laps:1 }));
  assert.equal((await once(extra, 'close'))[0], 4106);
  const directory = new WebSocket(endpoint); clients.push(directory);
  await once(directory, 'open');
  const listed = once(directory, 'message');
  directory.send(JSON.stringify({ type:'list' }));
  assert.equal(JSON.parse((await listed)[0]).rooms.length, 4);
  directory.close();

  groups.flat().forEach(ws => ws.msg('ready', { ready:true }));
  await until(() => groups.flat().every(ws => ws.last('room').players.length === 4 &&
    ws.last('room').players.every(p => p.ready)), 'ready');
  groups.forEach(g => g[0].msg('start'));
  await until(() => groups.flat().every(ws => ws.last('load')), 'load');
  groups.flat().forEach(ws => ws.msg('loaded'));
  await until(() => groups.flat().every(ws => ws.last('go')), 'go');
  const start = Math.max(...groups.map(g => g[0].last('go').start));
  await sleep(Math.max(0, start - Date.now() + 100));
  const drive = async t => {
    groups.forEach((g, room) => g.forEach((ws, player) => {
      if (ws.readyState === WebSocket.OPEN) ws.msg('drive', { t, pose:[room * 10 + player, ...Array(15).fill(0)] });
    }));
    await sleep(100);
  };
  for (const t of [0.01, 0.5, 0.99]) await drive(t);
  groups.forEach((g, room) => {
    const rows = g[0].last('frame').rows;
    assert(rows.every(row => Math.floor(row.pose[0] / 10) === room), 'room data isolated');
  });
  groups[0][1].terminate();
  await until(() => groups[0][0].last('left'), 'disconnect');
  await drive(0.01);
  await until(() => groups.every(g => g[0].last('frame')?.done), 'results');
  assert(groups[0][0].last('frame').rows.some(row => row.dnf));
  assert(groups.slice(1).every(g => g[0].last('frame').rows.every(row => row.finish)));
  await host.stop();
  assert(!host.status().active);
  const restarted = await host.start();
  assert(restarted.active && restarted.rooms.length === 0);
  console.log('PASS · 16 clients, four simultaneous races, isolation, disconnect, results, stop and restart');
} finally {
  for (const ws of clients) ws.terminate();
  await host.stop();
  await new Promise(resolve => occupied.close(resolve));
}
