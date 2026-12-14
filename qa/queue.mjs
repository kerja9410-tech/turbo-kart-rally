import assert from 'node:assert/strict';
import { Queue, catalog, validate } from '../src/catalog.mjs';
assert.equal(catalog.size, 25);
const event = (id, n = 1) => ({ triggerId: id, eventId: id + n });
let starts = [],
  stops = 0;
const q = new Queue(
  (e) => {
    starts.push(e);
    return {
      stop() {
        stops++;
      },
    };
  },
  { S09: { enabled: false } },
);
for (const bad of [
  { duration: 0 },
  { intensity: NaN },
  { quantity: -5 },
  { avatar: 'data:text/html,hi' },
  { target: 'xxx' },
  { username: 123 },
])
  assert.equal(validate({ ...event('S01'), ...bad }), null);
assert.equal(q.push(event('S09')), 'disabled');
assert.equal(q.push(event('S01')), 'queued');
assert.equal(q.push(event('S01')), 'duplicate');
assert.equal(q.push(event('S01', 2)), 'combo');
q.push(event('C01'));
q.push(event('C02'));
q.tick(0.01);
q.tick(0.01);
assert.equal(starts[0].id, 'C01');
assert.equal(starts[1].quantity, 2);
assert.equal(q.pending.length, 1);
q.reset();
assert.equal(stops, 2);
for (let i = 0; i < 300; i++) q.push({ ...event('S02', i), username: 'a' + i });
assert.equal(q.pending.length, 48);
for (let i = 0; i < 900; i++) {
  q.tick(0.1);
  assert(q.active.length <= 6);
}
assert(!q.active.length && !q.pending.length);
assert.equal(starts.length, stops);
console.log('PASS · schema, duplicates, combos, priorities, exclusivity, limits, expiry and cleanup');
