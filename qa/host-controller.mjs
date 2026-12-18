import assert from 'node:assert/strict';
import { checkServer, createHostController } from '../multiplayer/host-controller.mjs';
import { parseServerAddress } from '../src/multiplayer-endpoint.mjs';

assert.equal(parseServerAddress('192.168.1.5').address, 'ws://192.168.1.5:4179/');
assert.equal(parseServerAddress('192.168.1.5:4180').mode, 'ws');
assert.equal(parseServerAddress('room.tun.ply.gg:4179').mode, 'udp');
assert.equal(parseServerAddress('udp://127.0.0.1:7777').mode, 'udp');
assert.equal(parseServerAddress('wss://test.example.com/').mode, 'ws');
assert.throws(() => parseServerAddress(''));
assert.throws(() => parseServerAddress('https://wrong.example.com'));
assert.throws(() => parseServerAddress('udp://user:pw@example.com:123'));
const host = createHostController({ roomPort:0 });
try {
  assert(!host.status().active);
  const states = await Promise.all([host.start(), host.start(), host.start()]);
  assert(states.every(s => s.active && s.port === states[0].port));
  assert((await checkServer(states[0].localAddress)).ok);
  assert(!states[0].legacyReady, 'LAN must work without the UDP relay');
  const legacy = await host.enableLegacy();
  if (legacy.legacyReady) assert((await checkServer('udp://127.0.0.1:7777')).ok);
  await host.stop();
  assert(!host.status().active);
  const again = await host.start();
  assert(again.active && (await checkServer(again.localAddress)).ok);
  console.log('PASS · address parsing, one-click start, idempotence, optional legacy relay and restart');
} finally { await host.stop(); }
