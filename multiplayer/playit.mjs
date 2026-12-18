// UDP tunnel carries the existing multiplayer WebSocket JSON protocol only.
// No access to the game HTTP server, Blessfinity API or other services.
import { WebSocket, WebSocketServer } from 'ws';
import { listenUdp, connectUdp } from './udp-transport.mjs';
import { parseUdpEndpoint } from '../src/multiplayer-endpoint.mjs';

const MESSAGE = 0, CLOSE = 1;
function dataPacket(data) { return Buffer.concat([Buffer.from([MESSAGE]), Buffer.from(data)]); }
function closePacket(code, reason) {
  // 1006 (transport failure) cannot appear in a real WS close frame.
  const safeCode = code === 1000 || (code >= 3000 && code <= 4999) ? code : 1011;
  return Buffer.concat([Buffer.from([CLOSE]), Buffer.from(JSON.stringify([safeCode, String(reason).slice(0, 70)]))]);
}
function bridge(ws, peer, { queue = [] } = {}) {
  let closed = false;
  const closeWs = (code, reason) => {
    if (ws.readyState === WebSocket.CONNECTING) ws.terminate();
    else if (ws.readyState === WebSocket.OPEN) ws.close(code, reason);
  };
  const relay = (data, binary) => {
    if (closed) return;
    if (binary || data.length > 16000) return peer.finish('Pesan multiplayer tidak valid.');
    peer.send(dataPacket(data));
  };
  const deliver = (bytes) => {
    if (closed) return;
    if (bytes[0] === MESSAGE) {
      const data = bytes.subarray(1);
      if (ws.readyState === WebSocket.OPEN) {
        if (ws.bufferedAmount > 65536) return peer.finish('Antrean WebSocket penuh.');
        ws.send(data.toString());
      } else if (ws.readyState === WebSocket.CONNECTING && queue.length < 32) queue.push(data);
      else peer.finish('Server WebSocket tidak tersedia.');
    } else if (bytes[0] === CLOSE) {
      let parsed;
      try { parsed = JSON.parse(bytes.subarray(1).toString()); } catch { return peer.finish('Pesan UDP tidak valid.'); }
      const [code, reason] = Array.isArray(parsed) ? parsed : [];
      if (![1000, 1011].includes(code) && !(Number.isInteger(code) && code >= 3000 && code <= 4999))
        return peer.finish('Pesan UDP tidak valid.');
      closed = true;
      closeWs(code, typeof reason === 'string' ? Buffer.from(reason).subarray(0, 90).toString('utf8') : '');
      peer.end();
    } else peer.finish('Pesan UDP tidak dikenali.');
  };
  peer.on('data', deliver);
  peer.on('end', reason => { closed = true; closeWs(1011, reason || 'Tunnel UDP berhenti.'); });
  ws.on('message', relay);
  ws.on('open', () => { for (const d of queue.splice(0)) if (!closed) ws.send(d.toString()); });
  ws.on('error', () => { if (!closed) peer.finish('WebSocket lokal terputus.'); });
  ws.on('close', (code, reason) => {
    if (!closed) { closed = true; peer.send(closePacket(code, reason)); peer.end(); }
  });
}
export function startPlayitRelay({ port = 7777, host = '127.0.0.1', roomPort = 4179 } = {}) {
  return listenUdp({
    port, host,
    onSession: peer => {
      // Fixed loopback upstream, never an address supplied by a player.
      const ws = new WebSocket('ws://127.0.0.1:' + roomPort, { handshakeTimeout: 5000, maxPayload: 16000 });
      bridge(ws, peer);
    },
  });
}
// Only the local desktop game origin may open this proxy. Each connection owns
// its own ephemeral UDP socket, so simultaneous players do not share a session.
export function attachPlayitClient(http, origin) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1536, perMessageDeflate: false });
  const peers = new Set();
  let stopped = false;
  const upgrade = (req, socket, head) => {
    let target;
    try {
      const url = new URL(req.url, origin);
      if (url.pathname !== '/multiplayer/udp' || req.headers.origin !== origin ||
          req.headers.host !== new URL(origin).host || wss.clients.size >= 8) throw Error();
      target = parseUdpEndpoint(url.searchParams.get('target'));
    } catch { socket.destroy(); return; }
    wss.handleUpgrade(req, socket, head, ws => {
      // The renderer begins sending after local WS open, before UDP handshake
      // completes. Queue only a small bounded set of messages during that time.
      const buffered = [];
      const stash = (data, binary) => {
        if (binary || buffered.length >= 32) ws.close(1011, 'Tunnel UDP belum terhubung.');
        else buffered.push(Buffer.from(data));
      };
      ws.on('message', stash);
      ws.on('error', () => {});
      connectUdp(target).then(peer => {
        ws.off('message', stash);
        if (stopped || ws.readyState !== WebSocket.OPEN) { peer.finish(); return; }
        peers.add(peer);
        peer.once('end', () => peers.delete(peer));
        bridge(ws, peer);
        for (const data of buffered) peer.send(dataPacket(data));
      }).catch(() => {
        if (ws.readyState === WebSocket.OPEN)
          ws.close(4105, 'Tunnel UDP tidak merespons. Periksa Playit dan server.');
      });
    });
  };
  http.on('upgrade', upgrade);
  return () => {
    stopped = true;
    http.off('upgrade', upgrade);
    for (const peer of peers) peer.finish();
    for (const ws of wss.clients) ws.terminate();
    wss.close();
  };
}
