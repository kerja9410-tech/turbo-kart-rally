// Ephemeral rooms. This process has no access to the local Blessfinity API.
import { createServer } from 'node:http';
import { randomInt, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { WebSocketServer, WebSocket } from 'ws';
import { courses, validLaps, boxOffsets, boxRespawn } from '../src/courses.mjs';
import { validate } from '../src/catalog.mjs';
import { CHARACTERS, ITEMS } from '../src/config.js';

export function createMultiplayerServer() {
const instanceId = randomUUID();
const rooms = new Map();
const MAX_PLAYERS = 4;
const MAX_ROOMS = 4;
const timers = [];
let privateOnly = false;
function privateSource(address = '') {
  const ip = address.replace(/^::ffff:/, '');
  return ip === '::1' || /^127\./.test(ip) || /^10\./.test(ip) ||
    /^192\.168\./.test(ip) || /^172\.(1[6-9]|2[0-9]|3[01])\./.test(ip) ||
    /^169\.254\./.test(ip);
}
const server = createServer((req, res) => {
  if (req.url === '/health') return res.end('OK');
  res.writeHead(404).end();
});
const sockets = new WebSocketServer({
  server,
  path: '/',
  maxPayload: 1536,
  perMessageDeflate: false,
  verifyClient: ({ origin, req }) => (!privateOnly || privateSource(req.socket.remoteAddress)) &&
    (!origin || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)),
});
// On a bind failure ws re-emits the HTTP server's error. The actual
// startMultiplayer promise handles it; the secondary event must not crash.
sockets.on('error', error => console.warn('Multiplayer socket:', error.code || error.message));
server.maxConnections = 256;

function send(p, data) {
  if (p.ws.readyState !== WebSocket.OPEN) return;
  if (p.ws.bufferedAmount > 65536) return p.ws.terminate();
  p.ws.send(JSON.stringify(data));
}
function broadcast(r, data, except) {
  for (const p of r.players) if (p !== except && !p.left) send(p, data);
}
function lobby(r) {
  broadcast(r, {
    type: 'room',
    code: r.code,
    course: r.course,
    laps: r.laps,
    players: r.players.map(({ id, character, kit, ready, name }) => ({ id, character, kit, ready, name })),
  });
}
function validSettings(m) {
  return validLaps(m.laps) && courses.some((c) => c.id === m.course);
}
function enter(p, m) {
  if (
    !Number.isInteger(m.character) ||
    !CHARACTERS[m.character] ||
    !['Sprint', 'Rally', 'Classic'].includes(m.kit)
  )
    return p.ws.close(4104, 'Pilihan pembalap tidak dikenali. Gunakan versi game terbaru.');
  let r;
  if (m.type === 'create') {
    if (rooms.size >= MAX_ROOMS) return p.ws.close(4106, 'Server sudah memiliki empat ruangan aktif.');
    if (!validSettings(m))
      return p.ws.close(4104, 'Pilihan lintasan atau lap tidak dikenali. Gunakan versi game terbaru.');
    let code;
    do {
      code = String(randomInt(100000, 1000000));
    } while (rooms.has(code));
    r = { code, players: [], phase: 'lobby', course: m.course, laps: m.laps, deadline: Date.now() + 900000 };
    rooms.set(code, r);
  } else if (m.type === 'join') {
    r = rooms.get(m.code);
    if (!r) return p.ws.close(4101, 'Kode ruangan tidak ditemukan. Minta kode baru dari pemilik ruangan.');
    if (r.phase !== 'lobby') return p.ws.close(4103, 'Balapan di ruangan ini sudah dimulai.');
    if (r.players.length >= MAX_PLAYERS) return p.ws.close(4102, 'Ruangan sudah penuh.');
  } else return p.ws.close(1008);
  Object.assign(p, {
    room: r,
    character: m.character,
    name: typeof m.name === 'string' && m.name.trim() ? m.name.trim().slice(0, 24) : CHARACTERS[m.character].name,
    kit: m.kit,
    ready: false,
    t: 0.99,
    count: 0,
    times: [],
  });
  r.players.push(p);
  send(p, { type: 'welcome', id: p.id });
  lobby(r);
}
function setup(r, p, m) {
  if (m.type === 'ready') p.ready = m.ready === true;
  else if (p !== r.players[0]) return;
  else if (m.type === 'settings' && validSettings(m)) {
    r.course = m.course;
    r.laps = m.laps;
    for (const q of r.players) q.ready = false;
  } else if (m.type === 'start' && r.players.length >= 2 && r.players.every((q) => q.ready)) {
    r.phase = 'loading';
    r.deadline = Date.now() + 90000;
    broadcast(r, { type: 'load' });
    return;
  } else return;
  lobby(r);
}

// Only progress through the timing line and mid-course gate advances a lap.
// Coordinates come from clients. This is a casual race, not anti-cheat.
function drive(r, p, m, now) {
  const { pose, t } = m;
  if (
    !Array.isArray(pose) ||
    pose.length !== 16 ||
    !pose.every((n) => Number.isFinite(n) && Math.abs(n) <= 3000) ||
    !Number.isFinite(t) ||
    t < 0 ||
    t >= 1 ||
    now - p.lastDrive < 30
  )
    return;
  p.lastDrive = now;
  p.pose = pose;
  const delta = t - p.t;
  p.t = t;
  if (t > 0.4 && t < 0.62 && p.count > 0) p.gate = true;
  if (delta > 0.8) {
    p.count--;
    p.gate = true;
  } else if (delta < -0.8 && (p.count <= 0 || p.gate)) {
    p.gate = false;
    p.count++;
    const time = (now - r.start) / 1000;
    if (p.count > 1) p.times.push(time - (p.lastLap || 0));
    p.lastLap = time;
    if (p.count > r.laps) {
      p.finish = time;
      r.deadline = Math.min(r.deadline, now + 120000);
    }
  }
  r.dirty = true;
}
function snapshot(r) {
  const rows = r.players.map((p) => ({
    id: p.id,
    pose: p.pose,
    t: p.t,
    count: p.count,
    gate: !!p.gate,
    times: p.times,
    finish: p.finish,
    dnf: !!(p.left || p.dnf) && !p.finish,
  }));
  rows.sort(
    (a, b) =>
      (a.finish ?? Infinity) - (b.finish ?? Infinity) ||
      Number(a.dnf) - Number(b.dnf) ||
      b.count + b.t - (a.count + a.t),
  );
  const done = rows.every((a) => a.finish || a.dnf);
  broadcast(r, { type: 'frame', rows, done });
  r.dirty = false;
  if (done) {
    r.phase = 'done';
    rooms.delete(r.code);
    for (const p of r.players) p.ws.close(1000);
  }
}
function message(p, m) {
  const now = Date.now();
  if (!m || typeof m.type !== 'string') return;
  if (m.type === 'list' && !p.room) return send(p, { type: 'directory', rooms: getRoomStatus().filter(r => r.phase === 'lobby') });
  if (m.type === 'ping' && Number.isFinite(m.sent)) return send(p, { type: 'pong', sent: m.sent, now, instanceId });
  const r = p.room;
  if (!r) return enter(p, m);
  if (r.phase === 'lobby') return setup(r, p, m);
  if (r.phase === 'loading' && m.type === 'loaded') {
    p.loaded = true;
    if (r.players.every((q) => q.loaded)) {
      r.start = now + 4000;
      r.phase = 'race';
      const rows = courses.find((c) => c.id === r.course).itemRows;
      r.boxes = new Array(rows.length * boxOffsets.length).fill(0);
      r.deadline = r.start + 1800000;
      broadcast(r, { type: 'go', start: r.start });
    }
    return;
  }
  if (r.phase !== 'race' || now < r.start || p.finish || p.left) return;
  if (m.type === 'drive') return drive(r, p, m, now);
  if (m.type === 'box' && Number.isInteger(m.index) && m.index >= 0 && m.index < r.boxes.length && now >= r.boxes[m.index]) {
    r.boxes[m.index] = now + boxRespawn * 1000;
    broadcast(r, { type: 'box', index: m.index, from: p.id });
    return;
  }
  if (m.type === 'effect' && p.effects < 6) {
    const event = validate({
      triggerId: m.triggerId,
      eventId: 'relay',
      duration: m.duration,
      quantity: m.quantity,
      intensity: m.intensity,
    });
    const target = r.players.find((q) => q.id === m.target && !q.left && !q.finish);
    if (!event || !target || now < (p.cooldowns.get(event.id) || 0)) return;
    p.effects++;
    p.cooldowns.set(event.id, now + event.cooldown - 100);
    broadcast(
      r,
      {
        type: 'effect',
        from: p.id,
        target: target.id,
        triggerId: event.id,
        duration: event.duration,
        quantity: event.quantity,
        intensity: event.intensity,
      },
      p,
    );
  }
  if (m.type === 'item' && ITEMS.includes(m.item) && now >= p.nextItem) {
    p.nextItem = now + 150;
    broadcast(r, { type: 'item', from: p.id, item: m.item }, p);
  }
}
function closeRoom(r, reason) {
  r.phase = 'done';
  rooms.delete(r.code);
  for (const p of r.players) p.ws.close(4002, reason);
}
let serial = 0;
sockets.on('connection', (ws) => {
  const p = {
    ws,
    id: ++serial,
    rate: 0,
    alive: true,
    joined: Date.now(),
    lastSeen: Date.now(),
    lastDrive: 0,
    nextItem: 0,
    effects: 0,
    cooldowns: new Map(),
  };
  ws.player = p;
  ws.on('error', () => ws.terminate());
  ws.on('pong', () => (p.alive = true));
  ws.on('message', (bytes, binary) => {
    if (binary || ++p.rate > 45) return ws.close(1008);
    p.lastSeen = Date.now();
    let data;
    try {
      data = JSON.parse(bytes.toString());
    } catch {
      return ws.close(1007);
    }
    message(p, data);
  });
  ws.on('close', () => {
    const r = p.room;
    if (!r || r.phase === 'done') return;
    p.left = true;
    if (r.phase === 'loading') return closeRoom(r, 'Pemain terputus saat memuat. Buat ruang baru.');
    if (r.phase === 'lobby') {
      r.players = r.players.filter((q) => !q.left);
      if (!r.players.length) return rooms.delete(r.code);
      for (const q of r.players) q.ready = false;
      lobby(r);
    } else r.dirty = true;
    broadcast(r, { type: 'left', id: p.id });
  });
});
timers.push(setInterval(() => {
  for (const r of rooms.values()) if (r.dirty) snapshot(r);
}, 50).unref());
let seconds = 0;
timers.push(setInterval(() => {
  const now = Date.now();
  seconds++;
  for (const ws of sockets.clients) {
    const p = ws.player;
    p.rate = p.effects = 0;
    if (!p.room && now - p.lastSeen > 15000) ws.close(1008);
    if (seconds % 10 === 0) {
      if (!p.alive) ws.terminate();
      else {
        p.alive = false;
        ws.ping();
      }
    }
  }
  for (const r of rooms.values()) {
    if (r.phase === 'race') {
      for (const p of r.players) {
        if (now >= r.deadline) p.dnf = !p.finish;
        else if (!p.finish && now - (p.lastDrive || r.start) > 30000)
          p.ws.close(4003, 'Tidak ada data balapan.');
      }
      if (now >= r.deadline) {
        // Timed-out drivers still receive the final DNF table.
        snapshot(r);
      }
    } else if (now >= r.deadline) closeRoom(r, 'Waktu tunggu ruangan habis.');
  }
}, 1000).unref());
function getRoomStatus() {
  return [...rooms.values()].map(r => ({
    code: r.code, phase: r.phase, players: r.players.filter(p => !p.left).length,
    capacity: MAX_PLAYERS, laps: r.laps,
  }));
}
function startMultiplayer({ port = Number(process.env.PORT || 4179), host = process.env.HOST || '127.0.0.1', localNetworksOnly = false } = {}) {
  privateOnly = localNetworksOnly;
  return new Promise((resolveStart, reject) => {
    const failed = (error) => reject(error);
    server.once('error', failed);
    server.listen(port, host, () => {
      server.off('error', failed);
      console.log('Blessing Kart multiplayer', server.address());
      resolveStart(server);
    });
  });
}

function stopMultiplayer() {
  for (const timer of timers) clearInterval(timer);
  for (const room of rooms.values()) room.phase = 'done';
  rooms.clear();
  for (const client of sockets.clients) client.terminate();
  sockets.close();
  const closed = new Promise(resolve => server.close(() => resolve()));
  server.closeAllConnections();
  return closed;
}


  return { startMultiplayer, stopMultiplayer, getRoomStatus, instanceId };
}

// Legacy entry points share one instance. Desktop hosts own a separate instance.
let defaultServer;
export function startMultiplayer(options) {
  defaultServer ||= createMultiplayerServer();
  return defaultServer.startMultiplayer(options);
}
export function stopMultiplayer() {
  const closed = defaultServer?.stopMultiplayer();
  defaultServer = null;
  return closed;
}
export function getRoomStatus() { return defaultServer?.getRoomStatus() || []; }

// A hosted server runs this file directly. The Windows game imports it and
// starts its own loopback room server without opening the Blessfinity API.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startMultiplayer().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
