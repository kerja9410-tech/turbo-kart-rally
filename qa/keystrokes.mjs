import assert from 'node:assert/strict';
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
console.log('PASS · keystrokes, numpad, chords, modifiers and repeats');
