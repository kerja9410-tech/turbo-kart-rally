// Restrict native hosting access to four specific IPC operations.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('bkrServer', Object.freeze({
  start: () => ipcRenderer.invoke('bkr:host:start'),
  status: () => ipcRenderer.invoke('bkr:host:status'),
  check: address => ipcRenderer.invoke('bkr:host:check', address),
  copy: value => ipcRenderer.invoke('bkr:host:copy', value),
}));
