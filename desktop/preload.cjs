// Restrict native hosting access to four specific IPC operations.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('bkrServer', Object.freeze({
  start: () => ipcRenderer.invoke('bkr:host:start'),
  status: () => ipcRenderer.invoke('bkr:host:status'),
  stop: () => ipcRenderer.invoke('bkr:host:stop'),
  legacy: () => ipcRenderer.invoke('bkr:host:legacy'),
  firewall: allow => ipcRenderer.invoke('bkr:host:firewall', allow === true),
  check: address => ipcRenderer.invoke('bkr:host:check', address),
  copy: value => ipcRenderer.invoke('bkr:host:copy', value),
}));
