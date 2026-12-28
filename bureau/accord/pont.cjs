const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('accord', { lire: () => ipcRenderer.invoke('accord-lire'), dire: x => ipcRenderer.send('accord-dire', x) });
