// Mode code : ce que l'application de bureau peut faire dans un dossier que la personne a choisi, et nulle part ailleurs.
// La page ne connaît que le numéro d'un dossier. Aucune commande ne part sans une fenêtre de l'ordinateur, que la page ne peut pas toucher.
import { app, desktopCapturer, dialog, nativeImage, powerSaveBlocker, session, shell, webContents } from 'electron';
import { execFile, spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, existsSync, readdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { mkdir, readdir, readFile, realpath, rename, rm, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { homedir, hostname, tmpdir } from 'node:os';
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { githubPC } from './github.js';
import { demenager, ecrireSur, estRef } from './coffre.js';
import { coffrePont } from './coffre-pont.js';
import { copies } from './copies.js';
import { points } from './points.js';
import { documentation } from './documentation.js';
import { skills } from './skills.js';
import { vscode } from './vscode.js';
import { entretien, journal } from './entretien.js';
import { hebergeur } from './hebergeur.js';
import { machine, tuer as stopper } from './machine.js';
import { portail } from './portail.js';
import { reprises } from './reprises.js';
import { dossierOutil, usage } from './usage.js';
import { adresse, serveur } from './serveur.js';
import { coder, decoder } from './codage.js';

const CACHES = new Set(['.git', 'node_modules', '.venv', 'venv', '__pycache__', '.next', '.nuxt', '.gradle', 'Pods', '.cache']);
const MAX = 2e6, win = process.platform === 'win32';
const empreinte = t => createHash('sha256').update(t).digest('hex');
const taille = (v, d) => Number.isInteger(v) && v > 1 && v < 1000 ? v : d;
import { trancher } from './regles.js';
import { PAIE, mots as motsDe } from './cles-connues.js';
import { juger, lanceur, viseDonnees } from './risque.js';
import { OUTILS, args as argsCli, imagesSures, commandeSecrete, connecte, demandeClaude, fichierDe, GLOBES, gitMontre, lieux, lireClaude, modelesCodex, mots, pageDe, reglagesClaude, reponseClaude, sansSecrets, secret } from './cli.js';
import { suivreSorties } from './sorties.js';
import { ARGS_CODEX, FAITS, appliquerDiff, causeCodex, pilote, recente, terminalNu } from './codex-serveur.js';
import { passerelle } from './passerelle.js';
import { changes, espaces } from './espace.js';
import { OU_EN_EST, limitesClaude, limitesCodex } from './usage.js';
const refus = m => { throw new Error(m); };

const LISTE = () => join(app.getPath('userData'), 'dossiers.json');
let connus = null;
// Un fichier coupé pendant une écriture ne doit pas faire oublier tous les dépôts : il s'écrit à côté puis se renomme, et un fichier illisible est gardé sous un autre nom.
const dossiers = () => { if (!connus) try { connus = JSON.parse(readFileSync(LISTE(), 'utf8')); if (!connus || typeof connus !== 'object') throw new Error('forme'); } catch (e) { if (existsSync(LISTE())) { console.error('dossiers.json illisible, gardé en .abime :', e.message); try { renameSync(LISTE(), LISTE() + '.abime'); } catch {} } connus = {}; } return connus; };
const noter = () => { try { writeFileSync(LISTE() + '.part', JSON.stringify(connus)); renameSync(LISTE() + '.part', LISTE()); } catch (e) { console.error(e); } };

async function racine(id) {
  const d = typeof id === 'string' && Object.hasOwn(dossiers(), id) && dossiers()[id];
  if (!d) refus('absent');
  let r; try { r = await realpath(d.c); if (!(await stat(r)).isDirectory()) refus('absent'); } catch { refus('absent'); }
  return r;
}
/** Chemin complet d'un fichier du dossier. Refuse tout ce qui en sort, même par un raccourci, et le dossier .git. */
export async function place(r, p) {
  if (typeof p !== 'string' || !p || p.length > 500 || /[\0-\x1f\\]/.test(p) || isAbsolute(p) || win && /[:<>|?*"]|[. ](\/|$)/.test(p)) refus('chemin');
  if (p.split('/').some(x => !x || x === '.' || x === '..')) refus('chemin');
  const f = join(r, ...p.split('/'));
  // Le plus proche dossier qui existe dit où l'on va vraiment. Un lien cassé compte comme une sortie.
  let a = f, vrai; for (;;) { try { vrai = await realpath(a); break; } catch (e) { if (e.code !== 'ENOENT') refus('chemin'); const l = await readdir(dirname(a)).catch(() => []); if (l.includes(basename(a))) refus('chemin'); a = dirname(a); } }
  const dans = relative(r, join(vrai, relative(a, f)));
  if (!dans || isAbsolute(dans) || dans.split(sep).some(x => x === '..' || /^\.git$/i.test(x))) refus('chemin');
  return f;
}
async function texte(f) {
  let i; try { i = await stat(f); } catch { return { e: 'absent' }; }
  if (!i.isFile()) return { e: 'absent' };
  if (i.size > MAX) return { e: 'gros' };
  const d = decoder(await readFile(f));
  return d.e ? d : { h: d.h, s: empreinte(d.h), c: d.c };
}

const git = (r, args, o = {}) => new Promise((ok, non) => execFile('git', ['-C', r, '-c', 'core.quotepath=off', '-c', 'core.fsmonitor=false', ...args],
  { cwd: app.getPath('userData'), maxBuffer: 2e7, ...o.brut ? { encoding: 'buffer' } : {}, timeout: o.long ? 120000 : 20000, windowsHide: true, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0', ...o.env } },
  (e, out, err) => e ? non(Object.assign(new Error('git'), { dit: String(err || out || e.message).trim().slice(0, 600) })) : ok(out)));
const suivi = async r => { for (let d = r; ; d = dirname(d)) { if (existsSync(join(d, '.git'))) return true; if (dirname(d) === d) return false; } };

journal(join(app.getPath('userData'), 'journaux'));

/** `montrer(message, options)` ouvre une fenêtre de l'ordinateur ; `dire` envoie un évènement à la page. */
export function atelier({ L, fenetre, dire, TYPES, accords, coffre, chiffre: coffrePC, appelCoffre, montrer, icone, principal }) {
  const sources = (type, width, height) => desktopCapturer.getSources({ types: [type], thumbnailSize: { width, height } });
  let veille = null, zone = false;   // l'ordinateur tenu éveillé, la fenêtre qui se cache au lieu de se fermer
  const demander = async o => (await dialog.showMessageBox(...fenetre() ? [fenetre()] : [], { noLink: true, defaultId: 0, cancelId: 1, ...o }));
  // Une commande ou un outil demandé par l'IA : la question s'affiche en carte dans Working Bob (docs/js/accord-carte.js).
  // La page a une seconde et demie pour dire qu'elle la montre ; sinon, ou si elle se recharge, la fenêtre de l'ordinateur prend le relais.
  const cartes = new Map(); let nCarte = 0;
  // `reposee` : la demande d'un agent. Si la page se recharge, rien ne part et aucune fenêtre ne s'ouvre : l'agent, une fois revenu, la repose.
  const demanderIci = ({ signal, reel, cle, pourquoi, risque, reposee, fil, ...o }) => {
    const natif = () => demander({ ...o, ...pourquoi ? { message: o.message + ' ' + pourquoi } : {}, ...reel ? { detail: reel } : {}, ...signal ? { signal } : {} }), w = fenetre(); if (!w || signal?.aborted) return natif();
    return new Promise((ok, non) => {
      const n = ++nCarte, page = w.webContents; let vue = false;
      const finir = () => { clearTimeout(t); cartes.delete(n); page.off('did-start-navigation', parti); signal?.removeEventListener('abort', arret); };
      const relais = () => {
        finir(); if (!reposee) return natif().then(ok, non);
        // La fenêtre de l'ordinateur se ferme aussi avec la page, ou quand l'agent renonce : un oui tardif ne lance jamais rien tout seul.
        const s = new AbortController(), part = e => { if (e.isMainFrame && !e.isSameDocument) s.abort(); }; signal = s.signal; page.on('did-start-navigation', part); cartes.set(n, { cle, annuler: () => s.abort(), vu() {}, rep() {} });
        natif().then(x => s.signal.aborted ? { response: 1 } : x).finally(() => { cartes.delete(n); page.off('did-start-navigation', part); }).then(ok, non);
      }, parti = e => { if (e.isMainFrame && !e.isSameDocument) reposee ? arret() : relais(); }, arret = () => { finir(); dire({ carte: { fin: n } }); ok({ response: 1 }); };
      const t = setTimeout(() => { if (!vue) relais(); }, 1500);
      cartes.set(n, { cle, annuler: arret, vu() { vue = true; clearTimeout(t); }, rep(oui, toujours) { if (!vue) return; finir(); ok({ response: oui === true ? 0 : 1, checkboxChecked: toujours === true && !!o.checkboxLabel }); } });
      page.on('did-start-navigation', parti); signal?.addEventListener('abort', arret);
      dire({ carte: { n, ...fil ? { fil } : {}, message: o.message, detail: o.detail, reel, pourquoi, oui: o.buttons[0], choix: o.checkboxLabel, risque } }); if (!w.isFocused()) w.flashFrame(true);
    });
  };
  // ---------- L'accès de Bob ----------
  // La page dit le réglage choisi (« demande », « auto », « complet ») ; l'ordinateur juge la commande lui-même (risque.js). L'accès complet ne compte que s'il a été donné dans la fenêtre de l'ordinateur.
  const niveau = x => x === 'complet' && accords.permis('complet') ? 'complet' : x === 'auto' || x === 'complet' ? 'auto' : 'demande';
  const passe = (x, j) => x === 'complet' || j.n === 0 || x === 'auto' && j.n === 1;
  const POURQUOI = r => ({ efface: L`Elle peut effacer du travail.`, publie: L`Elle envoie ou publie quelque chose.`, internet: L`Elle va sur Internet.`, hors: L`Elle agit hors du dépôt.`, inconnue: L`Working Bob ne sait pas dire ce qu’elle fait.` })[r] || '';
  /** Une commande demandée par l'IA qui pourrait montrer un secret : la raison du refus, ou ''. */
  // Un dossier s'écrit de plusieurs façons : par un raccourci, ou par son nom court sous Windows (« RUNNER~1 »). Les comparer toutes : sinon, l'autre écriture passe pour un dossier ordinaire.
  const ecritures = d => { let v = d; try { v = realpathSync.native(d); } catch {} return [...new Set([d, v])]; }, nosDonnees = () => [app.getPath('userData'), join(dirname(app.getPath('userData')), 'Thanks Bob')].flatMap(ecritures);
  const montreSecret = async (cmd, r) => commandeSecrete(cmd) || viseDonnees(cmd, { donnees: nosDonnees(), cwd: r || join(app.getPath('userData'), 'sans-projet'), sauf: ecritures(join(app.getPath('userData'), 'sans-projet')), maison: homedir() }) && 'This command reaches the settings and keys of Working Bob: no AI reads them.' || r && gitMontre(cmd) && await git(r, ['ls-files', '-z']).then(t => t.split('\0').some(secret), () => false) && 'A file of keys or passwords is tracked or staged in this repository, and this git command could print it: refused.' || '';
  /** Le dossier qui réunit un dépôt et ses worktrees : ce qui est toujours autorisé dans l'un l'est dans les autres. */
  const souche = async r => { try { return dirname(await realpath(resolve(r, (await git(r, ['rev-parse', '--git-common-dir'])).trim()))); } catch { return r; } };
  /** Ce que la carte ajoute à une commande de l'IA : pourquoi elle est demandée et, sauf pour ce qui efface, la case qui la retient pour ce dépôt. */
  const surCarte = (j, id) => ({ pourquoi: POURQUOI(j.r), risque: j.r, ...id && j.r !== 'efface' ? { checkboxLabel: L`Toujours autoriser cette commande dans ce dépôt` } : {} });
  const marches = new Map(), sures = new Set(), serveurs = new Map();
  const passage = passerelle(), outilsCli = new Map(), traine = new Map();   // les outils de Working Bob servis aux abonnements ; les outils qui finissent derrière une réponse déjà rendue, par discussion
  const avisCli = new Map();   // les demandes d'accord des outils d'abonnement en cours, par numéro de marche
  const ttys = new Map();   // vrais terminaux, ouverts et tapés par la personne seulement : l'IA n'a aucun moyen d'y écrire
  let n = 0;
  const tuer = k => { const p = marches.get(k); if (!p) return; if (win) stopper(p); else try { process.kill(-p.pid, 'SIGTERM'); setTimeout(() => { try { if (marches.has(k)) process.kill(-p.pid, 'SIGKILL'); } catch {} }, 2000).unref(); } catch {} };
  // Les outils en ligne de commande passent par le terminal de la personne : c'est là que se trouvent son PATH et sa connexion.
  const procCli = (o, cmd, dir, a, cwd, enPlus = {}) => {
    const u = OUTILS[o]; if (!u) refus('commande');
    const [prog, ...plus] = mots(typeof cmd === 'string' && cmd.trim() ? cmd.slice(0, 500) : u.cmd); if (!prog || /[\0-\x1f]/.test(prog + plus.join(''))) refus('commande');
    const env = { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' }; delete env.ELECTRON_RUN_AS_NODE;
    if (typeof dir === 'string' && dir.trim()) { const d = resolve(dir.trim().replace(/^~(?=$|[\\/])/, homedir())); if (!existsSync(d)) refus('absent'); env[u.dossier] = d; }
    Object.assign(env, varsCli()[o], enPlus);
    const tout = [prog, ...plus, ...a];
    // Les dossiers habituels passent après ceux de la personne : ils ne servent que si elle n'a rien d'autre.
    const nvm = win ? [] : (() => { try { const d = join(homedir(), '.nvm/versions/node'); return readdirSync(d).sort((x, y) => y.localeCompare(x, 'en', { numeric: true })).map(x => join(d, x, 'bin')); } catch { return []; } })(), plusLoin = [...lieux(homedir(), process.env, win), ...nvm].join(win ? ';' : ':');
    if (win) { const c = Object.keys(env).find(x => x.toUpperCase() === 'PATH') || 'PATH'; env[c] = (env[c] ? env[c] + ';' : '') + plusLoin; } else env.BOB_LIEUX = plusLoin;
    if (win) return spawn(tout.map(x => /[\s&|<>^"()*!]/.test(x) ? `"${x.replace(/"/g, '')}"` : x).join(' '), { cwd, env, shell: true, windowsHide: true });
    const sh = process.env.SHELL && !/(fish|nu|pwsh|xonsh)$/.test(process.env.SHELL) ? process.env.SHELL : '/bin/sh';
    return spawn(sh, ['-lc', 'PATH="$PATH:$BOB_LIEUX"; export PATH; unset BOB_LIEUX; exec "$@"', 'bob', ...tout], { cwd, env, detached: true });
  };
  // Variables d'environnement choisies pour chaque outil : elles contiennent parfois une clé, la page n'en connaît que les noms.
  const VARS = () => join(app.getPath('userData'), 'cli.json'); let vars = null;
  function varsCli() {
    if (vars) return vars; try { demenager(coffre, VARS(), o => Object.entries(o).map(([k, v]) => ['cli/' + k, v])); } catch (e) { console.error('cli.json', e.message); }
    try { vars = JSON.parse(readFileSync(VARS(), 'utf8')); } catch { vars = {}; }
    // Le fichier n'a que des numéros : la valeur est au coffre. Une clé sans coffre sûr a disparu à la fermeture.
    for (const [o, e] of Object.entries(vars)) for (const [k, v] of Object.entries(e || {})) if (estRef(v)) { const x = coffre.valeur(`cli/${o}/${k}`); if (x) e[k] = x; else delete e[k]; }
    return vars;
  }
  /** Lance l'outil et attend sa fin : { c : son code, t : ce qu'il a dit, lent : arrêté faute de réponse }. */
  const dernier = t => t.replace(/\x1b\[[\d;?]*[a-z]/gi, '').trim().split('\n').slice(-3).join('\n').slice(0, 400);
  const finCli = (p, delai, vu = () => {}) => new Promise((ok, non) => {
    let t = '', lent = false; const tt = setTimeout(() => { lent = true; stopper(p); }, delai);
    for (const s of [p.stdout, p.stderr]) { s.setEncoding('utf8'); s.on('data', d => { t = (t + d).slice(-20000); vu(t); }); }
    p.stdin.on('error', () => {});
    p.on('error', () => { clearTimeout(tt); non(new Error('absent')); }); p.on('close', c => { clearTimeout(tt); ok({ c, t, lent }); });
  });
  // 127 et 9009 : le terminal n'a pas trouvé le programme.
  const manque = r => r.c === 127 || r.c === 9009 || win && r.c === 1 && /is not recognized|n.est pas reconnu|nicht gefunden|no se reconoce/i.test(r.t);
  let enCours = null;   // connexion ou installation en cours, une à la fois
  const unCli = (o, cmd, dir, a, delai) => new Promise((ok, non) => {
    let p; try { p = procCli(o, cmd, dir, a, homedir()); } catch (e) { return non(e); }
    let t = ''; const tt = setTimeout(() => stopper(p), delai);
    for (const s of [p.stdout, p.stderr]) { s.setEncoding('utf8'); s.on('data', d => { t = (t + d).slice(-4000); }); }
    p.on('error', () => { clearTimeout(tt); non(new Error('absent')); }); p.on('close', c => { clearTimeout(tt); c === 0 ? ok(t) : non(new Error('absent')); });
    p.stdin.end();
  });
  const aGit = async id => { const r = await racine(id); if (!dossiers()[id].git || !await suivi(r)) refus('sansgit'); return r; };

  const numero = c => Object.keys(dossiers()).find(k => connus[k].c === c) || '';
  /** `de` : le projet dont cette copie de travail vient, quand Working Bob l'a créée. */
  const inscrireEspace = (c, fil) => { const id = numero(c) || randomUUID(); if (!connus[id]) { connus[id] = { c, git: false, le: Date.now(), esp: fil }; noter(); } return id; };
  const inscrire = (c, de) => { const id = numero(c) || randomUUID(), av = connus[id]; connus[id] = { c, git: true, le: Date.now(), ...de || av?.de ? { de: de || av.de } : {} }; noter(); return id; };
  /** Un dossier devient un projet. S'il utilise Git, la personne dit d'abord si elle lui fait confiance. */
  const accepter = async c => {
    const r = await realpath(c); if (!(await stat(r)).isDirectory()) refus('absent');
    // Tout le disque, ou tout le dossier personnel : trop large pour un projet.
    if (dirname(r) === r || r === await realpath(homedir()).catch(() => '')) refus('large');
    const id = numero(r) || randomUUID();
    // Un projet Git peut contenir des programmes qui se lancent seuls : ils ne tournent qu'avec cet accord.
    const ok = await suivi(r) && (connus[id]?.git || (await demander({ type: 'question', message: L`Faites-vous confiance à ce dossier ?`, detail: r + '\n\n' + L`Il utilise Git, qui peut lancer des programmes rangés dans le dépôt. Dites oui si vous l’avez créé ou si vous connaissez son auteur.`, buttons: [L`Oui`, L`Ouvrir sans Git`] })).response === 0);
    connus[id] = { ...connus[id], c: r, git: !!ok, le: Date.now() }; noter();
    return { id, nom: basename(r) };
  };
  const ou = () => app.getPath('userData'), oui = async ({ message, detail, oui }) => (await demander({ type: 'question', message, detail, buttons: [oui, L`Annuler`], defaultId: 1 })).response === 0;
  const porte = portail({ L, ou, demander: oui, dire, tunnel: p => bras.F.tunnel(p) }), bras = machine({ L, ou, coffre, demander: oui, dire: d => { if (d.tunnel) porte.tunnelFini(d.tunnel); dire(d); } });
  const soin = entretien({ L, app, shell, ou, demander: oui, permis: () => accords.permis('ecran'), marches: () => ({ ia: marches.size, terminaux: ttys.size, sites: serveurs.size }) });
  const reprise = reprises({ mcpajoute: bras.F.mcpajoute, accepter, accord: () => accords.demande('reprises', L`Lire les réglages de Claude Code et de Codex ?`, L`Pour retrouver vos serveurs MCP, vos dépôts et vos discussions. Working Bob ne change rien à leurs fichiers.`, L`Autoriser`) });
  const essaiConso = !app.isPackaged && /^http:\/\/127\.0\.0\.1:\d+$/.exec(process.env.WORKINGBOB_COMPTES || '')?.[0];
  const conso = usage({ ou: () => app.getPath('userData'), stopper, essai: essaiConso, coffre: coffrePC, lancer: (o, cmd, dir, a) => procCli(o, cmd, dir, a, homedir()), dossierDe: (o, dir) => dossierOutil(o, dir, { ...process.env, ...varsCli()[o] }), permis: () => accords.permis('usage'),
    accord: () => accords.demande('usage', L`Compter toute votre utilisation de Claude Code et de Codex ?`, L`Working Bob lit les nombres de tokens dans leurs journaux, sur cet ordinateur, même pour ce que vous faites hors de Working Bob. Vos messages ne sont ni gardés ni envoyés.`, L`Compter`) });
  const gh = githubPC({ ou: () => app.getPath('userData'), ouvrir: u => shell.openExternal(u), dire: d => dire({ gh: d }),
    demander: async () => (await demander({ type: 'question', message: L`Utiliser le compte GitHub de cet ordinateur ?`, detail: L`Working Bob pourra lire vos dépôts GitHub. Il n’y change rien sans votre accord.`, buttons: [L`Utiliser`, L`Annuler`] })).response === 0 });

  // Travail de nuit : chaque serveur est accepté une fois, dans une fenêtre de l'ordinateur. La page ne peut pas en choisir un autre seule.
  // Un serveur loué d'ici, sur le compte Scaleway de la personne : elle a déjà dit oui en le louant. Les essais ont un faux hébergeur.
  const essaiHeb = !app.isPackaged && /^http:\/\/127\.0\.0\.1:\d+$/.exec(process.env.WORKINGBOB_HEBERGEUR || '')?.[0];
  const heb = hebergeur({ L, ou: () => app.getPath('userData'), ...essaiHeb ? { base: essaiHeb, pas: 200 } : {},
    coffre: coffrePC,
    demander: async (message, detail, oui) => (await demander({ type: 'warning', message, detail, buttons: [oui, L`Annuler`], defaultId: 1 })).response === 0 });
  const nuit = serveur({ git, conf: heb.conf });
  const chez = async (h, p) => { adresse(h, p); if (heb.conf(h)) return true; const u = h + (p ? ':' + p : ''); return accords.demande('nuit-' + u, L`Confier des travaux au serveur ${u} ?`, L`Working Bob s’y connecte avec votre clé SSH, y envoie une copie des dépôts que vous choisissez et y lance Claude Code ou Codex. Acceptez seulement si ce serveur est à vous.`, L`Autoriser`); };

  const cp = coffrePont({ L, co: coffre, racine: id => racine(id), souche: d => souche(d), place: (r, p) => place(r, p), pointfini: id => F.pointfini(id), appel: appelCoffre, demanderIci: o => demanderIci(o), niveau, dire, site: principal.site, vider: async () => session.defaultSession.flushStorageData(), interdit: p => secret(p) || lanceur(p) });

  const F = {
    ...vscode({ oui, L }), ...cp.F,
    ...espaces({ ou: () => app.getPath('userData'), inscrire: inscrireEspace, racine, place, jeter: d => shell.trashItem(d), telechargements: () => app.getPath('downloads'),
      choisirFichier: async defaultPath => { const c = await dialog.showSaveDialog(...fenetre() ? [fenetre()] : [], { title: L`Enregistrer sous`, defaultPath }); return c.canceled ? '' : c.filePath || ''; },
      choisirDossier: async () => { const c = await dialog.showOpenDialog(...fenetre() ? [fenetre()] : [], { properties: ['openDirectory', 'createDirectory'], title: L`Enregistrer dans un dossier` }); return c.canceled ? '' : c.filePaths[0] || ''; } }),
    ...documentation({ ou: () => app.getPath('userData'), aller: u => session.fromPartition('documentation').fetch(u, { credentials: 'omit', redirect: 'follow', signal: AbortSignal.timeout(20000) }) }),
    ...skills({ ou: () => app.getPath('userData'), maison: homedir, jeter: d => shell.trashItem(d), montrer: async d => { await shell.openPath(d); },
      choisir: async k => { const c = await dialog.showOpenDialog(...fenetre() ? [fenetre()] : [], k === 'zip' ? { properties: ['openFile'], title: L`Importer un ZIP`, filters: [{ name: 'ZIP', extensions: ['zip', 'skill'] }] } : { properties: ['openDirectory'], title: L`Importer un dossier` }); return c.canceled ? '' : c.filePaths[0] || ''; } }),
    ...points({ ou: () => app.getPath('userData'), racine, liste: id => F.liste(id), caches: CACHES }), ...bras.F, ...porte.F, ...soin, ...reprise, ...conso.F, ...copies({ git, aGit, inscrire, numero, dossiers, oublier: id => { delete connus[id]; noter(); }, auCoffre: d => cp.nomsDe(d) }),
    /** Raccourci Quitter et capture sans changer d'application (principal.js). */
    async quitter(v) { principal.quitter(['', 'double', 'long'].includes(v) ? v : ''); },
    /** L'éditeur a du texte pas encore écrit (`sale`), puis l'a écrit ou non (`range`) : la fenêtre attend avant de se fermer (principal.js). */
    async sale(v) { principal.sale(!!v); }, async range(v) { principal.range(!!v); },
    async captureglobale(t) { if (t && !await accords.demande('ecran', L`Capturer l’écran ?`, L`Pour joindre à votre message l’image d’une fenêtre ou de l’écran. Rien n’est capturé sans votre clic.`, L`Autoriser`)) return false; return principal.raccourci(t); },
    /** Les variables d'environnement d'un outil : NOM=valeur, une par ligne. Sans texte : seulement leurs noms. */
    async clivars(o, t) {
      if (!OUTILS[o]) refus('commande');
      if (typeof t === 'string') {
        const v = {}; for (const l of t.split(/\r?\n/)) { if (!l.trim() || l.trim().startsWith('#')) continue; const m = /^\s*([A-Za-z_]\w{0,80})=(.{0,4000})$/.exec(l); if (!m || /^(PATH|LD_|DYLD_|NODE_OPTIONS|ELECTRON|SHELL$|HOME$)/i.test(m[1]) || m[2].includes('\0')) refus('commande'); v[m[1]] = m[2].trim().replace(/^(["'])(.*)\1$/, '$2'); }
        let f = {}; varsCli(); try { f = JSON.parse(readFileSync(VARS(), 'utf8')); } catch {}
        for (const k of Object.keys(f[o] || {})) if (!Object.hasOwn(v, k)) coffre.retirer(`cli/${o}/${k}`);
        f[o] = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x ? coffre.poser(x, `cli/${o}/${k}`, { n: k }).r : ''])); ecrireSur(VARS(), JSON.stringify(f)); vars[o] = v;
      }
      return Object.keys(varsCli()[o] || {});
    },
    /** Copie un projet depuis son hébergeur, dans le dossier de départ, ou dans hébergeur/personne/projet si `parHote`. */
    async cloner(u, depart, parHote) {
      const m = typeof u === 'string' && u.length < 500 && (/^https:\/\/([\w.-]+(?::\d+)?)\/([\w./~-]+?)(?:\.git)?\/?$/.exec(u.trim()) || /^git@([\w.-]+):([\w./~-]+?)(?:\.git)?$/.exec(u.trim())); if (!m || m[2].split('/').some(x => !x || /^\.+$/.test(x) || x.startsWith('-'))) refus('adresse');
      const base = typeof depart === 'string' && depart.trim() ? resolve(depart.trim().replace(/^~(?=$|[\\/])/, homedir())) : homedir(), d = join(base, ...parHote ? [m[1].replace(':', '-'), ...m[2].split('/')] : [m[2].split('/').at(-1)]);
      if (existsSync(d)) refus('existe');
      if (!await oui({ message: L`Copier ce dépôt sur votre ordinateur ?`, detail: u.trim() + '\n' + d, oui: L`Copier` })) return null;
      await mkdir(dirname(d), { recursive: true }); await git(dirname(d), ['clone', '--', u.trim(), d], { long: 1, env: { GIT_SSH_COMMAND: 'ssh -o BatchMode=yes' } }); return accepter(d);
    },
    /** Une discussion dans sa propre fenêtre ; le canal de mise à jour (principal.js). */
    async detacher(id) { if (!Number.isInteger(+id)) refus('absent'); principal.detacher(+id); },
    async canal(v) { return principal.canal(v); },
    /** Ce que la prochaine vidéo montre : un écran ou une fenêtre de la liste (ecrans). */
    async videosource(id) { if (!accords.permis('ecran') || typeof id !== 'string' || !/^(screen|window):[\w:-]{1,60}$/.test(id)) refus('chemin'); principal.source(id); },
    hebetat: () => heb.etat(), hebrelier: (acces, cle) => heb.relier(acces, cle), hebretirer: async () => heb.oublier(), heboffres: () => heb.offres(), heblouer: type => heb.louer(type),
    hebeteindre: () => heb.eteindre(), heballumer: () => heb.allumer(), hebsupprimer: (id, n) => heb.supprimer(id, +n || 0), hebnettoyer: () => heb.nettoyer(), hebconf: async h => heb.conf(h),
    async nuitvoir(h, p) { return await chez(h, p) ? nuit.voir(h, p) : null; },
    async nuitconfier(h, p, id, outil, d, message, modele) { const r = await aGit(d); if (!await chez(h, p)) return null; await nuit.confier(h, p, id, outil, r, message, modele || '', await cp.pourServeur({ id: d }, h)); return true; },
    async nuitetat(h, p, l) { return await chez(h, p) ? nuit.etat(h, p, l) : null; },
    async nuitrapporter(h, p, id, d) { const r = await aGit(d); return await chez(h, p) ? nuit.rapporter(h, p, id, r) : null; },
    async nuiteffacer(h, p, id, d) { const r = await aGit(d).catch(() => ''); return await chez(h, p) ? nuit.effacer(h, p, id, r) : null; },
    /** Connexion à GitHub, avec celle de l'ordinateur ou dans le navigateur. */
    github: async () => { const k = await gh.connecter(); return k ? coffre.essayer(k, { h: ['https://api.github.com', 'https://api.githubcopilot.com'], n: 'GitHub' }) : k; },
    async autorisations() { accords.ouvrir(); },
    async githubfin() { gh.arreter(); },
    /** Ce que la fenêtre doit montrer à son ouverture : « working » ou « thanks ». Ensuite, l'interrupteur décide. */
    async choisir(depart) {
      // Dossier de départ choisi dans les paramètres (Conversations) : il doit exister, sinon l'ordinateur propose le sien.
      let ici; if (typeof depart === 'string' && depart.trim()) { const d = depart.trim().replace(/^~(?=$|[\\/])/, homedir()); if (isAbsolute(d) && existsSync(d)) ici = d; }
      const c = await dialog.showOpenDialog(...fenetre() ? [fenetre()] : [], { properties: ['openDirectory', 'createDirectory'], title: L`Ouvrir un dossier`, ...ici ? { defaultPath: ici } : {} });
      if (c.canceled || !c.filePaths[0]) return null;
      return accepter(c.filePaths[0]);
    },
    /** Une image de la page montrée dans le navigateur de cette fenêtre, ou d'un morceau. Rien d'autre ne se photographie ainsi. */
    async photopage(n, r) {
      const w = Number.isInteger(n) && webContents.fromId(n); if (!w || w.getType() !== 'webview' || w.hostWebContents !== fenetre()?.webContents) refus('absent');
      const k = r && Object.fromEntries(['x', 'y', 'width', 'height'].map(y => [y, Math.round(+r[y]) || 0])), i = await w.capturePage(...k && k.width > 0 && k.height > 0 && k.width < 20000 && k.height < 20000 ? [k] : []);
      if (i.isEmpty()) refus('absent'); const l = i.getSize().width; return new Uint8Array((l > 1600 ? i.resize({ width: 1600, quality: 'best' }) : i).toPNG());
    },
    /** Le dossier donné par la commande « workingbob ». */
    async depuisterminal() { const c = principal.dossier(); return c && existsSync(c) ? accepter(c) : null; },
    /** Parmi ces dossiers déjà acceptés, ceux qui ne sont plus à leur place : déplacés, renommés ou effacés. */
    async dossiersperdus(ids) { return (Array.isArray(ids) ? ids.slice(0, 500) : []).filter(i => typeof i === 'string' && !(dossiers()[i] && existsSync(connus[i].c))); },
    /** La personne montre où est passé un dossier perdu. Il garde son numéro : ses discussions et ses réglages le suivent. */
    async replacer(id) {
      const av = typeof id === 'string' && dossiers()[id]; if (av && existsSync(av.c)) refus('present');
      const c = await dialog.showOpenDialog(...fenetre() ? [fenetre()] : [], { properties: ['openDirectory'], title: L`Retrouver le dossier`, ...av && existsSync(dirname(av.c)) ? { defaultPath: dirname(av.c) } : {} }); if (c.canceled || !c.filePaths[0]) return null;
      const connu = numero(await realpath(c.filePaths[0]).catch(() => '')), d = await accepter(c.filePaths[0]); if (!d || !av || d.id === id) return d;
      // Ce dossier n'était pas encore connu : il prend le numéro de celui qui manquait. S'il l'était, les deux se rejoignent sur le sien.
      if (connu) return d; const n = connus[d.id]; delete connus[d.id]; connus[id] = { ...n, ...av.de ? { de: av.de } : {} };
      const siens = Object.values(connus).filter(x => x.de === av.c); for (const x of siens) x.de = n.c; noter();
      if (n.git && siens.length) await git(n.c, ['worktree', 'repair', '--', ...siens.filter(x => existsSync(x.c)).map(x => x.c)]).catch(e => console.error(e.message));
      return { id, nom: d.nom };
    },
    async recents() { return Object.entries(dossiers()).filter(([, d]) => !d.esp && existsSync(d.c)).sort((a, b) => b[1].le - a[1].le).slice(0, 12).map(([id, d]) => ({ id, nom: basename(d.c), ou: dirname(d.c).replace(homedir(), '~') })); },
    /** Le navigateur du panneau de droite a ses propres données (principal.js) : celles de l'application ne sont pas touchées. */
    /** L'ordinateur reste éveillé tant que Bob travaille (Paramètres, Maintenance). L'écran peut s'éteindre. */
    async eveil(v) {
      if (v && veille === null) veille = powerSaveBlocker.start('prevent-app-suspension');
      else if (!v && veille !== null) { powerSaveBlocker.stop(veille); veille = null; }
      return veille !== null;
    },
    /** Fermer la fenêtre laisse Working Bob ouvert, à retrouver près de l'horloge (principal.js lit zoneActive()). Sans icône, la fenêtre se ferme. Sur Mac, c'est déjà le cas. */
    async zone(v) { zone = !!v && principal.pres(); return zone; },
    /** Capture d'écran jointe au message : la liste des fenêtres et des écrans, puis l'image de celui choisi. Demandé une fois. */
    async ecrans() {
      if (!await accords.demande('ecran', L`Capturer l’écran ?`, L`Pour joindre à votre message l’image d’une fenêtre ou de l’écran. Rien n’est capturé sans votre clic.`, L`Autoriser`)) return null;
      // Écrans et fenêtres se demandent à part : sur certains Linux, la liste des fenêtres tarde ou ne vient pas.
      const l = (await Promise.all(['screen', 'window'].map(t => Promise.race([sources(t, 320, 200), new Promise(ok => setTimeout(() => ok([]), 4000))]).catch(() => [])))).flat();
      return l.filter(x => !x.thumbnail.isEmpty()).slice(0, 24).map(x => ({ id: x.id, nom: x.name.slice(0, 80), ecran: x.id.startsWith('screen'), v: x.thumbnail.toDataURL() }));
    },
    async capture(id) {
      if (!accords.permis('ecran') || typeof id !== 'string') refus('chemin');
      const x = (await sources(id.startsWith('screen') ? 'screen' : 'window', 2560, 1600)).find(x => x.id === id);
      if (!x || x.thumbnail.isEmpty()) refus('absent');
      return { nom: x.name.slice(0, 80), image: x.thumbnail.toDataURL() };
    },
    /** Reprend les dernières versions du projet, seulement si rien n'a changé ici et si l'historique se suit (Paramètres, Modifications). */
    async tirer(id) {
      const r = await aGit(id);
      if ((await git(r, ['status', '--porcelain=v1', '-uno'])).trim()) return 'modifs';
      try { await git(r, ['rev-parse', '--abbrev-ref', '@{u}']); } catch { return 'seul'; }
      const avant = (await git(r, ['rev-parse', 'HEAD'])).trim();
      await git(r, ['pull', '--ff-only', '--no-rebase'], { long: 1 });
      return (await git(r, ['rev-parse', 'HEAD'])).trim() === avant ? 'rien' : 'neuf';
    },
    async navvide(profil = '') { if (typeof profil !== 'string' || !/^[a-z0-9]{0,24}$/.test(profil)) refus('chemin'); const s = session.fromPartition('persist:navigateur' + (profil ? '-' + profil : '')); await s.clearStorageData(); await s.clearCache(); },
    async oublier(id) { if (Object.hasOwn(dossiers(), id)) { delete connus[id]; noter(); } },
    async ouvrir(id) { const r = await racine(id); connus[id].le = Date.now(); noter(); return { nom: basename(r), chemin: r, machine: hostname() }; },
    async explorer(id) { await shell.openPath(await racine(id)); },

    async liste(id) {
      const r = await racine(id), l = []; let plein = false;
      // Les fichiers d'un dossier se regardent ensemble : l'un après l'autre, un gros dépôt retardait chaque demande.
      const lire = async (d, pre) => {
        const tous = await readdir(d, { withFileTypes: true }).catch(() => []), f = tous.filter(x => x.isFile() && x.name !== '.git' && !/[\\\0-\x1f]/.test(x.name));
        for (let i = 0; i < f.length; i += 256) {
          if (l.length >= 20000) { plein = true; return; }
          l.push(...await Promise.all(f.slice(i, i + 256).map(async x => { const s = await stat(join(d, x.name)).catch(() => ({ size: 0, mtimeMs: 0 })); return { p: pre + x.name, t: s.size, m: Math.round(s.mtimeMs) }; })));
        }
        for (const x of tous) if (x.isDirectory() && !CACHES.has(x.name)) { if (l.length >= 20000) { plein = true; return; } await lire(join(d, x.name), pre + x.name + '/'); }
      };
      await lire(r, '');
      return { l, plein };
    },
    async lire(id, ps) { const r = await racine(id); if (!Array.isArray(ps) || ps.length > 500) refus('chemin'); return Promise.all(ps.map(async p => { try { const { c, ...t } = await texte(await place(r, p)); return { p, ...t }; } catch { return { p, e: 'absent' }; } })); },
    /** Écrit plusieurs fichiers, ou aucun : `s` est l'empreinte attendue (vide : le fichier n'existe pas encore), `h` nul le retire. */
    async ecrire(id, l) { await F.pointfini(id);
      const r = await racine(id); if (!Array.isArray(l) || l.length > 500) refus('chemin');
      const vus = [], change = [];
      for (const x of l) {
        if (x.h !== null && (typeof x.h !== 'string' || x.h.length > MAX * 2)) refus('chemin');
        const f = await place(r, x.p), t = await texte(f);
        if (t.e && t.e !== 'absent' || (t.s || '') !== (x.s || '') || t.e === 'absent' && existsSync(f)) change.push(x.p);
        vus.push([f, t.h ?? null, x, t.c]);
      }
      if (change.length) return { change };
      // Chaque fichier garde son codage. Un caractère que le sien ne sait pas écrire : il passe en UTF-8, et la page le dit.
      const faits = [], convertis = [];
      try { for (const [f, av, { h, p }, c] of vus) { faits.push([f, av, c]); if (h === null) await rm(f, { force: true }); else { await mkdir(dirname(f), { recursive: true }); const o = coder(h, c); if (!o) convertis.push(p); await writeFile(f, o || h); } } }
      catch (e) { console.error(e); for (const [f, av, c] of faits) await (av === null ? rm(f, { force: true }) : writeFile(f, coder(av, c))).catch(() => {}); refus('ecriture'); }
      return { avant: vus.map(([, h, x]) => ({ p: x.p, h, s: x.h === null ? '' : empreinte(x.h) })), ...convertis.length ? { convertis } : {} };
    },
    async renommer(id, a, b) { await F.pointfini(id); const r = await racine(id), x = await place(r, a), y = await place(r, b); if (existsSync(y)) refus('existe'); await mkdir(dirname(y), { recursive: true }); await rename(x, y); },
    async jeter(id, p) { await F.pointfini(id); await shell.trashItem(await place(await racine(id), p)); },
    async chercher(id, q) {
      if (typeof q !== 'string' || !q.trim() || q.length > 200) return [];
      const r = await racine(id), { l } = await F.liste(id), k = q.toLowerCase(), res = [];
      for (const f of l) {
        if (res.length >= 200) break;
        if (f.t > 500000) continue;
        const t = await texte(join(r, ...f.p.split('/')));
        if (!t.h || !t.h.toLowerCase().includes(k)) continue;
        const lignes = t.h.split('\n');
        for (let i = 0; i < lignes.length && res.length < 200; i++) if (lignes[i].toLowerCase().includes(k)) res.push({ p: f.p, n: i + 1, t: lignes[i].trim().slice(0, 160) });
      }
      return res;
    },

    async git(id) {
      const r = await aGit(id), pre = (await git(r, ['rev-parse', '--show-prefix'])).trim();
      const [b, l, s, o] = await Promise.all([git(r, ['branch', '--show-current']), git(r, ['branch', '--sort=-committerdate', '--format=%(refname:short)']), git(r, ['status', '--porcelain=v1', '-z', '-uall', '--no-renames', '--', '.']), git(r, ['config', '--get', 'remote.origin.url']).catch(() => '')]);
      // Le dépôt GitHub d'où vient ce dossier, sans rien d'autre de l'adresse : elle peut contenir une clé.
      const origine = /^(?:https?:\/\/(?:[^/@]*@)?|ssh:\/\/git@|git@)github\.com[/:]([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/.exec(o.trim())?.[1] || '';
      // Hors de toute branche (« detached HEAD ») : le numéro court de la version, pour le dire.
      return { origine, branche: b.trim(), tete: b.trim() ? '' : (await git(r, ['rev-parse', '--short', 'HEAD']).catch(() => '')).trim(), branches: l.split('\n').filter(x => x && !x.startsWith('(')).slice(0, 100), fichiers: s.split('\0').filter(Boolean).map(x => ({ e: x.slice(0, 2).trim(), p: x.slice(3 + pre.length) })).slice(0, 2000) };
    },
    /** Le fichier tel que la dernière version enregistrée le contient. */
    async base(id, p) { const r = await aGit(id); await place(r, p); try { return decoder(await git(r, ['show', '--no-textconv', 'HEAD:./' + p], { brut: 1 })).h ?? null; } catch { return null; } },
    async branche(id, b, neuve) { await F.pointfini(id);
      const r = await aGit(id);
      if (typeof b !== 'string' || !/^[^\s~^:?*[\\\0-\x1f-][^\s~^:?*[\\\0-\x1f]{0,99}$/.test(b)) refus('nom');
      await git(r, neuve ? ['switch', '-c', b] : ['switch', '--no-guess', b], { long: 1 });
    },
    /** Enregistre une version. `qui` : { nom, mel }, gardés pour ce dépôt quand Git ne sait pas qui enregistre. */
    async version(id, m, qui) {
      const r = await aGit(id); if (typeof m !== 'string' || !m.trim()) refus('nom');
      if (qui) { const bon = x => typeof x === 'string' && !!x.trim() && x.length <= 200 && !/[\0-\x1f<>]/.test(x); if (!bon(qui.nom) || !bon(qui.mel) || !/^[^\s@]+@[^\s@]+$/.test(qui.mel.trim())) refus('identite'); await git(r, ['config', '--local', 'user.name', qui.nom.trim()]); await git(r, ['config', '--local', 'user.email', qui.mel.trim()]); }
      // Sans nom ni adresse, Git refuserait après avoir préparé les fichiers : la page les demande d'abord (« identite »).
      try { await git(r, ['var', 'GIT_AUTHOR_IDENT']); await git(r, ['var', 'GIT_COMMITTER_IDENT']); } catch { refus('identite'); }
      // Si l'enregistrement rate, ce qui était préparé redevient comme avant.
      const avant = (await git(r, ['write-tree']).catch(() => '')).trim();
      try { await git(r, ['add', '-A', '--', '.'], { long: 1 }); const fusion = existsSync(join((await git(r, ['rev-parse', '--absolute-git-dir'])).trim(), 'MERGE_HEAD'));   // pendant une fusion, Git refuse « -- . » : tout ce qui est préparé s'enregistre
        await git(r, ['commit', '-m', m.slice(0, 2000), ...fusion ? [] : ['--', '.']], { long: 1 }); }
      catch (e) { if (avant) await git(r, ['read-tree', avant]).catch(() => {}); throw e; }
    },

    /** Lance une commande tapée ou choisie par la personne, après son accord. */
    /** `bob` : demandée par l'IA. `acces` : le réglage « Accès de Bob ». Rend le numéro de la commande, null si la personne refuse, { non } si Working Bob la refuse lui-même. */
    /** `agent` : { fil (le numéro de la discussion, pour y montrer la carte), regles, reposer }, pour un agent ou une discussion qu'il a ouverte. Ses règles resserrent l'accès (regles.js) ; `reposer` : un accord qui attendait avant une fermeture se redemande toujours. */
    /** `cles` : les noms des clés que l'IA demande pour cette commande. Le programme lancé les reçoit en vrai : c'est demandé à chaque fois, même en accès complet. */
    async lancer(id, cmd, bob, acces, agent, cles) { await F.pointfini(id);
      const r = await racine(id), donne = Array.isArray(cles) && cles.length ? await cp.pourProgramme({ id }, cles.slice(0, 20).map(String)) : null;
      if (typeof cmd !== 'string' || !cmd.trim() || cmd.length > 2000 || /[\0-\x08\x0b-\x1f\u202a-\u202e\u2066-\u2069]/.test(cmd)) refus('commande');
      if (marches.size >= 14) refus('trop');
      const cle = id + '\0' + cmd;
      // L'accord donné pour tout le projet vaut pour ce que la personne tape, jamais pour ce que l'IA demande.
      let reel = cmd, j = null, d = '';
      if (bob) { const s = await montreSecret(cmd, r); if (s) return { non: s }; reel = sansSecrets(cmd, win ? '"' : "'"); j = juger(cmd, { racines: [r], dial: win ? 'cmd' : 'sh' }); }
      const regle = bob && agent ? trancher(agent.regles, cmd, j, win ? 'cmd' : 'sh') : {}; if (regle.non) return { non: regle.non };
      const force = !!regle.demander || !!agent?.reposer; if (bob && agent) d = await souche(r);
      if (donne) {
        if (bob && agent) dire({ attend: { fil: +agent.fil || 0, id, cmd } });
        const x = await demanderIci({ cle, reposee: !!(bob && agent), fil: bob && +agent?.fil || 0, type: 'question', ...reel === cmd ? {} : { reel }, message: L`Lancer cette commande avec vos clés ?`, pourquoi: L`Le programme lancé recevra ${Object.keys(donne).join(', ')} en vrai : il pourra lire cette clé, la garder ou l’envoyer. Acceptez seulement si vous savez ce qu’il fait.`, detail: cmd, buttons: [L`Lancer`, L`Annuler`] });
        if (x.response !== 0) return null;
      } else if (bob ? force || !passe(niveau(acces), j) && !sures.has(cle) && !accords.toujours(d ||= await souche(r)).includes(cmd) : !(sures.has(id) || accords.permis('terminal')) && !sures.has(cle)) {
        if (bob && agent) dire({ attend: { fil: +agent.fil || 0, id, cmd } });
        const x = await demanderIci({ cle, reposee: !!(bob && agent), fil: bob && +agent?.fil || 0, type: 'question', ...reel === cmd ? {} : { reel }, message: bob ? L`Bob veut lancer cette commande dans « ${basename(r)} ».` : L`Lancer cette commande dans « ${basename(r)} » ?`, detail: cmd, buttons: [L`Lancer`, L`Annuler`], ...bob ? regle.demander ? { pourquoi: POURQUOI(j.r) || L`La règle de cet agent le demande.` } : surCarte(j, id) : { checkboxLabel: L`Ne plus demander pour ce que je tape, jusqu’à la fermeture` } });
        if (x.response !== 0) return null;
        if (!force) sures.add(x.checkboxChecked && !bob ? id : cle); if (x.checkboxChecked && bob && j.r !== 'efface') accords.autoriser(d, cmd);
      }
      const k = ++n, env = { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1', ...donne }; delete env.ELECTRON_RUN_AS_NODE;
      const p = win ? spawn(`chcp 65001>nul & ${reel}`, { cwd: r, env, shell: true, windowsHide: true }) : spawn(/(^|\/)(ba|z|da|k)?sh$/.test(process.env.SHELL || '') ? process.env.SHELL : '/bin/sh', ['-lc', reel], { cwd: r, env, detached: true });
      marches.set(k, p);
      let gardes = '', tt = null;
      const vider = () => { clearTimeout(tt); tt = null; if (gardes) dire({ n: k, t: gardes.slice(-200000) }); gardes = ''; };
      const recu = d => { gardes += d; tt ||= setTimeout(vider, 50); };
      // Une clé du coffre qui apparaît dans une sortie est cachée avant de quitter l'ordinateur : ni la page ni l'IA ne la reçoivent.
      const filtres = [p.stdout, p.stderr].map(s => { const f = coffre.masque().flux(); s.setEncoding('utf8'); s.on('data', d => recu(f.suite(d))); return f; });
      p.stdin.on('error', () => {});
      let clos = false; const fin = c => { if (clos) return; clos = true; for (const f of filtres) gardes += f.fin(); vider(); marches.delete(k); dire({ n: k, fin: c }); };
      p.on('error', e => { recu(e.message + '\n'); fin(1); }); p.on('close', c => fin(c ?? 1));
      return k;
    },
    /** « Accès complet » : l'IA fait tout sans demander. Rare et lourd : la question est posée par l'ordinateur, une fois. */
    async accescomplet() {
      if (accords.permis('complet')) return true;
      const x = await demander({ type: 'warning', defaultId: 1, message: L`Donner l’accès complet à Bob ?`, detail: L`L’IA lancera toutes ses commandes et modifiera les fichiers sans rien demander, même hors du dépôt. Une erreur peut effacer des fichiers que « revenir en arrière » ne rend pas. Les fichiers de clés et de mots de passe restent refusés.`, buttons: [L`Donner l’accès complet`, L`Annuler`] });
      if (x.response !== 0) return false; accords.donner('complet'); return true;
    },
    /** Les commandes toujours autorisées : [dossier, commande]. */
    async accescmds() { return accords.toutes(); },
    async accesoublie(d, cmd) { if (typeof d === 'string' && typeof cmd === 'string') accords.oublier(d, cmd); return accords.toutes(); },
    /** Lance l'outil de la personne. `cmd` : sa commande de lancement, si elle en a écrit une. `dir` : son dossier de configuration. */
    async cliversion(o, cmd, dir) { const t = await unCli(o, cmd, dir, ['--version'], 15000); return t.trim().split('\n')[0].slice(0, 80); },
    /** Les IA que l'outil propose avec cet abonnement, s'il en garde la liste. */
    async climodeles(o, dir) {
      if (o !== 'codex') return [];
      const d = typeof dir === 'string' && dir.trim() ? resolve(dir.trim().replace(/^~(?=$|[\\/])/, homedir())) : varsCli().codex?.CODEX_HOME || process.env.CODEX_HOME || join(homedir(), '.codex');
      try { return modelesCodex(await readFile(join(d, 'models_cache.json'), 'utf8')); } catch { return []; }
    },
    /** Où en est l'outil : { absent }, { lent }, { panne }, ou { v : sa version, ok : connecté, pas connecté, ou null s'il ne sait pas le dire }. */
    async clietat(o, cmd, dir) {
      if (!OUTILS[o]) refus('commande');
      const lance = async (a, delai) => { const p = procCli(o, cmd, dir, a, homedir()); p.stdin.on('error', () => {}); p.stdin.end(); return finCli(p, delai); };
      let r; try { r = await lance(['--version'], 30000); } catch (e) { if (e.message !== 'absent' || dir && !existsSync(resolve(dir.trim().replace(/^~(?=$|[\\/])/, homedir())))) throw e; return { absent: 1 }; }
      if (r.lent) return { lent: 1 };
      if (manque(r)) return { absent: 1 };
      if (r.c !== 0) return { panne: dernier(r.t) || String(r.c) };
      const v = r.t.trim().split('\n').at(-1).slice(0, 80), q = await lance(OUTILS[o].compte, 30000).catch(() => null);
      return { v, ok: q && !q.lent ? connecte(q.c, q.t) : null };
    },
    /** Installe l'outil avec l'installateur de son éditeur. La fenêtre de l'ordinateur montre la commande exacte. Rend null sans accord. */
    async cliinstalle(o) {
      const u = OUTILS[o]; if (!u) refus('commande'); if (enCours) refus('trop');
      const cmd = !app.isPackaged && process.env.WORKINGBOB_INSTALLE || (win ? u.win : u.unix);
      if ((await demander({ type: 'question', message: L`Installer ${u.n} sur cet ordinateur ?`, detail: L`C’est l’installation officielle de son éditeur. Working Bob lance cette commande :` + '\n\n' + cmd, buttons: [L`Installer`, L`Annuler`] })).response !== 0) return null;
      const env = { ...process.env, CODEX_NON_INTERACTIVE: '1', NO_COLOR: '1' }; delete env.ELECTRON_RUN_AS_NODE;
      const p = enCours = win ? spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', cmd], { cwd: homedir(), env, windowsHide: true }) : spawn(process.env.SHELL && !/(fish|nu|pwsh|xonsh)$/.test(process.env.SHELL) ? process.env.SHELL : '/bin/sh', ['-lc', cmd], { cwd: homedir(), env, detached: true });
      p.stdin.on('error', () => {}); p.stdin.end();
      try { const r = await finCli(p, 900000); return r.c === 0 ? { ok: 1 } : { panne: r.lent ? '' : dernier(r.t) }; } finally { if (enCours === p) enCours = null; }
    },
    /** Ouvre la page de connexion de l'outil et attend que la personne ait accepté. La page arrive aussi par `dire({ cn })`, si le navigateur ne s'est pas ouvert seul. */
    async cliconnecte(o, cmd, dir) {
      const u = OUTILS[o]; if (!u) refus('commande'); if (enCours) refus('trop');
      const p = enCours = procCli(o, cmd, dir, u.entrer, homedir()); let page = '';
      try { const r = await finCli(p, 600000, t => { const x = pageDe(t); if (x && x !== page && /\s/.test(t.slice(t.lastIndexOf(x) + x.length, t.lastIndexOf(x) + x.length + 1))) { page = x; dire({ cn: { k: o, page } }); } }); return r.c === 0 ? { ok: 1 } : { panne: r.lent ? '' : dernier(r.t) }; }
      finally { if (enCours === p) enCours = null; }
    },
    /** Le code que la page de connexion donne parfois à recopier. */
    async clicode(t) { if (typeof t === 'string' && t.length < 2000 && !/[\0-\x1f]/.test(t)) enCours?.stdin.write(t + '\n'); },
    async clistop() { if (enCours) stopper(enCours); },
    async climaj(o, cmd, dir) { if (!OUTILS[o]?.maj) refus('commande'); const t = await unCli(o, cmd, dir, OUTILS[o].maj, 180000); return t.trim().split('\n').slice(-3).join('\n').slice(0, 400); },
    /**
     * Une demande à Claude Code ou à Codex, avec l'abonnement de la personne. Rend le numéro de la marche ; la suite arrive par `dire({ q })`.
     * `q.acces` : le réglage « Accès de Bob » ; `q.direct` : il laisse écrire (« auto » ou « complet »). Sans lui, rien ne s'écrit : chaque modification part à la page (`ch`), qui la garde à relire et répond par `cliavis`.
     * Une commande n'est lancée qu'après l'accord de la personne, dans une carte ou une fenêtre de l'ordinateur ; un fichier secret n'est ni lu, ni modifié, ni affiché par une commande.
     */
    async cli(o, id, q = {}) { const pris = Promise.all([id, ...Array.isArray(q.plus) ? q.plus : []].map(x => F.pointfini(x))); if (o !== 'claude') await pris;   // Claude demande avant d'agir : il attend à ce moment-là (plus bas)
      const u = OUTILS[o]; if (!u || typeof q.texte !== 'string' || !q.texte.trim() || q.texte.length > 400000) refus('commande');
      if (marches.size >= 14) refus('trop');
      // Sans dépôt, la discussion a son dossier à elle : l'outil y écrit librement, et ses fichiers s'ouvrent dans l'application (espace.js).
      const esp = !id && !q.lecture && q.fil !== undefined ? await F.espace(q.fil) : '', r = id || esp ? await racine(id || esp) : join(app.getPath('userData'), 'sans-projet'); if (!id && !esp) await mkdir(r, { recursive: true });
      const claude = o === 'claude', acces = q.lecture ? 'demande' : niveau(q.acces), direct = !q.lecture && (!!esp || !!id && !!q.direct), plusIds = (Array.isArray(q.plus) ? q.plus : []).slice(0, 6);
      if (!await accords.demande('cli-' + o, L`Laisser ${u.n} travailler avec votre abonnement ?`, L`Working Bob lance ${u.n}, installé sur cet ordinateur. Il lit le dépôt ouvert, sauf les fichiers de clés et de mots de passe. Il modifie les fichiers et lance des commandes selon le réglage « Accès de Bob ». Vos messages partent chez son éditeur.`, L`Autoriser`)) return null;
      // Les règles d'accès partent dans un fichier : des guillemets ne passeraient pas dans la ligne de commande de Windows.
      const reglages = claude ? join(app.getPath('userData'), q.ultra ? 'cli-ultracode.json' : 'cli-regles.json') : ''; if (reglages) await writeFile(reglages, JSON.stringify(reglagesClaude({ ultra: !!q.ultra })));
      const autres = await Promise.all(plusIds.map(x => racine(x))), imgs = imagesSures(q.images), avant = esp ? (await F.liste(esp)).l : null;
      // Les outils de Working Bob : l'appel part à la page, qui agit comme pour une IA à clé et répond par `clioutil`.
      const outils = new Map(); let nOutil = 0;
      const pontIa = Array.isArray(q.outils) && q.outils.length ? await passage.ouvre(q.outils, (nom, e) => new Promise(ok => { const m = ++nOutil; outils.set(m, ok); dire({ q: k, ou: { m, nom, e } }); })).catch(e => { console.error(e.message); return null; }) : null;
      const faits = FAITS({ seul: !id, pont: !!pontIa && q.outils.some(x => x.nom === 'montrer'), codex: !claude, noms: pontIa ? q.outils.map(x => x.nom).filter(x => /^[a-z0-9_]{1,80}$/i.test(x)).slice(0, 60) : [] }), fichiersCli = [], range = async (nom, t) => { const f = join(app.getPath('userData'), nom); await writeFile(f, t, { mode: 0o600 }); return f; };
      const k = ++n, enPlus = pontIa ? { NO_PROXY: [process.env.NO_PROXY || process.env.no_proxy, '127.0.0.1'].filter(Boolean).join(',') } : {}; if (enPlus.NO_PROXY) enPlus.no_proxy = enPlus.NO_PROXY;
      let a;
      if (claude) {
        const mcp = pontIa ? await range(`cli-pont-${process.pid}-${k}.json`, JSON.stringify({ mcpServers: { bob: { type: 'http', url: pontIa.url, headers: { Authorization: 'Bearer ' + pontIa.jeton }, alwaysLoad: true } } })) : ''; if (mcp) fichiersCli.push(mcp);
        // Publier une page chez l'éditeur demandait son compte à qui voulait la voir : ce que Claude crée s'ouvre dans Working Bob.
        Object.assign(enPlus, { CLAUDE_CODE_DISABLE_ARTIFACT: '1', ...pontIa ? { MCP_TOOL_TIMEOUT: '86400000' } : {} });
        a = argsCli('claude', { plus: autres, session: q.session, modele: q.modele, effort: q.effort, reglages, ultra: !!q.ultra, pont: mcp, faits: await range(id ? 'cli-faits.txt' : 'cli-faits-seul.txt', faits), suggere: !!q.suggere });
      } else {
        // rg lit ses réglages dans un fichier : il y trouve les fichiers de clés à sauter, après ceux de la personne.
        const siens = process.env.RIPGREP_CONFIG_PATH ? await readFile(process.env.RIPGREP_CONFIG_PATH, 'utf8').catch(() => '') : ''; enPlus.RIPGREP_CONFIG_PATH = await range('cli-rg.txt', siens + '\n' + GLOBES.map(g => `--glob=!${g}`).join('\n') + '\n'); a = ARGS_CODEX;
      }
      // Un outil qui finissait de proposer la réponse suivante laisse la place.
      const vieux = q.session && traine.get(q.session); if (vieux) { traine.delete(q.session); stopper(vieux); }
      const tete = autres.length ? `[Other repository folders open in this discussion, which you can also read${q.lecture ? '' : ' and change'}: ${autres.join(' ; ')}]\n\n` : '';
      const p = procCli(o, q.cmd, q.dir, a, r, enPlus), codex = claude ? null : pilote({ ecrire: x => ecrire(JSON.stringify(x)), q: { dossier: r, session: q.session, texte: tete + q.texte, dit: q.dit, images: imgs, modele: q.modele, effort: q.effort, web: q.muet || !direct && acces === 'demande' ? 'cached' : 'live', faits, pont: pontIa, suggere: !!q.suggere } });
      const lire = claude ? lireClaude : l => codex.lire(l), repondre = (x, r) => claude ? ecrire(reponseClaude(x.id, r)) : codex.repondre(x, r);
      marches.set(k, p); if (esp) dire({ q: k, esp });
      let reste = '', err = '', clos = false, s = q.session || '', dernier = '', fini = null, vivant = false, lent = false, modele = '', ia = '', plein = 0, fen = 0, cour = null, nq = 0, file = Promise.resolve();
      const somme = { i: 0, c: 0, w: 0, o: 0 }, coupe = new AbortController(), attentes = new Map(), passes = new Set(), libres = {}, vus = new Map(); let file2 = Promise.resolve();
      const ecrire = t => { try { if (p.stdin.writable) p.stdin.write(t + '\n'); } catch {} };
      const dans = f => { const x = resolve(r, f); for (const [i, d] of [r, ...autres].entries()) { const y = relative(d, x); if (y && !y.startsWith('..') && !isAbsolute(y)) return { i, p: y.split(sep).join('/') }; } return null; };
      const non = message => ({ behavior: 'deny', message }), oui = e => ({ behavior: 'allow', updatedInput: e }), SECRET = 'This file may hold keys or passwords: Working Bob shows it to no AI and lets none change it.';
      // Un accord donné vaut pour la même commande dans le même dépôt, jusqu'à la fermeture, comme pour une IA à clé (`lancer`). Une fenêtre à la fois.
      // `large` : la personne a coché « Ne plus demander » pour cet outil, quel que soit ce qu'il reçoit. Jamais pour une commande.
      const accord = (cle, x, large) => file = file.then(async () => { if (sures.has(cle) || large && sures.has(large)) return true; if (clos) return false; const fil = q.agent && +q.fil || 0; if (fil) dire({ attend: { fil, cmd: x.detail || x.message } });   // un agent, ou une discussion ouverte par une autre : sa carte reste dans sa discussion, et son lancement dit qu'il attend
        const v = await demanderIci({ type: 'question', ...x, signal: coupe.signal, ...fil ? { fil, reposee: true } : {} }).catch(() => null); if (fil) dire({ attend: { fil, fin: 1 } }); if (v?.response !== 0) return false; sures.add(cle); if (large && v.checkboxChecked) sures.add(large); return v.checkboxChecked ? 'toujours' : true; });
      // La deuxième IA de la file d'attente (`muet`) ne fait apparaître aucune demande d'accord : ce qui en demanderait une est refusé.
      const MUET = 'Read-only request: this cannot be run now.';
      // Une lecture dans le dépôt ne se demande jamais. Ailleurs sur l'ordinateur, elle se demande, comme une commande qui lit hors du dépôt ; le dossier de Working Bob, où sont ses réglages et ses clés, ne se lit pas.
      // Ce que Claude Code range lui-même pour s'en resservir (skills, plans, longs résultats) se lit sans demander.
      const sous = (d, x) => { const y = relative(d, x); return !y.startsWith('..') && !isAbsolute(y); }, chezClaude = join(homedir(), '.claude');
      const libre = x => [r, ...autres].some(d => sous(d, x)) || ['skills', 'plugins', 'plans'].some(n => sous(join(chezClaude, n), x)) || sous(join(chezClaude, 'projects'), x) && /[\\/]tool-results[\\/]/.test(x);
      let horsLu = false, nArgent = 0;
      const avis = async ({ outil, e, ou = '' }) => {
        const f = String(fichierDe(e) || '');
        if (/^(Read|Grep|Glob|NotebookRead|LS)$/.test(outil)) {
          if (secret(f) || outil === 'Grep' && secret(e.glob)) return non(SECRET);
          const x = f ? resolve(r, f) : r, v = await realpath(x).catch(() => x);
          // D'abord le dossier de données, même quand le dépôt ouvert le contient (le dossier personnel, par exemple). Seul y reste lisible un dossier de travail que Working Bob y a mis.
          if ([x, v].some(y => nosDonnees().some(d => sous(d, y) && ![r, ...autres].some(z => sous(d, z) && sous(z, y))))) return non('This folder holds the settings and keys of Working Bob: no AI reads it.');
          if (libre(x) && libre(v)) return oui(e);
          if (acces !== 'complet') { if (q.muet) return non(MUET); if (!await accord('\0lire\0' + v, { message: L`${u.n} veut lire hors du dépôt.`, detail: v, buttons: [L`Autoriser`, L`Annuler`] })) return non('The person refused this read outside the repository.'); }
          horsLu = true; return oui(e);
        }
        // Codex change plusieurs fichiers d'un coup : chacun se juge comme une écriture de Claude Code. Un seul refusé, et rien ne s'écrit.
        if (outil === 'Patch') {
          const l = [];
          for (const c of (Array.isArray(e.changes) ? e.changes : []).slice(0, 200)) {
            if (c.type === 'add') { l.push(['Write', { file_path: c.path, content: c.diff }]); continue; }
            if (c.type === 'delete') { l.push(['Delete', { file_path: c.path }]); continue; }
            const base = direct ? '' : decoder(await readFile(c.path).catch(() => Buffer.alloc(0))).h ?? null, h = direct ? '' : base === null ? null : appliquerDiff(base, c.diff);
            if (h === null) return non(`The change to ${c.path} could not be read. Nothing was changed: write the whole file instead.`);
            if (c.vers) l.push(['Delete', { file_path: c.path }], ['Write', { file_path: c.vers, content: h }]); else l.push(['Fusion', { file_path: c.path, content: h, base }]);
          }
          if (!l.length) return non('This change could not be read. Nothing was changed.');
          const dits = []; for (const [x, y] of l) { const v = await avis({ outil: x, e: y }); if (v.behavior === 'allow') continue; if (direct) return v; dits.push((l.length > 1 ? y.file_path + ': ' : '') + v.message); }
          return dits.length ? non(dits.join('\n')) : oui(e);
        }
        if (/^(Edit|Write|MultiEdit|NotebookEdit|Delete|Fusion)$/.test(outil)) {
          const c = f && dans(f);
          if (!id && !esp || q.lecture) return non('Read-only request: nothing can be changed now.');
          if (!c || /(^|\/)\.git(\/|$)/i.test(c.p)) return non('Working Bob only lets you change files inside the open repository.');
          if (secret(c.p)) return non(SECRET);
          // Un fichier qui lance des commandes tout seul (hooks, réglages d'un outil d'IA, actions) : l'écrire se demande, même quand les fichiers s'écrivent sans demander.
          if (direct && acces !== 'complet' && lanceur(c.p) && !await accord('\0ecrire\0' + c.i + '\0' + c.p, { message: L`${u.n} veut modifier un fichier qui lance des commandes.`, detail: c.p, buttons: [L`Autoriser`, L`Annuler`] })) return non('The person refused this change.');
          if (direct) { await pris; return oui(e); }
          if (outil === 'NotebookEdit') return non('The person reviews every change before it is written, and notebook cells cannot be reviewed here.');
          return new Promise(ok => { const m = ++nq; attentes.set(m, t => ok(non(String(t || 'The person could not be asked. Nothing was changed.').slice(0, 2000)))); dire({ q: k, ch: { m, id: c.i ? plusIds[c.i - 1] : id, p: c.p, outil, e } }); });
        }
        if (/^(Bash|PowerShell)$/.test(outil)) {
          await pris; const cmd = typeof e.command === 'string' ? e.command : '';
          if (q.sanscmd) return non('Commands are turned off on this computer.');
          if (!cmd.trim() || cmd.length > 10000 || /[\0-\x08\x0b-\x1f\u202a-\u202e\u2066-\u2069]/.test(cmd)) return non('This command is not possible.');
          const s = await montreSecret(cmd, id && r); if (s) return non(s);
          // Codex peut écrire ensuite dans un terminal déjà ouvert, sans rien demander : un terminal nu lui donnerait tout.
          if (!claude && terminalNu(cmd)) return non('An interactive shell is not available here: run each command on its own.');
          // Il ne laisse pas compléter sa commande : on lui dit comment la refaire.
          const sure = sansSecrets(cmd, "'", !claude), ailleurs = !claude && ou && relative(r, ou) ? ou : ''; if (!claude && sure !== cmd) return non('This search could print files of keys. Run it this way instead: ' + sure);
          const j = juger(ailleurs ? `cd '${ailleurs.replace(/'/g, "'\\''")}' && ${cmd}` : cmd, { racines: [r, ...autres], dial: outil === 'PowerShell' ? 'ps' : 'sh' }), va = () => oui({ ...e, command: sure });
          if (passe(acces, j)) return va(); if (q.muet) return non(MUET);
          const d = id ? await souche(r) : ''; if (id && accords.toujours(d).includes(cmd)) return va();
          const v = await accord((id || '') + '\0' + cmd, { ...surCarte(j, id), message: id ? L`${u.n} veut lancer cette commande dans « ${basename(r)} ».` : L`${u.n} veut lancer cette commande.`, detail: cmd, ...sure === cmd ? {} : { reel: sure }, buttons: [L`Lancer`, L`Annuler`] });
          if (v === 'toujours' && id && j.r !== 'efface') accords.autoriser(d, cmd);
          return v ? va() : non('The person refused this command.');
        }
        // Les outils de Working Bob demandent eux-mêmes, dans la page, ce qu'il faut demander.
        if (pontIa && /^mcp__bob__/.test(outil)) return oui(e);
        if (/^(AskUserQuestion|ExitPlanMode|EnterPlanMode|EnterWorktree|ExitWorktree|Artifact)$/.test(outil)) return non('Not available in Working Bob.');
        // Ces outils ne font rien par eux-mêmes : ce qu'un skill ou une sous-IA veut lancer ou écrire revient ici, et se juge à ce moment-là.
        if (/^(Skill|ToolSearch|TaskOutput|TaskStop|BashOutput|KillShell|TodoWrite|TaskCreate|TaskUpdate|TaskList|TaskGet)$/.test(outil)) return oui(e);
        if (q.muet) return non(MUET);
        // Payer, rembourser, virer : demandé à chaque fois, même en accès complet, sans « ne plus demander ».
        if (/^mcp__/.test(outil) && PAIE.test(motsDe(outil.replace(/^mcp__.+?__/, '')))) return await accord('\0argent\0' + ++nArgent, { message: L`${u.n} veut utiliser « ${outil} ».`, detail: JSON.stringify(e, null, 1).slice(0, 1500), buttons: [L`Autoriser`, L`Annuler`] }) ? oui(e) : non('The person refused.');
        await pris; if (acces === 'complet' || /^(Agent|Task)$/.test(outil) || acces === 'auto' && !horsLu && /^(WebSearch|WebFetch)$/.test(outil)) return oui(e);   // après une lecture hors du dépôt, ce qui part sur Internet se demande
        return await accord('\0' + outil + '\0' + JSON.stringify(e).slice(0, 2000), { message: L`${u.n} veut utiliser « ${outil} ».`, detail: JSON.stringify(e, null, 1).slice(0, 1500), buttons: [L`Autoriser`, L`Annuler`], checkboxLabel: L`Ne plus demander pour « ${outil} », jusqu’à la fermeture de Working Bob` }, '\0outil\0' + o + '\0' + outil) ? oui(e) : non('The person refused.');
      };
      /** Après la réponse : la suite proposée, et les limites de l'abonnement. */
      const apres = l => { const d = l.trim() && lire(l, ia); if (!d) return; if (d.perm) return repondre(d.perm, non('The answer is over.')); if (d.lims) { const x = limitesCodex({ rateLimits: d.lims }); if (x) dire({ lims: { k: o, x } }); } if (d.ou) { const x = limitesClaude(d.ou); if (x) dire({ lims: { k: o, x } }); } if ('sug' in d && !p.sug) { p.sug = 1; if (d.sug) dire({ sug: { s, t: d.sug } }); if (claude) p.stdin.end(); else stopper(p); if (traine.get(s) === p) traine.delete(s); } };
      const sorties = suivreSorties();
      const ligne = l => {
        if (clos) return apres(l);
        for (const es of sorties(l)) dire({ q: k, es });
        const d = l.trim() && lire(l, ia); if (!d) return;
        if (d.s) s = d.s; if (d.m) modele = d.m; if (d.m && !d.sous) ia = d.m; if (d.fen && !d.fin) fen = d.fen; if (d.dernier) dernier = d.dernier;
        if (d.ctl) return ecrire(reponseClaude(d.ctl));
        if (d.perm) { if (d.perm.tu) passes.add(d.perm.tu); else libres[d.perm.outil] = (libres[d.perm.outil] || 0) + 1; avis(d.perm).catch(e => { console.error(e); return non('Working Bob could not decide: refused.'); }).then(x => { if (!clos) repondre(d.perm, x); }); return; }
        // Ce que l'outil compte lui-même, réponse après réponse : une réponse arrêtée garde ses tokens. `plein` : la place prise dans la fenêtre de l'IA.
        if (d.u && !d.fin) { cour = { ...d.u }; for (const x of 'icwo') somme[x] += d.u[x]; if (!d.sous) plein = d.plein || d.u.i + d.u.c + d.u.w; }
        if (d.ud && cour) { somme.o += Math.max(0, d.ud.o - cour.o); cour.o = Math.max(cour.o, d.ud.o); if (!d.sous) plein = cour.i + cour.c + cour.w + cour.o; }
        // Codex : une commande que ses propres règles ont laissé passer sans demander, ou un texte tapé dans un terminal ouvert. S'il s'agit d'un fichier de clés, tout s'arrête.
        if (d.passe && !passes.has(d.passe[0]) && commandeSecrete(d.passe[1]) || d.tape && commandeSecrete(d.tape)) { fini = { e: 'regles' }; return stopper(p); }
        if (d.im) { const voici = (im = d.im) => im.data && dire({ q: k, im: { data: im.data, type: im.type, lg: im.lg } }); if (d.im.fichier) { const f = d.im; file2 = file2.then(async () => voici({ ...f, data: (await readFile(f.fichier)).toString('base64') })).catch(e => console.error(e.message)); } else voici(); }
        if (d.lims) { const x = limitesCodex({ rateLimits: d.lims }); if (x) dire({ lims: { k: o, x } }); }
        // Filet : un outil gardé qui aboutit sans être passé par l'accord de Working Bob, c'est que l'outil n'a pas pris ses règles. Tout s'arrête.
        for (const [i, nom, f] of d.ids || []) vus.set(i, [nom, f]);
        for (const i of d.res || []) { const x = vus.get(i); vus.delete(i); if (!x || passes.has(i) || !(/^(Bash|PowerShell|Edit|Write|NotebookEdit)$/.test(x[0]) || x[0] === 'Read' && (secret(x[1]) || dans(x[1])))) continue; if (libres[x[0]] > 0) { libres[x[0]]--; continue; } fini = { e: 'regles' }; return stopper(p); }
        if (d.fin) {
          if (fini?.e !== 'regles') fini = d;
          // La réponse est complète : elle part à la page tout de suite. L'outil reste un instant derrière, pour dire la réponse qu'il propose et où en est l'abonnement.
          const reste = !d.e && fini === d && (claude ? q.suggere : d.attend); if (claude && !d.e) ecrire(JSON.stringify(OU_EN_EST)); if (claude && !reste) p.stdin.end();
          if (!reste && !claude) { p.stdin.end(); setTimeout(() => stopper(p), 3000).unref(); } else { traine.set(s, p); setTimeout(() => { if (traine.get(s) === p) traine.delete(s); stopper(p); }, reste ? 20000 : 5000).unref(); }
          return void file2.then(() => fin(0));
        }
        const etapes = d.o?.filter(x => direct || x[0] !== 'ecrit' || !claude).map(([g, t, f]) => [g, f ? dans(f)?.p || '…/' + basename(f) : t]);
        if (d.t || etapes?.length || d.neuf || d.lim || d.pl || d.re) dire({ q: k, t: d.t, o: etapes, neuf: d.neuf, lim: d.lim, pl: d.pl, re: d.re });
      };
      p.stdout.setEncoding('utf8'); p.stdout.on('data', d => { vivant = true; const l = (reste + d).split('\n'); reste = l.pop(); l.forEach(ligne); });
      const bout = () => { const l = reste; reste = ''; if (l) ligne(l); };   // une dernière ligne sans retour à la ligne
      p.stderr.setEncoding('utf8'); p.stderr.on('data', d => { err = (err + d).slice(-2000); });
      const fin = async c => {
        if (clos) return; clos = true; clearTimeout(garde); coupe.abort(); for (const f of attentes.values()) f(''); attentes.clear(); avisCli.delete(k); marches.delete(k); pontIa?.fin(); for (const f of outils.values()) f({ t: 'The answer is over.', rate: 1 }); outils.clear(); outilsCli.delete(k); for (const f of fichiersCli) rm(f, { force: true }).catch(() => {});
        // Ce que l'outil avait en tête à sa dernière étape, et sa vraie limite. S'il ne le dit pas, rien n'est montré.
        const ctx = plein && (fini?.fen || fen) ? { n: plein, max: fini?.fen || fen } : null, faitsIci = esp ? changes(avant, (await F.liste(esp)).l).slice(0, 60) : [];
        dire({ q: k, fin: c, s, r: fini?.r || dernier, u: fini?.u || (somme.i + somme.c + somme.w + somme.o ? somme : undefined), m: fini?.m || modele, ctx, ...esp ? { esp, fichiers: faitsIci } : {}, ...fini?.cause ? { cause: fini.cause } : {}, e: fini?.e || (lent ? 'lent' : c && !fini ? err.trim().split('\n').slice(-3).join(' ').slice(0, 400) || 'absent' : '') });
      };
      // Un outil qui ne démarre pas finit toujours par le dire : rien d'écrit après un long moment, ou un programme parti sans fermer sa sortie (un terminal qui laisse un autre programme derrière lui).
      const garde = setTimeout(() => { if (vivant || clos) return; lent = true; stopper(p); setTimeout(() => fin(1), 2000).unref(); }, !app.isPackaged && +process.env.WORKINGBOB_CLI_DELAI || 90000);
      outilsCli.set(k, (m, x) => { const f = outils.get(m); outils.delete(m); f?.(x); });
      avisCli.set(k, (m, t) => { const f = attentes.get(m); attentes.delete(m); f?.(t); });
      p.on('error', e => { err += e.message; fin(1); }); p.on('close', c => { bout(); fin(c ?? 1); }); p.on('exit', c => setTimeout(() => { bout(); fin(c ?? 1); }, 1500).unref());
      p.stdin.on('error', () => {});
      if (claude) ecrire(demandeClaude(tete + q.texte, imgs)); else codex.ouvrir();
      return k;
    },
    /** La page a rangé une modification à relire, ou n'a pas pu : `t` est ce que l'outil en saura. */
    /** La carte est affichée (faux : trop tard, la fenêtre de l'ordinateur a pris le relais), puis la réponse de la personne. */
    async accordvu(n) { const x = cartes.get(n); x?.vu(); return !!x; },
    async accordrep(n, oui, toujours) { cartes.get(n)?.rep(oui, toujours); },
    /** « Arrêter » pendant que la question est posée : la carte s'en va, rien ne part. */
    async renoncer(id, cmd) { for (const x of [...cartes.values()]) if (x.cle === id + '\0' + cmd) x.annuler(); },
    /** Ce qu'un outil de Working Bob a rendu : { t, im : { type, data }, rate }. */
    async clioutil(k, m, x) { outilsCli.get(k)?.(m, x && typeof x === 'object' ? { t: String(x.t ?? ''), rate: x.rate ? 1 : 0, ...imagesSures([x.im]).length ? { im: imagesSures([x.im])[0] } : {} } : { t: '' }); },
    async cliavis(k, m, t) { avisCli.get(k)?.(m, typeof t === 'string' ? t : ''); },
    async repondre(k, t) { if (typeof t === 'string' && !avisCli.has(k)) marches.get(k)?.stdin.write(t.slice(0, 5000) + '\n'); },   // jamais dans l'entrée d'un outil d'abonnement : elle porte les accords
    async arreter(k) { tuer(k); },

    /** Un vrai terminal de l'ordinateur, dans le dossier du projet ou, sans projet, dans le dossier personnel. `plus` : le travail à confier à une IA en ligne (nuit.js), lu par la commande dans BOB_TACHE. */
    async tty(id, c, l, plus = {}) {
      const r = id ? await racine(id) : homedir(); if (ttys.size >= 8) refus('trop');
      let pty; try { pty = (await import('node-pty')).default; } catch (e) { console.error(e); refus('sansterm'); }
      // Demandé une seule fois : la réponse est gardée, et se change dans les paramètres.
      if (!await accords.demande('terminal', L`Ouvrir le terminal de votre ordinateur ?`, L`Ce que vous y tapez agit sur tout l’ordinateur, pas seulement sur un dépôt. Bob ne peut pas y écrire.`, L`Ouvrir`)) return null;
      const env = { ...process.env, TERM_PROGRAM: 'WorkingBob', COLORTERM: 'truecolor' }; for (const k of Object.keys(env)) if (/^(ELECTRON_|WORKINGBOB_|NO_COLOR$)/.test(k)) delete env[k];
      if (typeof plus?.tache === 'string' && plus.tache && plus.tache.length <= 20000) env.BOB_TACHE = plus.tache;
      if (OUTILS[plus?.outil] && typeof plus.dir === 'string' && plus.dir.trim()) env[OUTILS[plus.outil].dossier] = resolve(plus.dir.trim().replace(/^~(?=$|[\\/])/, homedir()));
      const prog = win ? 'powershell.exe' : process.env.SHELL || (existsSync('/bin/bash') ? '/bin/bash' : '/bin/sh');
      const p = pty.spawn(prog, process.platform === 'darwin' ? ['-l'] : win ? ['-NoLogo'] : [], { name: 'xterm-256color', cwd: r, env, cols: taille(c, 80), rows: taille(l, 24) }), k = ++n, x = { p, du: 0 };
      ttys.set(k, x);
      let g = '', tt = null; const vider = () => { clearTimeout(tt); tt = null; if (!g) return; dire({ y: k, t: g }); x.du += g.length; g = ''; if (x.du > 400000) p.pause(); };
      p.onData(d => { g += d; if (g.length > 65536) vider(); else tt ||= setTimeout(vider, 8); });
      p.onExit(e => { vider(); ttys.delete(k); dire({ y: k, fin: e.exitCode }); });
      return { k, nom: basename(prog).replace(/\.exe$/i, ''), ou: basename(r) };
    },
    async ttydit(k, t) { if (typeof t === 'string' && t.length <= 2e6) ttys.get(k)?.p.write(t); },
    async ttytaille(k, c, l) { try { ttys.get(k)?.p.resize(taille(c, 80), taille(l, 24)); } catch {} },
    /** La page a fini d'afficher : le terminal, mis en pause s'il écrit trop vite, reprend. */
    async ttylu(k, v) { const x = ttys.get(k); if (x && v > 0) { x.du = Math.max(0, x.du - v); if (x.du < 100000) x.p.resume(); } },
    async ttyfin(k) { try { ttys.get(k)?.p.kill(); } catch {} },

    /** Un document que Working Bob ne sait pas montrer : avec l'application de l'ordinateur. Jamais un programme ; le reste se montre dans son dossier. */
    async ouvrirfichier(id, p) { const f = await place(await racine(id), p); if (!existsSync(f)) refus('absent'); if (/\.(docx?|xlsx?|pptx?|odt|ods|odp|rtf|epub|zip|psd|ai|sketch|fig)$/i.test(f)) { const e = await shell.openPath(f); if (!e) return; } shell.showItemInFolder(f); },
    /** Montre le site du dossier dans le navigateur, servi sur cet ordinateur seulement. */
    async voir(id, p) {
      const r = await racine(id); if (!/\.(html?|svg|png|jpe?g|gif|webp|avif|pdf|txt|md|csv|json|mp3|wav|mp4|webm)$/i.test(p)) refus('chemin'); if (!existsSync(await place(r, p))) refus('absent');
      if (!serveurs.has(id)) {
        const s = createServer(async (q, rep) => {
          const non = c => { rep.writeHead(c); rep.end(); };
          try {
            if (q.headers.host !== '127.0.0.1:' + s.address().port || q.method !== 'GET') return non(403);
            let c = decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(1); if (!c || c.endsWith('/')) c += 'index.html';
            if (c.split('/').some(x => x.startsWith('.'))) return non(404);   // réglages et clés restent cachés
            const f = await place(r, c); if (!(await stat(f)).isFile()) return non(404);
            rep.writeHead(200, { 'Content-Type': { '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.avif': 'image/avif', '.pdf': 'application/pdf', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.csv': 'text/plain; charset=utf-8', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.mp4': 'video/mp4', '.webm': 'video/webm', ...TYPES }[extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Cross-Origin-Resource-Policy': 'same-origin', 'X-Content-Type-Options': 'nosniff' });
            createReadStream(f).on('error', () => rep.destroy()).pipe(rep);
          } catch { non(404); }
        });
        await new Promise((ok, non) => { s.once('error', non); s.listen(0, '127.0.0.1', ok); });
        serveurs.set(id, s);
      }
      const u = `http://127.0.0.1:${serveurs.get(id).address().port}/${p.split('/').map(encodeURIComponent).join('/')}`;
      return u;
    },
  };
  return {
    zoneActive: () => zone,
    async faire(f, a) {
      if (!Object.hasOwn(F, f)) return { e: 'inconnu' };
      try { return { r: await F[f](...a) }; } catch (e) { if (!/^(absent|chemin|large|existe|sansgit|identite|git|nom|commande|trop|ecriture|sansterm|sansgithub|adresse|sansssh|cle|empreinte|injoignable|serveur|gros|sousdossier|point|mcp|tunnel|machine|reseau|heb[a-z]+|compte[a-z]+|coffre[a-z]*|cle[a-z]+)$/.test(e.message)) console.error(e); return { e: e.message, dit: e.dit }; }
    },
    /** Rien ne continue de tourner quand la page part. */
    toutArreter() { cp.toutArreter(); gh.arreter(); porte.toutArreter(); bras.toutArreter(); if (enCours) stopper(enCours); for (const k of [...marches.keys()]) tuer(k); for (const x of ttys.values()) try { x.p.kill(); } catch {} ttys.clear(); for (const s of serveurs.values()) s.close(); serveurs.clear(); },
  };
}
