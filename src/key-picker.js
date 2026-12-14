import { catalog } from './catalog.mjs';
import { chord, fromEvent, gameAction, hotkeys, keyGroups, keyName, modifiers } from './keystrokes.mjs';

export function KeyPicker(pane, prefs, save, racing, fire) {
  const bindings = new Map();
  const enabled = new Map();
  const dialog = document.createElement('dialog');
  dialog.id = 'keyPicker';
  dialog.setAttribute('aria-labelledby', 'keyTitle');
  dialog.innerHTML = `
  <small>TRIGGER STUDIO &nbsp; / &nbsp; KEYSTROKE</small>
  <h2 id="keyTitle"></h2>
  <p>Tekan tombol atau kombinasi di keyboard, atau pilih dari daftar.</p>
  <output aria-live="polite" tabindex="-1" autofocus></output>
  <div class="key-options"></div>
  <select aria-label="Tombol utama"><option value="">Pilih tombol…</option></select>
  <p class="key-hint" role="status"></p>
  <footer><button id="unbind">Hapus</button><button id="cancelKey">Batal</button><button id="saveKey">Simpan</button></footer>`;
  document.body.append(dialog);
  const $ = (s) => dialog.querySelector(s),
    select = $('select'),
    submit = $('#saveKey');
  for (const [name, keys] of Object.entries(keyGroups)) {
    const group = document.createElement('optgroup');
    group.label = name;
    for (const key of keys) group.append(new Option(key, key));
    select.append(group);
  }
  let current = '',
    candidate = '',
    previous = '';
  const mods = modifiers.map((key) => {
    const button = document.createElement('button');
    button.textContent = key;
    button.onclick = () => {
      button.setAttribute('aria-pressed', button.getAttribute('aria-pressed') !== 'true');
      preview();
    };
    $('.key-options').append(button);
    return button;
  });
  function preview() {
    candidate = chord(
      select.value,
      mods.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent),
    );
    $('output').textContent = candidate || 'Menunggu tombol…';
    const owner = bindings.get(candidate);
    previous = owner && owner !== current ? owner : '';
    const action = gameAction(candidate);
    const hints = [];
    if (previous)
      hints.push(
        'Sudah dipakai ' +
          previous +
          ' · ' +
          catalog.get(previous).name +
          '. Pindahkan untuk melepasnya dari trigger itu.',
      );
    if (action) hints.push('Menggantikan kontrol ' + action + ' saat balapan.');
    if (candidate.includes('SHIFT+')) hints.push('Gunakan E atau X untuk item dan Spasi untuk drift.');
    if (!hints.length) hints.push('Gunakan kombinasi yang sama di Keystroke Blessfinity.');
    $('.key-hint').textContent = hints.join(' ');
    submit.disabled = !candidate;
    submit.textContent = previous ? 'Pindahkan' : 'Simpan';
  }
  function set(combo) {
    const parts = combo.split('+');
    select.value = parts.pop();
    mods.forEach((b) => b.setAttribute('aria-pressed', parts.includes(b.textContent)));
    preview();
  }
  const keyboard = hotkeys(enabled, (id, combo) => {
    const status = fire({ triggerId: id, eventId: crypto.randomUUID(), username: 'Keystroke' });
    pane.querySelector('#notice').textContent = combo + ' → ' + id + ' · ' + status;
  });
  function refresh() {
    bindings.clear();
    enabled.clear();
    keyboard.reset();
    for (const id of catalog.keys()) {
      const cfg = prefs[id];
      if (cfg?.key) bindings.set(cfg.key, id);
      if (cfg?.key && cfg.enabled !== false) enabled.set(cfg.key, id);
    }
    for (const btn of pane.querySelectorAll('[data-bind]')) {
      const cfg = prefs[btn.dataset.bind];
      btn.textContent = cfg.key || 'Pilih tombol';
      btn.classList.toggle('assigned', !!cfg.key);
      btn.title = 'Keystroke · ' + catalog.get(btn.dataset.bind).name;
    }
    pane.querySelector('#keyCount').textContent = bindings.size + ' / ' + catalog.size + ' terhubung';
  }
  function edit(id) {
    keyboard.reset();
    current = id;
    $('#keyTitle').textContent = id + ' · ' + catalog.get(id).name;
    $('#unbind').hidden = !prefs[id].key;
    set(prefs[id].key || '');
    dialog.showModal();
    $('output').focus();
  }
  function commit(value) {
    if (value && previous) delete prefs[previous].key;
    if (value) prefs[current].key = value;
    else delete prefs[current].key;
    refresh();
    save();
    dialog.close();
    document.activeElement?.blur();
  }
  submit.onclick = () => commit(candidate);
  $('#cancelKey').onclick = () => dialog.close();
  $('#unbind').onclick = () => commit('');
  select.onchange = preview;
  const typing = (e) => e.target?.matches?.('input,textarea,select') || e.target?.isContentEditable;
  const active = (e) => racing() && !dialog.open && !typing(e) && !e.isComposing;
  window.addEventListener('blur', () => keyboard.reset());
  window.addEventListener('keyup', (e) => keyboard.up(e, active(e)), true);
  function handle(e) {
    if (dialog.open) {
      e.stopImmediatePropagation();
      if (
        e.target === select ||
        e.code === 'Tab' ||
        (e.target.tagName === 'BUTTON' && ['Space', 'Enter'].includes(e.code))
      )
        return true;
      e.preventDefault();
      if (e.code === 'Escape') dialog.close();
      else if (!e.repeat && keyName(e)) set(fromEvent(e));
      return true;
    }
    if (!active(e)) {
      keyboard.cancelTap();
      return false;
    }
    if (e.code === 'Escape' && document.querySelector('.drawer:not([hidden])')) return false;
    if (!keyboard.down(e)) return false;
    e.preventDefault();
    e.stopImmediatePropagation();
    return true;
  }
  return { refresh, edit, handle, bound: (key) => enabled.has(key) };
}
