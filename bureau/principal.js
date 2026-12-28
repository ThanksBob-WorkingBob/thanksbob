// Application de bureau : une fenêtre qui affiche la version web embarquée (dossier docs/), sans Internet.
import { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol, session, shell, systemPreferences } from 'electron';
import { createReadStream, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { Readable } from 'node:stream';
import { runInNewContext } from 'node:vm';

const DOCS = app.isPackaged ? join(process.resourcesPath, 'docs') : join(import.meta.dirname, '..', 'docs');
// Ne jamais changer cette adresse : les IA installées et les discussions y sont rattachées.
const ORIGINE = 'bob://thanksbob', ACCUEIL = ORIGINE + '/';
const SITE = 'https://mcofirty.github.io', DEPOT = 'mcofirty/thanksbob';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8', '.gz': 'application/gzip' };

protocol.registerSchemesAsPrivileged([{ scheme: 'bob', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true, codeCache: true } }]);
if (process.env.THANKSBOB_DONNEES) app.setPath('userData', process.env.THANKSBOB_DONNEES); // essais

let fenetre = null, enAttente = '';

/** Donne à la page les fichiers embarqués, et eux seuls. */
function fichier(demande) {
  const u = new URL(demande.url);
  let chemin; try { chemin = decodeURIComponent(u.pathname); } catch { return new Response('', { status: 400 }); }
  const f = normalize(join(DOCS, chemin === '/' ? 'index.html' : chemin));
  if (u.origin !== ORIGINE && u.host !== 'thanksbob' || !f.startsWith(DOCS + sep) || !existsSync(f) || !statSync(f).isFile()) return new Response('Introuvable', { status: 404 });
  return new Response(Readable.toWeb(createReadStream(f)), { headers: {
    'Content-Type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream', 'Content-Length': String(statSync(f).size),
    // Autorise le calcul sur plusieurs cœurs.
    'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Resource-Policy': 'same-origin',
  } });
}

/** Les services connaissent l'adresse du site, pas « bob:// » : l'application se présente comme lui. Leurs refus restent des refus. */
function presenter(s) {
  const suivies = new Map(), filtre = { urls: ['https://*/*', 'http://*/*'] };
  s.webRequest.onBeforeSendHeaders(filtre, (d, suite) => {
    const h = d.requestHeaders, k = Object.keys(h).find(x => x.toLowerCase() === 'origin');
    if (k && h[k] === ORIGINE) {
      const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(new URL(d.url).hostname);
      h[k] = local ? 'http://localhost' : SITE;
      suivies.set(d.id, h[k]);
    }
    suite({ requestHeaders: h });
  });
  s.webRequest.onHeadersReceived(filtre, (d, suite) => {
    const o = suivies.get(d.id), h = d.responseHeaders, k = o && Object.keys(h).find(x => x.toLowerCase() === 'access-control-allow-origin');
    if (k && h[k][0] === o) h[k] = [ORIGINE];
    suite({ responseHeaders: h });
  });
  const oublier = d => suivies.delete(d.id);
  s.webRequest.onCompleted(filtre, oublier); s.webRequest.onErrorOccurred(filtre, oublier);
}

const dehors = url => { try { if (['https:', 'http:', 'mailto:'].includes(new URL(url).protocol)) shell.openExternal(url); } catch {} };

/** Retour d'une connexion : le site ouvre « thanksbob://retour?… ». Seul un retour marqué « apple. » est suivi. */
function retour(lien) {
  let u; try { u = new URL(lien); } catch { return; }
  if (u.protocol !== 'thanksbob:' || !/[?#&]state=apple\./.test(u.search + u.hash)) return;
  const cible = ACCUEIL + u.search + u.hash;
  if (!fenetre) { enAttente = cible; if (app.isReady()) ouvrir(); return; }
  fenetre.loadURL(cible); montrer();
}
const montrer = () => { if (!fenetre) return ouvrir(); if (fenetre.isMinimized()) fenetre.restore(); fenetre.show(); fenetre.focus(); };

const PLACE = () => join(app.getPath('userData'), 'fenetre.json');
function ouvrir() {
  let p = {}; try { p = JSON.parse(readFileSync(PLACE(), 'utf8')); } catch {}
  fenetre = new BrowserWindow({
    width: p.width || 1180, height: p.height || 780, minWidth: 380, minHeight: 560, title: 'Thanks Bob', backgroundColor: '#080a17', autoHideMenuBar: true,
    // Une réponse continue de s'écrire quand la fenêtre est cachée.
    webPreferences: { preload: join(import.meta.dirname, 'pont.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false,
      spellcheck: false }, // le correcteur téléchargerait ses dictionnaires chez Google
  });
  if (p.max) fenetre.maximize();
  const w = fenetre.webContents;
  w.setWindowOpenHandler(({ url }) => { dehors(url); return { action: 'deny' }; });
  w.on('will-navigate', e => { if (!e.url.startsWith(ACCUEIL)) { e.preventDefault(); dehors(e.url); } });
  // Une IA trop lourde peut arrêter la page : on la rouvre en le disant.
  w.on('render-process-gone', (e, d) => { if (d.reason !== 'clean-exit') fenetre?.loadURL(ACCUEIL + '?memoire=1'); });
  fenetre.on('close', () => { try { const { width, height } = fenetre.getNormalBounds(); writeFileSync(PLACE(), JSON.stringify({ width, height, max: fenetre.isMaximized() })); } catch {} });
  fenetre.on('closed', () => { fenetre = null; });
  fenetre.loadURL(enAttente || ACCUEIL); enAttente = '';
}

/** Langue des menus : celle que la page annonce, sinon celle de l'ordinateur. Les textes sont dans docs/js/langues/. */
const LANGUES = ['fr', 'en', 'es', 'de', 'ja', 'ko'];
let dico = {};
function parler(l) {
  l = LANGUES.includes(l) ? l : 'en'; dico = {};
  if (l !== 'fr') try { const x = {}; runInNewContext(readFileSync(join(DOCS, 'js', 'langues', l + '.js'), 'utf8'), x); dico = x.DICO; } catch (e) { console.error(e); }
  menu();
}
const L = (t, ...v) => { const k = t.reduce((a, x, i) => a + '{' + (i - 1) + '}' + x); return (dico[k] || k).replace(/\{(\d)\}/g, (m, i) => v[i]); };

/** Une nouvelle version est annoncée, jamais installée sans la personne. */
async function chercherMaj(dire) {
  try {
    const r = await net.fetch(`https://api.github.com/repos/${DEPOT}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const v = /^v(\d+)\.(\d+)/.exec((await r.json()).tag_name), ici = app.getVersion().split('.');
    if (v && (+v[1] > +ici[0] || +v[1] === +ici[0] && +v[2] > +ici[1])) {
      const { response } = await dialog.showMessageBox(fenetre, { type: 'info', message: L`La version ${v[1] + '.' + v[2]} est disponible.`, detail: L`Vos discussions et vos IA installées sont gardées.`, buttons: [L`Télécharger`, L`Plus tard`], defaultId: 0, cancelId: 1 });
      if (response === 0) dehors(SITE + '/thanksbob/site/#bureau');
    } else if (dire) dialog.showMessageBox(fenetre, { type: 'info', message: L`Thanks Bob est à jour.`, buttons: [L`Fermer`] });
  } catch (e) { console.error(e); if (dire) dialog.showMessageBox(fenetre, { type: 'info', message: L`La recherche de mise à jour ne répond pas.`, detail: L`Vérifiez votre connexion et réessayez.`, buttons: [L`Fermer`] }); }
}

function menu() {
  const mac = process.platform === 'darwin', r = (role, label) => ({ role, label }), t = { type: 'separator' };
  const maj = { label: L`Chercher une mise à jour…`, click: () => { montrer(); chercherMaj(true); } };
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...mac ? [{ label: 'Thanks Bob', submenu: [r('about', L`À propos de Thanks Bob`), maj, t, r('hide', L`Masquer Thanks Bob`), r('hideOthers', L`Masquer les autres`), r('unhide', L`Tout afficher`), t, r('quit', L`Quitter Thanks Bob`)] }] : [],
    { label: L`Fichier`, submenu: [mac ? r('close', L`Fermer la fenêtre`) : r('quit', L`Quitter`)] },
    { label: L`Édition`, submenu: [r('undo', L`Annuler l’action`), r('redo', L`Rétablir`), t, r('cut', L`Couper`), r('copy', L`Copier`), r('paste', L`Coller`), r('selectAll', L`Tout sélectionner`)] },
    { label: L`Présentation`, submenu: [r('zoomIn', L`Agrandir`), r('zoomOut', L`Réduire`), r('resetZoom', L`Taille normale`), t, r('togglefullscreen', L`Plein écran`)] },
    { label: L`Aide`, submenu: [...mac ? [] : [maj], { label: L`Site de Thanks Bob`, click: () => dehors(SITE + '/thanksbob/site/') }] },
  ]));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.setAppUserModelId('app.thanksbob.bureau');
  if (app.isPackaged) app.setAsDefaultProtocolClient('thanksbob');
  const lien = l => l.find(x => x.startsWith('thanksbob://'));
  app.on('open-url', (e, url) => { e.preventDefault(); retour(url); });
  app.on('second-instance', (e, args) => { const l = lien(args); if (l) retour(l); else montrer(); });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
  app.on('activate', () => { if (app.isReady()) montrer(); });
  app.whenReady().then(() => {
    const s = session.defaultSession, nous = u => typeof u === 'string' && (u === ORIGINE || u.startsWith(ACCUEIL));
    protocol.handle('bob', fichier);
    presenter(s);
    // L'aperçu des projets codés par l'IA, dans un cadre isolé, n'obtient jamais le micro ni les notifications.
    const PERMIS = ['media', 'notifications', 'clipboard-sanitized-write', 'persistent-storage', 'fullscreen'];
    s.setPermissionCheckHandler((w, p, origine, d) => PERMIS.includes(p) && d.isMainFrame && nous(origine));
    s.setPermissionRequestHandler(async (w, p, ok, d) => {
      if (!PERMIS.includes(p) || !d.isMainFrame || !nous(d.requestingUrl)) return ok(false);
      if (p === 'media' && process.platform === 'darwin') for (const m of d.mediaTypes || []) if (!await systemPreferences.askForMediaAccess(m === 'video' ? 'camera' : 'microphone')) return ok(false);
      ok(true);
    });
    ipcMain.on('maj', e => { if (nous(e.senderFrame?.url)) chercherMaj(true); });
    ipcMain.on('langue', (e, l) => { if (nous(e.senderFrame?.url)) parler(String(l)); });
    parler(app.getLocale().slice(0, 2));
    const l = lien(process.argv); if (l) retour(l);
    if (!fenetre) ouvrir();
    if (app.isPackaged && !process.env.THANKSBOB_DONNEES) setTimeout(() => chercherMaj(false), 5000);
  });
}
