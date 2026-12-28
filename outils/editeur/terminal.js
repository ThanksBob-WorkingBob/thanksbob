// Terminal de WorkingBob, fait avec xterm.js (licence MIT, voir docs/atelier/LICENCES.txt).
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { WebLinksAddon } from '@xterm/addon-web-links';
import style from '@xterm/xterm/css/xterm.css';

/** `o` : taper(texte), taille(colonnes, lignes), lien(adresse). */
export function creer(parent, o) {
  if (!document.getElementById('xterm-css')) { const s = document.createElement('style'); s.id = 'xterm-css'; s.textContent = style; document.head.append(s); }
  const t = new Terminal({ fontFamily: 'ui-monospace, "Cascadia Code", Menlo, Consolas, monospace', fontSize: o.corps || 13, lineHeight: 1.25, cursorBlink: true, scrollback: 10000, macOptionIsMeta: true,
    theme: { background: '#050812', foreground: '#dde3ff', cursor: '#4d68ff', cursorAccent: '#050812', selectionBackground: '#1b2656', black: '#141820', red: '#ff9b94', green: '#86e0ac', yellow: '#f0c96a', blue: '#86b4ff', magenta: '#c69aff', cyan: '#6fd0dd', white: '#d5dbe4', brightBlack: '#6f7c8d', brightRed: '#ffb8b2', brightGreen: '#a9ecc5', brightYellow: '#f8dd97', brightBlue: '#aecbff', brightMagenta: '#dabfff', brightCyan: '#9be4ed', brightWhite: '#ffffff' } });
  const f = new FitAddon(); t.loadAddon(f); t.loadAddon(new WebLinksAddon((e, u) => o.lien(u)));
  t.open(parent);
  // Ctrl+C copie s'il y a un texte choisi ; Ctrl+V colle. Sinon, tout va au terminal.
  t.attachCustomKeyEventHandler(e => {
    if (e.type !== 'keydown' || !e.ctrlKey || e.altKey || e.metaKey) return true;
    const k = e.key.toLowerCase();
    if (k === 'v') return false;
    if (k === 'c' && t.hasSelection()) { navigator.clipboard.writeText(t.getSelection()).catch(() => {}); t.clearSelection(); e.preventDefault(); return false; }
    return k !== 'j';
  });
  t.onData(o.taper); t.onResize(r => o.taille(r.cols, r.rows));
  const ajuste = () => { if (parent.clientWidth > 40 && parent.clientHeight > 20) f.fit(); }, vue = new ResizeObserver(ajuste); vue.observe(parent); ajuste();
  return {
    ecrire: (x, fait) => t.write(x, fait), focus: () => t.focus(), cols: t.cols, rows: t.rows, taille: () => [t.cols, t.rows],
    /** Le passage choisi, sinon les dernières lignes. */
    lire() { const s = t.getSelection(); if (s.trim()) return s; const b = t.buffer.active, l = []; for (let i = 0; i < b.length; i++) l.push(b.getLine(i).translateToString(true)); return l.join('\n').trimEnd().split('\n').slice(-60).join('\n'); },
    fermer() { vue.disconnect(); t.dispose(); },
  };
}
