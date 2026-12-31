// Ce que la page peut demander à l'application, et rien d'autre.
const { contextBridge, ipcRenderer } = require('electron');
if (process.isMainFrame) contextBridge.exposeInMainWorld('thanksbobBureau', { working: process.argv.includes('--working-bob'), maj: () => ipcRenderer.send('maj'), langue: l => ipcRenderer.send('langue', l), langues: () => ipcRenderer.invoke('langues'), installee: process.argv.find(x => x.startsWith('--langue='))?.slice(9) || '',
  // Barre du haut : les boutons de la fenêtre sont posés dans la page.
  ...process.argv.includes('--barre-unie') ? { barre: { couleurs: (fond, encre) => ipcRenderer.send('barre', fond, encre), menu: (x, y) => ipcRenderer.send('barre-menu', x, y), menus: () => ipcRenderer.invoke('barre-menus'), choisir: (i, j) => ipcRenderer.send('barre-choix', i, j), ...process.platform === 'linux' ? { fenetre: k => ipcRenderer.send('barre-fenetre', k) } : {} } } : {},
  // Mode code : bureau/atelier.js décide de ce qui est permis.
  atelier: (f, ...a) => ipcRenderer.invoke('atelier', f, ...a), suivre: f => { ipcRenderer.on('atelier', (e, d) => f(d)); } });
