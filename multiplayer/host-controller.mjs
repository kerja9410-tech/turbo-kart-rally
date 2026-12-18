// One-click host lifecycle. Only the room server is available to LAN clients;
// the game HTTP server and Blessfinity API remain bound to loopback.
import { networkInterfaces } from 'node:os';
import { WebSocket } from 'ws';
import { startMultiplayer, stopMultiplayer, getRoomStatus } from './server.mjs';
import { startPlayitRelay } from './playit.mjs';
import { connectUdp } from './udp-transport.mjs';
import { parseServerAddress } from '../src/multiplayer-endpoint.mjs';

export function getLanAddresses(port = 4179) {
  let interfaces;
  try { interfaces = networkInterfaces(); } catch { return []; }
  return [...new Set(Object.values(interfaces).flat().filter(n =>
    n && n.family === 'IPv4' && !n.internal &&
    /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.|169\.254\.)/.test(n.address)
  ).map(n => 'ws://' + n.address + ':' + port))];
}

export function probeWs(address, timeout = 2500) {
  return new Promise(resolve => {
    let ws, done = false;
    const sent = Date.now();
    const finish = ok => {
      if (done) return;
      done = true; clearTimeout(timer);
      try { ws?.terminate(); } catch {}
      resolve(ok ? { ok: true, latency: Date.now() - sent } : { ok: false });
    };
    const timer = setTimeout(() => finish(false), timeout);
    try {
      ws = new WebSocket(address, { handshakeTimeout: timeout, maxPayload: 2048 });
      ws.on('error', () => finish(false));
      ws.on('close', () => finish(false));
      ws.on('open', () => ws.send(JSON.stringify({type:'ping',sent})));
      ws.on('message', b => {
        try { const m = JSON.parse(b); if (m.type === 'pong' && m.sent === sent) finish(true); } catch {}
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

export function createHostController({ roomPort = 4179, udpPort = 7777 } = {}) {
  let roomServer, relay, external = false, udpReady = false, active = false, pending, warning = '';
  const local = 'ws://127.0.0.1:' + roomPort;
  const status = () => ({
    active, localAddress:local, lanAddresses:roomServer?.listening ? getLanAddresses(roomPort) : [],
    udpReady, external, warning, udpPort, rooms:roomServer?.listening ? getRoomStatus() : null,
  });
  async function run() {
    warning = ''; external = false; udpReady = false; active = false;
    // Windows can permit an overlapping wildcard and loopback socket on
    // the same port. Probe first, BEFORE binding, to avoid a split room DB.
    external = (await probeWs(local)).ok;
    if (!external) {
      try {
        roomServer = await startMultiplayer({port:roomPort, host:'0.0.0.0', localNetworksOnly:true});
      } catch (e) {
        if (e.code !== 'EADDRINUSE' || !(await probeWs(local)).ok) {
          warning = 'Server gagal dimulai. Port 4179 dipakai aplikasi lain.';
          return status();
        }
        external = true;
      }
    }
    active = true;
    // A previously started dedicated relay may already own the UDP port.
    // Use a successful protocol ping rather than depending on bind errors.
    udpReady = (await probeUdp({host:'127.0.0.1',port:udpPort}, 1000)).ok;
    if (!udpReady) {
      try {
        relay = await startPlayitRelay({port:udpPort, host:'127.0.0.1', roomPort});
      } catch (e) {
        if (e.code !== 'EADDRINUSE') warning = 'Port UDP tidak dapat dibuka.';
      }
      udpReady = (await probeUdp({host:'127.0.0.1',port:udpPort}, 1800)).ok;
    }
    if (!udpReady) warning = 'Server room lokal aktif, tetapi UDP Playit belum dapat dihubungi.';
    if (external) warning = (warning ? warning + ' ' : '') +
      'Server lama yang aktif digunakan bersama. Biarkan server lama tetap terbuka.';
    return status();
  }
  return {
    status,
    start() {
      if (pending) return pending;
      if (active) return Promise.resolve(status());
      pending = run().finally(() => { pending = null; });
      return pending;
    },
    close() { relay?.close(); if (roomServer?.listening) stopMultiplayer(); active = false; udpReady = false; },
  };
}
