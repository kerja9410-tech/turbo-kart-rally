// One-click host lifecycle. Only the room server is available to LAN clients;
// the game HTTP server and Blessfinity API remain bound to loopback.
import { networkInterfaces } from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { WebSocket } from 'ws';
import { createMultiplayerServer } from './server.mjs';
import { startPlayitRelay } from './playit.mjs';
import { connectUdp } from './udp-transport.mjs';
import { parseServerAddress } from '../src/multiplayer-endpoint.mjs';

async function physicalAdapterNames() {
  if (process.platform !== 'win32') return null;
  try {
    const { stdout } = await promisify(execFile)('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      'ConvertTo-Json -Compress -InputObject @(Get-NetAdapter -Physical -ErrorAction Stop | Where-Object Status -eq Up | Select-Object -ExpandProperty Name)'],
    { windowsHide:true, timeout:8000 });
    const names = JSON.parse(stdout.trim());
    return Array.isArray(names) ? names : [names];
  } catch { return null; }
}

export function getLanAddresses(port = 4179, physicalNames = null) {
  let interfaces;
  try { interfaces = networkInterfaces(); } catch { return []; }
  const virtual = /virtual|vpn|loopback|hyper-v|vethernet|wsl|docker|vbox|vmware|tailscale|zerotier|wireguard|tunnel|tap|tun\d/i;
  return [...new Set(Object.entries(interfaces).filter(([name]) => !virtual.test(name) &&
    (!physicalNames || physicalNames.some(n => n.toLowerCase() === name.toLowerCase())))
    .flatMap(([, entries]) => entries).filter(n => n && n.family === 'IPv4' && !n.internal &&
      /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(n.address))
    .map(n => n.address + ':' + port))];
}

export function probeWs(address, timeout = 2500) {
  return new Promise(resolve => {
    let ws, done = false;
    const sent = Date.now();
    const finish = (ok, instanceId) => {
      if (done) return;
      done = true; clearTimeout(timer);
      try { ws?.terminate(); } catch {}
      resolve(ok ? { ok: true, latency: Date.now() - sent, instanceId } : { ok: false });
    };
    const timer = setTimeout(() => finish(false), timeout);
    try {
      ws = new WebSocket(address, { handshakeTimeout: timeout, maxPayload: 2048 });
      ws.on('error', () => finish(false));
      ws.on('close', () => finish(false));
      ws.on('open', () => ws.send(JSON.stringify({type:'ping',sent})));
      ws.on('message', b => {
        try { const m = JSON.parse(b); if (m.type === 'pong' && m.sent === sent) finish(true, m.instanceId); } catch {}
      });
    } catch { finish(false); }
  });
}

export async function probeUdp(target, timeout = 2500) {
  let peer;
  const start = Date.now();
  try {
    peer = await connectUdp({ host:target.host, port:target.port, handshakeTimeout:timeout });
    return await new Promise(resolve => {
      let done = false;
      const sent = Date.now();
      const finish = ok => {
        if (done) return;
        done = true; clearTimeout(timer); peer.finish();
        resolve(ok ? { ok:true, latency:Date.now()-start } : {ok:false});
      };
      const timer = setTimeout(() => finish(false), timeout);
      peer.on('end', () => finish(false));
      peer.on('data', bytes => {
        try {
          if (bytes[0] !== 0) return;
          const m = JSON.parse(bytes.subarray(1));
          if (m.type === 'pong' && m.sent === sent) finish(true);
        } catch {}
      });
      peer.send(Buffer.concat([Buffer.from([0]),Buffer.from(JSON.stringify({type:'ping',sent}))]));
    });
  } catch { peer?.finish(); return {ok:false}; }
}

export async function checkServer(value) {
  try {
    const target = parseServerAddress(value);
    return target.mode === 'ws' ? await probeWs(target.address, 6000) : await probeUdp(target, 8000);
  } catch { return {ok:false, invalid:true}; }
}

export function createHostController({ roomPort = 4179 } = {}) {
  let service, listener, relay, port, pending, stopping, physicalNames, warning = '';
  const status = () => {
    const active = !!listener?.listening;
    const rooms = active ? service.getRoomStatus() : [];
    return { active, port: active ? port : null, localAddress: active ? 'ws://127.0.0.1:' + port : '',
      lanAddresses: active ? getLanAddresses(port, physicalNames) : [], rooms, warning, legacyReady: !!relay,
      players: rooms.reduce((sum, room) => sum + room.players, 0) };
  };
  async function run() {
    if (stopping) await stopping;
    warning = '';
    physicalNames = await physicalAdapterNames();
    service = createMultiplayerServer();
    for (let candidate = roomPort; candidate <= Math.min(65535, roomPort + 9); candidate++) {
      try {
        // Windows can allow overlapping wildcard and loopback listeners.
        if (candidate && (await probeWs('ws://127.0.0.1:' + candidate, 700)).ok) continue;
        listener = await service.startMultiplayer({ port: candidate, host:'0.0.0.0', localNetworksOnly:true });
        port = listener.address().port;
        const probe = await probeWs('ws://127.0.0.1:' + port);
        if (!probe.ok || probe.instanceId !== service.instanceId) {
          await service.stopMultiplayer();
          listener = null;
          warning = 'Server tidak merespons setelah dimulai. Coba lagi.';
          return status();
        }
        if (candidate !== roomPort) warning = 'Port ' + roomPort + ' sedang dipakai. Server memakai port ' + port + '.';
        return status();
      } catch (error) {
        if (error.code === 'EADDRINUSE') continue;
        warning = 'Server gagal dimulai. Periksa izin jaringan lalu coba lagi.';
        break;
      }
    }
    await service.stopMultiplayer();
    warning ||= 'Port LAN sedang dipakai. Tutup aplikasi yang memakai port tersebut lalu coba lagi.';
    return status();
  }
  async function stop() {
    if (pending) await pending;
    if (stopping) return stopping;
    if (!listener) return status();
    const current = service;
    listener = null;
    relay?.close(); relay = null;
    stopping = Promise.resolve(current.stopMultiplayer()).finally(() => { stopping = null; });
    await stopping;
    warning = '';
    return status();
  }
  return {
    status,
    async enableLegacy() {
      if (!listener?.listening || relay) return status();
      try {
        const next = await startPlayitRelay({ port:7777, host:'127.0.0.1', roomPort:port });
        if (!listener?.listening) next.close(); else relay = next;
      } catch { warning = 'UDP lama tidak dapat dibuka. LAN tetap tersedia.'; }
      return status();
    },
    start() {
      if (pending) return pending;
      if (listener?.listening && !stopping) return Promise.resolve(status());
      pending = run().finally(() => { pending = null; });
      return pending;
    },
    stop, close: stop,
  };
}
