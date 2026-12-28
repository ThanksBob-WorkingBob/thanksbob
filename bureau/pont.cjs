// Ce que la page peut demander à l'application, et rien d'autre.
const { contextBridge, ipcRenderer } = require('electron');
if (process.isMainFrame) contextBridge.exposeInMainWorld('thanksbobBureau', { working: process.argv.includes('--working-bob'), maj: () => ipcRenderer.send('maj'), langue: l => ipcRenderer.send('langue', l),
  // Mode code : bureau/atelier.js décide de ce qui est permis.
  atelier: (f, ...a) => ipcRenderer.invoke('atelier', f, ...a), suivre: f => { ipcRenderer.on('atelier', (e, d) => f(d)); } });
