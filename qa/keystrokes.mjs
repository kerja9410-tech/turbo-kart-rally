import assert from 'node:assert/strict';
import { catalog, Queue } from '../src/catalog.mjs';
import { keyGroups, fromEvent, hotkeys, chord } from '../src/keystrokes.mjs';
const key = (code, props = {}) => ({ code, ...props });
for (const [code, expect] of Object.entries({
  KeyY: 'Y',
  Digit4: '4',
  Numpad4: 'NUM4',
  F10: 'F10',
  ArrowLeft: 'LEFT',
  BracketRight: 'RBRACKET',
  NumpadAdd: 'NUMPLUS',
  Comma: 'COMMA',
  ControlLeft: 'CTRL',
  ShiftRight: 'RSHIFT',
})) {
  assert.equal(fromEvent(key(code)), expect);
  assert.ok(Object.values(keyGroups).flat().includes(expect));
}
assert.equal(chord('F4', ['SHIFT', 'CTRL', 'ALT']), 'CTRL+ALT+SHIFT+F4');
const hits = [];
const bindings = new Map([
  ['A', 'S01'],
  ['CTRL+SHIFT+A', 'C01'],
  ['CTRL', 'D01'],
  ['SHIFT+K', 'S05'],
]);
const h = hotkeys(bindings, (id) => hits.push(id));
assert.ok(h.down(key('KeyA')));
assert.ok(h.down(key('KeyA', { repeat: true })));
h.up(key('KeyA'), true);
assert.equal(h.down(key('KeyA', { altKey: true })), false);
h.down(key('ControlLeft', { ctrlKey: true }));
h.down(key('ShiftLeft', { ctrlKey: true, shiftKey: true }));
h.down(key('KeyA', { ctrlKey: true, shiftKey: true }));
h.up(key('KeyA'), true);
h.up(key('ShiftLeft'), true);
h.up(key('ControlLeft'), true);
h.down(key('ControlLeft', { ctrlKey: true }));
h.up(key('ControlLeft'), true);
h.down(key('ControlLeft', { ctrlKey: true }));
h.up(key('ControlLeft'), false);
assert.deepEqual(hits, ['S01', 'C01', 'D01']);
const ids = [...catalog.keys()];
const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXY'];
assert.equal(ids.length, letters.length);
const queue = new Queue(() => ({}));
const all = hotkeys(new Map(letters.map((letter, i) => [letter, ids[i]])), (triggerId, combo) => {
  assert.equal(queue.push({ triggerId, eventId: 'key-' + combo }), 'queued');
});
for (const letter of letters) {
  const event = key('Key' + letter);
  assert.equal(all.down(event), true);
  all.up(event, true);
}
assert.deepEqual(queue.history.map((x) => x.id).reverse(), ids);
assert.equal(all.down(key('KeyZ')), false);
console.log('PASS · 25 distinct keyboard mappings reached the correct trigger IDs');
console.log('PASS · keystrokes, numpad, chords, modifiers and repeats');
