const { app, BrowserWindow, dialog, Menu, ipcMain, clipboard, powerSaveBlocker } = require('electron');
const { join } = require('node:path');
const { once } = require('node:events');
const { firewall } = require('./firewall.cjs');
const checking = app.commandLine.hasSwitch('check-startup');
const hidden = checking || app.commandLine.hasSwitch('hidden-test');
const port = Number(process.env.PORT || 4178);
let window, server, host, stopProxy, blocker, closingApproved = false, askingToClose = false;
async function confirmStop() {
  const players = host?.status().players || 0;
  if (!players) return true;
  const { response } = await dialog.showMessageBox(window, {
    type:'warning', buttons:['Batal', 'Matikan server'], defaultId:0, cancelId:0,
    title:'Server LAN masih digunakan',
    message:'Ada ' + players + ' pemain yang terhubung. Mematikan server akan memutuskan mereka.',
  });
  return response === 1;
}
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
  ipcMain.handle('bkr:host:stop', async event => {
    trusted(event);
    if (!(await confirmStop())) return host.status();
    const state = await host.stop();
    if (blocker !== undefined && powerSaveBlocker.isStarted(blocker)) powerSaveBlocker.stop(blocker);
    blocker = undefined;
    return state;
  });
  ipcMain.handle('bkr:host:legacy', event => { trusted(event); return host.enableLegacy(); });
  ipcMain.handle('bkr:host:firewall', (event, allow) => {
    trusted(event);
    const state = host.status();
    return firewall(state.port, allow === true);
  });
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
  window.on('close', async event => {
    if (closingApproved || !host?.status().players) return;
    event.preventDefault();
    if (askingToClose) return;
    askingToClose = true;
    try {
      if (await confirmStop()) { closingApproved = true; window?.close(); }
    } finally { askingToClose = false; }
  });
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
    const run = code => contents.executeJavaScript(code);
    const waitFor = expression => run(`new Promise((resolve, reject) => {
      const until = Date.now() + 45000;
      const tick = () => {
        try { const value = (${expression}); if (value) return resolve(value); }
        catch {}
        if (Date.now() > until) return reject(Error('UI timeout: ' + ${JSON.stringify(expression)}));
        setTimeout(tick, 100);
      }; tick();
    })`);
    const click = selector => run('document.querySelector(' + JSON.stringify(selector) + ').click()');
    const peers = [];
    const waitNode = async test => {
      const until = Date.now() + 15000;
      while (!test()) {
        if (Date.now() > until) throw Error('Peer timeout');
        await new Promise(resolve => setTimeout(resolve, 50));
      }
    };
    const peer = async code => {
      const WebSocket = require('./multiplayer/node_modules/ws');
      const ws = new WebSocket('ws://127.0.0.1:' + hostingPort);
      peers.push(ws);
      ws.on('message', bytes => {
        const message = JSON.parse(bytes.toString());
        ws[message.type] = message;
        if (message.type === 'load') ws.send(JSON.stringify({ type:'loaded' }));
      });
      await once(ws, 'open');
      ws.send(JSON.stringify({ type:code ? 'join' : 'create', code, character:0, kit:'Classic', course:'bay', laps:1 }));
      await waitNode(() => ws.room);
      return ws;
    };
    let hostingPort;
    try {
      await waitFor("window.__game?.state === 'title' && !!document.querySelector('.title-server')");
      const visible = await run("['.title-solo','.title-server','.title-multiplayer'].every(s => { const e=document.querySelector(s); return e && e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== 'hidden'; })");
      await click('.title-solo');
      await waitFor("window.__game.state === 'select'");
      await click('.race-btn');
      await waitFor("window.__game.state === 'intro'");
      await run('window.__game.skipIntro()');
      await run('window.__game.world.race.update(4)');
      await waitFor("window.__game.state === 'racing'");
      await run('window.__game.goToTitle()');
      await waitFor("window.__game.state === 'title'");
      await click('.title-server');
      await waitFor("document.querySelector('#serverState')?.dataset.active === 'true'");
      const hosting = await host.status();
      hostingPort = hosting.port;
      const lan = hosting.lanAddresses[0];
      const lanReachable = !lan || (await control.probeWs('ws://' + lan)).ok;
      await click('#useLocal');
      await waitFor("window.__game.online.connected");
      await click('#create');
      await waitFor("!document.querySelector('section#room').hidden && /^[0-9]{6}$/.test(document.querySelector('#number').textContent)");
      const code = await run("document.querySelector('#number').textContent");
      const guest = await peer(code);
      await click('#ready');
      guest.send(JSON.stringify({ type:'ready', ready:true }));
      await waitFor("!document.querySelector('#start').disabled");
      await click('#start');
      await waitFor("!!window.__game.online.startTime");
      await run('window.__game.goToTitle()');
      await waitFor("window.__game.state === 'title'");
      const owner = await peer();
      await click('.title-multiplayer');
      await waitFor("!!document.querySelector('#online[open] #playerName')");
      await run('document.querySelector("#endpoint").value = ' + JSON.stringify(hosting.localAddress));
      await click('#connectServer');
      await waitFor("window.__game.online.connected");
      await click('#listRooms');
      const ownerCode = owner.room.code;
      await waitFor("Array.from(document.querySelectorAll('#availableRooms button')).some(e => e.textContent.startsWith('" + ownerCode + "'))");
      await run("Array.from(document.querySelectorAll('#availableRooms button')).find(e => e.textContent.startsWith('" + ownerCode + "')).click()");
      await waitFor("!document.querySelector('section#room').hidden && document.querySelector('#number').textContent === '" + ownerCode + "'");
      await click('#exitRoom');
      await click('#leave');
      for (const ws of peers) ws.terminate();
      await waitNode(() => host.status().players === 0);
      await click('.title-server');
      await waitFor("document.querySelector('#serverState')?.dataset.active === 'true'");
      await click('#stopServer');
      await waitFor("document.querySelector('#serverState')?.dataset.active === 'false'");
      await click('#serverRetry');
      await waitFor("document.querySelector('#serverState')?.dataset.active === 'true'");
      await click('#serverBack');
      await click('.title-multiplayer');
      await waitFor("!!document.querySelector('#online[open] #playerName')");
      await click('#leave');
      await host.stop();
      app.exit(ok && visible && hosting.active && lanReachable ? 0 : 2);
    } catch (error) { console.error(error); app.exit(2); }
    finally { for (const ws of peers) ws.terminate(); }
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
