const { app, BrowserWindow, dialog, Menu, ipcMain, clipboard, powerSaveBlocker } = require('electron');
const { join } = require('node:path');
const { once } = require('node:events');
const checking = app.commandLine.hasSwitch('check-startup');
const hidden = checking || app.commandLine.hasSwitch('hidden-test');
const port = Number(process.env.PORT || 4178);
let window, server, host, stopProxy, blocker;
async function start() {
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid PORT');
  process.env.PORT = String(port);
  ({ server } = await import('./server.mjs'));
  if (!server.listening) await once(server, 'listening');
  const playit = await import('./multiplayer/playit.mjs');
  stopProxy = playit.attachPlayitClient(server, 'http://127.0.0.1:' + port);
  const control = await import('./multiplayer/host-controller.mjs');
  host = control.createHostController();
  const url = 'http://127.0.0.1:' + port + '/';
  const trusted = (event) => {
    if (!window || event.sender !== window.webContents || event.senderFrame?.url !== url)
      throw Error('Request not allowed');
  };
  ipcMain.handle('bkr:host:start', async event => {
    trusted(event);
    const state = await host.start();
    if (state.active && blocker === undefined)
      blocker = powerSaveBlocker.start('prevent-app-suspension');
    return state;
  });
  ipcMain.handle('bkr:host:status', event => { trusted(event); return host.status(); });
  ipcMain.handle('bkr:host:check', (event, address) => {
    trusted(event);
    if (typeof address !== 'string' || address.length > 240) return {ok:false,invalid:true};
    return control.checkServer(address);
  });
  ipcMain.handle('bkr:host:copy', (event, value) => {
    trusted(event);
    if (typeof value !== 'string' || value.length > 240) return false;
    clipboard.writeText(value); return true;
  });
  Menu.setApplicationMenu(null);
  window = new BrowserWindow({
    title: 'Blessing Kart Racing',
    width: 1366,
    height: 800,
    minWidth: 850,
    minHeight: 540,
    backgroundColor: '#091934',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: false,
    },
  });
  const contents = window.webContents;
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-navigate', (event, destination) => {
    if (destination !== url) event.preventDefault();
  });
  contents.session.setPermissionRequestHandler((_web, permission, respond) =>
    respond(permission === 'clipboard-sanitized-write'),
  );
  contents.session.on('will-download', (event) => event.preventDefault());
  window.on('closed', () => {
    window = null;
  });
  if (!hidden) window.once('ready-to-show', () => window?.show());
  await window.loadURL(url);
  if (checking) {
    const ok = await contents.executeJavaScript(
      "document.title === 'Blessing Kart Racing' && !!document.querySelector('#game-canvas') && document.querySelector('script[type=module]')?.src === location.origin + '/src/main.js'",
    );
    // Exercise the actual one-click server dashboard in the packaged UI.
    const hosting = await contents.executeJavaScript(`new Promise((resolve) => {
      const deadline = Date.now() + 20000;
      let clicked = false;
      const tick = async () => {
        const button = document.querySelector('.title-server');
        if (!clicked && button) { clicked = true; button.click(); }
        if (document.querySelector('#serverState')?.dataset.active === 'true') {
          resolve(await window.bkrServer.status()); return;
        }
        if (Date.now() > deadline) { resolve({active:false}); return; }
        setTimeout(tick, 100);
      };
      tick();
    })`);
    const roomCreated = await contents.executeJavaScript(`new Promise((resolve) => {
      const ws = new WebSocket('ws://127.0.0.1:4179');
      const timer = setTimeout(() => { ws.close(); resolve(false); }, 4000);
      ws.onopen = () => ws.send(JSON.stringify({
        type: 'create', character: 0, kit: 'Classic', course: 'bay', laps: 3
      }));
      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          if (message.type === 'room') {
            clearTimeout(timer);
            ws.close();
            resolve(/^[0-9]{6}$/.test(message.code) && message.players.length === 1);
          }
        } catch { clearTimeout(timer); resolve(false); }
      };
      ws.onerror = () => { clearTimeout(timer); resolve(false); };
      ws.onclose = () => { clearTimeout(timer); resolve(false); };
    })`);
    const udpRoomCreated = await contents.executeJavaScript(`new Promise((resolve) => {
      const ws = new WebSocket('ws://' + location.host + '/multiplayer/udp?target=127.0.0.1:7777');
      const timer = setTimeout(() => { ws.close(); resolve(false); }, 12000);
      ws.onopen = () => ws.send(JSON.stringify({
        type: 'create', character: 0, kit: 'Classic', course: 'bay', laps: 5
      }));
      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          if (message.type === 'room') {
            clearTimeout(timer); ws.close();
            resolve(/^[0-9]{6}$/.test(message.code) && message.laps === 5);
          }
        } catch { clearTimeout(timer); resolve(false); }
      };
      ws.onerror = ws.onclose = () => { clearTimeout(timer); resolve(false); };
    })`);
    const verified = await contents.executeJavaScript(`window.bkrServer.check('127.0.0.1:7777')`);
    app.exit(ok && hosting.active && hosting.udpReady && roomCreated && udpRoomCreated && verified.ok ? 0 : 2);
  }
}
app.setAppUserModelId('id.blessing.kart.racing');
if (!app.requestSingleInstanceLock()) {
  app.exit(hidden ? 3 : 0);
} else {
  app.on('second-instance', () => {
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', () => {
    stopProxy?.();
    host?.close();
    if (blocker !== undefined && powerSaveBlocker.isStarted(blocker)) powerSaveBlocker.stop(blocker);
    server?.close();
    server?.closeAllConnections();
  });
  app
    .whenReady()
    .then(start)
    .catch((error) => {
      const msg =
        error.code === 'EADDRINUSE'
          ? 'Port ' + port + ' sedang dipakai. Tutup aplikasi lain yang memakai port tersebut atau ubah PORT.'
          : error.message;
      if (!hidden) dialog.showErrorBox('Blessing Kart Racing', msg);
      else console.error(msg);
      app.exit(1);
    });
}
