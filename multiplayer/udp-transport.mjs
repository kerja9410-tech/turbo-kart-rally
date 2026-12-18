// BKR UDP v1: ordered, bounded, acknowledged JSON/close messages over UDP.
// 1200-byte datagrams avoid IP fragmentation on ordinary Internet paths.
// This is a casual-game transport, not encryption or player authentication.
import { randomBytes, createHmac, timingSafeEqual } from 'node:crypto';
import { createSocket } from 'node:dgram';
import { EventEmitter, once } from 'node:events';

const MAGIC = Buffer.from('BKR1');
const HEADER = 27, CHUNK = 1100, WINDOW = 64, MAX_PARTS = 16;
const HELLO = 1, CHALLENGE = 2, CONNECT = 3, ACCEPT = 4, DATA = 5, ACK = 6;
const RETRY = 200, TIMEOUT = 12000, IDLE = 20000;
const blank = Buffer.alloc(16);
const keyFor = (id, r) => id.toString('hex') + '@' + r.address + ':' + r.port;
function packet(id, kind, seq = 0, part = 0, count = 0, body = Buffer.alloc(0)) {
  const b = Buffer.allocUnsafe(HEADER + body.length);
  MAGIC.copy(b); id.copy(b, 4); b[20] = kind;
  b.writeUInt32BE(seq, 21); b[25] = part; b[26] = count; body.copy(b, HEADER);
  return b;
}
function parse(b) {
  if (b.length < HEADER || b.length > HEADER + CHUNK || !b.subarray(0, 4).equals(MAGIC)) return null;
  return { id: b.subarray(4,20), kind: b[20], seq: b.readUInt32BE(21), part: b[25], count: b[26], body: b.subarray(HEADER) };
}
class Session extends EventEmitter {
  constructor(id, transmit, destroy) {
    super();
    this.id = id; this.transmit = transmit; this.destroy = destroy;
    this.pending = new Map(); this.receiving = new Map();
    this.next = this.expected = 1; this.last = Date.now(); this.dead = false;
    this.timer = setInterval(() => this.tick(), 50);
  }
  raw(kind, seq, part, count, data) {
    if (!this.dead) this.transmit(packet(this.id, kind, seq, part, count, data));
  }
  send(data) {
    if (this.dead || this.ending) return false;
    const bytes = Buffer.from(data);
    const count = Math.max(1, Math.ceil(bytes.length / CHUNK));
    if (count > MAX_PARTS || this.pending.size >= WINDOW || this.next >= 0xffffffff ||
      (this.pending.size && this.next - this.pending.keys().next().value >= WINDOW)) {
      this.finish('Antrean UDP penuh atau pesan terlalu besar.');
      return false;
    }
    const seq = this.next++;
    const entry = { born: Date.now(), sent: 0, chunks: Array.from({length: count}, (_, i) => bytes.subarray(i * CHUNK, (i + 1) * CHUNK)) };
    this.pending.set(seq, entry);
    this.write(seq, entry);
    return true;
  }
  write(seq, entry) {
    entry.sent = Date.now();
    entry.chunks.forEach((body, i) => this.raw(DATA, seq, i, entry.chunks.length, body));
  }
  receive(p) {
    if (this.dead) return;
    if (p.kind === ACK && p.body.length === 0) {
      if (this.pending.delete(p.seq)) this.last = Date.now();
      return;
    }
    if (p.kind !== DATA || p.count < 1 || p.count > MAX_PARTS || p.part >= p.count ||
      (p.part < p.count - 1 && p.body.length !== CHUNK)) return;
    if (p.seq < this.expected) {
      this.last = Date.now(); this.raw(ACK, p.seq); return;
    }
    if (p.seq >= this.expected + WINDOW) return;
    this.last = Date.now();
    let entry = this.receiving.get(p.seq);
    if (!entry) {
      entry = { chunks: Array(p.count).fill(null), left: p.count, done: false };
      this.receiving.set(p.seq, entry);
    }
    if (entry.chunks.length !== p.count) return;
    if (entry.chunks[p.part] === null) {
      entry.chunks[p.part] = Buffer.from(p.body);
      entry.left--;
    }
    if (entry.left === 0) {
      entry.done = true;
      this.raw(ACK, p.seq);
    }
    while (this.receiving.get(this.expected)?.done && !this.dead) {
      const e = this.receiving.get(this.expected);
      this.receiving.delete(this.expected++);
      this.emit('data', Buffer.concat(e.chunks));
    }
  }
  tick() {
    const now = Date.now();
    if (now - this.last > IDLE || (this.closeAt && now >= this.closeAt))
      return this.finish('Koneksi UDP terputus.');
    for (const [seq, e] of this.pending) {
      if (now - e.born > TIMEOUT) return this.finish('Server UDP tidak merespons.');
      if (now - e.sent >= RETRY) this.write(seq, e);
    }
  }
  // Let a final close or result message be acknowledged before teardown.
  end() {
    if (this.dead) return;
    this.ending = true; this.closeAt = Date.now() + TIMEOUT;
    // linger even after receiving a remote close, so a lost final ACK can be resent.
  }
  finish(reason = '') {
    if (this.dead) return;
    this.dead = true; clearInterval(this.timer);
    this.pending.clear(); this.receiving.clear();
    this.destroy(); this.emit('end', reason);
  }
}
export async function listenUdp({ host = '127.0.0.1', port = 7777, onSession, limit = 128 } = {}) {
  const socket = createSocket('udp4');
  const sessions = new Map(), secret = randomBytes(32);
  const cookie = (id, r, bucket) => createHmac('sha256', secret).update(keyFor(id, r) + ':' + bucket).digest().subarray(0, 16);
  const send = (bytes, r) => { try { socket.send(bytes, r.port, r.address, () => {}); } catch {} };
  const close = () => {
    for (const { peer } of sessions.values()) peer.finish();
    try { socket.close(); } catch {}
  };
  socket.on('message', (bytes, r) => {
    const p = parse(bytes); if (!p) return;
    const key = keyFor(p.id, r), existing = sessions.get(key);
    if (existing) {
      const now = Date.now();
      if (now - existing.since > 1000) { existing.since = now; existing.rate = 0; }
      if (++existing.rate > 500) return;
      if (p.kind === CONNECT && p.body.length === 16) {
        send(packet(p.id, ACCEPT), r);
      } else existing.peer.receive(p);
      return;
    }
    // Stateless return-routability challenge. No session or upstream socket
    // allocated for an unverified sender; challenge no larger than HELLO.
    const bucket = Math.floor(Date.now() / 30000);
    if (p.kind === HELLO && p.body.length === 16) {
      send(packet(p.id, CHALLENGE, 0, 0, 0, cookie(p.id, r, bucket)), r);
      return;
    }
    if (p.kind !== CONNECT || p.body.length !== 16 || sessions.size >= limit) return;
    if (![bucket, bucket - 1].some(b => timingSafeEqual(p.body, cookie(p.id, r, b)))) return;
    const id = Buffer.from(p.id);
    const peer = new Session(id, b => send(b, r), () => sessions.delete(key));
    sessions.set(key, { peer, since: Date.now(), rate: 0 });
    try { onSession(peer); } catch { peer.finish(); return; }
    if (!peer.dead) send(packet(id, ACCEPT), r);
  });
  try {
    socket.bind(port, host);
    await once(socket, 'listening');
  } catch (e) { close(); throw e; }
  socket.on('error', close);
  return { address: () => socket.address(), close, get size() { return sessions.size; } };
}
export async function connectUdp({ host, port, handshakeTimeout = 8000 }) {
  const socket = createSocket('udp4'), id = randomBytes(16);
  let peer, timer;
  const dispose = () => { clearInterval(timer); try { socket.close(); } catch {} };
  try {
    socket.connect(port, host);
    await once(socket, 'connect');
    const send = b => { try { socket.send(b, () => {}); } catch {} };
    await new Promise((resolve, reject) => {
      let challenge = null, start = Date.now();
      const hello = () => {
        if (Date.now() - start > handshakeTimeout) return reject(Error('Tunnel UDP tidak merespons.'));
        send(packet(id, challenge ? CONNECT : HELLO, 0, 0, 0, challenge || blank));
      };
      socket.on('message', bytes => {
        const p = parse(bytes);
        if (!p || !p.id.equals(id)) return;
        if (peer) return peer.receive(p);
        if (p.kind === CHALLENGE && p.body.length === 16) {
          challenge = Buffer.from(p.body); hello();
        } else if (p.kind === ACCEPT && challenge) {
          clearInterval(timer);
          peer = new Session(id, send, dispose);
          resolve();
        }
      });
      socket.on('error', e => peer ? peer.finish('Koneksi UDP gagal.') : reject(e));
      timer = setInterval(hello, 350); hello();
    });
    return peer;
  } catch (error) {
    dispose(); throw error;
  }
}
