const { app, BrowserWindow, dialog, Menu } = require('electron');
const { once } = require('node:events');
const checking = app.commandLine.hasSwitch('check-startup');
const hidden = checking || app.commandLine.hasSwitch('hidden-test');
const port = Number(process.env.PORT || 4178);
let window, server, roomServer, stopRooms;
async function start() {
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid PORT');
  process.env.PORT = String(port);
  ({ server } = await import('./server.mjs'));
  if (!server.listening) await once(server, 'listening');
  try {
    const rooms = await import('./multiplayer/server.mjs');
    roomServer = await rooms.startMultiplayer({ port: 4179, host: '127.0.0.1' });
    stopRooms = rooms.stopMultiplayer;
  } catch (error) {
    // Offline play and the local Blessfinity adapter remain available.
    console.warn('Local multiplayer server unavailable:', error);
  }
  const url = 'http://127.0.0.1:' + port + '/';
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
    app.exit(ok && roomServer?.listening && roomCreated ? 0 : 2);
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
    server?.close();
    server?.closeAllConnections();
    if (roomServer) stopRooms?.();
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
