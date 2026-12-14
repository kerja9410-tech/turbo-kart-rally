// Use the same scan-code names as Blessfinity's Keystroke action.
const names = {
  Escape: 'ESC',
  ArrowUp: 'UP',
  ArrowDown: 'DOWN',
  ArrowLeft: 'LEFT',
  ArrowRight: 'RIGHT',
  BracketLeft: 'LBRACKET',
  BracketRight: 'RBRACKET',
  NumpadMultiply: 'NUMMULT',
  NumpadDivide: 'NUMDIV',
  NumpadAdd: 'NUMPLUS',
  NumpadSubtract: 'NUMMINUS',
  NumpadDecimal: 'NUMDOT',
  NumpadEnter: 'NUMENTER',
  ControlLeft: 'CTRL',
  ControlRight: 'RCTRL',
  ShiftLeft: 'SHIFT',
  ShiftRight: 'RSHIFT',
  AltLeft: 'ALT',
  AltRight: 'RALT',
  MetaLeft: 'WIN',
  MetaRight: 'WIN',
};
export const modifiers = ['CTRL', 'ALT', 'SHIFT', 'WIN'];
export const modName = (key) =>
  ({ RCTRL: 'CTRL', RSHIFT: 'SHIFT', RALT: 'ALT' })[key] || (modifiers.includes(key) ? key : null);
export const keyGroups = {
  Huruf: [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'],
  Angka: [...'1234567890'],
  Fungsi: Array.from({ length: 24 }, (_, i) => 'F' + (i + 1)),
  Navigasi: 'UP LEFT DOWN RIGHT SPACE TAB ENTER BACKSPACE ESC DELETE INSERT HOME END PAGEUP PAGEDOWN'.split(
    ' ',
  ),
  Numpad:
    'NUM0 NUM1 NUM2 NUM3 NUM4 NUM5 NUM6 NUM7 NUM8 NUM9 NUMPLUS NUMMINUS NUMMULT NUMDIV NUMDOT NUMENTER'.split(
      ' ',
    ),
  Simbol: 'MINUS EQUAL LBRACKET RBRACKET BACKSLASH SEMICOLON QUOTE BACKQUOTE COMMA PERIOD SLASH'.split(' '),
  Lainnya:
    'CTRL RCTRL ALT RALT SHIFT RSHIFT WIN CAPSLOCK SCROLLLOCK NUMLOCK PAUSE PRINTSCREEN CONTEXTMENU'.split(
      ' ',
    ),
};
const supported = new Set(Object.values(keyGroups).flat());
export function keyName(e) {
  const code = e.code || e.key || '';
  if (names[code]) return names[code];
  const key = code
    .replace(/^Key(?=[A-Z]$)|^Digit(?=\d$)/, '')
    .replace(/^Numpad(?=\d$)/, 'Num')
    .toUpperCase();
  return supported.has(key) ? key : '';
}
export function chord(key, mods) {
  return key ? [...modifiers.filter((m) => mods.includes(m) && m !== modName(key)), key].join('+') : '';
}
export function fromEvent(e) {
  return chord(keyName(e), [
    e.ctrlKey && 'CTRL',
    e.altKey && 'ALT',
    e.shiftKey && 'SHIFT',
    e.metaKey && 'WIN',
  ]);
}
export function gameAction(key) {
  if (key.includes('+')) return '';
  return (
    {
      W: 'gas',
      UP: 'gas',
      A: 'belok kiri',
      LEFT: 'belok kiri',
      D: 'belok kanan',
      RIGHT: 'belok kanan',
      S: 'rem',
      DOWN: 'rem',
      SPACE: 'drift',
      RSHIFT: 'drift',
      SHIFT: 'item',
      X: 'item',
      E: 'item',
      C: 'lihat belakang',
      T: 'Trigger Studio',
      B: 'autopilot',
      G: 'grafis',
      L: 'leaderboard',
      M: 'audio',
      P: 'jeda',
      ESC: 'jeda',
    }[key] || ''
  );
}

// A modifier used as a shortcut by itself fires on release, never in the middle of a chord.
export function hotkeys(bindings, activate) {
  let tap = null;
  const consumed = new Set();
  return {
    reset() {
      tap = null;
      consumed.clear();
    },
    cancelTap() {
      tap = null;
    },
    down(e) {
      const key = keyName(e);
      if (e.repeat) return consumed.has(e.code);
      tap = null;
      const combo = fromEvent(e),
        id = bindings.get(combo),
        mod = modName(key);
      const prefix = mod && [...bindings.keys()].some((s) => s.split('+').slice(0, -1).includes(mod));
      if (!id && !prefix) return false;
      consumed.add(e.code);
      if (id && mod) tap = { code: e.code, id, combo };
      else if (id) activate(id, combo);
      return true;
    },
    up(e, active) {
      consumed.delete(e.code);
      if (tap?.code !== e.code) return;
      const { id, combo } = tap;
      tap = null;
      if (active && bindings.get(combo) === id) activate(id, combo);
    },
  };
}
