import { CHARACTERS, ITEMS } from './config.js';
import { courses, validLaps } from './courses.mjs';
import { bus } from './events.js';
import { Queue } from './catalog.mjs';
import { playEffect } from './play.js';
import { parseUdpEndpoint } from './multiplayer-endpoint.mjs';
import { PUBLIC_MULTIPLAYER_URL } from './public-endpoint.mjs';

const courseOptions = courses.map((c) => `<option value="${c.id}">${c.name} · ${c.km} km</option>`).join('');
const lapOptions = Array.from({ length: 10 }, (_, i) => `<option>${i + 1}</option>`).join('');
const publicServer = /^wss:\/\/[^/]+\/?$/.test(PUBLIC_MULTIPLAYER_URL);

export class Online {
  constructor(start, quit, hud, audio) {
    this.start = start;
    this.quit = quit;
    this.hud = hud;
    this.audio = audio;
    const dialog = (this.dialog = document.createElement('dialog'));
    dialog.id = 'online';
    dialog.innerHTML = `
      <header>Multiplayer <button id="leave">Keluar</button></header>
      <section id="entry">
        ${publicServer ? '<p>Server online bawaan · Buat ruangan atau masukkan kode.</p>' : ''}
        <details id="serverSettings" ${publicServer ? '' : 'open'}>
          <summary>Alamat server ${publicServer ? '(opsional)' : ''}</summary>
          <label>Jenis koneksi<select id="connectionType"><option value="ws">WebSocket (LAN / internet)</option><option value="udp">Playit.gg (UDP gratis)</option></select></label>
          <label>Server multiplayer<input id="endpoint" value="${publicServer ? PUBLIC_MULTIPLAYER_URL : 'ws://127.0.0.1:4179'}" maxlength="240" spellcheck="false"></label>
          <p id="endpointHelp">Semua pemain harus memakai server yang sama. 127.0.0.1 hanya berlaku di komputer ini.</p>
        </details>
        <button class="action" id="create">Buat ruangan</button>
        <div class="pair"><input aria-label="Kode ruangan" id="code" placeholder="Kode 6 angka" maxlength="6" inputmode="numeric"><button id="enter">Gabung</button></div>
      </section>
      <section id="room" hidden>
        <b>KODE RUANGAN</b><strong id="number"></strong>
        <div class="pair"><label>Lintasan<select id="course">${courseOptions}</select></label>
        <label>Lap<select id="laps">${lapOptions}</select></label></div>
        <ol></ol>
        <div class="pair"><button id="ready">Siap</button><button class="action" id="start">Mulai balapan</button></div>
      </section>
      <section id="confirmExit" hidden>Balapan terus berjalan. Keluar dari pertandingan?
      <div class="pair"><button id="stay">Lanjut</button><button id="quitOnline">Keluar</button></div></section>
      <section id="error" hidden>
        <p id="errorHelp"></p>
        <button class="action" id="retry">Coba lagi</button>
      </section>
      <output></output>
      <footer>2–4 slot · B untuk Autopilot · Tanpa jeda bersama<br>Trigger dan item eksperimental. Posisi benturan dan efek area bisa berbeda. Skor gift tetap lokal.</footer>`;
    document.body.append(dialog);
    const $ = (this.$ = (s) => dialog.querySelector(s));
    try {
      const saved = localStorage.bkrServer;
      if (saved && (!publicServer || !/^ws:\/\/(127\.0\.0\.1|localhost):4179\/?$/.test(saved)))
        $('#endpoint').value = saved;
    } catch {}
    this.endpoints = { ws: $('#endpoint').value, udp: '' };
    try {
      this.endpoints.udp = localStorage.bkrUdpServer || '';
      if (localStorage.bkrConnection === 'udp') $('#connectionType').value = 'udp';
    } catch {}
    let previousMode = 'ws';
    const refreshEndpoint = () => {
      this.endpoints[previousMode] = $('#endpoint').value;
      const mode = $('#connectionType').value;
      $('#endpoint').value = this.endpoints[mode];
      $('#endpoint').placeholder = mode === 'udp' ? 'hostname Playit:port publik' : 'ws://127.0.0.1:4179';
      $('#endpointHelp').textContent = mode === 'udp'
        ? 'Gunakan alamat dan port publik Playit (bukan 127.0.0.1:7777). Mode ini memerlukan aplikasi Windows terbaru.'
        : 'Semua pemain harus memakai server yang sama. 127.0.0.1 hanya berlaku di komputer ini.';
      if (mode === 'udp') $('#serverSettings').open = true;
      previousMode = mode;
      try { localStorage.bkrConnection = mode; } catch {}
    };
    $('#connectionType').onchange = refreshEndpoint;
    refreshEndpoint();
    $('#leave').onclick = () => this.close();
    $('#stay').onclick = () => dialog.close();
    $('#quitOnline').onclick = () => quit();
    $('#retry').onclick = () => {
      if (this.attempt === 'join') {
        this.panel('entry');
        $('#code').focus();
      } else this.connect('create');
    };
    dialog.oncancel = (e) => {
      e.preventDefault();
      if (this.world) dialog.close();
      else this.close();
    };
    dialog.addEventListener('keydown', (e) => e.stopPropagation());
    $('#create').onclick = () => this.connect('create');
    $('#enter').onclick = () => this.connect('join');
    $('#ready').onclick = () => this.send('ready', { ready: !this.me.ready });
    $('#start').onclick = () => this.send('start');
    $('#course').onchange = $('#laps').onchange = () =>
      this.send('settings', { course: $('#course').value, laps: +$('#laps').value });
    bus.on('item:use', ({ kart, item }) => {
      if (this.world?.player === kart) this.send('item', { item });
    });
  }
  open(settings) {
    this.settings = settings;
    this.panel('entry');
    this.status('');
  }
  panel(name) {
    for (const e of this.dialog.querySelectorAll('section')) e.hidden = e.id !== name;
    this.$('#leave').hidden = name === 'confirmExit';
    if (!this.dialog.open) this.dialog.showModal();
  }
  status(message) {
    this.$('output').textContent = message;
  }
  askExit() {
    this.panel('confirmExit');
    this.status('');
  }
  close() {
    this.dialog.close();
    clearInterval(this.timer);
    this.socket?.close();
    this.socket = this.world = this.room = this.startTime = null;
    this.loading = false;
    this.$('#create').disabled = this.$('#enter').disabled = false;
  }
  fail(message, kind = 'connection', code = 0) {
    const racing = !!this.loading || !!this.world;
    const endpoint = this.$('#endpoint').value.trim();
    this.close();
    if (racing) this.quit();
    if (kind === 'room') {
      this.panel('entry');
      const local = (() => {
        try { return ['127.0.0.1', 'localhost'].includes(new URL(endpoint).hostname); }
        catch { return false; }
      })();
      this.status(code === 4101 && local
        ? `${message} Alamat 127.0.0.1 menunjuk komputer Anda sendiri. Jika pemilik ruangan ada di komputer lain, semua pemain perlu memakai alamat server multiplayer yang sama.`
        : message);
      this.$(this.attempt === 'join' ? '#code' : '#create').focus();
      return;
    }
    this.panel('error');
    this.status(message);
    this.$('#retry').textContent = this.attempt === 'join' ? 'Periksa kode' : 'Coba lagi';
    this.$('#errorHelp').textContent = this.$('#connectionType').value === 'udp'
      ? 'Pastikan game Windows terbaru, Playit Agent online di PC server, tunnel UDP menuju 127.0.0.1:7777, dan game/server di PC itu tetap terbuka. Masukkan alamat dan port publik Playit.'
      : endpoint.includes('127.0.0.1') || endpoint.includes('localhost')
      ? `Alamat ${endpoint} hanya untuk komputer ini. Tutup lalu buka lagi game Windows. Jika tetap gagal, periksa port 4179 atau jalankan Server → Start-Multiplayer-Server.cmd.`
      : `Periksa apakah server di ${endpoint} sedang berjalan dan semua pemain memakai alamat yang sama.`;
    this.$('#leave').focus();
  }
  connect(type) {
    this.attempt = type;
    const $ = this.$,
      code = $('#code').value.trim();
    if (type === 'join' && !/^\d{6}$/.test(code)) return this.status('Masukkan kode 6 angka.');
    let ws;
    try {
      if ($('#connectionType').value === 'udp') {
        const target = parseUdpEndpoint($('#endpoint').value);
        // Electron's sandboxed renderer cannot open a raw UDP socket.
        // A same-origin, loopback-only native bridge does the UDP transport.
        if (location.protocol !== 'http:' || location.hostname !== '127.0.0.1') throw Error();
        ws = this.socket = new WebSocket('ws://' + location.host + '/multiplayer/udp?target=' + encodeURIComponent(target.address));
        try { localStorage.bkrUdpServer = target.address; } catch {}
      } else {
        const url = new URL($('#endpoint').value.trim());
        if (!['ws:', 'wss:'].includes(url.protocol) || url.username || url.password || url.search || url.hash)
          throw Error();
        ws = this.socket = new WebSocket(url);
        try { localStorage.bkrServer = url.href; } catch {}
      }
    } catch {
      return this.status($('#connectionType').value === 'udp'
        ? 'Masukkan alamat publik Playit beserta port (contoh: nama.playit.gg:12345) di aplikasi Windows terbaru.'
        : 'Periksa alamat ws:// atau wss:// tanpa kata sandi atau token.');
    }
    $('#create').disabled = $('#enter').disabled = true;
    this.status('Menghubungkan…');
    this.loading = false;
    this.done = false;
    this.best = Infinity;
    this.offset = 0;
    this.last = Date.now();
    const ping = () => this.send('ping', { sent: Date.now() });
    this.timer = setInterval(() => {
      if (Date.now() - this.last > 15000) return this.fail('Koneksi ke server terputus.');
      ping();
    }, 3000);
    ws.onopen = () => {
      if (ws !== this.socket) return;
      ping();
      const { kit, characterIndex: character, laps, course } = this.settings;
      this.send(type, { code, kit, character, laps, course });
    };
    ws.onmessage = ({ data }) => {
      if (ws !== this.socket) return;
      this.last = Date.now();
      try {
        this.receive(JSON.parse(data));
      } catch (err) {
        console.error('Multiplayer', err);
        this.fail('Data server tidak cocok dengan versi game ini.');
      }
    };
    ws.onclose = (e) => {
      if (ws !== this.socket) return;
      if (!this.done) {
        const roomError = e.code === 4001 || (e.code >= 4101 && e.code <= 4104);
        this.fail(e.reason || 'Server multiplayer tidak dapat dihubungi atau koneksi terputus.', roomError ? 'room' : 'connection', e.code);
      }
    };
  }
  send(type, data = {}) {
    if (this.socket?.readyState === 1 && this.socket.bufferedAmount < 32768)
      this.socket.send(JSON.stringify({ type, ...data }));
  }
  receive(m) {
    const w = this.world;
    switch (m.type) {
      case 'pong': {
        const rtt = Date.now() - m.sent;
        if (rtt < this.best && !this.startTime) {
          this.best = rtt;
          this.offset = m.now - m.sent - rtt / 2;
        }
        break;
      }
      case 'welcome':
        this.id = m.id;
        break;
      case 'room':
        this.renderRoom(m);
        break;
      case 'load':
        this.loading = true;
        this.dialog.close();
        this.start({ ...this.settings, course: this.room.course, laps: this.room.laps, online: this });
        break;
      case 'go':
        this.startTime = m.start;
        w.race.startCountdown();
        this.countdown();
        break;
      case 'frame':
        this.frame(m);
        break;
      case 'left':
        if (w) this.hud.toast('Pemain ' + (this.kart(m.id).index + 1) + ' terputus');
        else this.status('Pemain terputus. Pemain pertama menjadi pemilik.');
        break;
      case 'box':
        if (Number.isInteger(m.index)) w.items?.takeOnlineBox(m.index, this.kart(m.from));
        break;
      case 'item':
        if (w && ITEMS.includes(m.item)) {
          const k = this.kart(m.from);
          if (k?.remote) w.items?.useRemote(k, m.item);
        }
        break;
      case 'effect': {
        const k = this.kart(m.from);
        if (!k?.remote || !this.kart(m.target)) break;
        k.relay.push(
          { ...m, eventId: crypto.randomUUID(), target: 'player', username: 'P' + (k.index + 1) },
          m.target,
        );
        break;
      }
    }
  }
  renderRoom(m) {
    if (!validLaps(m.laps) || !courses.some((c) => c.id === m.course) || m.players.length > 4)
      throw Error('Invalid room');
    this.room = m;
    const $ = this.$;
    const me = (this.me = m.players.find((p) => p.id === this.id));
    const host = m.players[0] === me;
    this.panel('room');
    $('#number').textContent = m.code;
    $('#course').value = m.course;
    $('#laps').value = m.laps;
    $('#course').disabled = $('#laps').disabled = !host;
    $('ol').replaceChildren(
      ...m.players.map((p, i) => {
        const row = document.createElement('li');
        row.textContent =
          CHARACTERS[p.character].name +
          (i === 0 ? ' · Pemilik' : '') +
          (p === me ? ' · Kamu' : '') +
          (p.ready ? '   ✓ Siap' : '   · Menunggu');
        row.classList.toggle('ready', p.ready);
        return row;
      }),
    );
    $('#ready').textContent = me.ready ? 'Batal siap' : 'Siap';
    $('#start').hidden = !host;
    $('#start').disabled = m.players.length < 2 || !m.players.every((p) => p.ready);
    this.status(
      host
        ? 'Perubahan lintasan atau lap membatalkan status siap.'
        : 'Pemilik memilih lintasan, lap dan waktu mulai.',
    );
  }
  kart(id) {
    return this.world?.karts.find((k) => k.netId === id);
  }
  attach(w, countdown) {
    this.world = w;
    this.loading = false;
    if (w.items) w.items.online = this;
    this.countdown = countdown;
    this.lastSent = 0;
    this.startTime = null;
    for (const k of w.karts)
      if (k.remote) {
        k.relay = new Queue((e, q) => playEffect(w, e, q, this.audio, this.kart(e.netTarget), k));
      }
    // Give the renderer a frame to compile the course before the shared countdown.
    requestAnimationFrame(() => {
      if (this.world !== w) return;
      this.send('ping', { sent: Date.now() });
      this.send('loaded');
    });
  }
  effect(e, k) {
    const { triggerId, duration, intensity, quantity } = e;
    this.send('effect', { triggerId, duration, intensity, quantity, target: k.netId });
  }
  update(dt) {
    const w = this.world,
      race = w.race;
    if (!this.startTime || this.done) return;
    const now = Date.now(),
      seconds = (now + this.offset - this.startTime) / 1000;
    if (race.phase === 'countdown') {
      race.countdownTime = 3.5 + seconds - dt;
      race.update(dt);
      return;
    }
    race.raceTime = Math.max(0, seconds);
    const k = w.player;
    if (k.finished) return;
    race._updateWrongWay(dt);
    if (now - this.lastSent < 50) return;
    this.lastSent = now;
    const pose = [
      ...k.position.toArray(),
      k.heading,
      k.speed,
      ...k.velocity.toArray(),
      k.boostTimer,
      k.starTimer,
      k.shrinkTimer,
      k.spinTimer,
      k.spinDuration || 0,
      k.hitKind === 'tumble' ? 1 : 0,
      k.drifting ? k.driftDir : 0,
      k.airborne ? 1 : 0,
    ].map((n) => Math.round(n * 1000) / 1000);
    this.send('drive', { pose, t: k.trackT });
  }
  frame({ rows, done }) {
    const w = this.world,
      r = w.race;
    if (this.done) return;
    r.standings = rows.map((row, i) => {
      const k = this.kart(row.id),
        old = k.lap;
      k.place = i + 1;
      k._lapCount = row.count;
      k._checkpoint = row.gate;
      k.raceProgress = row.count + row.t;
      k.lap = Math.max(1, Math.min(r.laps, row.count));
      k.lapTimes = row.times;
      k.dnf = row.dnf;
      if (k.remote && row.pose) {
        k.pose = row.pose;
        k.trackT = row.t;
      }
      if (row.dnf) k.object3D.visible = false;
      if (k.isPlayer && k.lap > old) {
        bus.emit('race:lap', { kart: k, lap: k.lap, lapTime: row.times.at(-1) });
        if (k.lap === r.laps) bus.emit('race:finalLap', {});
      }
      if (row.finish && !k.finished) {
        k.finished = true;
        k.finishTime = row.finish;
        k.controlsLocked = true;
        if (k.isPlayer) {
          r.playerFinished = true;
          bus.emit('race:finish', { kart: k, place: k.place, time: k.finishTime });
          if (!done) this.hud.toast('Finis · Menunggu pemain lain (maks. 2 menit)');
        }
      }
      return k;
    });
    if (!done) return;
    this.done = true;
    clearInterval(this.timer);
    this.dialog.close();
    r.ended = true;
    r.phase = 'done';
    r.results = r.standings.map((k) => ({
      kart: k,
      character: k.character,
      name: k.racerName,
      isPlayer: k.isPlayer,
      place: k.place,
      time: k.finishTime,
      dnf: k.dnf,
      bestLap: k.lapTimes.length ? Math.min(...k.lapTimes) : null,
    }));
    bus.emit('race:end', { results: r.results });
  }
}
