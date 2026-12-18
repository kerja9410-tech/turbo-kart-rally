import assert from 'node:assert/strict';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { WebSocket } from '../multiplayer/node_modules/ws/wrapper.mjs';
import { checkServer, createHostController } from '../multiplayer/host-controller.mjs';
import { parseServerAddress } from '../src/multiplayer-endpoint.mjs';

assert.deepEqual(parseServerAddress('ws://192.168.1.5:4179'), {mode:'ws',address:'ws://192.168.1.5:4179/'});
assert.equal(parseServerAddress('192.168.1.5').address, 'ws://192.168.1.5:4179/');
assert.equal(parseServerAddress('room.tun.ply.gg:4179').mode, 'udp');
assert.equal(parseServerAddress('room.tun.ply.gg:3056').address, 'room.tun.ply.gg:3056');
assert.equal(parseServerAddress('udp://127.0.0.1:7777').mode, 'udp');
assert.equal(parseServerAddress('wss://test.example.com/').mode, 'ws');
assert.throws(()=>parseServerAddress(''));
assert.throws(()=>parseServerAddress('https://wrong.example.com'));
assert.throws(()=>parseServerAddress('udp://user:pw@example.com:123'));

async function until(fn) {
  const end=Date.now()+8000;
  while (!fn()) { if (Date.now()>end) throw Error('timeout'); await sleep(20); }
}
if (process.argv[2] === 'reuse') {
  const old = spawn(process.execPath, ['multiplayer/playit-server.mjs'], {stdio:['ignore','pipe','inherit']});
  let output = '';
  old.stdout.on('data', b=>output+=b);
  const controller = createHostController();
  try {
    await until(()=>output.includes('Playit UDP siap'));
    const state=await controller.start();
    assert(state.active && state.udpReady && state.external);
    assert.equal(state.rooms,null);
    controller.close();
    assert((await checkServer('127.0.0.1:7777')).ok, 'must not terminate external server');
    console.log('PASS · previous dedicated server reused without port conflict');
  } finally { controller.close(); if(old.exitCode===null) { old.kill(); await once(old,'exit'); } }
} else {
  const controller=createHostController();
  const clients=[];
  try {
    assert(!controller.status().active);
    const states=await Promise.all([controller.start(),controller.start(),controller.start()]);
    assert(states.every(s=>s.active && s.udpReady && !s.external));
    assert(states[0].localAddress==='ws://127.0.0.1:4179');
    assert((await checkServer('127.0.0.1')).ok);
    assert((await checkServer('127.0.0.1:7777')).ok);
    async function create(code) {
      const ws=new WebSocket(states[0].localAddress);
      clients.push(ws);
      await once(ws,'open');
      ws.send(JSON.stringify({type:code?'join':'create',code,character:0,kit:'Classic',course:'bay',laps:5}));
      const data = await new Promise(resolve=>ws.on('message', b=>{
        const m=JSON.parse(b);if(m.type==='room')resolve(m);
      }));
      return data.code;
    }
    for(let i=0;i<4;i++) {
      const code=await create();
      await Promise.all([create(code),create(code),create(code)]);
    }
    const status=controller.status();
    assert.equal(status.rooms.length,4);
    assert.equal(status.rooms.reduce((n,r)=>n+r.players,0),16);
    assert((await controller.start()).rooms.length===4);
    console.log('PASS · one-click server, local WS/UDP check, four separate rooms and 16 players, idempotent start');
  } finally { clients.forEach(c=>c.terminate()); controller.close(); }
  const c=spawn(process.execPath,[process.argv[1],'reuse'],{stdio:'inherit'});
  assert.equal((await once(c,'exit'))[0],0);
}
