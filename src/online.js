import { CHARACTERS, ITEMS } from './config.js';
import { courses, validLaps } from './courses.mjs';
import { bus } from './events.js';
import { Queue } from './catalog.mjs';
import { playEffect } from './play.js';
import { parseServerAddress } from './multiplayer-endpoint.mjs';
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
        <div id="serverSettings">
          <label>Nama pemain<input id="playerName" maxlength="24" placeholder="Nama pemain"></label>
          <div class="pair"><label>Pembalap<select id="netCharacter">${CHARACTERS.map((c, i) => `<option value="${i}">${c.name}</option>`).join('')}</select></label>
          <label>Kart<select id="netKit"><option>Classic</option><option>Sprint</option><option>Rally</option></select></label></div>
          <label>Alamat server LAN<input id="endpoint" maxlength="240" spellcheck="false" placeholder="192.168.1.100:4179"></label>
          <p id="endpointHelp">Masukkan alamat dari PC server. Port dapat ditulis otomatis dari alamat yang disalin.</p>
          <div class="pair"><button id="connectServer" class="action">Hubungkan</button><button id="checkServer" type="button">Cek koneksi</button></div>
        </div>
        <button class="action" id="create">Buat ruangan</button>
        <div class="pair"><input aria-label="Kode ruangan" id="code" placeholder="Kode 6 angka" maxlength="6" inputmode="numeric"><button id="enter">Gabung room</button></div>
        <button id="listRooms">Daftar room</button><ul id="availableRooms"></ul>
      </section>
      <section id="serverPanel" hidden>
        <div class="server-status" id="serverState" role="status">Menyiapkan server…</div>
        <p id="serverDetail">Server berjalan di PC ini selama game terbuka.</p>
        <button id="serverRetry" hidden>Aktifkan ulang</button>
        <div id="serverInfo" hidden>
          <div class="server-counters"><div><span id="activeRooms">—</span><small>Ruangan aktif</small></div><div><span id="activePlayers">—</span><small>Pemain terhubung</small></div></div>
          <details id="roomDirectory"><summary>Daftar ruangan</summary><ul id="roomRows"></ul></details>
          <div id="lanShare" hidden>
            <label>Alamat server LAN<select id="lanAddress"></select></label>
            <button id="copyLan">Salin alamat server</button>
          </div>
          <p id="noLan" hidden>Alamat LAN belum tersedia. Periksa koneksi Ethernet atau Wi-Fi.</p>
          <button id="firewall">Izinkan di Firewall Windows</button>
          <p id="firewallInfo"></p>
          <details id="legacyPanel"><summary>Koneksi Playit lama (opsional)</summary>
          <button id="enableLegacy">Aktifkan UDP lama</button>
          <label>Beda lokasi (Playit)<input id="publicAddress" spellcheck="false" maxlength="240" placeholder="Tempel alamat publik dari Playit"></label>
          <p id="playitStatus">UDP lama belum aktif.</p>
          <div class="pair server-actions"><button id="copyPublic">Salin alamat publik</button><button id="checkPublic">Cek</button></div>
          </details>
          <div class="pair server-actions"><button class="action" id="useLocal">Masuk multiplayer</button><button id="stopServer">Matikan server</button></div>
        </div>
        <button id="serverBack">Kembali ke menu</button>
      </section>
      <section id="room" hidden>
        <b>KODE RUANGAN</b><strong id="number"></strong>
        <div class="pair"><label>Lintasan<select id="course">${courseOptions}</select></label>
        <label>Lap<select id="laps">${lapOptions}</select></label></div>
        <ol></ol>
        <div class="pair"><button id="ready">Siap</button><button class="action" id="start">Mulai balapan</button></div>
        <button id="exitRoom">Keluar room</button>
      </section>
      <section id="confirmExit" hidden>Balapan terus berjalan. Keluar dari pertandingan?
      <div class="pair"><button id="stay">Lanjut</button><button id="quitOnline">Keluar</button></div></section>
      <section id="error" hidden>
        <p id="errorHelp"></p>
        <div class="pair"><button class="action" id="retry">Coba lagi</button><button id="checkFailed">Cek koneksi</button></div>
        <button id="editAddress">Ubah alamat</button>
      </section>
      <output></output>
      <footer>2–4 slot · B untuk Autopilot · Tanpa jeda bersama<br>Trigger dan item eksperimental. Posisi benturan dan efek area bisa berbeda. Skor gift tetap lokal.</footer>`;
    document.body.append(dialog);
    const $ = (this.$ = (s) => dialog.querySelector(s));
    const isLoopback = value => /^(?:wss?:\/\/|udp:\/\/)?(?:127\.0\.0\.1|localhost)(?::\d+)?\/?$/i.test(value || '');
    let saved = '';
    try {
      saved = localStorage.bkrSimpleServer || (localStorage.bkrConnection === 'udp'
        ? localStorage.bkrUdpServer : localStorage.bkrServer) || '';
      if (isLoopback(saved)) saved = '';
      $('#playerName').value = localStorage.bkrPlayerName || '';
      $('#publicAddress').value = localStorage.bkrShareAddress || '';
      if (!$('#publicAddress').value && localStorage.bkrUdpServer && !isLoopback(localStorage.bkrUdpServer))
        $('#publicAddress').value = localStorage.bkrUdpServer;
    } catch {}
    $('#endpoint').value = saved || (publicServer ? PUBLIC_MULTIPLAYER_URL : '');
    $('#serverRetry').onclick = () => this.openServerPanel(this.serverFromEntry);
    $('#useLocal').onclick = () => {
      if (!this.hostState?.active) return;
      this.disconnect();
      this.settings = { ...this.settings, format:'Multiplayer' };
      this.prepareEntry();
      $('#endpoint').value = this.hostState.localAddress;
      this.panel('entry'); this.connect('connect');
    };
    $('#serverBack').onclick = () => this.close();
    $('#stopServer').onclick = async () => {
      try { const state = await window.bkrServer.stop(); this.hostState = state; this.renderServerStatus(state); }
      catch { this.status('Server belum dapat dimatikan.'); }
    };
    $('#firewall').onclick = async () => {
      try { const r = await window.bkrServer.firewall(true); $('#firewallInfo').textContent = r.message; }
      catch { this.status('Izin Firewall Windows belum dapat diperiksa.'); }
    };
    $('#enableLegacy').onclick = async () => {
      try { this.hostState = await window.bkrServer.legacy(); this.renderServerStatus(this.hostState); }
      catch { this.status('UDP lama tidak dapat diaktifkan.'); }
    };
    $('#copyLan').onclick = () => this.copyAddress($('#lanAddress').value);
    $('#publicAddress').oninput = () => {
      try { localStorage.bkrShareAddress = $('#publicAddress').value.trim(); } catch {}
    };
    $('#copyPublic').onclick = () => this.copyAddress($('#publicAddress').value.trim());
    $('#checkPublic').onclick = () => this.checkAddress($('#publicAddress').value, $('#checkPublic'), true);
    $('#checkServer').onclick = () => this.checkAddress($('#endpoint').value, $('#checkServer'));
    $('#leave').onclick = () => this.close();
    $('#stay').onclick = () => dialog.close();
    $('#quitOnline').onclick = () => quit();
    $('#retry').onclick = () => {
      this.panel('entry');
      this.connect(this.attempt || 'connect');
    };
    $('#checkFailed').onclick = () => this.checkAddress($('#endpoint').value, $('#checkFailed'));
    $('#editAddress').onclick = () => { this.panel('entry'); $('#endpoint').focus(); };
    dialog.oncancel = (e) => {
      e.preventDefault();
      if (this.world) dialog.close();
      else this.close();
    };
    dialog.addEventListener('keydown', (e) => e.stopPropagation());
    $('#create').onclick = () => this.connect('create');
    $('#enter').onclick = () => this.connect('join');
    $('#connectServer').onclick = () => this.connect('connect');
    $('#listRooms').onclick = () => this.connect('list');
    $('#exitRoom').onclick = () => { this.disconnect(); this.panel('entry'); this.status('Keluar dari room.'); };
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
    this.prepareEntry();
    this.panel('entry');
    this.status('');
    if (this.hostState?.active && !this.$('#endpoint').value)
      this.$('#endpoint').value = this.hostState.localAddress;
  }
  prepareEntry() {
    this.$('#netCharacter').value = String(this.settings?.characterIndex ?? 0);
    this.$('#netKit').value = this.settings?.kit || 'Classic';
  }
  async openServerPanel(fromEntry = false) {
    if (!window.bkrServer) return;
    this.serverFromEntry = fromEntry;
    this.panel('serverPanel');
    this.status('');
    const $ = this.$;
    $('#serverState').textContent = 'Menyiapkan server…';
    $('#serverState').dataset.active = 'false';
    $('#serverInfo').hidden = $('#serverRetry').hidden = true;
    try {
      const state = await window.bkrServer.start();
      this.hostState = state;
      if (state.active) {
        window.bkrServer.firewall(false).then(result => {
          $('#firewallInfo').textContent = result.message;
        }).catch(() => { $('#firewallInfo').textContent = 'Status Firewall Windows belum tersedia.'; });
      }
      if (this.dialog.open && !$('#serverPanel').hidden) {
        this.renderServerStatus(state);
        clearInterval(this.serverTimer);
        this.serverTimer = setInterval(async () => {
          try {
            const next = await window.bkrServer.status();
            this.hostState = next;
            if (this.dialog.open && !$('#serverPanel').hidden) this.renderServerStatus(next);
          } catch {}
        }, 2500);
      }
    } catch {
      $('#serverState').textContent = 'Server gagal dimulai';
      $('#serverDetail').textContent = 'Tutup lalu buka kembali game terbaru.';
      $('#serverRetry').hidden = false;
    }
  }
  renderServerStatus(state) {
    const $ = this.$;
    $('#serverState').textContent = state.active ? 'SERVER LAN AKTIF · Online' : 'Server belum aktif';
    $('#serverState').dataset.active = String(!!state.active);
    $('#serverDetail').textContent = state.warning || 'Biarkan game terbuka. Boleh diminimalkan.';
    $('#serverRetry').hidden = !!state.active;
    $('#serverInfo').hidden = !state.active;
    if (!state.active) return;
    $('#playitStatus').textContent = state.legacyReady
      ? 'UDP lama aktif. Playit Agent diperlukan untuk koneksi beda lokasi.' : 'UDP lama belum aktif.';
    $('#enableLegacy').disabled = !!state.legacyReady;
    const list = state.lanAddresses || [], select = $('#lanAddress');
    $('#lanShare').hidden = !list.length;
    $('#noLan').hidden = !!list.length;
    if (Array.from(select.options).map(o => o.value).join() !== list.join()) {
      const current = select.value;
      select.replaceChildren(...list.map(address => new Option(address, address)));
      if (list.includes(current)) select.value = current;
    }
    const rooms = state.rooms;
    $('#activeRooms').textContent = String(rooms?.length || 0);
    $('#activePlayers').textContent = (state.players || 0) + '/16';
    const rows = $('#roomRows');
    rows.replaceChildren(...(rooms || []).map(r => {
      const li = document.createElement('li');
      li.textContent = r.code + ' · ' + r.players + '/' + r.capacity + ' pemain · ' + r.laps + ' lap';
      return li;
    }));
    if (!rooms?.length) {
      const li = document.createElement('li');
      li.textContent = rooms ? 'Belum ada ruangan.' : 'Statistik tersedia pada server versi terbaru.';
      rows.append(li);
    }
  }
  async copyAddress(value) {
    if (!value) return this.status('Isi alamat server terlebih dahulu.');
    try {
      parseServerAddress(value);
      if (await window.bkrServer.copy(value)) this.status('Alamat disalin. Bagikan ke host lain.');
    } catch { this.status('Alamat tidak valid.'); }
  }
  async checkAddress(value, button, isPublic = false) {
    if (!value || !window.bkrServer) return this.status('Isi alamat server terlebih dahulu.');
    button.disabled = true;
    this.status('Memeriksa koneksi…');
    try {
      const result = await window.bkrServer.check(value);
      if (!this.dialog.open) return;
      this.status(result.ok ? 'Server merespons · ' + result.latency + ' ms. Siap membuat ruangan.'
        : result.invalid ? 'Alamat server tidak valid.'
        : isPublic ? 'Alamat publik belum merespons dari PC ini. Coba dari PC host lain; pastikan Playit Agent online.'
        : 'Server tidak merespons. Periksa alamat IP, port, jaringan dan izin Firewall privat pada PC server.');
    } catch { this.status('Pemeriksaan koneksi gagal.'); }
    finally { button.disabled = false; }
  }
  panel(name) {
    if (name !== 'serverPanel') clearInterval(this.serverTimer);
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
    this.disconnect();
    clearInterval(this.serverTimer);
  }
  disconnect() {
    clearInterval(this.timer);
    const socket = this.socket;
    this.socket = this.world = this.room = this.startTime = null;
    this.connected = false;
    socket?.close();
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
        try { const parsed = parseServerAddress(endpoint); return /^(?:ws:\/\/)?(?:127\.0\.0\.1|localhost):/.test(parsed.address); }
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
    this.$('#errorHelp').textContent =
      'Pastikan PC server menampilkan SERVER LAN AKTIF. Periksa alamat IP, port, koneksi jaringan dan izin Firewall privat.';
    this.$('#leave').focus();
  }
  connect(type) {
    this.attempt = type;
    const $ = this.$,
      code = $('#code').value.trim();
    if (type === 'join' && !/^\d{6}$/.test(code)) return this.status('Masukkan kode 6 angka.');
    this.settings = { ...this.settings, characterIndex:+$('#netCharacter').value, kit:$('#netKit').value };
    const name = $('#playerName').value.trim() || CHARACTERS[this.settings.characterIndex]?.name || 'Pemain';
    $('#playerName').value = name;
    try { localStorage.bkrPlayerName = name; } catch {}
    const sendAction = () => {
      if (type === 'connect' || type === 'list') this.send('list');
      else {
        const { kit, characterIndex: character, laps, course } = this.settings;
        this.send(type, { code, kit, character, laps, course, name });
      }
    };
    if (this.connected && this.socket?.readyState === 1 && this.connectedEndpoint === $('#endpoint').value.trim()) {
      sendAction(); return;
    }
    this.disconnect();
    let ws;
    try {
      const target = parseServerAddress($('#endpoint').value);
      if (target.mode === 'udp') {
        if (location.protocol !== 'http:' || location.hostname !== '127.0.0.1') throw Error();
        ws = this.socket = new WebSocket('ws://' + location.host + '/multiplayer/udp?target=' + encodeURIComponent(target.address));
      } else ws = this.socket = new WebSocket(target.address);
      if (!/^(?:wss?:\/\/|udp:\/\/)?(?:127\.0\.0\.1|localhost)(?::\d+)?\/?$/i.test(target.address)) {
        try { localStorage.bkrSimpleServer = target.address; } catch {}
      }
    } catch {
      return this.status('Masukkan alamat server dari PC pusat, misalnya 192.168.1.10:4179.');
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
      this.connected = true;
      this.connectedEndpoint = $('#endpoint').value.trim();
      $('#create').disabled = $('#enter').disabled = false;
      this.status('Terhubung ke server LAN.');
      ping();
      sendAction();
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
        const roomError = e.code === 4001 || (e.code >= 4101 && e.code <= 4106);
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
      case 'directory': {
        const list = this.$('#availableRooms');
        list.replaceChildren(...(m.rooms || []).map(room => {
          const row = document.createElement('li'), button = document.createElement('button');
          button.textContent = room.code + ' · ' + room.players + '/4';
          button.disabled = room.players >= 4;
          button.onclick = () => { this.$('#code').value = room.code; this.connect('join'); };
          row.append(button); return row;
        }));
        if (!m.rooms?.length) { const row = document.createElement('li'); row.textContent = 'Belum ada room.'; list.append(row); }
        break;
      }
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
          (p.name || CHARACTERS[p.character].name) +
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
