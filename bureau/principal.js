// Application de bureau : une fenêtre qui affiche la version web embarquée (dossier docs/), sans Internet.
import { app, BrowserWindow, desktopCapturer, dialog, globalShortcut, ipcMain, Menu, nativeImage, net, protocol, session, shell, systemPreferences, Tray, webContents } from 'electron';
import paquetMaj from 'electron-updater';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { Readable } from 'node:stream';
import { accords as faireAccords } from './accords.js';
import { atelier } from './atelier.js';
import { plusHaute } from './canal.js';
import { dictionnaire, langues, releve } from './langues.js';

const DOCS = app.isPackaged ? join(process.resourcesPath, 'docs') : join(import.meta.dirname, '..', 'docs');
// Ne jamais changer cette adresse : les IA installées et les discussions y sont rattachées.
const ORIGINE = 'bob://thanksbob', ACCUEIL = ORIGINE + '/';
const SITE = 'https://app.thanksbob.app';
// Deux applications sortent de ce dossier : Thanks Bob, et Working Bob (workingbob.cjs), qui s'ouvre sur le code.
const WORKING = app.getName() === 'Working Bob' || !app.isPackaged && process.argv.includes('--working'), NOM = WORKING ? 'Working Bob' : 'Thanks Bob';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.webm': 'video/webm', '.png': 'image/png', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8', '.gz': 'application/gzip' };

protocol.registerSchemesAsPrivileged([{ scheme: 'bob', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true, codeCache: true } }]);
// Un seul dossier de données pour les deux : même compte, et une IA installée une fois sert aux deux.
if (app.isPackaged) app.setPath('userData', join(app.getPath('appData'), 'Thanks Bob'));
if (process.env.THANKSBOB_DONNEES) app.setPath('userData', process.env.THANKSBOB_DONNEES); // essais

// Une fenêtre par application, dans un seul programme : la première ouverte montre aussi la fenêtre de l'autre. « fenetre » est la dernière utilisée.
const ouvertes = new Map(), ateliers = new Map(), sources = new WeakMap();   // sources : l'écran choisi pour une vidéo, une fois
let fenetre = null, enAttente = '', quitte = false;
// Ce qui vient d'être tapé dans l'éditeur s'écrit avant qu'une fenêtre parte. La page dit quand il lui reste à écrire (« sale »), puis quand c'est fait (« range »).
const sales = new Set(), rangements = new Map();
function ranger(f) {
  const w = f.isDestroyed() ? null : f.webContents; if (!w || w.isDestroyed() || !sales.has(w)) return Promise.resolve(true);
  if (!rangements.has(w)) {
    let fin; const p = new Promise(ok => { const t = setTimeout(() => ok(false), 5000); fin = v => { clearTimeout(t); ok(v); }; w.once('destroyed', () => fin(true)); w.send('atelier', { ferme: 1 }); }).then(async fait => {
      rangements.delete(w); if (fait || f.isDestroyed()) { sales.delete(w); return true; }
      // L'écriture a raté, ou la page ne répond plus : la personne choisit, la fenêtre ne reste jamais bloquée.
      if (f.isMinimized()) f.restore(); f.show();
      const r = await dialog.showMessageBox(f, { type: 'warning', noLink: true, message: L`Ce que vous venez d’écrire n’a pas pu être enregistré.`, detail: L`Revenez à la fenêtre pour le copier ou réessayer. Si vous fermez maintenant, ce texte est perdu.`, buttons: [L`Revenir à la fenêtre`, L`Fermer sans enregistrer`], defaultId: 0, cancelId: 0 });
      if (r.response !== 1) return false; sales.delete(w); return true;
    });
    p.fin = fin; rangements.set(w, p);
  }
  return rangements.get(w);
}
const toutRanger = async () => (await Promise.all(BrowserWindow.getAllWindows().map(ranger))).every(Boolean);

// Les langues : téléchargées depuis la version publiée dont l'application vient, sinon depuis l'application web. Essais : un dossier servi ici.
const ESSAI_LANGUES = process.env.THANKSBOB_DONNEES && /^http:\/\/127\.0\.0\.1:\d+\/$/.exec(process.env.THANKSBOB_LANGUES || '')?.[0];
const LG = langues({ docs: ESSAI_LANGUES ? '' : DOCS, lieu: join(app.getPath('userData'), 'langues'), fetch: (...a) => net.fetch(...a),
  empreintes: app.isPackaged ? JSON.parse(readFileSync(join(import.meta.dirname, 'langues.json'), 'utf8')) : releve(DOCS),
  sources: l => ESSAI_LANGUES ? [ESSAI_LANGUES + `langue-${l}.js`] : [`${PUBLIE}download/${marque()}/langue-${l}.js`, `${SITE}/js/langues/${l}.js`] });
const marque = () => { const t = readFileSync(join(DOCS, 'js', 'config.js'), 'utf8'), n = k => new RegExp(k + " = '([\\d.]+)'").exec(t)[1]; return `v${n('VERSION')}-wb${n('VERSION_WB')}${/-avance\.\d+$/.exec(app.getVersion())?.[0] || ''}`; };
const lireMot = f => { try { return /^[a-z]{2}/.exec(readFileSync(f, 'utf8'))?.[0] || ''; } catch { return ''; } };
/** La langue du site d'où vient l'installeur (installeur.nsh, variantes.js), et la dernière choisie dans l'application. */
const INSTALLEE = process.env.THANKSBOB_DONNEES && process.env.THANKSBOB_LANGUE || lireMot(join(dirname(process.execPath), 'langue')), CHOISIE = join(app.getPath('userData'), 'langues', 'choisie');

/** Donne à la page les fichiers embarqués, et eux seuls. */
async function fichier(demande) {
  const u = new URL(demande.url);
  let chemin; try { chemin = decodeURIComponent(u.pathname); } catch { return new Response('', { status: 400 }); }
  const l = u.host === 'thanksbob' && /^\/js\/langues\/([a-z]{2})\.js$/.exec(chemin)?.[1];
  if (l) { await LG.pret(l); const t = LG.lire(l); return new Response(t || 'Introuvable', { status: t ? 200 : 404, headers: { 'Content-Type': TYPES['.js'], 'Cache-Control': 'no-store', 'Cross-Origin-Resource-Policy': 'same-origin' } }); }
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
  if (/^thanksbob:\/\/workingbob\/?$/.test(lien)) { if (pret) montrer(true); else debut = true; return; }
  let u; try { u = new URL(lien); } catch { return; }
  if (u.protocol !== 'thanksbob:' || !/[?#&]state=apple\./.test(u.search + u.hash)) return;
  const cible = ACCUEIL + u.search + u.hash;
  if (!fenetre) { enAttente = cible; if (app.isReady()) ouvrir(); return; }
  fenetre.loadURL(cible); montrer();
}
const montrer = (working = fenetre ? fenetre.working : WORKING) => { const f = ouvertes.get(working); if (!f) return ouvrir(working); if (f.isMinimized()) f.restore(); f.show(); f.focus(); };
let debut = WORKING, pret = false;

/** Le mini logo près de l'horloge, tant que l'application tourne, fenêtre ouverte, réduite ou cachée. Un clic la ramène. Sur Mac, le Dock le fait déjà. */
let mini = null;
function pres() {
  if (process.platform === 'darwin') return null;
  if (!mini) try {
    // Une image par taille d'écran : le logo reste net à 100 %, 125 %, 150 % et 200 %.
    const grand = nativeImage.createFromPath(join(DOCS, 'img', WORKING ? 'working-bob-mini.png' : 'web-192.png')), i = nativeImage.createEmpty(), base = WIN ? 16 : 22;
    for (const scaleFactor of [1, 1.25, 1.5, 2, 3]) { const width = Math.round(base * scaleFactor); i.addRepresentation({ scaleFactor, width, height: width, buffer: grand.resize({ width, height: width, quality: 'best' }).toPNG() }); }
    mini = new Tray(i); mini.setToolTip(NOM); mini.on('click', () => montrer()); app.mini = mini;   // les essais le retrouvent là
  } catch (e) { console.error(e); mini = null; }
  mini?.setContextMenu(Menu.buildFromTemplate([{ label: WORKING ? L`Ouvrir Working Bob` : L`Ouvrir Thanks Bob`, click: () => montrer() }, { type: 'separator' }, { label: L`Quitter`, click: () => app.quit() }]));
  return mini;
}

// Raccourci Quitter (Paramètres, Général) : tout de suite, en appuyant deux fois, ou en gardant les touches enfoncées.
let modeQuitter = '', appui = 0, dernier = 0;
function toucheQuitter(f, tenu) {
  const t = Date.now();
  if (!modeQuitter || tenu && appui && t - appui > 900 || !tenu && dernier && t - dernier < 1500) return app.quit();
  if (!tenu) { appui = dernier = t; f.webContents.send('atelier', { quitter: modeQuitter }); }
}
/** Capture sans changer d'application : la fenêtre au premier plan, la première que l'ordinateur donne qui n'est pas à nous. */
function raccourci(t, dire) {
  globalShortcut.unregisterAll(); if (typeof t !== 'string' || !t) return false;
  if (!/^(?:(?:CommandOrControl|Alt|Shift|Super)\+){1,3}(?:[A-Z0-9]|F\d{1,2})$/.test(t)) return false;
  try { return globalShortcut.register(t, async () => {
    const nous = new Set(BrowserWindow.getAllWindows().map(x => x.getMediaSourceId())), l = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 2560, height: 1600 } }).catch(() => []);
    const x = l.find(x => !nous.has(x.id) && !x.thumbnail.isEmpty()); dire({ capture: x ? { id: x.id, nom: x.name.slice(0, 80), image: x.thumbnail.toDataURL() } : null });
  }); } catch (e) { console.error(e); return false; }
}
// « workingbob . » dans un terminal : le dossier attend que la page le demande.
let duTerminal = '';
const depuisTerminal = l => { const d = l.find(x => x.startsWith('--dossier='))?.slice(10); if (d) { duTerminal = d; for (const [w, f] of ouvertes) if (w) f.webContents.send('atelier', { terminal: 1 }); } return !!d; };

/** Le logo de la fenêtre suit ce qu'elle montre. Sous Windows, chaque application a aussi sa place dans la barre des tâches. */
function habiller(f, working) {
  if (f.isDestroyed() || f.habit === working) return;
  f.habit = working;
  const image = join(DOCS, 'img', working ? 'working-bob-512.png' : 'web-512.png');
  try { process.platform === 'darwin' ? app.dock?.setIcon(image) : f.setIcon(image); } catch (e) { console.error(e); }
  if (process.platform === 'win32') f.setAppDetails({ appId: f.working ? 'app.thanksbob.workingbob' : 'app.thanksbob.bureau' });
}

// Le navigateur et ses profils (Paramètres, Navigateur) : chacun a ses propres connexions, aucun n'a de permission.
const NAVIGATEUR = /^persist:navigateur(-[a-z0-9]{1,24})?$/, durcir = p => { const nav = session.fromPartition(p); nav.setPermissionRequestHandler((w, x, ok) => ok(false)); nav.setPermissionCheckHandler(() => false); }, web = u => /^https?:\/\//i.test(u);
const UNIE = process.platform !== 'darwin', WIN = process.platform === 'win32', haut = working => working ? 39 : 51; // --barre (style.css), moins le trait du bas
const PLACE = working => join(app.getPath('userData'), working ? 'fenetre-working.json' : 'fenetre.json');
/** `fil` : une discussion montrée seule, dans une fenêtre de plus. */
function ouvrir(working = WORKING, fil = 0) {
  if (!accords.accepte()) return accords.ouvrir(() => ouvrir(working));
  let p = {}; try { p = JSON.parse(readFileSync(PLACE(working), 'utf8')); } catch {}
  const f = new BrowserWindow({
    width: fil ? 760 : p.width || 1180, height: fil ? 820 : p.height || 780, minWidth: 380, minHeight: 560, title: working ? 'Working Bob' : 'Thanks Bob', backgroundColor: working ? '#212121' : '#080a17', autoHideMenuBar: true,
    // Une seule barre en haut : la page la dessine, Windows y pose ses boutons ; sur Linux, qui les entoure d'un rond, la page dessine les siens (docs/js/barre.js).
    ...UNIE ? { titleBarStyle: 'hidden', ...WIN ? { titleBarOverlay: { color: working ? '#171717' : '#080a17', symbolColor: working ? '#ffffff' : '#dde3ff', height: haut(working) } } : {} } : {},
    // Une réponse continue de s'écrire quand la fenêtre est cachée.
    webPreferences: { preload: join(import.meta.dirname, 'pont.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, additionalArguments: [...working ? ['--working-bob'] : [], ...UNIE ? ['--barre-unie'] : [], ...LANGUES.includes(INSTALLEE) ? ['--langue=' + INSTALLEE] : []],
      webviewTag: true, // le navigateur de WorkingBob, tenu à l'écart par will-attach-webview
      spellcheck: false }, // le correcteur téléchargerait ses dictionnaires chez Google
  });
  pres(); fenetre = f; f.working = working; if (!fil) ouvertes.set(working, f); f.on('focus', () => { fenetre = f; });
  if (p.max && !fil) f.maximize();
  const w = f.webContents, code = atelier({ accords, L, fenetre: () => f.isDestroyed() ? null : f, TYPES, montrer: () => montrer(working), principal: { pres: () => !!pres(), detacher: id => ouvrir(working, id), canal, source: id => sources.set(w, id), quitter: v => { modeQuitter = v; }, sale: v => { v ? sales.add(w) : sales.delete(w); }, range: v => rangements.get(w)?.fin(v), raccourci: t => raccourci(t, d => { if (!f.isDestroyed()) f.webContents.send('atelier', d); }), dossier: () => { const d = duTerminal; duTerminal = ''; return d; } }, icone: () => join(DOCS, 'img', 'working-bob-192.png'), dire: d => { if (!f.isDestroyed()) f.webContents.send('atelier', d); } });
  ateliers.set(w, code);
  w.on('before-input-event', (e, i) => { if ((process.platform === 'darwin' ? i.meta : i.control) && !i.shift && !i.alt && i.key.toLowerCase() === 'q') { e.preventDefault(); if (i.type === 'keyDown') toucheQuitter(f, i.isAutoRepeat); } else if (i.type === 'keyUp' && i.key.toLowerCase() === 'q') appui = 0; });
  w.setWindowOpenHandler(({ url }) => { dehors(url); return { action: 'deny' }; });
  w.on('will-navigate', e => { if (!e.url.startsWith(ACCUEIL)) { e.preventDefault(); dehors(e.url); } });
  // Navigateur de WorkingBob : une page ordinaire du web, sans aucun accès à l'application, à ses données ni à l'ordinateur.
  w.on('will-attach-webview', (e, prefs, p) => {
    for (const k of ['preload', 'preloadURL']) { delete prefs[k]; delete p[k]; }
    Object.assign(prefs, { nodeIntegration: false, nodeIntegrationInSubFrames: false, contextIsolation: true, sandbox: true, webSecurity: true, webviewTag: false, spellcheck: false });
    if (!NAVIGATEUR.test(p.partition || '') || !web(p.src)) return e.preventDefault();
    durcir(p.partition);
  });
  w.on('did-attach-webview', (e, g) => {
    g.setWindowOpenHandler(({ url }) => { if (web(url)) g.loadURL(url).catch(() => {}); return { action: 'deny' }; });
    for (const n of ['will-navigate', 'will-redirect']) g.on(n, x => { if (!web(x.url)) x.preventDefault(); });
  });
  // Une IA trop lourde peut arrêter la page : on la rouvre en le disant.
  w.on('render-process-gone', (e, d) => { if (d.reason !== 'clean-exit') if (!f.isDestroyed()) f.loadURL(ACCUEIL + '?memoire=1'); });
  f.on('close', e => {
    // Réglage « Rester dans la zone de notification » : la fenêtre se cache, Bob continue.
    if (!fil && code.zoneActive() && !quitte) { e.preventDefault(); f.hide(); return; }
    if (sales.has(w)) { e.preventDefault(); const q = quitte; ranger(f).then(ok => { if (!ok || f.isDestroyed()) return; q ? app.quit() : f.close(); }); return; }
    if (fil) return;
    try { const { width, height } = f.getNormalBounds(); writeFileSync(PLACE(working), JSON.stringify({ width, height, max: f.isMaximized() })); } catch {}
  });
  // Le logo choisi (Thanks Bob ou Working Bob) : la page change son titre, l'icône de la fenêtre et du Dock suit.
  w.on('page-title-updated', (e, titre) => habiller(f, /Working Bob$/.test(titre)));
  habiller(f, working);
  w.on('did-finish-load', () => { sales.delete(w); code.toutArreter(); });
  f.on('closed', () => { sales.delete(w); if (!fil) ouvertes.delete(working); ateliers.delete(w); if (fenetre === f) fenetre = BrowserWindow.getAllWindows().find(x => x !== f && 'working' in x) || null; code.toutArreter(); });
  if (fil) return f.loadURL(ACCUEIL + '?fil=' + fil);
  f.loadURL(enAttente || ACCUEIL); enAttente = '';
}

/** Langue des menus : celle que la page annonce, sinon celle de l'ordinateur. Les textes viennent des langues téléchargées (langues.js). */
const LANGUES = ['fr', 'en', 'es', 'de', 'ja', 'ko'];
let dico = {};
function parler(l) {
  l = LANGUES.includes(l) ? l : 'en'; dico = {};
  if (l !== 'fr') dico = dictionnaire(LG.lire(l));
  menu(); if (mini) pres();
}
const L = (t, ...v) => { const k = t.reduce((a, x, i) => a + '{' + (i - 1) + '}' + x); return (dico[k] || k).replace(/\{(\d)\}/g, (m, i) => v[i]); };

const accords = faireAccords({ L, fenetre: () => fenetre });

/** Une nouvelle version se télécharge et s'installe d'ici, après l'accord de la personne. L'empreinte du fichier est vérifiée avant l'installation. */
const { autoUpdater } = paquetMaj, ESSAI_MAJ = process.env.THANKSBOB_DONNEES && process.env.THANKSBOB_FLUX; // essais : autre adresse, et « oui » à tout
autoUpdater.autoDownload = false;
autoUpdater.disableDifferentialDownload = true; autoUpdater.allowPrerelease = false; // l'avant-première a son propre chemin (flux)
autoUpdater.autoInstallOnAppQuit = process.platform === 'win32'; // sur Linux, l'ordinateur demande un mot de passe : jamais par surprise
if (ESSAI_MAJ) autoUpdater.setFeedURL({ provider: 'generic', url: ESSAI_MAJ, channel: WORKING ? 'workingbob' : 'latest' });
autoUpdater.on('error', e => console.error(e));
autoUpdater.on('download-progress', p => { if (!fenetre) return; fenetre.setProgressBar(p.percent / 100); fenetre.setTitle(L`Mise à jour : ${Math.round(p.percent)} %`); });
const demander = async (message, detail, oui, non) => ESSAI_MAJ ? true : (await dialog.showMessageBox(...fenetre ? [fenetre] : [], { type: 'info', message, detail, buttons: non ? [oui, non] : [oui], defaultId: 0, cancelId: non ? 1 : 0 })).response === 0;
let majEnCours = false;
// Le canal : stable, ou avant-première. Choisi dans les paramètres, gardé ici pour la recherche faite à l'ouverture.
const CANAL = () => join(app.getPath('userData'), 'canal.json'), PUBLIE = 'https://github.com/ThanksBob-WorkingBob/workingbob-appPC/releases/', FICHE = WORKING ? 'workingbob' : 'latest';
const canal = v => { if (v !== undefined) writeFileSync(CANAL(), JSON.stringify({ avance: v === 'avance' })); try { return JSON.parse(readFileSync(CANAL(), 'utf8')).avance ? 'avance' : ''; } catch { return ''; } };
let change = false;
async function flux() {
  if (ESSAI_MAJ) return;
  let ou = '';
  if (canal()) {
    const r = await fetch('https://api.github.com/repos/ThanksBob-WorkingBob/workingbob-appPC/releases?per_page=20', { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error('HTTP ' + r.status);
    const t = plusHaute(await r.json(), FICHE + (process.platform === 'win32' ? '' : process.platform === 'darwin' ? '-mac' : '-linux') + '.yml'); if (t) ou = PUBLIE + 'download/' + t + '/';
  }
  if (ou || change) { change = true; autoUpdater.setFeedURL({ provider: 'generic', url: ou || PUBLIE + 'latest/download/', channel: FICHE }); }
}
async function chercherMaj(dire) {
  if (majEnCours) return;
  majEnCours = true;
  let debut = false;
  try {
    await flux();
    const r = await autoUpdater.checkForUpdates(), v = r?.updateInfo.version.replace(/\.0$/, '');
    if (!r?.isUpdateAvailable) { if (dire) await demander(L`${NOM} est à jour.`, '', L`Fermer`); return; }
    if (!await demander(L`La version ${v} est disponible.`, L`Vos discussions et vos IA installées sont gardées.`, L`Mettre à jour`, L`Plus tard`)) return;
    debut = true;
    await autoUpdater.downloadUpdate();
    fini();
    if (await demander(L`La version ${v} est prête.`, L`${NOM} va se fermer, puis se rouvrir.`, L`Redémarrer`, L`Plus tard`) && await toutRanger()) autoUpdater.quitAndInstall(true, true);
  } catch (e) {
    console.error(e); fini();
    if (dire || debut) await demander(debut ? L`La mise à jour n’a pas pu être téléchargée.` : L`La recherche de mise à jour ne répond pas.`, L`Vérifiez votre connexion et réessayez.`, L`Fermer`);
  } finally { majEnCours = false; }
}
const fini = () => { fenetre?.setProgressBar(-1); fenetre?.setTitle(fenetre.habit ? 'Working Bob' : 'Thanks Bob'); };

function menu() {
  const mac = process.platform === 'darwin', r = (role, label) => ({ role, label }), t = { type: 'separator' };
  const maj = { label: L`Chercher une mise à jour…`, click: () => { montrer(); chercherMaj(true); } };
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...mac ? [{ label: 'Thanks Bob', submenu: [r('about', L`À propos de Thanks Bob`), maj, t, r('hide', L`Masquer Thanks Bob`), r('hideOthers', L`Masquer les autres`), r('unhide', L`Tout afficher`), t, { label: L`Quitter Thanks Bob`, accelerator: 'Command+Q', registerAccelerator: false, click: () => app.quit() }] }] : [],
    { label: L`Fichier`, submenu: [mac ? r('close', L`Fermer la fenêtre`) : { label: L`Quitter`, accelerator: 'Ctrl+Q', registerAccelerator: false, click: () => app.quit() }] },
    { label: L`Édition`, submenu: [r('undo', L`Annuler l’action`), r('redo', L`Rétablir`), t, r('cut', L`Couper`), r('copy', L`Copier`), r('paste', L`Coller`), r('selectAll', L`Tout sélectionner`)] },
    { label: L`Présentation`, submenu: [r('zoomIn', L`Agrandir`), r('zoomOut', L`Réduire`), r('resetZoom', L`Taille normale`), t, r('togglefullscreen', L`Plein écran`)] },
    { label: L`Aide`, submenu: [...mac ? [] : [maj], { label: L`Site de Thanks Bob`, click: () => dehors('https://thanksbob.app/') }] },
  ]));
}

if (!app.requestSingleInstanceLock({ working: WORKING })) app.quit();
else {
  app.setAppUserModelId(WORKING ? 'app.thanksbob.workingbob' : 'app.thanksbob.bureau');
  if (app.isPackaged) app.setAsDefaultProtocolClient('thanksbob');
  const lien = l => l.find(x => x.startsWith('thanksbob://'));
  app.on('open-url', (e, url) => { e.preventDefault(); retour(url); });
  app.on('second-instance', (e, args, ou, autre) => { const l = lien(args); if (l) retour(l); else montrer(depuisTerminal(args) || !!autre?.working); });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
  app.on('before-quit', e => {
    // Rien ne s'arrête avant que le texte en attente soit sur le disque ; si la personne revient à sa fenêtre, rien ne s'est arrêté.
    if (BrowserWindow.getAllWindows().some(f => sales.has(f.webContents))) { e.preventDefault(); toutRanger().then(ok => { if (ok) app.quit(); }); return; }
    quitte = true; if (app.isReady()) globalShortcut.unregisterAll(); for (const c of ateliers.values()) { c.faire('zone', [false]); c.toutArreter(); } });
  app.on('will-quit', () => { mini?.destroy(); mini = null; });
  app.on('activate', () => { if (app.isReady()) montrer(); });
  app.whenReady().then(async () => {
    const s = session.defaultSession, nous = u => typeof u === 'string' && (u === ORIGINE || u.startsWith(ACCUEIL));
    protocol.handle('bob', fichier);
    presenter(s);
    // L'aperçu des projets codés par l'IA, dans un cadre isolé, n'obtient jamais le micro ni les notifications.
    const PERMIS = ['media', 'notifications', 'clipboard-sanitized-write', 'clipboard-read', 'persistent-storage', 'fullscreen', 'display-capture'];
    s.setPermissionCheckHandler((w, p, origine, d) => PERMIS.includes(p) && d.isMainFrame && nous(origine) && (p !== 'notifications' || accords.permis('notifs')) && (p !== 'display-capture' || accords.permis('ecran')));
    s.setPermissionRequestHandler(async (w, p, ok, d) => {
      if (!PERMIS.includes(p) || !d.isMainFrame || !nous(d.requestingUrl)) return ok(false);
      if (p === 'media' && !await accords.demande('micro', L`Utiliser le micro ?`, L`Pour dicter et parler à Bob.`, L`Utiliser`)) return ok(false);
      if (p === 'display-capture' && !accords.permis('ecran')) return ok(false);
      if (p === 'notifications' && !await accords.demande('notifs', L`Afficher des notifications ?`, L`Pour savoir quand Bob a fini.`, L`Afficher`)) return ok(false);
      if (p === 'media' && process.platform === 'darwin') for (const m of d.mediaTypes || []) if (!await systemPreferences.askForMediaAccess(m === 'video' ? 'camera' : 'microphone')) return ok(false);
      ok(true);
    });
    // Vidéo de l'écran : seulement ce que la personne vient de choisir dans la liste, une fois.
    s.setDisplayMediaRequestHandler(async (q, ok) => {
      const w = [...ateliers.keys()].find(w => !w.isDestroyed() && w.mainFrame === q.frame), id = w && sources.get(w); if (!id) return ok({}); sources.delete(w);
      const x = (await desktopCapturer.getSources({ types: [id.startsWith('screen') ? 'screen' : 'window'], thumbnailSize: { width: 0, height: 0 } }).catch(() => [])).find(x => x.id === id);
      ok(x ? { video: x } : {});
    });
    durcir('persist:navigateur');
    ipcMain.on('maj', e => { if (nous(e.senderFrame?.url)) chercherMaj(true); });
    ipcMain.handle('atelier', (e, f, ...a) => e.senderFrame === e.sender.mainFrame && nous(e.senderFrame?.url) && ateliers.has(e.sender) ? ateliers.get(e.sender).faire(String(f), a) : { e: 'inconnu' });
    // Barre du haut : la page ne donne que deux couleurs et une place.
    const COULEUR = /^#[\da-f]{6}$/, celle = e => nous(e.senderFrame?.url) && e.senderFrame === e.sender.mainFrame ? BrowserWindow.fromWebContents(e.sender) : null;
    ipcMain.on('barre', (e, color, symbolColor) => { const f = celle(e); if (f && WIN && COULEUR.test(color) && COULEUR.test(symbolColor)) f.setTitleBarOverlay({ color, symbolColor, height: Math.round(haut(f.working) * e.sender.getZoomFactor()) }); });
    ipcMain.on('barre-fenetre', (e, k) => { const f = celle(e); if (!f || WIN) return; if (k === 'min') f.minimize(); else if (k === 'max') f.isMaximized() ? f.unmaximize() : f.maximize(); else if (k === 'fin') f.close(); });
    ipcMain.on('barre-menu', (e, x, y) => { const f = celle(e), z = e.sender.getZoomFactor(); if (f && Number.isFinite(x) && Number.isFinite(y)) Menu.getApplicationMenu()?.popup({ window: f, x: Math.round(x * z), y: Math.round(y * z) }); });
    // Le même menu, dessiné par la page : elle en lit les noms, puis donne le rang de la ligne choisie.
    ipcMain.handle('barre-menus', e => celle(e) ? Menu.getApplicationMenu()?.items.map(m => ({ t: m.label, l: m.submenu.items.map(i => i.type === 'separator' ? null : { t: i.label, k: i.accelerator || '', non: !i.enabled }) })) || [] : []);
    ipcMain.on('barre-choix', (e, i, j) => { const f = celle(e), x = f && Number.isInteger(i) && Number.isInteger(j) && Menu.getApplicationMenu()?.items[i]?.submenu?.items[j]; if (!x || x.type === 'separator' || !x.enabled) return; const w = webContents.getFocusedWebContents(); x.click({}, f, w?.hostWebContents === e.sender ? w : e.sender); });
    ipcMain.on('langue', (e, l) => { if (nous(e.senderFrame?.url)) { parler(String(l)); if (LANGUES.includes(l)) try { mkdirSync(dirname(CHOISIE), { recursive: true }); writeFileSync(CHOISIE, l); } catch (x) { console.error(x); } } });
    ipcMain.handle('langues', e => nous(e.senderFrame?.url) ? LG.presentes() : []);
    // La première fenêtre (accords.js) est déjà dans la bonne langue.
    const lg = [lireMot(CHOISIE), INSTALLEE, app.getLocale().slice(0, 2)].find(x => LANGUES.includes(x)) || 'en'; await LG.pret(lg); parler(lg);
    const l = lien(process.argv); if (l) retour(l); if (depuisTerminal(process.argv)) debut = true;
    if (!fenetre) ouvrir(debut);
    pret = true;
    if (app.isPackaged && accords.accepte() && (ESSAI_MAJ || !process.env.THANKSBOB_DONNEES)) setTimeout(() => chercherMaj(false), 5000);
  });
}
