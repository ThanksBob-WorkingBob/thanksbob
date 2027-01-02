// Ce que la personne a accepté : les conditions d'utilisation, puis le terminal, le micro et les notifications.
// La fenêtre est à part : la page de l'application ne peut ni la lire, ni répondre à la place de la personne.
import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { EDITION, autorisations, conditions } from './conditions.js';

const ESSAI = process.env.WORKINGBOB_DONNEES && !process.env.WORKINGBOB_ACCORD; // les essais automatiques ne voient pas cette fenêtre, sauf le sien
export function accords({ L, fenetre }) {
  const LIEU = () => join(app.getPath('userData'), 'accords.json');
  let a = null, w = null, suite = null;
  const lire = () => { if (!a) try { a = JSON.parse(readFileSync(LIEU(), 'utf8')) || {}; } catch { a = ESSAI ? { v: EDITION, micro: true, notifs: true } : {}; } return a; };
  const garder = x => { a = { ...lire(), ...x }; try { writeFileSync(LIEU(), JSON.stringify(a)); } catch (e) { console.error(e); } };
  const accepte = () => lire().v === EDITION, permis = k => lire()[k] === true;
  const texte = () => ({ langue: app.getLocale().slice(0, 2),
    // Acceptées dans l'installeur de Windows (installeur.nsh) : seules les autorisations restent à choisir.
    deja: accepte() || existsSync(join(dirname(process.execPath), 'conditions-' + EDITION)),
    conditions: conditions(L), autorisations: autorisations(L).map(([k, t, d]) => [k, t, d, permis(k)]),
    mots: { conditions: L`Conditions d’utilisation`, autorisations: L`Autorisations`, choix: L`Choisissez ce que l’application peut utiliser. Vous pourrez changer d’avis dans les paramètres.`, lu: L`J’ai lu et j’accepte les conditions d’utilisation`, ok: L`Accepter et continuer`, fin: accepte() ? L`Enregistrer` : L`Continuer`, non: accepte() ? L`Annuler` : L`Quitter` } });
  const nous = e => w && !w.isDestroyed() && e.sender === w.webContents;
  ipcMain.handle('accord-lire', e => nous(e) ? texte() : null);
  ipcMain.on('accord-dire', (e, x) => {
    if (!nous(e)) return;
    if (x) { garder({ v: EDITION, le: new Date().toISOString(), ...Object.fromEntries(autorisations(L).map(([k]) => [k, x[k] === true])) }); const f = suite; suite = null; f?.(); }
    w.close();
  });
  /** Ouvre la fenêtre. `apres` : ce qui attend l'accord. Refuser au premier démarrage ferme l'application. */
  function ouvrir(apres) {
    suite = apres || null;
    if (w) { w.show(); w.focus(); return; }
    const p = fenetre();
    w = new BrowserWindow({ width: 640, height: 720, minWidth: 420, minHeight: 480, title: 'Working Bob', backgroundColor: '#070a18', autoHideMenuBar: true, ...p ? { parent: p, modal: true } : {},
      webPreferences: { preload: join(import.meta.dirname, 'accord', 'pont.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false } });
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', e => e.preventDefault());
    w.on('closed', () => { w = null; if (!accepte()) app.quit(); });
    w.loadFile(join(import.meta.dirname, 'accord', 'index.html'));
  }
  /** Autorisation déjà donnée, sinon demandée une fois. Un oui est gardé : la question ne revient pas. */
  async function demande(k, message, detail, oui) {
    if (permis(k)) return true;
    const p = fenetre(), x = await dialog.showMessageBox(...p ? [p] : [], { type: 'question', noLink: true, defaultId: 0, cancelId: 1, message, detail, buttons: [oui, L`Annuler`] });
    if (x.response !== 0) return false;
    garder({ [k]: true }); return true;
  }
  /** Les commandes que la personne a toujours autorisées, dépôt par dépôt (son dossier). Le mot exact, rien d'approchant. */
  const toujours = d => { const l = lire().cmds?.[d]; return Array.isArray(l) ? l : []; };
  const autoriser = (d, cmd) => { if (!toujours(d).includes(cmd)) garder({ cmds: { ...lire().cmds, [d]: [...toujours(d), cmd].slice(-200) } }); };
  const oublier = (d, cmd) => { const cmds = { ...lire().cmds, [d]: toujours(d).filter(x => x !== cmd) }; if (!cmds[d].length) delete cmds[d]; garder({ cmds }); };
  return { accepte, permis, demande, ouvrir, donner: k => garder({ [k]: true }), toujours, autoriser, oublier, toutes: () => Object.keys(lire().cmds || {}).flatMap(d => toujours(d).map(c => [d, c])) };
}
