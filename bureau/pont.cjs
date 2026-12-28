// Ce que la page peut demander à l'application, et rien d'autre.
const { contextBridge, ipcRenderer } = require('electron');
if (process.isMainFrame) contextBridge.exposeInMainWorld('thanksbobBureau', { maj: () => ipcRenderer.send('maj'), langue: l => ipcRenderer.send('langue', l) });
