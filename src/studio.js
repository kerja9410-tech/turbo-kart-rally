import { catalog, Queue } from './catalog.mjs';
import { playEffect } from './play.js';
import { KeyPicker } from './key-picker.js';
const el = (tag, cls, parent, html = '') => {
  const e = document.createElement(tag);
  e.className = cls;
  e.innerHTML = html;
  parent.append(e);
  return e;
};
const categories = ['Support', 'Sabotage', 'Special Cinematic'];
export function Studio(graphics, getWorld, getState, audio, pause) {
  const pane = el(
    'aside',
    'drawer',
    document.body,
    `
 <header>Trigger studio<button id="closeStudio">×</button></header>
 <div class="row"><small id="fps"></small><small id="q"></small><button id="pauseRace" hidden>Pause</button></div>
 <div id="connect"></div><div id="notice"></div>
 <div class="row actions"><button id="random">Random</button><button id="stress">Stress ×50</button><button id="clear">Reset effects</button></div>
 <details><summary>Simulation & gift combo</summary>
 <label>Sender<input id="sender" maxlength="48" value="Viewer123"></label>
 <label>Avatar URL<input id="avatar" placeholder="https://" maxlength="1024"></label>
 <label>Duration (s) · blank = default<input id="duration" type="number" min="1" max="15" placeholder="Default" step=".5"></label>
 <label>Intensity<input id="power" type="number" min=".25" max="3" step=".25" value="1"></label>
 <label>Quantity × combo<input id="quantity" type="number" min="1" max="100" value="1"></label>
 <label>Target<select id="target"><option value="">Default</option><option>player</option><option>rival</option><option>leader</option></select></label>
 </details>
 <nav></nav>
 <div class="row key-summary"><b>Keystroke</b><span id="keyCount"></span></div>
 <section></section>
 <details open><summary>Trigger history</summary><pre></pre></details>`,
  );
  pane.id = 'studio';
  pane.hidden = true;
  const $ = (s) => pane.querySelector(s);
  let prefs = {};
  try {
    prefs = JSON.parse(localStorage.bkrTriggers) || {};
  } catch {}
  const save = () => {
    try {
      localStorage.bkrTriggers = JSON.stringify(prefs);
    } catch {
      $('#notice').textContent = 'Pengaturan hanya berlaku sampai game ditutup.';
    }
  };
  const picker = KeyPicker(pane, prefs, save, () => getState() === 'racing', fire);
  let queue,
    frames = 0,
    t0 = performance.now(),
    sample = 0,
    handler = () => {},
    before = () => {};
  function attach(w) {
    queue = new Queue(
      (e, q) => playEffect(w, e, q, audio),
      prefs,
      (e) => handler(e),
    );
    w.queue = queue;
  }
  function fire(e) {
    if (!queue || getState() !== 'racing') return 'Start a race first';
    return queue.push(e);
  }
  function test(id) {
    const data = {
      triggerId: id,
      eventId: crypto.randomUUID(),
      username: $('#sender').value,
      avatar: $('#avatar').value,
      quantity: +$('#quantity').value,
      intensity: +$('#power').value,
    };
    if ($('#target').value) data.target = $('#target').value;
    if ($('#duration').value) data.duration = Math.round(+$('#duration').value * 1000);
    $('#notice').textContent = id + ' · ' + fire(data);
  }
  function list(cat) {
    $('section').replaceChildren();
    for (const b of $('nav').children) b.classList.toggle('on', b.textContent === cat);
    for (const e of catalog.values())
      if (e.category === cat) {
        const cfg = (prefs[e.id] ??= {});
        const item = el('div', 'row event', $('section'));
        const on = el('input', '', item);
        on.type = 'checkbox';
        on.checked = cfg.enabled !== false;
        on.title = 'Enabled';
        on.onchange = () => {
          cfg.enabled = on.checked;
          picker.refresh();
          save();
          on.blur();
        };
        const info = el(
          'div',
          '',
          item,
          '<b>' +
            e.id +
            ' &nbsp; ' +
            e.name +
            '</b><p>' +
            e.description +
            ' · ' +
            e.duration / 1000 +
            's</p>',
        );
        if (e.group === 'special') {
          const team = el('select', '', info, '<option>Sabotage</option><option>Support</option>');
          team.value = cfg.team || 'Sabotage';
          team.onchange = () => {
            cfg.team = team.value;
            save();
          };
        }
        const bind = el('button', 'key-bind', item);
        bind.dataset.bind = e.id;
        bind.onclick = () => picker.edit(e.id);
        el('button', 'test', item, 'Test').onclick = () => test(e.id);
      }
    picker.refresh();
  }
  categories.forEach((c) => (el('button', '', $('nav'), c).onclick = () => list(c)));
  list(categories[0]);
  const ids = [...catalog.keys()];
  $('#random').onclick = () => test(ids[Math.floor(Math.random() * 25)]);
  $('#stress').onclick = () => {
    for (let i = 0; i < 50; i++) test(ids[i % 25]);
  };
  $('#clear').onclick = () => {
    queue?.reset();
    getWorld()?.effects?.clear();
    $('#notice').textContent = 'Effects cleared';
  };
  const toggle = () => {
    pane.hidden = !pane.hidden;
    graphics.pane.hidden = true;
    if (!pane.hidden)
      $('#notice').textContent =
        getState() === 'racing'
          ? getWorld()?.online ? 'Online · Efek dikirim ke ruangan. Benturan dan efek area dapat berbeda. Reset lokal saja.' : 'Test previews run on the track.'
          : 'Start a race to preview effects. Press T to hide.';
  };
  $('#closeStudio').onclick = toggle;
  $('#pauseRace').onclick = () => {
    pane.hidden = true;
    pause();
  };
  el('button', '', document.querySelector('.dock'), 'Trigger studio · T').onclick = toggle;
  addEventListener(
    'keydown',
    (e) => {
      if (picker.handle(e)) return;
      if (e.code === 'Escape' && (!pane.hidden || !graphics.pane.hidden)) {
        pane.hidden = graphics.pane.hidden = true;
        e.stopImmediatePropagation();
        return;
      }
      if (e.target.matches?.('input,select,textarea') || e.target.isContentEditable || e.isComposing) {
        e.stopImmediatePropagation();
        return;
      }
      if (e.code === 'KeyT' && !e.repeat) toggle();
    },
    true,
  );
  function frame() {
    const t = performance.now();
    frames++;
    if (t - t0 > 500) {
      $('#fps').textContent = Math.round((frames * 1000) / (t - t0)) + ' FPS';
      frames = 0;
      t0 = t;
    }
    if (t - sample > 160) {
      sample = t;
      before(queue);
      if (!pane.hidden) $('#pauseRace').hidden = getState() !== 'racing';
      if (!pane.hidden && queue) {
        $('#q').textContent = queue.active.length + ' active · ' + queue.pending.length + ' queued';
        $('pre').textContent = queue.history
          .slice(0, 24)
          .map((x) => x.id + '  ' + x.status + '   ' + x.username + ' ×' + x.quantity)
          .join('\n');
      }
    }
  }
  return {
    detach() {
      queue?.reset();
      queue = null;
    },
    attach,
    frame,
    fire,
    pane,
    bound: picker.bound,
    toggle,
    onPlay: (fn) => (handler = fn),
    onFrame: (fn) => (before = fn),
    get queue() {
      return queue;
    },
  };
}
