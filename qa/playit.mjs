import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createSocket } from 'node:dgram';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { WebSocket } from '../multiplayer/node_modules/ws/wrapper.mjs';
import { startMultiplayer, stopMultiplayer } from '../multiplayer/server.mjs';
import { attachPlayitClient, startPlayitRelay } from '../multiplayer/playit.mjs';
import { listenUdp, connectUdp } from '../multiplayer/udp-transport.mjs';
import { parseUdpEndpoint } from '../src/multiplayer-endpoint.mjs';

const until = async fn => {
  const end = Date.now() + 16000;
  while (!fn()) {
    if (Date.now() > end) throw Error('Timeout: ' + fn);
    await sleep(20);
  }
};
assert.deepEqual(parseUdpEndpoint('udp://abc.playit.gg:12345'), { host: 'abc.playit.gg', port: 12345, address: 'abc.playit.gg:12345' });
assert.deepEqual(parseUdpEndpoint('127.0.0.1:7777'), { host: '127.0.0.1', port: 7777, address: '127.0.0.1:7777' });
for (const s of ['abc.playit.gg', 'ws://abc:7777', 'udp://user@abc:7777', 'abc:0', 'abc:65536', 'udp://abc:7777/path', 'udp://abc:7777?a=1'])
  assert.throws(() => parseUdpEndpoint(s), s);

// Simulate packet loss and reordering on both directions of a UDP tunnel.
// One relay socket per source preserves the remote address/port session key.
async function imperfectRelay(port) {
  const inbound = createSocket('udp4'), routes = new Map();
  const timers = new Set();
  let dropped = 0, packets = 0;
  const schedule = (socket, packet, remote) => {
    packets++;
    if (packets % 11 === 0) { dropped++; return; }
    const transmit = () => { try { socket.send(packet, remote.port, remote.address, () => {}); } catch {} };
    if (packets % 4 === 0) {
      const timer = setTimeout(() => { timers.delete(timer); transmit(); }, 35);
      timers.add(timer);
    } else transmit();
  };
  inbound.on('message', (bytes, r) => {
    const key = r.address + ':' + r.port;
    let route = routes.get(key);
    if (!route) {
      route = createSocket('udp4');
      routes.set(key, route);
      route.on('message', packet => schedule(inbound, packet, r));
      route.on('error', () => {});
    }
    schedule(route, bytes, { address: '127.0.0.1', port });
  });
  inbound.bind(0, '127.0.0.1'); await once(inbound, 'listening');
  return {
    port: inbound.address().port,
    get dropped() { return dropped; },
    close() { timers.forEach(clearTimeout); for (const r of routes.values()) try { r.close(); } catch {} inbound.close(); },
  };
}

let raw, bad, client, udp, loss, stopProxy;
const clients = [];
const http = createServer();
const otherProxies = [];
try {
  // Fragmented >1200-byte payload, ordering, duplicates/ACK loss.
  raw = await listenUdp({ port: 0, onSession: p => p.on('data', b => p.send(b)) });
  bad = await imperfectRelay(raw.address().port);
  client = await connectUdp({ host: '127.0.0.1', port: bad.port });
  const values = Array.from({ length: 24 }, (_, i) => Buffer.from(i + ':' + 'a'.repeat(3000 + i)));
  const got = [];
  client.on('data', b => got.push(b));
  values.forEach(b => assert(client.send(b)));
  await until(() => got.length === values.length);
  assert.deepEqual(got, values);
  assert(bad.dropped > 0);
  client.finish(); client = null; bad.close(); bad = null; raw.close(); raw = null;

  const rooms = await startMultiplayer({ host: '127.0.0.1', port: 0 });
  const roomPort = rooms.address().port;
  udp = await startPlayitRelay({ port: 0, roomPort });
  loss = await imperfectRelay(udp.address().port);
  http.listen(0, '127.0.0.1'); await once(http, 'listening');
  const origin = 'http://127.0.0.1:' + http.address().port;
  stopProxy = attachPlayitClient(http, origin);
  const path = '/multiplayer/udp?target=127.0.0.1:' + loss.port;
  const url = 'ws://' + new URL(origin).host + path;
  // Other web origins must not use a host's UDP proxy.
  const forbidden = new WebSocket(url, { origin: 'https://example.com' });
  forbidden.on('error', () => {});
  await once(forbidden, 'close').catch(() => {});
  assert.equal(forbidden.readyState, WebSocket.CLOSED);
  async function connect(code, isWs = false, endpoint = url, clientOrigin = origin) {
    const ws = new WebSocket(isWs ? 'ws://127.0.0.1:' + roomPort : endpoint, { origin: clientOrigin });
    clients.push(ws);
    ws.msg = (type, data = {}) => ws.send(JSON.stringify({ type, ...data }));
    ws.on('message', bytes => { const m = JSON.parse(bytes.toString()); ws[m.type] = m; });
    await once(ws, 'open');
    ws.msg(code ? 'join' : 'create', { code, character: 0, kit: 'Rally', course: 'bay', laps: 5 });
    return ws;
  }
  const host = await connect(null, true);
  await until(() => host.room);
  const guests = await Promise.all([1, 2, 3].map(() => connect(host.room.code)));
  const group = [host, ...guests];
  await until(() => group.every(p => p.room?.players.length === 4));
  const missing = await connect('000000');
  const [code] = await once(missing, 'close');
  assert.equal(code, 4101);
  const full = await connect(host.room.code);
  assert.equal((await once(full, 'close'))[0], 4102);
  // Additional 12 hosts, three independent rooms on the same server.
  // Each local proxy normally runs on its own PC; the test uses three more
  // local HTTP servers to exercise that topology.
  const additional = [];
  for (let i = 0; i < 3; i++) {
    const http2 = createServer();
    http2.listen(0, '127.0.0.1'); await once(http2, 'listening');
    const origin2 = 'http://127.0.0.1:' + http2.address().port;
    const stop2 = attachPlayitClient(http2, origin2);
    otherProxies.push({ http2, stop2 });
    const endpoint = 'ws://' + new URL(origin2).host + path;
    const h = await connect(null, false, endpoint, origin2);
    await until(() => h.room);
    const group2 = [h, ...await Promise.all([1, 2, 3].map(() => connect(h.room.code, false, endpoint, origin2)))];
    additional.push(group2);
  }
  await until(() => additional.every(g => g.every(p => p.room?.players.length === 4)));
  assert.equal(new Set([host.room.code, ...additional.map(g => g[0].room.code)]).size, 4);
  host.msg('settings', { course: 'bay', laps: 1 });
  await until(() => group.every(p => p.room.laps === 1));
  group.forEach(p => p.msg('ready', { ready: true }));
  await until(() => host.room.players.every(p => p.ready));
  host.msg('start');
  await until(() => group.every(p => p.load));
  group.forEach(p => p.msg('loaded'));
  await until(() => group.every(p => p.go));
  assert(group.every(p => p.go.start === host.go.start));
  await sleep(host.go.start - Date.now() + 150);
  host.msg('box', { index: 1 });
  await until(() => guests.every(p => p.box?.index === 1));
  guests[0].msg('effect', { triggerId: 'C01', target: host.welcome.id });
  await until(() => host.effect?.triggerId === 'C01' && guests[1].effect?.triggerId === 'C01');
  const drive = async t => {
    group.forEach((p, i) => p.msg('drive', { pose: [i, ...Array(15).fill(0)], t }));
    await until(() => host.frame?.rows.every(r => r.t === t));
    await sleep(100);
  };
  for (const t of [0.01, 0.5, 0.99, 0.01]) await drive(t);
  await until(() => group.every(p => p.frame?.done));
  for (const p of group) assert.deepEqual(p.frame, host.frame);
  assert.equal(host.frame.rows.filter(r => r.finish > 0).length, 4);
  assert(loss.dropped > 0);
  console.log('PASS · UDP fragmented ordered messages under loss/reordering; origin denied; mixed WS/UDP; invalid/full room; 16 simultaneous hosts in 4 rooms; shared start, box, gift, finish and results');
} finally {
  for (const ws of clients) ws.terminate();
  stopProxy?.();
  for (const { http2, stop2 } of otherProxies) { stop2(); http2.close(); }
  http.close();
  loss?.close(); udp?.close(); client?.finish(); bad?.close(); raw?.close();
  stopMultiplayer();
}
