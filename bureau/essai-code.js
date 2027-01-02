// WorkingBob dans la vraie application, avec un vrai dossier, un vrai terminal et de fausses IA (aucune clé, aucun envoi).
import { _electron } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { enVrai, repondeur } from './banc.js';
import { ACCES, CLE as CLEH, faux } from '../tests/faux-hebergeur.mjs';

const ICI = import.meta.dirname, PHOTOS = join(ICI, 'sortie', 'photos'), ci = !!process.env.GITHUB_ACTIONS, win = process.platform === 'win32';
mkdirSync(PHOTOS, { recursive: true });
let rates = 0;
const note = (t, c = true) => { if (!c) rates++; const m = `${process.platform} : ${c ? 'ok' : 'RATÉ'} ${t}`; console.log(ci ? `::${c ? 'notice' : 'error'}::${m}` : m); };
const attends = ms => new Promise(r => setTimeout(r, ms));
/** Attend que `f` soit vrai, 20 s au plus : une machine lente n'a pas de temps fixe. Une page qui se recharge fait échouer la question, on la repose. */
const jusqua = async f => { for (let i = 0; i < 80; i++) { if (await Promise.resolve().then(f).catch(() => 0)) return true; await attends(250); } return false; };
// Ouvre un menu déroulant à la souris, en prend une photo et compte ses choix.
const deroule = async (s, nom) => { const l = p.locator(s); await l.scrollIntoViewIfNeeded(); const b = await l.boundingBox(); await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await attends(200); await p.screenshot({ path: join(PHOTOS, nom + '.png') }); return p.locator('.liste [role=option]').count(); };
process.on('unhandledRejection', e => { note(String(e?.message || e).slice(0, 700), false); process.exit(1); });

// Un petit projet, avec Git.
const D = mkdtempSync(join(tmpdir(), 'projet-')), lit = p => readFileSync(join(D, p), 'utf8');
mkdirSync(join(D, 'src'));
writeFileSync(join(D, 'README.md'), '# Boutique\n\nUn petit site.\n'); writeFileSync(join(D, 'index.html'), '<!doctype html>\n<title>Boutique</title>\n<h1>Boutique</h1>\n<script src="src/prix.js"></script>\n');
writeFileSync(join(D, 'src', 'prix.js'), '// Prix avec la TVA\r\nexport function prix(ht) {\r\n  return ht * 1.2;\r\n}\r\n'); writeFileSync(join(D, '.env'), 'CLE=tres-secret\n');
writeFileSync(join(D, 'package.json'), JSON.stringify({ name: 'boutique', scripts: { essai: 'node -e "console.log(6*7)"' } }, null, 2) + '\n');
const git = (...a) => execFileSync('git', ['-C', D, '-c', 'user.name=Essai', '-c', 'user.email=essai@exemple.fr', ...a], { encoding: 'utf8' });
git('init', '-q', '-b', 'main'); git('config', 'user.name', 'Essai'); git('config', 'user.email', 'essai@exemple.fr'); git('config', 'core.autocrlf', 'false'); git('add', '-A'); git('commit', '-qm', 'Début');
if (!win) symlinkSync('/etc', join(D, 'dehors'));

// Travail de nuit : un faux ssh, qui lance ses commandes ici, dans un autre dossier personnel. Le vrai ssh a son essai (tests/serveur.test.mjs).
const NUIT = mkdtempSync(join(tmpdir(), 'nuit-')), NB = join(NUIT, 'bin'), NC = join(NUIT, 'chez', '.local', 'bin');
if (!win) {
  mkdirSync(NB, { recursive: true }); mkdirSync(NC, { recursive: true });
  writeFileSync(join(NB, 'ssh'), `#!/bin/sh\necho "$*" | cut -c1-300 >> ${NUIT}/appels\nfor x; do :; done\nHOME=${NUIT}/chez exec sh -c "$x"\n`, { mode: 0o755 });
  writeFileSync(join(NC, 'claude'), `#!/bin/sh\n[ "$1" = --version ] && { echo '9.9.9 (Serveur)'; exit; }\n[ "$1" = auth ] && exit 0\ncat > fait-la-nuit.txt\nsleep 1\necho '{"type":"result","is_error":false,"result":"Les prix sont prêts.","session_id":"s"}'\n`, { mode: 0o755 });
}
const PNG1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const MAISON = mkdtempSync(join(tmpdir(), 'maison-'));
const hebergeur = await faux({ ip: '203.0.113.7' });
const a = await _electron.launch({ args: [ICI, ...process.platform === 'linux' ? ['--no-sandbox'] : []], env: { ...process.env, ANDROID_HOME: '', ANDROID_SDK_ROOT: '', ...win ? {} : { PATH: NB + ':' + process.env.PATH }, ...win ? {} : { HOME: MAISON, GIT_CONFIG_GLOBAL: process.env.GIT_CONFIG_GLOBAL || join(homedir(), '.gitconfig'), WORKINGBOB_INSTALLE: `mkdir -p "$HOME/.local/bin" && printf '#!/bin/sh\\ncase "$1" in --version) echo 7.7.7;; login) echo Logged in;; esac\\n' > "$HOME/.local/bin/codex" && chmod +x "$HOME/.local/bin/codex"` }, WORKINGBOB_HEBERGEUR: hebergeur.base, WORKINGBOB_DONNEES: mkdtempSync(join(tmpdir(), 'bob-')) }, timeout: 60000 });
const p = await a.firstWindow(); p.on('pageerror', e => note('page : ' + e.message, false)); p.on('console', m => m.type() === 'error' && console.log('   ', m.text().slice(0, 300)));
await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1600, 940));
await a.evaluate(({ dialog, shell }, D) => {
  globalThis.demandes = []; globalThis.accord = 0; globalThis.dehors = [];
  dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [D] });
  dialog.showMessageBox = async (...x) => { const o = x.at(-1); globalThis.demandes.push(o.message + ' ' + (o.detail || '')); return { response: globalThis.accord, checkboxChecked: false }; };
  shell.openExternal = async u => { globalThis.dehors.push(u); }; shell.openPath = async () => ''; shell.trashItem = async f => { (await import('node:fs')).rmSync(f); };
}, D); repondeur(a, p, 'accord');

await p.waitForSelector('.wbd', { timeout: 30000 }); note('ouvert en WorkingBob par le lien du site');
await attends(800); await p.evaluate(() => { localStorage['thanksbob-langue'] = 'fr'; location.reload(); }); await attends(1500); await p.waitForSelector('.wbd', { timeout: 15000 }); note('mode gardé après un rechargement, en français : une phrase de Bob, et de quoi écrire', /Bob/.test(await p.innerText('.ouv h1')) && await p.isVisible('.ouv #say') && /Sans dépôt/.test(await p.innerText('.ouv [data-a="lieux"]')));
// Cet essai regarde les demandes d'accord : l'accès est sur « Demander ». Le réglage de départ a son essai (essai-acces.js).
await p.evaluate(() => { const b = document.createElement('button'); b.dataset.a = 'rgacces:demande'; document.querySelector('#app').append(b); b.click(); b.remove(); }); await attends(300);
await attends(500); await p.screenshot({ path: join(PHOTOS, 'workingbob-accueil.png') });
// Une seule barre en haut : les boutons de la fenêtre sont dedans, et rien ne passe dessous.
// Les icônes du bas du menu : sur leurs pages, « Retour » les remplace.
const coin = async k => { if (await p.isVisible('nav.side .basr')) { await p.click('nav.side .basr'); await attends(250); } await p.click(`nav.side [data-a="go:${k}"]`); };
const dufil = async k => { await p.click('[data-a="filmenu"]'); if (k === 'epingle') await p.screenshot({ path: join(PHOTOS, 'workingbob-filmenu.png') }); await p.click(`#dlg [data-a^="dufil:${k}:"]`); };
{ const b = await p.evaluate(() => { const g = [...document.querySelectorAll('.tete button')].map(x => x.dataset.a), fen = document.querySelector('#fen'), z = fen ? { width: fen.getBoundingClientRect().left, height: fen.offsetHeight } : navigator.windowControlsOverlay?.getTitlebarAreaRect(), d = Math.max(...[...document.querySelectorAll('.wbh button')].map(x => x.getBoundingClientRect().right)); return { g: g.join(), w: z?.width, h: z?.height, l: innerWidth, d }; });
  note('barre unie : menu, discussions, avant, après ' + JSON.stringify(b), b.g === 'menuapp,replier,ecran:-1,ecran:1' && b.w > 0 && b.w < b.l && b.d <= b.w);
  note('barre unie : basse, et les boutons de la fenêtre à sa hauteur', b.h === 39 && await p.evaluate(() => { const t = document.querySelector('.tete').getBoundingClientRect(); return t.height === 40 && [...document.querySelectorAll('.tete button, .wbh button')].every(x => { const r = x.getBoundingClientRect(); return r.top >= t.top + 3 && r.bottom <= t.bottom - 3; }); }));
  note('barre unie : boutons serrés à gauche', await p.evaluate(() => { const l = [...document.querySelectorAll('.tete button')].map(x => x.getBoundingClientRect()); return l.every((r, i) => !i || r.left - l[i - 1].right < 8); }));
  const f = await a.evaluate(({ BrowserWindow }) => { const f = BrowserWindow.getAllWindows()[0]; return f.getContentBounds().height - f.getBounds().height; }); note('barre unie : plus de barre de titre au-dessus de la page', f === 0);
  if (process.platform === 'linux') { await a.evaluate(({ BrowserWindow }) => { const f = BrowserWindow.getAllWindows()[0]; globalThis.fen = []; for (const k of ['minimize', 'maximize', 'close']) { f['_' + k] = f[k]; f[k] = () => globalThis.fen.push(k); } }); for (const k of ['min', 'max', 'fin']) await p.click(`#fen [data-f="${k}"]`); await attends(300); note('barre unie : réduire, agrandir, fermer', (await a.evaluate(({ BrowserWindow }) => { const f = BrowserWindow.getAllWindows()[0]; for (const k of ['minimize', 'maximize', 'close']) f[k] = f['_' + k]; return globalThis.fen.join(); })) === 'minimize,maximize,close'); }
  await coin('prs'); await attends(300); await p.click('[data-a="ecran:-1"]'); await attends(300); const x = !!await p.$('.wbh'), y = await p.isDisabled('[data-a="ecran:-1"]'); await p.click('[data-a="ecran:1"]'); await attends(300);
  note('barre unie : écran d’avant, écran d’après', x && /Pull requests/.test(await p.innerText('main h1')) && await p.isVisible('nav.side .basr') && !await p.$('nav.side .bas0 [data-a="go:par"]') && await p.isDisabled('[data-a="ecran:1"]') && (y || true)); await p.click('nav.side [data-a="go:home"]'); await attends(300);
  await p.click('[data-a="menuapp"]'); await p.waitForSelector('.mapp', { timeout: 5000 }); const pol = await p.evaluate(() => [getComputedStyle(document.querySelector('.mapp')).fontFamily, getComputedStyle(document.body).fontFamily]);
  note('menu de l’application : la police de l’application', pol[0] === pol[1] && await p.$$eval('.mapp [aria-haspopup]', l => l.map(e => e.innerText.trim()).join()) === 'Fichier,Édition,Présentation,Aide');
  await p.hover('.mapp >> text=Édition'); await attends(200); note('menu de l’application : « Édition » se déplie à côté', await p.$$eval('.mapp', l => l.length === 2 && l[1].getBoundingClientRect().left >= l[0].getBoundingClientRect().right && /Ctrl \+ V/.test(l[1].innerText))); await p.screenshot({ path: join(PHOTOS, 'menu-application.png') });
  await p.keyboard.press('Escape'); await attends(150); note('menu de l’application : Échap le ferme', !await p.$('.mapp'));
  await p.fill('#say', 'panier rouge'); await p.click('[data-a="menuapp"]'); await p.hover('.mapp >> text=Édition'); await p.click('.mapp >> text=Tout sélectionner'); await attends(300); note('menu de l’application : « Tout sélectionner » agit là où l’on écrivait', !await p.$('.mapp') && await p.$eval('#say', e => document.activeElement === e && e.selectionEnd - e.selectionStart === 12)); await p.fill('#say', '');
  await p.click('[data-a="menuapp"]'); await p.waitForSelector('.mapp'); for (const k of ['ArrowDown', 'ArrowDown', 'ArrowRight']) await p.keyboard.press(k); note('menu de l’application : au clavier', await p.evaluate(() => document.activeElement.innerText.trim().startsWith('Agrandir'))); await p.click('[data-a="menuapp"]'); await attends(200); note('menu de l’application : son bouton le referme', !await p.$('.mapp'));
  await p.click('[data-a="replier"]'); await attends(300); note('barre unie : menu fermé, les mêmes boutons restent', await p.isVisible('.hautg [data-a="replier"]') && !await p.$('nav.side')); await p.click('.hautg [data-a="replier"]'); await attends(300); }
await p.click('.wbh [data-a="atd"]'); await attends(300); note('menu de droite sans projet', (await p.$$('#atmenu > button:not(:disabled)')).length >= 2 && await p.isDisabled('#atmenu [data-a="atvue:git"]')); await p.screenshot({ path: join(PHOTOS, 'workingbob-sans-projet.png') }); await p.click('.wbh [data-a="atd"]');
// Visite guidée : chaque étape éclaire son endroit, la carte reste à l'écran sans le cacher, et on peut la quitter.
{ await p.click('.wbd [data-a="visite:0"]'); const vus = [], bien = [], poses = [], ecrans = new Set(); let photo = 0;
  while (await p.$('dialog.vis[open]')) {
    const e = await p.evaluate(() => { const d = document.querySelector('.vis'), c = d.getBoundingClientRect(), [, x, y] = d.style.getPropertyValue('--trou').match(/ZM([\d.]+) ([\d.]+)h/)?.map(Number) || [0, -1, -1]; return { pose: d.querySelector('.visc').dataset.pose, ou: document.querySelector('.rwn [aria-current]')?.dataset.a || (document.querySelector('.wbh') ? 'accueil' : 'page'), trou: x >= 0, t: d.querySelector('h1').textContent, droit: new Set([...d.querySelectorAll('.btn')].map(x => { const r = x.getBoundingClientRect(); return Math.round(r.top + r.height / 2); })).size === 1 /* leur milieu : celui sous la souris grossit un peu */, dedans: c.left >= 0 && c.top >= 0 && c.right <= innerWidth && c.bottom <= innerHeight, sous: x > c.left && x < c.right && y > c.top && y < c.bottom }; });
    vus.push(e.t); poses.push(e.pose); ecrans.add(e.ou); bien.push(e.dedans && !e.sous && e.droit && (e.trou || ['salut', 'joie'].includes(e.pose))); await attends(150); await p.screenshot({ path: join(PHOTOS, `workingbob-visite-${++photo}.png`) }); await p.click('.vis .btn:not(.alt)'); if (photo > 39) break;
  }
  note('visite guidée : chaque étape à sa place ' + JSON.stringify(vus.filter((_, i) => !bien[i])), vus.length >= 19 && new Set(vus).size === vus.length && bien.every(Boolean)); note('visite guidée : elle va d’un écran à l’autre ' + [...ecrans], ecrans.size >= 9 && await p.isVisible('.ouv #say') && await p.getAttribute('.wbh [data-a="atd"]', 'aria-pressed') !== 'true');
  { const j = poses.filter(Boolean); note('visite guidée : Bob varie ses poses, et reste calme de temps en temps ' + poses, new Set(j).size === j.length && j.length >= 11 && poses.length - j.length >= 5); } note('visite guidée : faite, le bouton quitte l’accueil', !await p.$('.wbd [data-a^="visite"]'));
  // Les nouveautés seules : pour qui a vu le guide d'avant.
  await p.evaluate(() => { const b = document.createElement('button'); b.dataset.a = 'visiteneuf'; document.querySelector('#app').append(b); b.click(); b.remove(); }); await p.waitForSelector('.vis[open]'); { const l = []; while (await p.$('dialog.vis[open]') && l.length < 20) { l.push([await p.innerText('.vis h1'), await p.evaluate(() => !!document.querySelector('.vis').style.getPropertyValue('--trou').startsWith('path'))]); await attends(120); await p.screenshot({ path: join(PHOTOS, `workingbob-nouveautes-${l.length}.png`) }); await p.click('.vis .btn:not(.alt)'); } note('nouveautés : elles seules, chacune à son endroit ' + JSON.stringify(l.map(x => x[0])), l.length === 10 && l.slice(1, -1).every(x => x[1]) && l.some(x => x[0] === 'Enchaînez vos agents') && l.some(x => x[0] === 'Reliez vos applications')); }
  await p.evaluate(() => { const b = document.createElement('button'); b.dataset.a = 'visite:0'; document.querySelector('#app').append(b); b.click(); }); await p.waitForSelector('.vis[open]'); { const t = () => p.innerText('.vis h1'), a0 = await t(); await p.keyboard.press('ArrowRight'); const b0 = await t(); await p.keyboard.press('ArrowLeft'); note('visite guidée : les flèches avancent et reculent', a0 !== b0 && await t() === a0); } await p.keyboard.press('Escape'); note('visite guidée : Échap la quitte', !await p.$('.vis')); }
await p.click('.wbd [data-a="atdossier"]'); await p.waitForSelector('#ated .cm-content', { timeout: 20000 }); await attends(600);
note('dossier ouvert, README affiché', /Boutique/.test(await p.innerText('#ated')) && /prix|src/.test(await p.innerText('#atarbre')));

// Le pont refuse tout ce qui sort du dossier.
const id = await p.evaluate(async () => (await thanksbobBureau.atelier('recents')).r[0].id), pont = (...x) => p.evaluate(x => thanksbobBureau.atelier(...x), x);
for (const c of ['../x', '/etc/passwd', '.git/config', 'src/../../x', 'a//b', 'C:\\x', ...win ? [] : ['dehors/passwd']]) { const l = await pont('lire', id, [c]), e = await pont('ecrire', id, [{ p: c, h: 'x', s: '' }]); if (l.r?.[0].h !== undefined || !e.e) note('sortie du dossier : ' + c, false); }
note('fichiers hors du dossier refusés'); note('dossier inconnu et action inconnue refusés', (await pont('liste', 'constructor')).e === 'absent' && (await pont('toString')).e === 'inconnu');

// Éditeur : enregistre seul, garde les fins de ligne, voit un changement fait ailleurs.
await p.click('#atarbre [data-a="atdos:src"]'); await p.click('#atarbre [data-a^="atouvre:src"]'); await attends(500);
await p.click('#ated .cm-line >> nth=0'); await p.keyboard.press('End'); await p.keyboard.type(' en France'); await attends(1700);
note('éditeur : enregistré seul, fins de ligne gardées', lit('src/prix.js') === '// Prix avec la TVA en France\r\nexport function prix(ht) {\r\n  return ht * 1.2;\r\n}\r\n');
writeFileSync(join(D, 'src', 'prix.js'), lit('src/prix.js').replace('1.2', '1.25')); await p.evaluate(() => dispatchEvent(new Event('focus'))); await attends(1200);
note('changement fait ailleurs repris', /1\.25/.test(await p.innerText('#ated')));

// Terminal.
const CJ = process.platform === 'darwin' ? 'Meta+j' : 'Control+j', ecran = () => p.$eval('.attty.on .xterm-rows', z => z.innerText.replace(/\u00a0/g, ' ')), lit1 = async (r, ms = 15000) => { for (let t = 0; t < ms; t += 200) { if (r.test(await ecran().catch(() => ''))) return true; await attends(200); } return false; };
await a.evaluate(() => { globalThis.accord = 1; }); await p.keyboard.press(CJ); await attends(1200); note('vrai terminal : l’ordinateur demande d’abord', (await a.evaluate(() => globalThis.demandes)).some(x => /Ouvrir le terminal/.test(x)) && !await p.$('.attty'));
await a.evaluate(() => { globalThis.accord = 0; }); await p.keyboard.press(CJ); await p.waitForSelector('.attty.on .xterm-rows', { timeout: 20000 }); await attends(win ? 4000 : 1000); if (win) note('vrai terminal : sans la bannière de Windows', !/Copyright|PowerShell \d/.test(await ecran()));
await p.keyboard.type(win ? 'echo "$(40+2)vrai"' : 'echo $((40+2))vrai'); await p.keyboard.press('Enter'); note('vrai terminal : une commande tapée répond', await lit1(/42vrai/));
await p.keyboard.type(win ? 'Get-Location | Select -Expand Path' : 'pwd'); await p.keyboard.press('Enter'); note('vrai terminal : ouvert dans le projet', await lit1(new RegExp(D.split(/[\\/]/).at(-1))));
await p.keyboard.type(win ? '1..20000; "fin"+"i"' : 'seq 1 60000; echo fin""i'); await p.keyboard.press('Enter'); note('vrai terminal : beaucoup de texte d’un coup', await lit1(/fini\s/, 30000));
await p.screenshot({ path: join(PHOTOS, 'workingbob-terminal.png') });
await p.click('[data-a="atneufterm"]'); await attends(1500); await p.click('[data-a="atcote"]'); await attends(400); note('deux terminaux côte à côte', (await p.$$('.attty:visible')).length === 2);
// Les bords à tirer : panneau de droite, liste des fichiers, terminal. Le vrai terminal se met à la nouvelle taille.
const taille = (s, d = 'width') => p.$eval(s, (e, d) => Math.round(e.getBoundingClientRect()[d]), d), tirer = async (k, dx, dy) => { const r = await (await p.$(`[data-bord="${k}"]`)).boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 }); await p.mouse.move(x + dx, y + dy, { steps: 4 }); await p.mouse.up(); await attends(400); };
{ const l = await taille('#atd'), h = await taille('#atb', 'height'), f = await taille('#atarbre'), r0 = await p.$$eval('.attty.on .xterm-rows > div', x => x.length);
  await tirer('projet', 60, 0); await tirer('terminal', 0, -90); await tirer('arbre', 40, 0); await p.screenshot({ path: join(PHOTOS, 'workingbob-tailles.png') });
  const v = [await taille('#atd') - l, await taille('#atb', 'height') - h, await taille('#atarbre') - f]; note('tailles : panneau de droite, terminal et liste des fichiers suivent la souris ' + v, v[0] === -60 && v[1] === 90 && v[2] > 0);
  note('tailles : le terminal gagne des lignes', await p.$$eval('.attty.on .xterm-rows > div', x => x.length) > r0);
  for (const k of ['projet', 'terminal', 'arbre']) await p.dblclick(`[data-bord="${k}"]`); await attends(400);
  note('tailles : deux clics remettent tout', await taille('#atd') === l && await taille('#atb', 'height') === h && await taille('#atarbre') === f); }
await p.click('#atout [data-a="atvideterm"]'); await attends(500); note('terminal arrêté', (await p.$$('.attty')).length === 1);
await p.click('[data-a="atmontre"]'); note('terminal montré à Bob', /fini/.test(await p.inputValue('#say'))); await p.fill('#say', '');
await p.keyboard.press(CJ); await attends(200); note('terminal masqué', !await p.isVisible('#atb')); await p.keyboard.press(CJ); await attends(200); note('terminal retrouvé', await lit1(/fini/, 2000));
await p.click('[data-a="attty:cmd"]'); await p.waitForSelector('#atcmd:visible');
const taper = async t => { await p.fill('#atcmd', t); await p.press('#atcmd', 'Enter'); await attends(1800); };
// Le terminal est accepté plus haut : ce que je tape part sans question, ce que Bob demande attend un accord avec « Demander », sauf une lecture (le refus de départ est dans essai-accord.js).
await a.evaluate(() => { globalThis.accord = 1; globalThis.demandes.length = 0; }); await taper('echo tapee'); note('commande tapée : sans question', /tapee/.test(await p.innerText('#atsor')) && !(await a.evaluate(() => globalThis.demandes.length)));
note('commande de Bob refusée : rien ne part', await p.evaluate(async () => { const x = await thanksbobBureau.atelier('recents'), r = await thanksbobBureau.atelier('lancer', x.r[0].id, 'node -p 1', true); return r.r === null; }) && (await a.evaluate(() => globalThis.demandes.length)) === 1);
await a.evaluate(() => { globalThis.accord = 0; }); await taper('node -e "console.log(6*7)"'); note('commande lancée', /42/.test(await p.innerText('#atsor')));
await p.click('#atscr [data-a^="atlance"]'); note('script du projet', await jusqua(async () => /npm run essai[\s\S]*42/.test(await p.innerText('#atsor')))); await attends(500);
await taper('node -e "process.exit(3)"'); note('échec signalé, Bob peut corriger', /\(3\)/.test(await p.innerText('#atsor')) && !!await p.$('[data-a^="atrepare"]'));

// Menu de droite et navigateur.
const site = createServer((q, r) => { r.setHeader('Content-Type', 'text/html'); r.end('<title>Local</title><h1>Mon site local</h1><script>document.title = typeof thanksbobBureau + typeof require</script>'); }); await new Promise(r => site.listen(0, '127.0.0.1', r));
await p.click('[data-a="atvue:menu"]'); note('menu de droite', (await p.$$('#atmenu > button:not(:disabled)')).length === 4); await p.screenshot({ path: join(PHOTOS, 'workingbob-menu.png') });
await p.click('#atmenu h2'); await p.keyboard.press('n'); await p.waitForSelector('#atadr:visible'); await p.fill('#atadr', '127.0.0.1:' + site.address().port); await p.press('#atadr', 'Enter'); await attends(2500);
const guest = (f = '') => a.evaluate(async ({ webContents }, f) => { const w = webContents.getAllWebContents().find(x => x.getType() === 'webview'); return w ? { t: await w.executeJavaScript('document.body.innerText'), titre: w.getTitle(), prefs: w.getLastWebPreferences().nodeIntegration } : null; }, f);
{ await jusqua(async () => /Mon site local/.test((await guest())?.t)); const g = await guest(); note('navigateur : le site local s’affiche, sans accès à l’application', !!g && /Mon site local/.test(g.t) && g.titre === 'undefinedundefined' && !g.prefs); }
await p.screenshot({ path: join(PHOTOS, 'workingbob-navigateur.png') });
{ const l = await taille('#atd'); await tirer('projet', 120, 0); note('tailles : le bord se tire aussi au-dessus d’une page web', await taille('#atd') === l - 120); await p.dblclick('[data-bord="projet"]'); await attends(300); }
await p.fill('#atadr', 'file:///etc/passwd'); await p.press('#atadr', 'Enter'); await attends(300); note('navigateur : fichiers de l’ordinateur refusés', /pas possible/.test(await p.innerText('#toast')));
note('navigateur : un cadre sans protection est refusé', await p.evaluate(() => new Promise(ok => { const w = document.createElement('webview'); w.src = location.href; w.setAttribute('preload', 'file:///x.js'); w.addEventListener('dom-ready', () => ok(false)); document.body.append(w); setTimeout(() => { w.remove(); ok(true); }, 1500); })));
await p.click('[data-a="atvue:fichiers"]');

// Fausses IA.
const vus = [], sse = l => l.map(e => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(''), tetes = { 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' };
let tour = 0, lent = 0; const REPONSES = { claude: [], gpt: [] }, prepas = [];
const FAUX = async r => {
  const q = r.request(), u = q.url(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...tetes, 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
  if (u.includes('/models')) return r.fulfill({ headers: tetes, json: u.includes('anthropic') ? { data: [{ type: 'model', id: 'claude-opus-5-6', display_name: 'Claude Opus 5.6', max_input_tokens: 1000000 }, { type: 'model', id: 'claude-haiku-5-5', display_name: 'Claude Haiku 5.5', max_input_tokens: 1000000 }], has_more: false } : { data: [{ id: 'gpt-6.2-sol' }, { id: 'gpt-6-luna' }, { id: 'tts-1' }] } });
  const b = q.postDataJSON();
  // La deuxième IA de la file d'attente : elle a sa réponse à elle, et ne compte pas parmi les demandes de la discussion.
  if (JSON.stringify(b.system || '').includes('Queued message. The person wrote')) { prepas.push(b); await attends(150); return r.fulfill({ headers: { ...tetes, 'content-type': 'text/event-stream' }, body: sse(cl([{ type: 'text', text: 'Notes de la deuxième IA.' }], 'end_turn')) }); }
  // La réponse proposée en gris (suite.js) : une demande à part, qui ne compte pas non plus.
  if (JSON.stringify(b.system || b.instructions || '').includes('You guess the next message')) return r.fulfill({ headers: { ...tetes, 'content-type': 'text/event-stream' }, body: u.includes('anthropic') ? sse(cl([{ type: 'text', text: globalThis.proposee || '-' }], 'end_turn')) : '' });
  vus.push({ u, b, h: q.headers() });
  const s = (u.includes('anthropic') ? REPONSES.claude : REPONSES.gpt).shift(); await attends(150 + lent);
  if (s?.status) return r.fulfill({ status: s.status, headers: tetes, json: { type: 'error', error: { type: 'essai', message: 'essai' } } });
  return r.fulfill({ headers: { ...tetes, 'content-type': 'text/event-stream' }, body: sse(s) });
}; await a.context().route(/api\.(anthropic|openai)\.com/, FAUX);
const cl = (blocs, stop, i = 1200) => [{ type: 'message_start', message: { id: 'm' + ++tour, type: 'message', role: 'assistant', model: 'claude-opus-5-6', content: [], stop_reason: null, usage: { input_tokens: i, cache_read_input_tokens: 3000, cache_creation_input_tokens: 500, output_tokens: 1 } } },
  ...blocs.flatMap((x, n) => x.type === 'text' ? [{ type: 'content_block_start', index: n, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: n, delta: { type: 'text_delta', text: x.text } }, { type: 'content_block_stop', index: n }]
    : x.type === 'thinking' ? [{ type: 'content_block_start', index: n, content_block: { type: 'thinking', thinking: '', signature: '' } }, { type: 'content_block_delta', index: n, delta: { type: 'thinking_delta', thinking: x.thinking } }, { type: 'content_block_delta', index: n, delta: { type: 'signature_delta', signature: 'sig' } }, { type: 'content_block_stop', index: n }]
    : [{ type: 'content_block_start', index: n, content_block: { type: 'tool_use', id: x.id, name: x.name, input: {} } }, { type: 'content_block_delta', index: n, delta: { type: 'input_json_delta', partial_json: JSON.stringify(x.input) } }, { type: 'content_block_stop', index: n }]),
  { type: 'message_delta', delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: 200 } }, { type: 'message_stop' }];
const outil = (id, name, input) => ({ type: 'tool_use', id, name, input });
const CLE = 'sk-ant-essai-' + 'a'.repeat(30);
await p.evaluate(() => { const b = document.createElement('button'); b.dataset.a = 'procle:anthropic'; document.body.append(b); b.click(); b.remove(); });
await p.fill('#pk', CLE); await p.waitForSelector('#dlg', { state: 'hidden', timeout: 15000 });
note('Claude relié', /Claude Opus 5\.6/.test(await p.innerText('.say')));

const dire = async t => { const n = (await p.$$('.tools')).length; await p.fill('#say', t); await p.click('[data-a="send"]'); await p.waitForFunction(n => document.querySelectorAll('.tools').length > n && !document.querySelector('#vif'), n, { timeout: 30000 }); await attends(500); };
const dernier = async () => (await p.$$eval('.ai', l => l.at(-1).innerText));
REPONSES.claude = [
  cl([{ type: 'thinking', thinking: 'Je regarde où le prix est calculé' }, outil('a', 'chercher', { texte: 'prix' }), outil('b', 'lire', { chemin: 'src/prix.js' }), outil('s', 'lire', { chemin: '.env' })], 'tool_use'),
  cl([outil('c', 'modifier', { chemin: 'src/prix.js', avant: 'function prix(ht) {\n  return ht * 1.25;', apres: 'function prix(ht, taux = 0.2) {\n  return ht * (1 + taux);' }), outil('d', 'lancer', { commande: 'node -e "console.log(1)"' })], 'tool_use'),
  cl([{ type: 'text', text: 'Le taux de TVA peut maintenant être choisi.' }], 'end_turn')];
await dire('Rends le taux de TVA réglable dans @src/prix.js');
note('Claude : réponse', /taux de TVA/.test(await dernier())); note('la modification attend l’accord', /1\.25/.test(lit('src/prix.js')) && !!await p.$('[data-a="atecrit"]'));
note('réflexion moyenne par défaut', vus.at(-1).b.output_config?.effort === 'medium');
const m = vus.filter(v => v.u.includes('anthropic')), res = JSON.stringify(m.at(-1)?.b.messages || '');
note('fichier de mots de passe jamais envoyé', m.length === 3 && !JSON.stringify(vus).includes('tres-secret')); note('fil gardé tel quel entre les étapes', res.includes('"signature":"sig"') && m[1].b.messages.length === 3 && m[2].b.messages.length === 5);
note('commande de Bob montrée avant', (await a.evaluate(() => globalThis.demandes)).some(x => /Bob veut lancer[\s\S]*console\.log\(1\)/.test(x)));
note('étapes et tokens visibles', /étapes/.test(await p.innerText('#log')) && /↑.*↓.*\$/.test(await p.innerText('.conso')));
await p.click('.say [data-a="ia"]'); await attends(300); note('choix : IA, logo et réflexion', /Claude Opus 5\.6/.test(await p.innerText('.cim')) && await p.$eval('.cim img', i => i.naturalWidth > 0) && /Moyenne/.test(await p.innerText('.cid')));
await p.click('[data-a="cinv:high"]'); await p.screenshot({ path: join(PHOTOS, 'workingbob-ia.png') }); await p.click('[data-a="cigr:openai"]'); note('IA à relier proposée', !!await p.$('.cim [data-a="pro:openai"]')); await p.click('[data-a="cigr:"]'); await p.keyboard.press('Escape'); await attends(200);
await p.click('.etps summary'); await attends(300); await p.screenshot({ path: join(PHOTOS, 'workingbob.png') });

// Ce que fait l'IA, sur une ligne sous la réponse : le katana, l'action, la durée ; un clic montre les étapes.
{
  const avant = vus.length, a = await p.evaluate(() => document.querySelectorAll('.tools').length); lent = 1700;
  REPONSES.claude.push(cl([{ type: 'text', text: 'Je regarde où le prix est calculé avant de répondre.' }, outil('f1', 'lire', { chemin: 'src/prix.js' })], 'tool_use'), cl([outil('f2', 'chercher', { texte: 'taux' })], 'tool_use'), cl([{ type: 'text', text: 'Le taux est lu dans prix.js.' }], 'end_turn'));
  await p.fill('#say', 'Où est lu le taux ?'); await p.click('[data-a="send"]'); await p.waitForFunction(() => /prix\.js/.test(document.querySelector('.fait #etat')?.textContent || ''), null, { timeout: 20000 });
  const f = await p.evaluate(() => { const r = e => document.querySelector(e).getBoundingClientRect(), b = r('.fait>button'), v = r('#vif'), k = getComputedStyle(document.querySelector('.kat'), '::before'); return { h: b.height, sous: b.top >= v.bottom - 1, texte: document.querySelector('.fait>button').innerText.replace(/\s+/g, ' '), anim: k.animationName, img: k.backgroundImage, ferme: document.querySelector('#faits').hidden, vif: document.querySelector('#vif').innerText }; });
  note('ce que fait l’IA, sur une ligne sous le texte : ' + f.texte, f.h <= 34 && f.sous && /^Bob lit prix\.js \d+ ?s$/.test(f.texte.trim()) && f.ferme && !/Lit le fichier/.test(f.vif));
  note('katana animé', f.anim === 'kat' && /katana\.webp/.test(f.img) && await p.evaluate(async () => { const i = new Image(); i.src = 'img/katana.webp'; await i.decode(); return i.naturalWidth === 5760; }));
  await p.screenshot({ path: join(PHOTOS, 'katana.png') });
  note('bouton « arrêter » lisible', await p.evaluate(() => getComputedStyle(document.querySelector('[data-a="stop"]')).color === getComputedStyle(document.querySelector('#say')).color));
  await p.click('[data-a="faits"]'); await p.waitForFunction(() => /taux/.test(document.querySelector('#faits:not([hidden])')?.innerText || ''), null, { timeout: 15000 });
  await p.screenshot({ path: join(PHOTOS, 'katana-etapes.png') }); note('étapes dépliées pendant le travail', await p.$$eval('#faits li', l => l.map(x => x.className).join()) === 'pense,lu,cherche');
  await p.waitForFunction(n => document.querySelectorAll('.tools').length > n && !document.querySelector('#vif'), a, { timeout: 20000 }); lent = 0; await attends(400);
  note('la ligne disparaît avec la réponse finie', !await p.$('.fait') && vus.length === avant + 3);
}
{ const [e, z] = await Promise.all(['.enreg', '.say'].map(async q => (await p.$(q)).boundingBox())); note('l’accord ne recouvre pas la zone d’écriture', e.y + e.height <= z.y + 1); }
await p.click('[data-a="atecrit"]'); await attends(1200); note('écrit après accord, fins de ligne gardées', lit('src/prix.js').includes('prix(ht, taux = 0.2) {\r\n  return ht * (1 + taux);\r\n'));
await p.click('[data-a="atretour"]'); await attends(1200); note('retour en arrière', /1\.25/.test(lit('src/prix.js')));

// GPT, et l'écriture directe.
await p.evaluate(() => { const b = document.createElement('button'); b.dataset.a = 'procle:openai'; document.body.append(b); b.click(); b.remove(); });
await p.fill('#pk', 'sk-proj-' + 'b'.repeat(30)); await p.waitForSelector('#dlg', { state: 'hidden', timeout: 15000 });
note('GPT relié', /GPT-6\.2 Sol/.test(await p.innerText('.say')));
await p.click('[data-a="atacces"]'); await p.click('[data-a="ataccesok:auto"]');
const gp = (sortie, u) => [{ type: 'response.created', response: {} }, ...sortie.flatMap(o => o.type === 'message' ? [{ type: 'response.output_text.delta', delta: o.content[0].text }] : []), { type: 'response.completed', response: { status: 'completed', model: 'gpt-6.2-sol', output: sortie, usage: { input_tokens: u, output_tokens: 50, input_tokens_details: { cached_tokens: 100 } } } }];
REPONSES.gpt = [gp([{ type: 'reasoning', id: 'r1', summary: [], encrypted_content: 'xx' }, { type: 'function_call', call_id: 'c1', name: 'ecrire', arguments: JSON.stringify({ chemin: 'src/remise.js', contenu: 'export const remise = 0.1;\n' }) }], 900), gp([{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'La remise est ajoutée.' }] }], 1000)];
await dire('Ajoute une remise de 10 %'); const o = vus.at(-1).b;
note('GPT écrit directement', existsSync(join(D, 'src', 'remise.js')) && /remise est ajoutée/.test(await dernier())); note('GPT : fil complet, rien gardé chez OpenAI', o.store === false && o.input.some(x => x.type === 'function_call_output' && x.call_id === 'c1') && o.input.some(x => x.encrypted_content));
// Une capture .png jointe, dépôt ouvert : ChatGPT la reçoit, la garde pendant ses outils et à la question suivante ; depuis l'accueil, le dépôt reste choisi.
{ const texteGpt = t => gp([{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: t }] }], 1000), imgs = b => b.input.filter(m => m.role === 'user').map(m => Array.isArray(m.content) ? m.content.filter(x => x.type === 'input_image' && /^data:image\/jpeg;base64,/.test(x.image_url)).length : 0);
  const joint = async n => { await p.evaluate(async n => { const o = new OffscreenCanvas(900, 600), g = o.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 900, 600); g.fillStyle = '#000'; g.font = '40px sans-serif'; ['Le bouton Enregistrer ne marche pas', 'Erreur 404 sur la page des tarifs'].forEach((t, i) => g.fillText(t, 30, 80 + i * 60)); const d = new DataTransfer(); d.items.add(new File([await o.convertToBlob()], n, { type: 'image/png' })); dispatchEvent(new ClipboardEvent('paste', { clipboardData: d })); }, n); await p.waitForSelector('.piece', { timeout: 15000 }); };
  const n = vus.length; REPONSES.gpt = [gp([{ type: 'function_call', call_id: 'c9', name: 'lire', arguments: JSON.stringify({ chemin: 'src/prix.js' }) }], 900), texteGpt('Je vois un bouton.'), texteGpt('En bas, rien.')];
  await joint('capture.png'); await dire('Que montre cette capture ?'); const v = vus.slice(n).map(x => x.b); note('image avec un dépôt ouvert : elle part, et reste pendant les outils ' + v.map(b => imgs(b).at(-1)), v.length === 2 && v.every(b => imgs(b).at(-1) === 1 && b.tools?.length) && v[1].input.some(x => x.type === 'function_call_output'));
  await dire('Et en bas ?'); note('image avec un dépôt ouvert : la question suivante la voit encore ' + imgs(vus.at(-1).b), imgs(vus.at(-1).b).slice(-2).join() === '1,0');
  const agis = async x => { await p.evaluate(x => { const b = document.createElement('button'); b.dataset.a = x; document.querySelector('#app').append(b); b.click(); b.remove(); }, x); await attends(400); }, fil = await p.evaluate(() => document.querySelector('.sc[data-fil], main[data-fil]')?.dataset.fil);
  await agis('go:home'); REPONSES.gpt = [texteGpt('Vu.')]; await joint('accueil.png'); await dire('Que voit-on ?'); note('image jointe depuis l’accueil : le dépôt choisi reste, l’image part', imgs(vus.at(-1).b).join() === '1' && vus.at(-1).b.tools?.some(x => x.name === 'lire')); if (fil) await agis('open:' + fil); }
await a.context().unroute(/api\.(anthropic|openai)\.com/); await a.context().route(/api\.openai\.com/, r => r.fulfill({ status: 401, headers: tetes, json: { error: { message: 'bad key' } } }));
await dire('Encore'); { const t = await dernier(); note('clé refusée dite simplement : ' + t, /a refusé votre clé/.test(t)); }

// Contexte, consommation, limite.
await p.click('.say [data-a="ia"]'); await attends(200); await p.fill('#ciq', 'opus'); await p.keyboard.press('Enter'); await attends(300); note('IA trouvée par la recherche', /Claude Opus 5\.6/.test(await p.innerText('.say')));
await p.click('.say [data-a="ia"]'); await attends(200); note('réflexion gardée pour chaque IA', await p.$eval('[data-a="cinv:high"]', b => b.getAttribute('aria-pressed') === 'true')); await p.keyboard.press('Control+2'); await attends(300); note('raccourci Ctrl 2', /GPT/.test(await p.innerText('.say')));
await p.click('.sousay [data-a="contexte"]'); await attends(300); note('contexte', /Instructions de Bob[\s\S]*Libre/.test(await p.innerText('#dlg'))); await p.screenshot({ path: join(PHOTOS, 'workingbob-contexte.png') }); await p.click('#dlg [data-a="shut"]');
await coin('usage'); await attends(400); note('utilisation : sa propre page, hors des paramètres', !await p.$('.rw') && /Utilisation/.test(await p.innerText('main')) && await p.isVisible('nav.side .basr')); { const m = await p.evaluate(() => { const t = document.querySelector('#toast'), r = e => e.getBoundingClientRect(), z = r(document.querySelector('.uw')); if (t.hidden) return 0; const q = r(t); return q.left + q.width / 2 - z.left - z.width / 2; }); note('message sans zone d’écriture : au milieu de la page ' + m, Math.abs(m) < 2); } await p.screenshot({ path: join(PHOTOS, 'utilisation.png') }); const us = await p.innerText('main'); note('consommation par IA', /Claude Opus 5\.6/.test(us) && /GPT-6\.2 Sol/.test(us) && /\$/.test(us) && (await p.$$('.uw tbody tr')).length === 2 && (await p.$$('.ugc .t')).length === 2);
{ const lu = () => p.innerText('.us'), c = async (k, v) => { await p.click(`[data-a="consovue:${k}:${v}"]`); await attends(150); }; await c('p', '1'); note('consommation : 24 heures', /Claude Opus 5\.6/.test(await lu()) && (await p.$eval('.ugc .t', x => x.getAttribute('d'))).split('C').length === 24);
  await c('p', '90'); await c('r', 'jour'); note('consommation : par jour', (await p.$$('.uw tbody tr')).length === 1); await c('r', 'ia'); await c('m', 'tok'); note('consommation : tokens', !/\$/.test(await p.innerText('.ut .nb')));
  note('menu déroulant de l’application', await deroule('[data-cv="de"]', 'workingbob-deroulant') >= 3); await p.locator('.liste').getByRole('option', { name: 'GPT' }).click(); await attends(150); note('consommation : un seul fournisseur', !/Claude/.test(await p.innerText('.uw')) && /GPT/.test(await p.innerText('.uw'))); await p.selectOption('[data-cv="de"]', ''); await c('m', 'limites'); note('consommation : limites', !!await p.$('.us [data-a="budget"]')); await c('m', 'cout'); await c('p', '30');
  await p.hover('.ugc', { position: { x: 5, y: 60 } }); note('consommation : bulle du graphique', /Claude/.test(await p.innerText('.ugb'))); await p.mouse.move(5, 5); } await p.screenshot({ path: join(PHOTOS, 'workingbob-conso.png') });
await p.click('[data-a="consovue:m:limites"]'); await p.click('[data-a="budget"]'); await p.fill('#bu', '0,01'); await p.click('[data-a="budok"]'); await attends(300); note('limite atteinte affichée', /Limite atteinte/.test(await p.innerText('main')));
await p.keyboard.press('Escape'); await attends(200); await p.click('.thr [data-a^="open"]'); await attends(600); const av = vus.length; await dire('Encore une fois'); { const t = await dernier(); note('limite atteinte, rien ne part : ' + t, vus.length === av && /limite de dépense/.test(t)); }

// Mode Auto : la limite retirée, chaque demande prend l'IA la moins chère qui suffit.
await coin('usage'); await p.click('[data-a="budget"]'); note('utilisation : sa fenêtre s’ouvre sans passer par les paramètres', !await p.$('.rw') && !!await p.$('#dlg[open] #bu')); await p.click('[data-a="budok:0"]'); await attends(200);
await a.context().unrouteAll(); await a.context().route(/api\.(anthropic|openai)\.com/, FAUX);
await p.keyboard.press('Escape'); await attends(200); await p.click('.thr [data-a^="open"]'); await p.click('.say [data-a="ia"]'); await attends(200); await p.click('[data-a="ciok:auto"]'); await attends(200); note('Auto choisi', /Auto/.test(await p.innerText('.say'))); await p.click('.say [data-a="ia"]'); await attends(300); await p.screenshot({ path: join(PHOTOS, 'workingbob-auto.png') }); await p.click('[data-a="ciok:auto"]'); await attends(200);
REPONSES.claude = [cl([{ type: 'text', text: 'Fait.' }], 'end_turn')]; REPONSES.gpt = []; const avA = vus.length;
await dire('Refais toute l’architecture du projet, crée les fichiers et optimise la sécurisation'); { const c = vus.at(-1).b; note('Auto : demande complexe, IA forte : ' + c.model + ' ' + c.output_config?.effort, vus.length === avA + 1 && /opus/.test(c.model) && c.output_config.effort === 'high'); }
await p.click('.tools [data-a^="autodit"] >> nth=-1'); note('Auto : le choix est expliqué', /Complexe[\s\S]*Claude Opus/.test(await p.innerText('#dlg'))); await p.screenshot({ path: join(PHOTOS, 'workingbob-pourquoi.png') }); await p.click('#dlg [data-a="shut"]');
await p.click('nav [data-a^="neuf"], nav [data-a^="atneuf"]').catch(() => {}); REPONSES.claude = [cl([{ type: 'text', text: 'Lima.' }], 'end_turn')];
await dire('Quelle est la capitale du Pérou ?'); { const c = vus.at(-1).b; note('Auto : demande simple, petite IA : ' + c.model + ' ' + c.output_config?.effort, /haiku/.test(c.model) && c.output_config.effort === 'low'); }

// Les autres fournisseurs parlent tous de la même façon : Gemini et OpenRouter joués ici.
{
  const suite = l => l.map(x => `data: ${JSON.stringify(x)}\n\n`).join('') + 'data: [DONE]\n\n', dit = (t, u) => [{ choices: [{ delta: { content: t } }] }, { choices: [{ delta: {}, finish_reason: 'stop' }] }, { choices: [], usage: { prompt_tokens: 900, completion_tokens: 20, total_tokens: 920, ...u } }];
  const envois = [], cleG = 'AIza' + 'b'.repeat(35), reponses = [[{ choices: [{ delta: { tool_calls: [{ index: 0, id: 'g1', type: 'function', extra_content: { google: { thought_signature: 'SIG' } }, function: { name: 'lire', arguments: '{"chemin":"src/prix.js"}' } }] }, finish_reason: 'tool_calls' }] }, { choices: [], usage: { prompt_tokens: 800, completion_tokens: 9, total_tokens: 809 } }], dit('Lu avec Gemini.'), dit('Lu avec OpenRouter.', { cost: 0.5 })];
  await a.context().route(/generativelanguage\.googleapis\.com|openrouter\.ai/, async r => {
    const q = r.request(), u = q.url(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...tetes, 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    if (u.includes('/models')) return r.fulfill({ headers: tetes, json: u.includes('google') ? { models: ['gemini-4-hydrogen', 'gemini-embedding-2'].map(n => ({ name: 'models/' + n, displayName: 'Gemini 4 Hydrogen', inputTokenLimit: 1048576, supportedGenerationMethods: ['generateContent'] })) } : { data: [{ id: 'z-ai/glm-5', name: 'Z.ai: GLM 5', supported_parameters: ['tools'], context_length: 200000, pricing: { prompt: '0.000001', completion: '0.000003' } }] } });
    if (u.endsWith('/key')) return r.fulfill({ headers: tetes, json: { data: { usage_daily: 1.5, usage_monthly: 12.25, limit_remaining: null } } });
    if (/You guess the next message/.test(q.postData())) return r.fulfill({ headers: { ...tetes, 'content-type': 'text/event-stream' }, body: suite(dit('-')) });   // la réponse proposée, à part
    envois.push({ u, b: q.postDataJSON(), h: q.headers() }); return r.fulfill({ headers: { ...tetes, 'content-type': 'text/event-stream' }, body: suite(reponses.shift()) });
  });
  const relier = async (f, cle) => {
    await p.click('.say [data-a="ia"]'); await attends(200); await p.click('.cir [data-a="ciplus"]'); await attends(200);
    if (f === 'google') { note('ajouter une IA : tous les fournisseurs, avec leur logo', (await p.$$('.marques3 [data-a^="pro:"] :is(img, .lo)')).length === 8); await p.screenshot({ path: join(PHOTOS, 'workingbob-cles.png') }); }
    await p.click(`#dlg [data-a="pro:${f}"]`); if (f === 'google') await p.screenshot({ path: join(PHOTOS, 'workingbob-cle.png') });
    await p.fill('#pk', cle); await p.waitForSelector('#dlg', { state: 'hidden', timeout: 15000 });
  };
  // En Auto, relier une IA ne change pas le choix : on en sort d'abord.
  await p.click('.say [data-a="ia"]'); await attends(200); await p.fill('#ciq', 'opus'); await p.keyboard.press('Enter'); await attends(300);
  await relier('google', cleG); note('Gemini relié', /Gemini 4 Hydrogen/.test(await p.innerText('.say')));
  await dire('Lis le fichier des prix');
  note('Gemini lit le projet et répond', /Lu avec Gemini/.test(await dernier()) && envois.length === 2 && envois[1].b.messages.some(m => m.tool_calls?.[0].extra_content?.google.thought_signature === 'SIG') && envois[1].b.messages.at(-1).role === 'tool' && (await enVrai(a, { a: envois[0].h.authorization }, 'https://generativelanguage.googleapis.com/')).a === 'Bearer ' + cleG && !JSON.stringify(envois).includes(cleG));
  // Une clé collée dans la liste : Bob reconnaît le fournisseur, sans le choisir.
  await p.click('.say [data-a="ia"]'); await attends(200); await p.click('.cir [data-a="ciplus"]'); await attends(200); await p.fill('#pk', 'x'.repeat(25)); note('clé inconnue : dite, envoyée nulle part', /ne reconnaît pas/.test(await p.innerText('#dlg')) && envois.length === 2);
  await p.fill('#pk', 'sk-or-v1-' + 'c'.repeat(40)); await p.waitForSelector('#dlg', { state: 'hidden', timeout: 15000 }); await dire('Et ici ?'); note('OpenRouter répond', /Lu avec OpenRouter/.test(await dernier()) && envois[2].b.model === 'z-ai/glm-5');
  // Retour de la page où l'on crée sa clé : Bob prend celle qui vient d'être copiée, seulement si elle est de ce fournisseur.
  await p.click('.say [data-a="ia"]'); await attends(200); await p.click('.cir [data-a="ciplus"]'); await attends(200); await p.click('#dlg [data-a="pro:google"]'); await attends(200);
  await p.evaluate(() => document.querySelector('[data-prend]').click()); note('page des clés ouverte dehors', (await a.evaluate(() => globalThis.dehors)).some(u => u.includes('aistudio.google.com')));
  const copie = t => a.evaluate(({ clipboard }, t) => clipboard.writeText(t), t), revient = async () => { await p.evaluate(() => window.dispatchEvent(new Event('focus'))); await attends(500); };
  await copie('gsk_' + 'z'.repeat(30)); await revient(); note('clé d’un autre service copiée : laissée', !!await p.$('#pk') && await p.inputValue('#pk') === '');
  await copie(cleG); await revient(); note('clé copiée : prise au retour', !await p.$eval('#dlg', d => d.open)); await copie('');
  // OpenRouter : une connexion, aucune clé. Le retour porte un code, échangé ici contre l'accès.
  await p.evaluate(() => { const k = 'thanksbob-cles', t = JSON.parse(localStorage.getItem(k)); for (const x of Object.values(t)) delete x.openrouter; localStorage.setItem(k, JSON.stringify(t)); });
  await p.evaluate(() => { const b = document.createElement('button'); b.dataset.a = 'pro:openrouter'; document.querySelector('#app').append(b); b.click(); b.remove(); }); await attends(700);
  const allee = new URL((await a.evaluate(() => globalThis.dehors)).findLast(u => u.startsWith('https://openrouter.ai/auth')) || 'https://x.fr'), etatO = new URL(allee.searchParams.get('callback_url') || 'https://x.fr').searchParams.get('state');
  note('OpenRouter : page de connexion ouverte', allee.searchParams.get('code_challenge_method') === 'S256' && /^apple\./.test(etatO));
  // L'échange se fait par l'ordinateur, pas par la page : la clé ne passe jamais par elle (bureau/coffre-pont.js).
  await a.evaluate(({ session }) => { session.fromPartition('coffre').protocol.handle('https', async r => { globalThis.echange = { u: r.url, t: await r.text() }; return new Response(JSON.stringify({ key: 'sk-or-v1-' + 'd'.repeat(40) }), { headers: { 'content-type': 'application/json' } }); }); });
  await a.evaluate(({ app }, u) => { app.emit('second-instance', {}, [u]); }, `thanksbob://retour?state=${etatO}&code=abc`);
  note('OpenRouter : relié au retour, sans clé', await jusqua(() => p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('thanksbob-cles'))).some(x => /^wbcoffre_/.test(x.openrouter?.cle)))) && await a.evaluate(() => echange.u === 'https://openrouter.ai/api/v1/auth/keys' && JSON.parse(echange.t).code === 'abc'));
  note('OpenRouter : la clé n’est pas dans la page', !await p.evaluate(() => JSON.stringify(localStorage).includes('dddddddd'))); await p.waitForSelector('.thr [data-a^="open"]'); await attends(1200);
  await p.click('.thr [data-a^="open"]'); await attends(600);
  await p.click('.say [data-a="ia"]'); await attends(200); note('fournisseurs dans la colonne du choix', !!await p.$('.cir [data-a="cigr:google"] img') && !!await p.$('.cir [data-a="cigr:openrouter"] .l-openrouter')); await p.screenshot({ path: join(PHOTOS, 'workingbob-ia-plus.png') }); await p.keyboard.press('Escape'); await attends(200);
  await coin('usage'); await attends(200); await p.click('[data-a="consovue:m:cout"]'); await attends(300);
  const t = await p.innerText('.us'); note('consommation : nouveaux fournisseurs, prix donné par OpenRouter', /Gemini 4 Hydrogen/.test(t) && /GLM 5/.test(t) && /0,50/.test(t)); await p.waitForSelector('.uab', { timeout: 8000 }).catch(() => {}); note('consommation : OpenRouter dit ce que toute la clé a dépensé', /OpenRouter[\s\S]*1,50[\s\S]*12,25/.test(await p.innerText('.us'))); await p.screenshot({ path: join(PHOTOS, 'workingbob-conso-plus.png') });
  await p.keyboard.press('Escape'); await attends(200); await p.click('.thr [data-a^="open"]'); await attends(400);
}

// Git.
await p.click('[data-a="atvue:git"]'); await attends(800); note('modifications Git', /remise\.js/.test(await p.innerText('#atarbre')));
await p.click('[data-a="atdif:src%2Fprix.js"]'); await attends(500); note('différences', /1\.25/.test(await p.innerText('#dlg'))); await p.click('#dlg [data-a="shut"]');
await p.click('[data-a="atversion"]'); await p.fill('#atn', 'Ajoute la remise'); await p.click('[data-a="atversok"]'); note('version enregistrée', await jusqua(() => /Ajoute la remise/.test(git('log', '--oneline')) && git('status', '--porcelain').trim() === '')); await attends(500);
await p.click('.sousay [data-a="atbranches"]'); await p.fill('#atn', 'essai/remise'); await p.click('[data-a="atbranche::1"]'); await attends(1200); note('nouvelle branche', git('branch', '--show-current').trim() === 'essai/remise');
// Enregistrer une version quand Git ne sait pas qui enregistre : le nom et l'adresse se demandent ici, rien n'est préparé avant. Un message vide dit pourquoi rien ne se passe.
{ const brut = (...x) => execFileSync('git', ['-C', D, ...x], { encoding: 'utf8' }).trim(), vu = () => p.evaluate(() => dispatchEvent(new Event('focus')));
  // Un nom vide dans le dépôt : Git ne sait plus qui enregistre, même si l'ordinateur des essais a une identité pour tous ses dépôts.
  git('config', 'user.name', ''); git('config', 'user.email', ''); writeFileSync(join(D, 'src', 'note.js'), '// note\n'); await vu(); await p.waitForSelector('[data-a="atversion"]');
  await p.click('[data-a="atversion"]'); await p.fill('#atn', '   '); await p.click('[data-a="atversok"]'); note('version : un message vide dit pourquoi rien ne se passe', await jusqua(async () => /message du commit/.test(await p.innerText('#atnerr'))));
  await p.fill('#atn', 'Ajoute une note'); await p.click('[data-a="atversok"]'); note('version sans identité : nom et adresse demandés en français, rien de préparé', await jusqua(() => p.$('#atqn')) && !brut('diff', '--cached', '--name-only') && !/unknown|Please tell/.test(await p.innerText('#dlg')));
  await p.click('[data-a="atquiok"]'); note('version : sans nom ni adresse, c’est dit', await jusqua(async () => /un nom et une adresse/.test(await p.innerText('#atnerr'))));
  await p.fill('#atqn', 'Ada Essai'); await p.fill('#atqm', 'ada@exemple.fr'); await p.click('[data-a="atquiok"]');
  note('version : enregistrée avec eux, gardés pour ce dépôt', await jusqua(() => brut('log', '-1', '--format=%an <%ae> %s') === 'Ada Essai <ada@exemple.fr> Ajoute une note') && brut('config', '--local', 'user.email') === 'ada@exemple.fr');
  // Hors de toute branche : le bouton sous la saisie le dit, avec la version.
  await attends(800); git('checkout', '-q', '--detach'); await vu(); note('hors branche : le bouton le dit', await jusqua(async () => /hors branche · [0-9a-f]{7}/.test(await p.innerText('.sousay [data-a="atbranches"]'))));
  git('checkout', '-q', 'essai/remise'); await vu(); note('hors branche : de retour, il redit la branche', await jusqua(async () => /essai\/remise/.test(await p.innerText('.sousay [data-a="atbranches"]')))); }

// Le site du projet, sans ses fichiers cachés.
await pont('voir', id, 'index.html'); const url = (await pont('voir', id, 'index.html')).r, port = new URL(url).port;
note('page du projet montrée, fichiers cachés gardés', /Boutique/.test(await (await fetch(url)).text()) && (await fetch(`http://127.0.0.1:${port}/.env`)).status === 404 && (await fetch(`http://127.0.0.1:${port}/%2e%2e/x`)).status === 404);

// GitHub : la connexion de l'ordinateur, sans clé à copier. De faux programmes répondent à la place de GitHub.
if (!win) {
  const F = mkdtempSync(join(tmpdir(), 'gh-')), K = 'gho_' + 'a'.repeat(36);
  writeFileSync(join(F, 'gh'), `#!/bin/sh\ncd "${F}"\ncase "$2" in token) [ -f ok ] && echo ${K} || exit 1;; login) echo 'one-time code: AB12-CD34' >&2; while [ ! -f ok ]; do sleep 0.1; done;; esac\n`, { mode: 0o755 }); writeFileSync(join(F, 'git'), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  const PATH = await a.evaluate((_, F) => { const p = process.env.PATH; process.env.PATH = F + ':' + p; return p; }, F);
  await a.context().route('https://api.github.com/**', async r => { const q = r.request(), bon = q.method() === 'OPTIONS' || (await enVrai(a, { a: q.headers().authorization || '' }, q.url())).a === 'Bearer ' + K; return r.fulfill({ status: bon ? 200 : 401, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json: q.url().endsWith('/user') ? { login: 'essai' } : [{ full_name: 'essai/boutique', private: true, default_branch: 'main' }] }); });
  // Les applications reliées demandent un compte : l'essai en montre un, sans aucun envoi.
  await a.context().route(/supabase\.co/, r => r.abort());
  await p.evaluate(() => localStorage.setItem('thanksbob-compte', JSON.stringify({ [Object.keys(JSON.parse(localStorage.getItem('thanksbob-compte') || '{"1":0}'))[0]]: { cle: 'x.' + btoa(JSON.stringify({ sub: 'u1' })) + '.x', suite: 'r', fin: Date.now() + 3e6, email: 'lea@exemple.fr' } })));
  await p.evaluate(() => { const b = document.createElement('button'); b.dataset.a = 'github'; b.id = 'essaigh'; b.style.cssText = 'position:fixed;top:0;left:0;z-index:9'; b.textContent = 'x'; document.querySelector('#app').append(b); b.click(); b.remove(); });
  await p.waitForSelector('.codegh', { timeout: 15000 }); note('GitHub : code affiché, page ouverte', (await p.innerText('.codegh')) === 'AB12-CD34' && (await a.evaluate(() => globalThis.dehors)).includes('https://github.com/login/device')); await p.screenshot({ path: join(PHOTOS, 'github-code.png') });
  writeFileSync(join(F, 'ok'), ''); await p.waitForSelector('[data-a^="ghouvre:"]', { timeout: 15000 }); note('GitHub : connecté sans clé, projets affichés', /boutique/.test(await p.innerText('#dlg'))); await p.click('#dlg [data-a="shut"]');
  await a.evaluate((_, x) => { process.env.PATH = x; }, PATH); await p.evaluate(() => localStorage.removeItem('thanksbob-compte'));
}

// Paramètres : une fenêtre.
await p.waitForSelector('.rangee button', { timeout: 5000 }).catch(() => {});   // les paramètres se ferment, puis le menu se redessine
{ const l = await p.$$eval('.rangee button', l => l.map(b => [Math.round(b.getBoundingClientRect().top), b.innerText.trim(), b.getAttribute('aria-label')])); note('cinq icônes sur une ligne, sans texte ' + l.map(x => x[2]).join(), l.map(x => x[2].split(' · ')[0].split(',')[0]).join() === 'Applications,Pull requests,Tickets,Utilisation,Paramètres' && l.every(x => x[0] === l[0][0] && !x[1])); }
await coin('prs'); await attends(300); note('pull requests : la page s’ouvre dans Working Bob', /Pull requests/.test(await p.innerText('main h1')) && await p.isVisible('nav.side')); await p.screenshot({ path: join(PHOTOS, 'pull-requests.png') });
await p.click('nav [data-a="go:home"]'); await p.waitForSelector('.ouv #say'); await attends(600); note('page d’ouverture : le dernier projet est choisi et montré', /projet-/.test(await p.innerText('.ouv [data-a="lieux"]')) && /projet-/.test(await p.getAttribute('#say', 'placeholder'))); await p.screenshot({ path: join(PHOTOS, 'ouverture.png') });
await p.click('nav.side .thr [data-a^="open:"] >> nth=0'); await p.waitForSelector('#say'); await coin('par'); await p.waitForSelector('.rwf', { timeout: 8000 }); note('paramètres : fenêtre de Working Bob, sans interrupteur', !await p.$('.bascule')); await p.screenshot({ path: join(PHOTOS, 'parametres.png') });
{
  const l = await p.$$eval('.rwn button', l => l.map(b => b.dataset.a)), vides = [];
  for (const k of l) { await p.click(`.rwn [data-a="${k}"]`); await attends(120); const t = await p.$eval('.rwf .sc', e => [e.innerText.trim().length, e.scrollWidth - e.clientWidth]); if (t[0] < 10 || t[1] > 1 || await p.getAttribute(`.rwn [data-a="${k}"]`, 'aria-current') !== 'page') vides.push(k + ':' + t); await p.screenshot({ path: join(PHOTOS, 'param-' + k.slice(3) + '.png') }); }
  note(`paramètres : ${l.length} rubriques remplies ${vides}`, l.length > 14 && !vides.length);
  await p.fill('#rwq', 'nom des BRANCHES'); note('paramètres : recherche', (await p.$$eval('.rwn button:not([hidden])', l => l.map(b => b.dataset.a))).join() === 'rg:versions,rg:copies'); await p.fill('#rwq', '');
  await p.click('.rwn [data-a="rg:discussion"]'); await p.click('[data-a="rgat:envoi:ctrl"]'); await p.click('.rwn [data-a="rg:projets"]'); await attends(300); note('paramètres : projets', /projet-/.test(await p.innerText('.rwf .sc')));
  await p.click('.rwn [data-a="rg:navigateur"]'); await p.click('[data-a="atnavvide"]'); note('paramètres : données du navigateur effacées', await p.waitForFunction(() => { const t = document.querySelector('#toast'); return !t.hidden && /effacées/.test(t.textContent); }, null, { timeout: 15000 }).then(() => true, () => false)); // Windows met parfois plus d'une seconde
  await p.keyboard.press('Escape'); await attends(400); note('paramètres : Échap ramène à l’écran d’avant', !await p.$('.rw') && !!await p.$('#say'));
  // Tout s'ouvre dans les paramètres, d'où qu'on vienne, et chaque page a son retour (demande du propriétaire).
  { const cour = () => p.evaluate(() => [...document.querySelectorAll('.rwn [aria-current="page"]')].map(b => b.dataset.a).join()), pose = async a => { await p.evaluate(a => { const b = document.createElement('button'); b.dataset.a = a; document.querySelector('#app').append(b); b.click(); b.remove(); }, a); await attends(300); }, ici = () => p.evaluate(() => !!document.querySelector('.rwf .rwn') && !!document.querySelector('.rwt [data-a="rgretour"]'));
    await p.fill('#say', 'un brouillon');
    for (const [a, r] of [['rg:usage', 'rg:usage'], ['go:mod', 'rg:code'], ['go:mem', 'rg:capacites']]) {
      await pose(a); const x = await cour(), y = await ici(), d = await p.$eval('.rwf .sc', e => e.scrollWidth <= e.clientWidth + 1); await p.screenshot({ path: join(PHOTOS, `dans-${a.slice(3)}.png`) });
      note(`${a} : dans la fenêtre des paramètres (${x})`, y && d && x === r); await p.click('.rwt [data-a="rgretour"]'); await attends(200); note(`${a} : retour à l’écran d’avant, brouillon gardé`, !await p.$('.rw') && (await p.inputValue('#say')) === 'un brouillon');
    }
    await pose('go:par'); await p.click('.rwn [data-a="rg:capacites"]'); await p.click('.rwf .sc [data-a="go:mem"]'); await attends(200); await p.click('[data-a="rgretour"]'); await attends(200); const u = await p.innerText('.rwt h1'); await p.click('[data-a="rgretour"]'); await attends(200);
    note(`paramètres : le retour remonte page après page (${u.trim()})`, /Outils/.test(u) && await cour() === 'rg:general'); await p.click('[data-a="rgretour"]'); await attends(200); note('paramètres : à la première page, le retour en sort', !await p.$('.rw'));
    // Le choix de l'IA se ferme de trois façons.
    const cia = async () => { await p.click('#app [data-a="ia"] >> visible=true'); await p.waitForSelector('dialog.cia[open]'); await attends(150); }, ferme = async t => { await attends(200); note('choix de l’IA : se ferme ' + t, !await p.$('#dlg[open]')); };
    await cia(); await p.screenshot({ path: join(PHOTOS, 'choix-ia.png') }); await p.click('#dlg .cix'); await ferme('avec son bouton'); await cia(); await p.keyboard.press('Escape'); await ferme('avec Échap'); await cia(); await p.mouse.click(1100, 120); await ferme('d’un clic à côté');
    // « Relier … » depuis ce choix : dans Paramètres, Fournisseurs. Le retour rend le choix de l'IA, la fermeture rend l'écran.
    const relier = async () => { await cia(); await p.click('#dlg [data-a="ciplus"]'); await p.waitForSelector('dialog.dansrg[open]'); await attends(200); };
    await relier(); const z = await p.evaluate(() => { const d = document.querySelector('#dlg').getBoundingClientRect(), f = document.querySelector('.rwf').getBoundingClientRect(), n = document.querySelector('.rwn').getBoundingClientRect(); return [d.left - n.right, f.right - d.right, d.top - f.top, d.height - f.height].map(Math.round); });
    note(`relier une IA depuis le choix : dans Paramètres, Fournisseurs ${z}`, await cour() === 'rg:code' && z.every(x => Math.abs(x) <= 2)); await p.screenshot({ path: join(PHOTOS, 'relier-dedans.png') });
    await p.click('#dlg [data-a="pro:groq"]'); await attends(200); const g = await p.innerText('#dt'); await p.screenshot({ path: join(PHOTOS, 'relier-groq.png') }); await p.click('#dlg [data-a="dret"]'); await attends(150); const g2 = await p.innerText('#dt'); note(`fenêtres : retour à celle d’avant (${g} → ${g2})`, /Relier/.test(g) && /Ajouter une IA/.test(g2));
    await p.click('#dlg [data-a="dret"]'); await attends(200); note('fenêtres : retour jusqu’au choix de l’IA, sur la discussion', !!await p.$('dialog.cia[open]') && !await p.$('.rw')); await p.keyboard.press('Escape'); await attends(200);
    await relier(); await p.click('#dlg [data-a="dfin"]'); await attends(250); note('fenêtres : Fermer rend l’écran de départ', !await p.$('#dlg[open]') && !await p.$('.rw') && (await p.inputValue('#say')) === 'un brouillon');
    await relier(); { const b = await p.$eval('.rwn [data-a="rg:voix"]', e => { const r = e.getBoundingClientRect(); return [r.left + 40, r.top + r.height / 2]; }); await p.mouse.click(...b); } await attends(300); note('fenêtres : un clic sur une rubrique y va', !await p.$('#dlg[open]') && await cour() === 'rg:voix'); await p.keyboard.press('Escape'); await attends(200); await p.fill('#say', ''); }
  await p.fill('#say', 'une'); await p.keyboard.press('Enter'); note('envoi avec Ctrl + Entrée : Entrée va à la ligne', (await p.inputValue('#say')) === 'une\n'); await p.fill('#say', '');
  await p.keyboard.press('Control+,'); await p.waitForSelector('.rwf'); await p.click('[data-a="rgremet"]'); await p.click('[data-a="rgremetok"]'); await p.click('.rwn [data-a="rg:discussion"]'); note('paramètres : rétablis', await p.getAttribute('[data-a="rgat:envoi:"]', 'aria-pressed') === 'true');
  await p.click('.rwt [data-a="rgferme"]'); await attends(300);
  if (await p.$('.thr [data-a^="open"]')) {
    const n = await p.$$eval('.thr [data-a^="open"]', l => l.length); await p.click('.thr [data-a^="open"]'); await attends(300); await dufil('archive'); await attends(300); const m = await p.$$eval('.thr [data-a^="open"]', l => l.length);
    await coin('par'); await p.click('.rwn [data-a="rg:archives"]'); await p.click('[data-a^="desarchive"]'); await p.keyboard.press('Escape'); await attends(300);
    note('discussion archivée, puis remise', m === n - 1 && await p.$$eval('.thr [data-a^="open"]', l => l.length) === n);
  }
}

// Réglages ajoutés aux paramètres : chacun change vraiment quelque chose.
{
  const CT = process.platform === 'darwin' ? 'Meta' : 'Control';
  const reg = async (rub, ...sel) => { await p.keyboard.press(CT + '+,'); await p.waitForSelector('.rwf'); await p.click(`.rwn [data-a="rg:${rub}"]`); for (const s of sel) await p.click(`.rwf .sc [data-a="${s}"]`); await p.keyboard.press('Escape'); await attends(250); };
  const champ = async (rub, k, v) => { await p.keyboard.press(CT + '+,'); await p.waitForSelector('.rwf'); await p.click(`.rwn [data-a="rg:${rub}"]`); await p.$eval(`[data-at="${k}"]`, (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, v); await attends(150); await p.keyboard.press('Escape'); await attends(250); };
  const racine = k => p.evaluate(k => getComputedStyle(document.documentElement).getPropertyValue(k).trim(), k), clarte = async s => { const [r, g, b] = (await p.$eval(s, e => getComputedStyle(e).backgroundColor)).match(/[\d.]+/g).map(Number); return (r + g + b) / 3; };
  await p.click('.thr [data-a^="open"]'); await attends(500);
  // Apparence
  const bleu = await racine('--bleu'), corps0 = await p.$eval('body', e => parseFloat(getComputedStyle(e).fontSize)), large0 = await p.$eval('#log > *', e => getComputedStyle(e).maxWidth);
  await reg('apparence', 'rgat:theme:foret'); note('thème : toutes les couleurs suivent', (await racine('--bleu')) !== bleu && await p.evaluate(() => document.documentElement.classList.contains('teint')) && (await clarte('body')) < 60);
  await reg('apparence', 'rgat:jeu:clair'); note('jeu de couleurs clair', (await clarte('body')) > 200 && (await clarte('#atd')) > 200 && await p.evaluate(() => document.documentElement.style.colorScheme === 'light')); await p.screenshot({ path: join(PHOTOS, 'reglage-clair.png') });
  // Les thèmes gris : texte blanc sur fond sombre, noir sur fond clair, et aucun bouton ovale (demande du propriétaire).
  await reg('apparence', 'rgat:jeu:');
  for (const [k, clair] of [['', 0], ['ardoise', 0], ['sable', 0], ['clair', 1]]) { await reg('apparence', 'rgat:theme:' + k); note('thème ' + (k || 'graphite') + ' : fond et texte', (await racine('--ink')) === (clair ? '#000000' : '#ffffff') && (clair ? (await clarte('body')) > 240 : (await clarte('body')) < 45) && await p.evaluate(c => document.documentElement.classList.contains('clair') === !!c, clair)); }
  // Un interrupteur éteint garde un fond qui se voit (--sw est déjà la largeur de la barre de défilement : app.js).
  { await reg('general'); await p.keyboard.press(CT + '+,'); await p.click('.rwn [data-a="rg:general"]'); const f = await p.$$eval('.rwf [aria-checked=false] .sw', l => l.map(e => getComputedStyle(e).backgroundColor)); note('interrupteurs éteints : fond visible ' + f[0], f.length > 0 && f.every(c => /^rgb\(/.test(c))); await p.screenshot({ path: join(PHOTOS, 'reglage-interrupteurs.png') }); await p.keyboard.press('Escape'); await attends(200); }
  { const o = await p.evaluate(() => [...document.querySelectorAll('#app :is(button,select,.btn)')].filter(e => { const c = getComputedStyle(e), r = e.getBoundingClientRect(), m = Math.min(r.width, r.height); return m > 16 && parseFloat(c.borderTopLeftRadius) * (c.borderTopLeftRadius.includes('%') ? m / 100 : 1) > m * (/squircle|superellipse/.test(c.cornerShape) ? .5 : .4); }).map(e => e.className + ' ' + (e.dataset.a || e.id))); note('aucun bouton ovale ' + o.join(', '), !o.length); }
  await reg('apparence', 'rgat:theme:', 'rgat:jeu:', 'rgat:theme:perso'); await champ('apparence', 'couleur', '#ff8800'); note('thème à votre couleur', /^#f[0-9a-f]{5}$/.test(await racine('--bleu')) && (await racine('--bleu')) !== bleu); await p.screenshot({ path: join(PHOTOS, 'reglage-theme.png') });
  const encre = await racine('--ink'); await champ('apparence', 'contraste', '60'); note('contraste : le texte change', (await racine('--ink')) !== encre);
  await reg('apparence', 'rgat:largeur:pleine', 'rgat:pd:etroit'); note('largeur de la discussion et du panneau', large0 === '720px' && await p.$eval('#log > *', e => getComputedStyle(e).maxWidth) === 'none' && await p.evaluate(() => document.documentElement.dataset.pd === 'etroit'));
  await champ('apparence', 'corps', '18'); await champ('apparence', 'police', 'Georgia'); await champ('apparence', 'mono', 'Courier New'); await champ('apparence', 'taille', '16');
  note('polices et tailles', Math.abs(await p.$eval('body', e => parseFloat(getComputedStyle(e).fontSize)) - corps0 * 18 / 14) < .6 && /^"?Georgia/.test(await p.$eval('body', e => getComputedStyle(e).fontFamily)) && /Courier New/.test(await p.$eval('#ated .cm-scroller', e => getComputedStyle(e).fontFamily)) && await p.$eval('#ated', e => e.style.fontSize) === '16px');
  await p.keyboard.press(CT + '+,'); await p.click('.rwn [data-a="rg:apparence"]'); await attends(200); await p.screenshot({ path: join(PHOTOS, 'reglage-apparence.png') }); note('apparence : rien ne dépasse', await p.$eval('.rwf .sc', e => e.scrollWidth <= e.clientWidth + 1));
  await p.click('[data-a="rgremet"]'); await p.click('[data-a="rgremetok"]'); await p.keyboard.press('Escape'); await attends(300);
  note('apparence rétablie', (await racine('--bleu')) === bleu && !await p.evaluate(() => document.documentElement.style.fontSize || document.body.style.fontFamily || document.documentElement.classList.contains('teint')) && await p.$eval('#ated', e => e.style.fontSize) === '13px');
  // Menu de gauche, épingles et confirmations
  await reg('general', 'rgnav:usage', 'rgnav:home'); note('menu de gauche : liens retirés', (await p.$$('.bas0 button')).length === 4 && !await p.$('nav.side [data-a="go:usage"]') && !await p.$('nav.side .mnu [data-a="go:home"]')); await reg('general', 'rgnav:usage', 'rgnav:home');
  const nf = await p.$$eval('.thr [data-a^="open"]', l => l.length);
  await dufil('epingle'); await attends(200); note('discussion épinglée en haut du menu', await p.$eval('.thr .gpr b', e => e.textContent) === 'Épinglées' && await p.$eval('.thr [data-bloc="ep"] + [data-a^="open"]', e => e.hasAttribute('aria-current')) && await p.$$eval('.thr [aria-current][data-a^="open"]', l => l.length) === 1);
  await reg('general', 'rgatb:cepingle', 'rgatb:csup', 'rgatb:carch');
  await p.keyboard.press(CT + '+Shift+P'); await attends(200); note('désépingler : demande d’abord', !!await p.$('#dlg [data-a^="epingle:"]') && await p.$eval('.thr .gpr b', e => e.textContent) === 'Épinglées'); await p.click('#dlg [data-a^="epingle:"]'); await attends(200); note('désépinglée', await p.$eval('.thr .gpr b', e => e.textContent) !== 'Épinglées');
  await dufil('del'); await attends(200); note('supprimer : demande d’abord', !!await p.$('#dlg [data-a^="del:"]') && await p.$$eval('.thr [data-a^="open"]', l => l.length) === nf); await p.keyboard.press('Escape'); await attends(200);
  await dufil('archive'); await attends(200); note('archiver : demande d’abord', !!await p.$('#dlg [data-a^="archive:"]') && await p.$$eval('.thr [data-a^="open"]', l => l.length) === nf); await p.keyboard.press('Escape'); await attends(200);
  await reg('general', 'rgatb:cepingle', 'rgatb:csup', 'rgatb:carch', 'rgatb:reste'); note('jauge : ce qui reste', !await p.$('.sousay [data-a="contexte"]') || /restants/.test(await p.innerText('.sousay [data-a="contexte"]'))); await reg('general', 'rgatb:reste');
  // Raccourcis clavier : la palette, puis des touches changées
  await p.keyboard.press(CT + '+k'); await p.waitForSelector('#palq'); await p.fill('#palq', 'parametres'); await p.keyboard.press('Enter'); await attends(300); note('toutes les commandes : cherche et lance', !!await p.$('.rwf'));
  await p.click('.rwn [data-a="rg:clavier"]'); await p.fill('#rkq', 'terminal'); note('raccourcis : recherche', await p.$$eval('.rk:not([hidden])', l => l.length) < 8 && !!await p.$('.rk:not([hidden]) [data-a="raccprend:terminal"]')); await p.fill('#rkq', '');
  await p.click('[data-a="raccprend:terminal"]'); await p.keyboard.press('y'); await attends(150); note('raccourci : une lettre seule est refusée', await p.getAttribute('[data-a="raccprend:terminal"]', 'aria-pressed') === 'true');
  await p.keyboard.press(CT + '+Shift+Y'); await attends(200); note('raccourci changé', /Y$/.test(await p.innerText('[data-a="raccprend:terminal"]')) && !!await p.$('[data-a="raccremet:terminal"]'));
  await p.click('[data-a="raccprend:droite"]'); await p.keyboard.press(CT + '+Shift+Y'); await attends(200); note('mêmes touches : l’autre commande les perd', /Non attribué/.test(await p.innerText('[data-a="raccprend:terminal"]')) && /perd|plus de raccourci/.test(await p.innerText('#toast')));
  await p.click('[data-a="raccprend:terminal"]'); await p.keyboard.press(CT + '+Shift+Y'); await attends(200); await p.screenshot({ path: join(PHOTOS, 'reglage-clavier.png') }); await p.keyboard.press('Escape'); await attends(300);
  const bas = () => p.isVisible('#atb'), b0 = await bas(); await p.keyboard.press(CT + '+j'); await attends(250); const b1 = await bas(); await p.keyboard.press(CT + '+Shift+Y'); await attends(400); note('nouvelles touches : elles agissent, les anciennes plus', b1 === b0 && await bas() !== b0);
  await p.keyboard.press(CT + '+Shift+Y'); await attends(300); await p.keyboard.press(CT + '+,'); await p.click('.rwn [data-a="rg:clavier"]'); await p.click('.rkh [data-a="raccremet"]'); await attends(150); note('raccourcis rétablis', /J$/.test(await p.innerText('[data-a="raccprend:terminal"]')) && !await p.$('.rkh [data-a="raccremet"]')); await p.keyboard.press('Escape'); await attends(300);
  // Discussion : étapes, modifications côte à côte, titre de la fenêtre, message envoyé pendant une réponse
  const etapes = await p.$$eval('#log .etps', l => l.length), difs = await p.$$eval('#log .dif', l => l.length);
  await reg('discussion', 'rgat:etapes:zen', 'rgatb:titrefil'); note('étapes masquées, titre de la fenêtre', (!etapes || !await p.$('#log .etps')) && / · Working Bob$/.test(await p.title()));
  await reg('discussion', 'rgat:etapes:1'); note('étapes ouvertes', !etapes || await p.$$eval('#log .etps[open]', l => l.length) === etapes);
  await reg('versions', 'rgatb:difcote', 'rgatb:difouvert', 'rgat:difcoul:bo'); note('modifications côte à côte, dépliées, en orange et bleu', !difs || await p.$$eval('#log .dif[open] .duo', l => l.length) > 0 && await p.evaluate(() => document.documentElement.dataset.dif === 'bo')); await p.screenshot({ path: join(PHOTOS, 'reglage-cote.png') });
  await p.click('.say [data-a="ia"]'); await attends(200); await p.fill('#ciq', 'opus'); await p.keyboard.press('Enter'); await attends(300);
  lent = 1500; REPONSES.claude.push(cl([{ type: 'text', text: 'Première réponse.' }], 'end_turn'), cl([{ type: 'text', text: 'Seconde réponse.' }], 'end_turn')); const av = vus.length, nt = (await p.$$('.tools')).length;
  await p.fill('#say', 'Un'); await p.click('[data-a="send"]'); await attends(400); await p.fill('#say', 'Deux'); await p.keyboard.press('Enter'); await attends(200);
  note('message écrit pendant la réponse : mis en attente', /En attente : Deux/.test(await p.innerText('.ft')) && await p.inputValue('#say') === '');
  await p.waitForFunction(n => document.querySelectorAll('.tools').length >= n + 2 && !document.querySelector('#vif'), nt, { timeout: 30000 }); lent = 0; await attends(400);
  note('message en attente : parti après la réponse', vus.length === av + 2 && /Seconde réponse/.test(await p.innerText('#log')) && JSON.stringify(vus.at(-1).b.messages.at(-1)).includes('Deux'));
  // File d'attente : plusieurs messages, dans l'ordre choisi, et une pause quand on arrête.
  { const T = x => cl([{ type: 'text', text: x }], 'end_turn'), dernier = () => JSON.stringify(vus.at(-1).b.messages.at(-1)), fini = n => p.waitForFunction(n => document.querySelectorAll('.tools').length >= n && !document.querySelector('#vif'), n, { timeout: 30000 });
    lent = 1500; REPONSES.claude.push(T('Réponse A.'), T('Réponse D.'), T('Réponse B.')); const v0 = vus.length, n0 = (await p.$$('.tools')).length;
    await p.fill('#say', 'File A'); await p.click('[data-a="send"]'); await attends(400);
    for (const t of ['File B', 'File C', 'File D']) { await p.fill('#say', t); await p.keyboard.press('Enter'); await attends(120); }
    note('file d’attente : trois messages, numérotés', /En attente : 3/.test(await p.innerText('.fat')) && (await p.$$eval('.fat .piece b', l => l.map(b => b.textContent))).join('|') === '1. File B|2. File C|3. File D');
    await p.screenshot({ path: join(PHOTOS, 'file-attente.png') });
    await p.click('[data-a="filepremier:2"]'); await attends(150); await p.click('[data-a="sansrelance:2"]'); await attends(150);
    note('file d’attente : un message passe devant, un autre est retiré', (await p.$$eval('.fat .piece b', l => l.map(b => b.textContent))).join('|') === '1. File D|2. File B');
    await p.fill('#say', 'Mon brouillon');
    await fini(n0 + 3); lent = 0; await attends(500);
    note('file d’attente : ce que j’écris pendant ce temps reste', await p.inputValue('#say') === 'Mon brouillon'); await p.fill('#say', '');
    note('file d’attente : partis un par un, dans l’ordre', vus.length === v0 + 3 && dernier().includes('File B') && JSON.stringify(vus.at(-2).b.messages.at(-1)).includes('File D') && !await p.$('.fat') && !/File C/.test(await p.innerText('#log')));
    lent = 2500; REPONSES.claude.push(T('Réponse E.'), T('Réponse F.')); const v1 = vus.length;
    await p.fill('#say', 'File E'); await p.click('[data-a="send"]'); await attends(400); await p.fill('#say', 'File F'); await p.keyboard.press('Enter'); await attends(200);
    await p.click('[data-a="stop"]'); await p.waitForSelector('#vif', { state: 'detached' }); await attends(500);
    note('file d’attente : « Arrêter » la met en pause, rien ne part', /File en pause : 1/.test(await p.innerText('.fat')) && vus.length === v1 + 1);
    await p.click('[data-a="filemodif:0"]'); await attends(200); note('file d’attente : un message revient dans la zone d’écriture pour être modifié', await p.inputValue('#say') === 'File F' && !await p.$('.fat'));
    lent = 0; REPONSES.claude.length = 0; REPONSES.claude.push(T('Réponse F.')); const n1 = (await p.$$('.tools')).length; await p.fill('#say', 'File F bis'); await p.keyboard.press('Enter'); await fini(n1 + 1); await attends(300);
    note('file d’attente : le message modifié part', dernier().includes('File F bis')); }
  await p.keyboard.press(CT + '+,'); await p.click('.rwn [data-a="rg:discussion"]'); await p.click('[data-a="rgremet"]'); await p.click('[data-a="rgremetok"]'); await p.keyboard.press('Escape'); await attends(300); note('tout rétabli', (await p.title()) === 'Working Bob' && !await p.$('#log .dif .duo'));
}

// Suite des réglages : navigateur, conversations, tâches planifiées, captures d'écran, maintenance, en cuisine.
{
  const CT = process.platform === 'darwin' ? 'Meta' : 'Control';
  const reg = async (rub, ...sel) => { await p.keyboard.press(CT + '+,'); await p.waitForSelector('.rwf'); await p.click(`.rwn [data-a="rg:${rub}"]`); for (const s of sel) await p.click(`.rwf .sc [data-a="${s}"]`); await p.keyboard.press('Escape'); await attends(250); };
  const champ = async (rub, k, v) => { await p.keyboard.press(CT + '+,'); await p.waitForSelector('.rwf'); await p.click(`.rwn [data-a="rg:${rub}"]`); await p.$eval(`[data-at="${k}"]`, (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, v); await attends(150); await p.keyboard.press('Escape'); await attends(250); };
  const fils = () => p.$$eval('.thr [data-a^="open"]', l => l.length);
  // Navigateur : ce qui n'est pas une adresse part au moteur choisi. Rien ne sort : la demande est coupée ici.
  await a.evaluate(({ session }) => { globalThis.cherches = []; session.fromPartition('persist:navigateur').webRequest.onBeforeRequest({ urls: ['https://*/*'] }, (d, ok) => { globalThis.cherches.push(d.url); ok({ cancel: true }); }); });
  await reg('navigateur', 'rgat:moteur:qwant');
  await p.keyboard.press(CT + '+k'); await p.click('[data-a="raccfait:nav"]'); await p.waitForSelector('#atadr:visible'); await p.fill('#atadr', 'chat noir'); await p.press('#atadr', 'Enter'); await attends(900);
  note('navigateur : la barre d’adresse cherche avec le moteur choisi', (await a.evaluate(() => globalThis.cherches)).some(u => u.startsWith('https://www.qwant.com/?q=chat%20noir')));
  await p.fill('#atadr', 'file:///etc/passwd'); await p.press('#atadr', 'Enter'); await attends(300); note('navigateur : une adresse interdite n’est pas cherchée', /pas possible/.test(await p.innerText('#toast')));
  await a.evaluate(({ session }) => session.fromPartition('persist:navigateur').webRequest.onBeforeRequest(null));
  // Conversations : dossier de départ, puis une discussion reportée.
  await a.evaluate(({ dialog }) => { globalThis.ancien = dialog.showOpenDialog; dialog.showOpenDialog = async (...x) => { globalThis.ouvert = x.at(-1); return { canceled: true, filePaths: [] }; }; });
  await champ('convs', 'depart', D); await p.keyboard.press(CT + '+o'); await attends(500);
  note('dossier de départ : celui des paramètres', (await a.evaluate(() => globalThis.ouvert?.defaultPath)) === D);
  await a.evaluate(({ dialog }) => { dialog.showOpenDialog = globalThis.ancien; });
  await p.click('.thr [data-a^="open"]'); await attends(400); const n0 = await fils();
  await dufil('reporter'); await p.click('dialog [data-a$=":h1"]'); await attends(400);
  note('discussion reportée : elle quitte le menu', await fils() === n0 - 1);
  await p.keyboard.press(CT + '+,'); await p.click('.rwn [data-a="rg:archives"]'); note('discussion reportée : rangée dans Archives, avec son heure de retour', /Reportées/.test(await p.innerText('.rwf')) && /Revient/.test(await p.innerText('.rwf')));
  await p.click('[data-a^="revient:"]'); await p.keyboard.press('Escape'); await attends(300); note('discussion reportée : remise dans le menu', await fils() === n0);
  // Tâches planifiées : créée depuis un exemple, lancée, mise en pause, supprimée.
  await p.keyboard.press(CT + '+,'); await p.keyboard.press('Escape'); await attends(300); await p.click('nav.side [data-a="agents"]'); await attends(400); await p.click('[data-a="tacheneuve:ex2"]');
  const nomT = await p.inputValue('#tn'); note('menu déroulant dans la page', await deroule('#tp', 'workingbob-deroulant-projet') >= 2); await p.locator('.liste [role=option]').nth(1).click(); await deroule('#tq', 'workingbob-deroulant-rythme'); await p.keyboard.press('Escape'); note('Échap ne ferme que le menu', !await p.$('.liste') && !!await p.$('.agp #tq')); await p.click('[data-a^="tacheok"]'); await attends(300); await p.click('.agret'); await attends(300);
  note('tâche planifiée : enregistrée avec son rythme et son projet', /essais/i.test(nomT) && /Toutes les 6 heures/.test(await p.innerText('.tache')) && /Prochain départ/.test(await p.innerText('.tache')) && !/Sans dépôt/.test(await p.innerText('.tache')));
  await p.screenshot({ path: join(PHOTOS, 'reglage-taches.png') });
  REPONSES.claude.push(cl([{ type: 'text', text: 'Essais lancés : tout passe.' }], 'end_turn')); const avT = vus.length;
  await p.click('[data-a^="tachelance:"]'); await p.waitForFunction(() => /Essais lancés/.test(document.querySelector('#log')?.innerText || '') && !document.querySelector('#vif'), null, { timeout: 30000 });
  note('tâche planifiée : une nouvelle discussion part dans le projet, avec le message', vus.length > avT && JSON.stringify(vus.at(-1).b.messages).includes('Lancez les essais') && await p.isVisible('#atd'));
  await p.keyboard.press(CT + '+,'); await p.keyboard.press('Escape'); await attends(300); await p.click('nav.side [data-a="agents"]'); await p.click('[data-a^="tacheon:"]'); note('tâche planifiée : en pause', /En pause/.test(await p.innerText('.tache')) && !/Prochain départ/.test(await p.innerText('.tache')));
  await p.click('.agp [data-a^="agpage:"]'); await p.click('[data-a^="tachesup:"]'); await attends(300); note('tâche planifiée : supprimée', !await p.$('.tache') && !!await p.$('.agp')); await p.click('[data-a="ecran:-1"]'); await attends(300);
  // Capture d'écran : l'ordinateur demande une fois, l'image se joint au message.
  const dem = (await a.evaluate(() => globalThis.demandes)).length;
  await p.keyboard.press(CT + '+Shift+x'); await p.waitForSelector('.caps button', { timeout: 15000 });
  note('capture d’écran : accord demandé par l’ordinateur', (await a.evaluate(() => globalThis.demandes)).slice(dem).some(t => /Capturer l’écran/.test(t)));
  await p.screenshot({ path: join(PHOTOS, 'reglage-capture.png') });
  await p.click('.caps button'); await p.waitForSelector('.pj .piece', { timeout: 15000 }); note('capture d’écran : jointe au message', /\.png/.test(await p.innerText('.pj')));
  await p.click('[data-a="oter"]'); await attends(200);
  await reg('captures', 'rgatb:sanscap'); await p.keyboard.press(CT + '+Shift+x'); await attends(600); await attends(3500); note('captures coupées : le raccourci ne fait plus rien', !await p.$('dialog[open] .caps')); await reg('captures', 'rgatb:sanscap');
  // Maintenance : l'ordinateur reste éveillé pendant la réponse, puis peut se remettre en veille.
  const eveille = () => a.evaluate(({ powerSaveBlocker }) => [0, 1, 2, 3, 4, 5, 6, 7].some(i => powerSaveBlocker.isStarted(i)));
  const voir = async rub => { await p.keyboard.press(CT + '+,'); await p.waitForSelector('.rwf'); await p.click(`.rwn [data-a="rg:${rub}"]`); await attends(300); };
  await voir('propos'); note('à propos : le nom avec Beta, la version, la recherche de mise à jour et son canal', await p.evaluate(() => /Working Bob \(Beta\)/.test(document.querySelector('.rwa').innerText) && /\d+\.\d+\.\d+/.test(document.querySelector('.rwa').innerText) && !!document.querySelector('.rwf [data-a="maj"]') && /Canal de mise à jour/.test(document.querySelector('.rwf').innerText))); await p.screenshot({ path: join(PHOTOS, 'a-propos.png') });
  await p.click('.rwn [data-a="rg:appli"]'); await attends(300); note('maintenance : plus de recherche de mise à jour ici', !await p.$('.rwf [data-a="maj"]')); await p.keyboard.press('Escape'); await attends(250);
  await reg('appli', 'rgatb:eveil'); const libre = !await eveille();
  lent = 5000; REPONSES.claude.push(cl([{ type: 'text', text: 'Voilà.' }], 'end_turn')); await p.fill('#say', 'Prenez votre temps'); await p.click('[data-a="send"]'); await attends(4200);
  const tenu = await eveille(); await p.waitForFunction(() => /Voilà/.test(document.querySelector('#log').innerText) && !document.querySelector('#vif'), null, { timeout: 30000 }); lent = 0; await attends(3600);
  note('ordinateur gardé éveillé pendant que Bob travaille, puis relâché', libre && tenu && !await eveille());
  // Le mini logo près de l'horloge : là dès le début, fenêtre ouverte comme réduite. Un clic ramène la fenêtre.
  if (process.platform !== 'darwin') note('mini logo près de l’horloge : présent, et un clic ramène la fenêtre réduite', await a.evaluate(({ app, BrowserWindow }) => new Promise(ok => { const m = app.mini, w = BrowserWindow.getAllWindows()[0]; if (!m || m.isDestroyed()) return ok(false); w.hide(); setTimeout(() => { const cache = !w.isVisible() && !m.isDestroyed(); m.emit('click'); setTimeout(() => ok(cache && w.isVisible()), 500); }, 400); })));
  // En cuisine : mode diffusion, zone de notification.
  await reg('labo', 'rgatb:diffusion'); const avD = vus.length;
  REPONSES.claude.push(cl([{ type: 'text', text: 'Écrivez à marie@exemple.fr, serveur 192.168.1.20.' }], 'end_turn')); await p.fill('#say', 'Mon adresse : jean@exemple.fr'); await p.click('[data-a="send"]');
  await p.waitForFunction(n => document.querySelectorAll('#log .me').length && /serveur/.test(document.querySelector('#log').innerText) && !document.querySelector('#vif'), null, { timeout: 30000 }); await attends(300);
  { const t = await p.innerText('#log'); note('mode diffusion : adresses masquées à l’écran, envoyées telles quelles', !/jean@exemple|marie@exemple|192\.168/.test(t) && /•••@•••/.test(t) && vus.length > avD && JSON.stringify(vus.at(-1).b.messages).includes('jean@exemple.fr')); }
  await reg('labo', 'rgatb:diffusion'); note('mode diffusion coupé : tout revient', /jean@exemple\.fr/.test(await p.innerText('#log')));
  if (process.platform !== 'darwin') {
    await reg('labo', 'rgatb:zone'); await attends(3600);
    if ((await p.evaluate(() => thanksbobBureau.atelier('zone', true))).r) {
      note('zone de notification : fermer la fenêtre la cache sans arrêter Working Bob, le mini logo la ramène', await a.evaluate(({ app, BrowserWindow }) => new Promise(ok => { const w = BrowserWindow.getAllWindows()[0]; w.close(); setTimeout(() => { const r = !w.isDestroyed() && !w.isVisible() && !app.mini?.isDestroyed(); if (!w.isDestroyed()) app.mini.emit('click'); setTimeout(() => ok(r && w.isVisible()), 400); }, 400); })));
    } else note('zone de notification : absente sur cette machine, la fenêtre se ferme comme avant');
    await reg('labo', 'rgatb:zone'); await attends(3600);
  }
  // Modifications : le projet reprend les dernières versions à l'ouverture, si rien n'a changé ici.
  const R = mkdtempSync(join(tmpdir(), 'depot-')), D2 = mkdtempSync(join(tmpdir(), 'autre-')), g2 = (d, ...x) => execFileSync('git', ['-C', d, '-c', 'user.name=Essai', '-c', 'user.email=essai@exemple.fr', ...x], { encoding: 'utf8' });
  git('add', '-A'); git('commit', '-qm', 'Avant', '--allow-empty'); const br = git('branch', '--show-current').trim();
  execFileSync('git', ['clone', '-q', '--bare', D, R]); git('remote', 'add', 'origin', R); git('fetch', '-q', 'origin'); git('branch', '-q', '-u', 'origin/' + br);
  execFileSync('git', ['clone', '-q', '-b', br, R, D2]); writeFileSync(join(D2, 'nouveau.txt'), 'Venu d’ailleurs\n'); g2(D2, 'add', '-A'); g2(D2, 'commit', '-qm', 'Ailleurs'); g2(D2, 'push', '-q', 'origin', br);
  await reg('versions', 'rgatb:tirer'); await p.keyboard.press(CT + '+n');
  note('projet mis à jour à l’ouverture', await jusqua(() => existsSync(join(D, 'nouveau.txt')))); await attends(600);
  // Fournisseurs : Claude Code de la personne, avec son abonnement. Ici, un faux outil qui parle comme le vrai.
  const FC = join(mkdtempSync(join(tmpdir(), 'cli-')), 'faux.cjs');
  writeFileSync(FC, `const a = process.argv.slice(2);
if (a.includes('--version')) { console.log('9.9.9 (Faux)'); process.exit(0); }
const ok = __filename + '.connecte', { existsSync, writeFileSync } = require('fs');
if (a.join(' ') === 'auth status') { console.log(JSON.stringify({ loggedIn: existsSync(ok) })); process.exit(existsSync(ok) ? 0 : 1); }
if (a.join(' ') === 'auth login') { console.log('If the browser did not open, visit:\\nhttps://claude.ai/oauth/authorize?essai=1\\nPaste code here'); process.stdin.on('data', d => { if (String(d).trim() === 'bon-code') { writeFileSync(ok, ''); process.exit(0); } }); return; }
if (a.includes('--strict-mcp-config')) { process.stdin.on('data', d => { for (const l of String(d).split('\\n').filter(Boolean)) { const q = JSON.parse(l); if (q.request?.subtype === 'get_usage') console.log(JSON.stringify({ type: 'control_response', response: { subtype: 'success', request_id: q.request_id, response: { subscription_type: 'max', rate_limits: { five_hour: { utilization: 13, resets_at: new Date(Date.now() + 72e5).toISOString() }, seven_day: { utilization: 92, resets_at: new Date(Date.now() + 2e8).toISOString() } } } } })); } }); return; }
// La demande arrive en JSON sur l'entrée, qui reste ouverte pour les permissions (bureau/cli.js) : l'outil ne s'en va qu'à sa fermeture.
let lu = '', fait = false; process.stdin.on('end', () => process.exit(0)).on('data', d => {
  lu += d; if (fait || !lu.includes('\\n')) return; fait = true; const t = JSON.parse(lu.split('\\n')[0]).message.content;
  const s = a.includes('--resume') ? a[a.indexOf('--resume') + 1] : '', o = x => console.log(JSON.stringify(x));
  require('fs').writeFileSync('ecrit-par-cli.txt', t + '|' + a.join(' ') + '|' + (process.env.CLAUDE_CONFIG_DIR || ''));
  o({ type: 'system', subtype: 'init', session_id: 's-123' });
  for (const n of [136400, 164000]) o({ type: 'stream_event', event: { type: 'message_start', message: { model: 'claude-opus-5-6', usage: { input_tokens: 0, cache_read_input_tokens: n, output_tokens: 0 } } } });   // deux étapes : 300,4 k relus en tout, 164 k en tête
  o({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Réponse du faux outil' } } });
  o({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Edit', input: { file_path: 'a.txt' } }] } });
  o({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: s ? ', reprise ' + s : ', première fois' } } });
  o({ type: 'result', subtype: 'success', is_error: false, result: 'x', session_id: 's-123', usage: { input_tokens: 10, output_tokens: 5 }, modelUsage: { 'claude-opus-5-6': { contextWindow: 200000 } } });
});
`);
  const page = async rub => { await p.keyboard.press(CT + '+,'); await p.waitForSelector('.rwf'); await p.click(`.rwn [data-a="rg:${rub}"]`); };
  const corps = () => p.innerText('body');
  await champ('code', 'clicmdclaude', `"${process.execPath}" "${FC}"`); await champ('code', 'clidirclaude', D);
  await page('code'); note('fournisseurs : Claude et ChatGPT avec le compte d’abord, la clé ensuite', await p.$$eval('.rwf .rwc', l => l.slice(0, 2).every(c => { const b = [...c.querySelectorAll('[data-a]')].map(e => e.dataset.a.split(':')[0]); return b[0] === 'cliactive' && b[1] === 'procle'; }))); await p.screenshot({ path: join(PHOTOS, 'fournisseurs-avant.png') });
  await p.keyboard.press('Escape'); await attends(300); await p.evaluate(() => { const b = document.createElement('button'); b.dataset.a = 'pro:anthropic'; document.body.append(b); b.click(); b.remove(); }); await attends(400);
  note('relier Claude : mon compte en premier, clé possible', await p.$$eval('#dlg .relc', l => l.map(b => b.dataset.a).join()) === 'cliactive:claude,procle:anthropic' && /abonnement déjà payé/.test(await p.innerText('#dlg'))); await p.screenshot({ path: join(PHOTOS, 'relier-claude.png') });
  await p.click('#dlg [data-a="cliactive:claude"]'); await p.waitForSelector('#clic', { timeout: 20000 });
  note('fournisseurs : la page de connexion de Claude est proposée', await p.getAttribute('#dlg a.btn', 'href') === 'https://claude.ai/oauth/authorize?essai=1'); await p.screenshot({ path: join(PHOTOS, 'cli-connexion.png') });
  await p.fill('#clic', 'bon-code'); await p.press('#clic', 'Enter'); await p.waitForFunction(() => !document.querySelector('#dlg').open, null, { timeout: 15000 }).catch(() => {}); await attends(300); note('compte relié : Claude est choisi tout de suite', /Claude\s*$/m.test(await p.innerText('.say [data-a="ia"]'))); if (!await p.$('.rwf')) await page('code');
  note('fournisseurs : Claude Code trouvé, sa version affichée', /Version 9\.9\.9/.test(await p.innerText('.rwf')) && /Mettre à jour/.test(await p.innerText('.rwf')));
  await p.screenshot({ path: join(PHOTOS, 'reglage-fournisseurs.png') }); await p.keyboard.press('Escape'); await attends(300);
  await p.click('.say [data-a="ia"]'); await attends(200); await p.fill('#ciq', 'claude'); await attends(200); await p.screenshot({ path: join(PHOTOS, 'liste-ia-compte.png') }); note('liste des IA : le compte se reconnaît', /votre abonnement/.test(await p.innerText('.cim'))); await p.click('.cim [data-a="ciok:cli-claude"]'); await p.click('.say [data-a="ia"]'); await attends(200); await p.fill('#ciq', 'claude'); await p.keyboard.press('Enter'); await attends(300);
  note('fournisseurs : le compte Claude se choisit dans la liste des IA', !!await p.$('.say'));
  const dem2 = (await a.evaluate(() => globalThis.demandes)).length;
  await p.fill('#say', 'Bonjour avec mon abonnement'); await p.click('[data-a="send"]'); await p.waitForFunction(() => /première fois/.test(document.body.innerText) && !document.querySelector('#vif'), null, { timeout: 20000 }).catch(() => {});
  note('abonnement : accord demandé par l’ordinateur', (await a.evaluate(() => globalThis.demandes)).slice(dem2).some(t => /Claude Code travailler avec votre abonnement/.test(t)));
  note('abonnement : la réponse de Claude Code arrive dans la discussion', /Réponse du faux outil, première fois/.test(await corps()));
  const ecrit = existsSync(join(D, 'ecrit-par-cli.txt')) ? lit('ecrit-par-cli.txt') : '';
  note('abonnement : lancé dans le projet, demande par l’entrée, dossier de configuration donné', ecrit.split('|-p ')[0].endsWith('Bonjour avec mon abonnement') && /--permission-prompt-tool stdio --permission-mode default/.test(ecrit) && !/acceptEdits|bypassPermissions/.test(ecrit) && !/Bonjour/.test(ecrit.split('|-p ')[1]) && ecrit.endsWith('|' + D));
  await p.fill('#say', 'Et la suite ?'); await p.click('[data-a="send"]'); await p.waitForFunction(() => /reprise s-123/.test(document.body.innerText) && !document.querySelector('#vif'), null, { timeout: 20000 }).catch(() => {});
  note('abonnement : la discussion reprend là où Claude Code l’a laissée', /reprise s-123/.test(await corps()) && lit('ecrit-par-cli.txt').startsWith('Et la suite ?|'));
  // Ce que l'IA a en tête : sa dernière étape, avec sa vraie limite ; jamais la somme des étapes (917 % affichés chez le propriétaire).
  note('contexte d’un abonnement : dernière étape et vraie limite', /^82/.test((await p.innerText('.sousay [data-a="contexte"]')).trim())); await p.click('.sousay [data-a="contexte"]'); await attends(200);
  note('contexte : le détail tient dans la limite', /82 % utilisés/.test(await p.innerText('#dlg')) && /164 k \/ 200 k/.test((await p.innerText('#dlg')).replace(/[\u00a0\u202f]/g, ' ')) && !!await p.$('#dlg [data-a="ctxauto"]')); await p.screenshot({ path: join(PHOTOS, 'contexte-abonnement.png') }); await p.keyboard.press('Escape'); await attends(200);
  await p.screenshot({ path: join(PHOTOS, 'compacter.png') }); await p.click('.sousay [data-a="compacter"]'); await jusqua(() => lit('ecrit-par-cli.txt').startsWith('Résume notre discussion')); await p.waitForFunction(() => !document.querySelector('.sousay [data-a="compacter"]') && !/164/.test(document.querySelector('.sousay')?.innerText), null, { timeout: 15000 }).catch(() => {}); await attends(400);
  note('compacter : Claude Code résume sa session, sans pouvoir écrire', /--permission-mode default/.test(lit('ecrit-par-cli.txt')) && /--resume s-123/.test(lit('ecrit-par-cli.txt')) && /< 1/.test(await p.innerText('.sousay [data-a="contexte"]')));
  await p.fill('#say', 'Après le résumé'); await p.click('[data-a="send"]'); await jusqua(() => /Après le résumé/.test(lit('ecrit-par-cli.txt'))); await p.waitForFunction(() => !document.querySelector('#vif')); await attends(400);
  note('compacter : la suite repart d’une session neuve avec le résumé', !/--resume/.test(lit('ecrit-par-cli.txt')) && /Résumé de notre discussion[\s\S]*reprise s-123/.test(lit('ecrit-par-cli.txt')));
  await p.click('.sousay [data-a="contexte"]'); await p.click('#dlg [data-a="ctxauto"]'); await attends(200); await p.keyboard.press('Escape'); await attends(300); note('résumé automatique allumé : plus de bouton', !await p.$('.sousay [data-a="compacter"]'));
  await p.fill('#say', 'Encore une question'); await p.click('[data-a="send"]'); await jusqua(() => /Encore une question/.test(lit('ecrit-par-cli.txt'))); await p.waitForFunction(() => !document.querySelector('#vif')); await attends(400);
  note('résumé automatique : fait avant de répondre, à 80 %', !/--resume/.test(lit('ecrit-par-cli.txt')) && /Résumé de notre discussion/.test(lit('ecrit-par-cli.txt')));
  await p.click('.sousay [data-a="contexte"]'); await p.click('#dlg [data-a="ctxauto"]'); await attends(200); await p.keyboard.press('Escape'); await attends(200);
  mkdirSync(join(D, 'projects', 'ailleurs'), { recursive: true }); writeFileSync(join(D, 'projects', 'ailleurs', 's.jsonl'), JSON.stringify({ type: 'assistant', timestamp: new Date().toISOString(), requestId: 'r1', message: { id: 'm1', model: 'claude-opus-5-6', usage: { input_tokens: 1000, cache_read_input_tokens: 90000, output_tokens: 9000 } } }) + '\n');
  { const ici = await p.evaluate(() => document.querySelector('nav.side .fil[aria-current], nav.side [aria-current="page"]')?.dataset.a || ''); await coin('usage'); await attends(300); const l = await p.$$eval('.uq', q => q.map(x => x.innerText.replace(/\s+/g, ' '))), t = await p.innerText('.us'), o = await p.$$eval('[data-cv="de"] option', x => x.map(y => y.textContent));
    note('utilisation : chaque fournisseur relié par son nom, abonnement compris ' + JSON.stringify([l, o]), l.some(x => /Claude, abonnement.*Compris Avec votre abonnement · 90 tokens$/.test(x)) && o.includes('Claude, abonnement') && !/Autres IA/.test(l + o) && /Modèle choisi par Claude/.test(t));
    await p.waitForFunction(() => /13 % utilisés/.test(document.querySelector('.uab')?.innerText), null, { timeout: 15000 }).catch(() => {}); note('utilisation : les vraies limites de l’abonnement, tous appareils confondus', /13 % utilisés[\s\S]*92 % utilisés/.test(await p.innerText('.uab')));
    await p.waitForSelector('[data-a="consodehors"]', { timeout: 8000 }).catch(() => {}); await p.screenshot({ path: join(PHOTOS, 'utilisation-avant.png') }); await p.click('[data-a="consodehors"]'); await p.waitForFunction(() => !document.querySelector('[data-a="consodehors"]'), null, { timeout: 15000 }).catch(() => {}); await attends(300);
    note('utilisation : ce qui est fait hors de Bob est compté aussi, sans doublon', (await p.$$eval('.uq', q => q.map(x => x.innerText.replace(/\s+/g, ' ')))).some(x => /Claude, abonnement.*100 k tokens$/.test(x)));
    await p.screenshot({ path: join(PHOTOS, 'utilisation-fournisseurs.png') }); await p.selectOption('[data-cv="de"]', 'cli-claude'); await attends(200); note('utilisation : un abonnement seul', (await p.$$('.uq')).length === 1 && (await p.$$('.uw tbody tr')).length === 1); await p.selectOption('[data-cv="de"]', ''); await attends(200); await p.click('[data-a="consovue:m:limites"]'); await attends(200); await p.screenshot({ path: join(PHOTOS, 'utilisation-limites.png'), fullPage: true }); note('utilisation : les limites de l’abonnement', !!await p.$('.us a[href="https://claude.ai/settings/usage"]')); await p.click('[data-a="consovue:m:cout"]'); await p.click('nav.side .basr'); await attends(300);
    { const t = await p.getAttribute('nav.side [data-a="go:usage"]', 'title').catch(() => ''); note('menu : l’anneau dit la limite la plus entamée ' + t, /92 % de la limite de Claude Code/.test(t || '') && !!await p.$('nav.side .ann.plein')); await p.screenshot({ path: join(PHOTOS, 'menu-anneau.png') }); }
    if (!await p.$('#say')) { note('retour à la discussion ' + ici, false); } }
  await champ('code', 'clicmdclaude', 'outil-qui-nexiste-pas'); await p.fill('#say', 'Encore'); await p.click('[data-a="send"]'); await p.waitForFunction(() => /n’est plus sur cet ordinateur/.test(document.body.innerText) && !document.querySelector('#vif'), null, { timeout: 20000 }).catch(() => {});
  note('abonnement : outil introuvable, dit clairement ' + (await corps()).slice(-400).replace(/\s+/g, ' '), /Claude Code n’est plus sur cet ordinateur, ou sa commande de lancement est fausse\. Touchez « Reconnecter »/.test(await corps()));
  await page('code'); await p.click('[data-a="cliactive:claude"]'); await attends(300); await p.keyboard.press('Escape'); await attends(300);
  note('fournisseurs : Claude déconnecté, il quitte la liste des IA', !/^Claude$/m.test(await p.innerText('.say')));
  // Codex absent : Bob propose de l'installer, dit la commande, puis enchaîne.
  if (!win) {
    const dem = (await a.evaluate(() => globalThis.demandes)).length;
    await page('code'); await p.click('[data-a="cliactive:codex"]'); await p.waitForFunction(() => /7\.7\.7/.test(document.querySelector('.rwf')?.innerText), null, { timeout: 20000 }).catch(() => {});
    note('fournisseurs : Codex manquant, installé après accord, puis prêt', /Version 7\.7\.7/.test(await p.innerText('.rwf')) && (await a.evaluate(() => globalThis.demandes)).slice(dem).some(t => /Installer Codex sur cet ordinateur/.test(t)));
    await p.click('[data-a="cliactive:codex"]'); await attends(300); await p.keyboard.press('Escape'); await attends(300);
  }
  // Travail de nuit : le serveur vérifié, un travail confié, suivi, repris dans les fichiers.
  if (!win) {
    const dem3 = (await a.evaluate(() => globalThis.demandes)).length, rwf = () => p.innerText('.rwf');
    await champ('nuit', 'nuith', '-oProxyCommand=x'); await page('nuit'); await p.click('[data-a="nuitverifie"]'); await p.waitForSelector('#dlg[open]', { timeout: 10000 });
    note('travail de nuit : une adresse piégée est refusée', /adresse de serveur n’est pas possible/.test(await p.innerText('#dlg')) && !existsSync(join(NUIT, 'appels'))); await p.click('#dlg [data-a="shut"]');
    await champ('nuit', 'nuith', 'bob@serveur.exemple'); await page('nuit'); await p.click('[data-a="nuitverifie"]'); await p.waitForFunction(() => /9\.9\.9 \(Serveur\)/.test(document.querySelector('.rwf')?.innerText), null, { timeout: 20000 }).catch(() => {});
    note('travail de nuit : accord demandé par l’ordinateur pour ce serveur', (await a.evaluate(() => globalThis.demandes)).slice(dem3).filter(t => /Confier des travaux au serveur bob@serveur\.exemple/.test(t)).length === 1);
    note('travail de nuit : ce qui est sur le serveur', /Connecté à/.test(await rwf()) && /Prêt : 9\.9\.9/.test(await rwf()) && /Installer/.test(await rwf()));
    await p.click('[data-a="nuitneuf"]'); await p.fill('#nm', 'Préparez les prix "de demain"'); await p.selectOption('#no', 's-claude', { force: true }); await p.screenshot({ path: join(PHOTOS, 'nuit-confier.png') });
    await p.click('[data-a="nuitok"]'); await p.waitForSelector('.tache', { timeout: 20000 }).catch(() => {}); await p.screenshot({ path: join(PHOTOS, 'reglage-nuit.png') });
    note('travail de nuit : parti, l’ordinateur peut être fermé', /Bob travaille depuis|Terminé/.test(await rwf()) && !existsSync(join(D, 'fait-la-nuit.txt')) && !/Préparez/.test(readFileSync(join(NUIT, 'appels'), 'utf8')));
    await attends(9000); await p.keyboard.press('Escape'); await page('nuit'); await p.waitForSelector('[data-a^="nuitreprendre:"]', { timeout: 15000 }).catch(() => {});
    note('travail de nuit : terminé, à reprendre', /Terminé, à reprendre/.test(await rwf())); await p.screenshot({ path: join(PHOTOS, 'nuit-fini.png') });
    await p.click('[data-a^="nuitreprendre:"]'); await p.waitForFunction(() => /Les prix sont prêts/.test(document.querySelector('#log')?.innerText || ''), null, { timeout: 20000 }).catch(() => {}); await attends(800); await p.screenshot({ path: join(PHOTOS, 'nuit-repris.png') });
    note('travail de nuit : le résultat est dans les fichiers et dans une discussion', existsSync(join(D, 'fait-la-nuit.txt')) && lit('fait-la-nuit.txt') === 'Préparez les prix "de demain"' && /fait-la-nuit\.txt/.test(await corps()));
    // Un serveur loué d'ici, chez un faux Scaleway : la clé, le prix, un oui dans une fenêtre de l'ordinateur, un travail, puis plus rien à payer.
    const dem4 = (await a.evaluate(() => globalThis.demandes)).length, dites = async () => (await a.evaluate(() => globalThis.demandes)).slice(dem4), voit = (r, t = 30000) => p.waitForFunction(r => new RegExp(r).test(document.querySelector('.rwf')?.innerText), r, { timeout: t }).then(() => true, () => false);
    await page('nuit'); await p.click('[data-a="hebcle"]'); await p.fill('#hba', ACCES); await p.fill('#hbs', CLEH.replace('1', '2')); await p.click('[data-a="hebcleok"]'); await p.waitForSelector('#nerr:not([hidden])'); note('serveur à louer : une mauvaise clé est refusée', /refuse cette clé/.test(await p.innerText('#nerr')));
    await p.fill('#hbs', CLEH); await p.screenshot({ path: join(PHOTOS, 'nuit-cle.png') }); await p.click('[data-a="hebcleok"]'); note('serveur à louer : trois tailles, avec leur prix', await voit('0,02') && (await p.$$('[data-a^="hebloue:"]')).length === 3 && !JSON.stringify(await p.evaluate(() => localStorage)).includes(CLEH)); await p.screenshot({ path: join(PHOTOS, 'nuit-louer.png') });
    await a.evaluate(() => { globalThis.accord = 1; }); await p.click('[data-a="hebloue:DEV1-M"]'); await attends(1500); note('serveur à louer : l’ordinateur demande, un non ne loue rien', (await dites()).some(t => /Louer ce serveur chez Scaleway/.test(t) && /DEV1-M/.test(t)) && !hebergeur.serveurs.size); await a.evaluate(() => { globalThis.accord = 0; });
    await p.click('[data-a="hebloue:DEV1-M"]'); note('serveur loué, préparé, prêt pour la nuit', await voit('En marche[^]*Prêt : 9', 40000)); await p.screenshot({ path: join(PHOTOS, 'nuit-loue.png') });
    note('serveur loué : sa propre clé SSH, sans autre question', /-F \S+ssh\.conf bob@203\.0\.113\.7/.test(readFileSync(join(NUIT, 'appels'), 'utf8')) && !(await dites()).some(t => /Confier des travaux au serveur bob@203/.test(t)));
    await p.click('[data-a^="hebfin:"]'); note('serveur supprimé : plus de serveur, plus de disque, l’adresse d’avant revient', await voit('Choisissez un serveur') && !hebergeur.serveurs.size && !hebergeur.volumes.size && await p.inputValue('[data-at="nuith"]') === 'bob@serveur.exemple' && (await dites()).some(t => /Supprimer ce serveur/.test(t))); await p.keyboard.press('Escape'); await attends(300);
    // En ligne : la commande part dans un terminal du projet, le message par l'environnement.
    writeFileSync(join(NB, 'codex'), `#!/bin/sh\nprintf '%s|' "$@" > ${NUIT}/codex.txt\n`, { mode: 0o755 });
    await page('nuit'); await p.click('[data-a="nuitneuf"]'); await p.fill('#nm', 'Relis "tout" ; $(id)'); await p.selectOption('#no', 'l-codex', { force: true }); await p.click('[data-a="nuitok"]');
    for (let i = 0; i < 50 && !existsSync(join(NUIT, 'codex.txt')); i++) await attends(200);
    note('travail en ligne : confié à ChatGPT depuis un terminal du projet, message intact', existsSync(join(NUIT, 'codex.txt')) && readFileSync(join(NUIT, 'codex.txt'), 'utf8') === 'exec|--cloud|Relis "tout" ; $(id)|'); await p.screenshot({ path: join(PHOTOS, 'nuit-en-ligne.png') });
    await p.keyboard.press(CJ).catch(() => {}); await attends(300);
  }
  // Conversations : IA de secours, reprise après une limite, suite proposée, consignes de relecture, résumé automatique.
  const opus = async () => { await p.click('.say [data-a="ia"]'); await attends(200); await p.fill('#ciq', 'opus'); await p.keyboard.press('Enter'); await attends(300); };
  const texte = t => [{ type: 'text', text: t }];
  await p.keyboard.press(CT + '+n'); await attends(600); await opus();
  await page('convs'); await deroule('[data-at="secours"]', 'workingbob-deroulant-secours'); await p.locator('.liste').getByRole('option', { name: 'Haiku' }).click(); await attends(200); await p.keyboard.press('Escape'); await attends(300);
  REPONSES.claude.push({ status: 529 }, { status: 529 }, { status: 529 }, cl(texte('Réponse de l’IA de secours.'), 'end_turn')); await dire('Première demande');
  note('IA de secours : elle reprend la demande quand la première est en panne', /Réponse de l’IA de secours/.test(await corps()) && vus.at(-1).b.model === 'claude-haiku-5-5' && vus.at(-2).b.model === 'claude-opus-5-6');   // Claude est redemandé deux fois avant de céder
  note('IA de secours : l’IA choisie reste la même pour la suite', /Claude Opus 5\.6/.test(await p.innerText('.say')));
  await page('convs'); await p.selectOption('[data-at="secours"]', ''); await p.click('.rwf .sc [data-a="rgatb:reprise"]'); globalThis.proposee = 'Lance les essais du projet'; await p.keyboard.press('Escape'); await attends(300);
  await p.clock.install();
  REPONSES.claude.push({ status: 429 }, { status: 429 }, { status: 429 }); await p.fill('#say', 'Deuxième demande'); await p.click('[data-a="send"]'); await p.waitForFunction(() => /Bob réessaiera à/.test(document.body.innerText), null, { timeout: 30000 }).catch(() => {});
  note('limite atteinte : Bob dit quand il réessaie', /trop de demandes[^\n]*Bob réessaiera à \d/.test(await corps()));
  REPONSES.claude.push(cl(texte('Réponse après la limite.'), 'end_turn'));
  await p.clock.fastForward(61000); await p.waitForFunction(() => /Réponse après la limite/.test(document.body.innerText) && /Lance les essais/.test(document.querySelector('#say')?.placeholder), null, { timeout: 15000 }).catch(() => {});
  note('limite atteinte : la demande repart toute seule', /Réponse après la limite/.test(await corps()) && !/Bob réessaiera/.test(await corps()));
  note('réponse proposée : en gris dans le message vide', await p.getAttribute('#say', 'placeholder') === 'Lance les essais du projet' && await p.inputValue('#say') === '');
  await p.focus('#say'); await p.keyboard.press('Tab'); note('réponse proposée : Tab la met dans le message, rien ne part', await p.inputValue('#say') === 'Lance les essais du projet' && !await p.$('#vif')); await p.fill('#say', ''); globalThis.proposee = '';
  await page('convs'); await p.click('.rwf .sc [data-a="rgatb:compact"]'); await p.keyboard.press('Escape'); await attends(300);
  await champ('versions', 'revue', 'Cherche les fautes de sécurité');
  REPONSES.claude.push(cl(texte('Relu.'), 'end_turn', 900000)); await dire('Relis ce projet');
  note('consignes de relecture : envoyées quand on demande de relire', JSON.stringify(vus.at(-1).b.system).includes('Cherche les fautes de sécurité') && !JSON.stringify(vus.at(-3).b.system).includes('Cherche les fautes'));
  REPONSES.claude.push(cl(texte('Résumé : trois demandes, tout est fait.'), 'end_turn'), cl(texte('Je continue.'), 'end_turn')); await dire('Quatrième demande');
  note('discussion presque pleine : résumée avant de répondre', /Résume cette discussion/.test(JSON.stringify(vus.at(-2).b)) && /Résumé : trois demandes/.test(JSON.stringify(vus.at(-1).b.messages)) && !/Première demande/.test(JSON.stringify(vus.at(-1).b.messages)) && /Je continue/.test(await corps()));
  // Ordinateur : serveur MCP lancé par une commande, copies de travail, tunnel, téléphone, vidéo, fenêtre à part, canal.
  const ferme = async () => { for (let i = 0; i < 3 && await p.$('#dlg[open], .rwf'); i++) { await p.keyboard.press('Escape'); await attends(250); } };
  const action = async x => { await p.evaluate(x => { const b = document.createElement('button'); b.dataset.a = x; document.querySelector('#app').append(b); b.click(); b.remove(); }, x); await attends(300); };
  const FM = join(MAISON, 'faux-mcp.cjs'); writeFileSync(FM, `let r='';process.stdin.on('data',d=>{const l=(r+d).split('\\n');r=l.pop();for(const x of l){const m=JSON.parse(x);if(!m.id)continue;const o=m.method==='initialize'?{protocolVersion:'2025-06-18',capabilities:{},serverInfo:{name:'f',version:'1'}}:m.method==='tools/list'?{tools:[{name:'dire_mot',description:'Dit le mot',inputSchema:{type:'object',properties:{}},annotations:{readOnlyHint:true}}]}:{content:[{type:'text',text:'mot-'+process.env.MOT}]};console.log(JSON.stringify({jsonrpc:'2.0',id:m.id,result:o}))}})`);
  await page('mcp'); await p.click('.rwf .sc [data-a="mcpcmd"]'); await p.fill('#mcn', 'Mémoire'); await p.fill('#mcc', `"${process.execPath}" "${FM}"`); await p.fill('#mcv', 'MOT=lune'); await p.click('[data-a="mcpcmdok"]'); await p.waitForSelector('[data-a="mcpcoupe:0"]', { timeout: 20000 }).catch(() => {});
  note('serveur MCP : la commande demande l’accord, puis ses outils sont montrés', (await a.evaluate(() => globalThis.demandes)).at(-1).includes('faux-mcp.cjs') && /dire_mot|Dit le mot/.test(await p.innerText('#dlg'))); await p.screenshot({ path: join(PHOTOS, 'mcp.png') });
  await p.click('[data-a="mcpcoupe:0"]').catch(() => {}); note('serveur MCP : un outil se coupe', await p.getAttribute('[data-a="mcpcoupe:0"]', 'aria-checked') === 'false'); await p.click('[data-a="mcpcoupe:0"]');
  note('serveur MCP : l’IA reçoit et utilise ses outils', await p.evaluate(async () => { const cx = await import('./js/connexions.js'), s = cx.relies().find(s => s.local), l = await cx.tousOutils(s); return l[0].on && l.length === 1; }));
  await ferme(); await page('mcp'); await p.click('.rwf .sc [aria-label="Retirer Mémoire"]'); await attends(300); note('serveur MCP : il se retire', !await p.$('.rwf .sc [aria-label="Retirer Mémoire"]')); await ferme();
  // Copies de travail.
  await action('atcopies'); await p.waitForSelector('[data-a="copieneuve"]'); await p.click('[data-a="copieneuve"]'); await p.fill('#cob', 'bob/copie'); await p.click('[data-a="copieok"]'); await p.waitForFunction(() => !document.querySelector('#cob'), null, { timeout: 15000 }).catch(() => {}); await attends(800);
  const DC = D + '-bob-copie'; note('copie de travail : créée à côté, sur sa branche, et ouverte', existsSync(join(DC, 'index.html')) && git('worktree', 'list').includes('[bob/copie]') && /bob-copie/.test(await corps())); 
  await action('atcopies'); await p.waitForSelector('.copie'); await p.screenshot({ path: join(PHOTOS, 'copies.png') }); await p.click('.copie [data-a^="copieva:"]:not([disabled])'); await attends(900); await action('atcopies'); await p.waitForSelector('[data-a^="copieoter:"]'); await p.click('[data-a^="copieoter:"]'); await p.click('[data-a^="copieoter:"][data-a$=":1"]'); await attends(1200);
  note('copie de travail : retirée, le projet reste', !existsSync(DC) && existsSync(join(D, 'index.html'))); await ferme();
  if (!win) {
    // De faux outils, à la place d'adb et de cloudflared.
    const FB = join(NUIT, 'bin'); writeFileSync(join(FB, 'adb'), `#!/bin/sh\necho "$*" >> ${NUIT}/adb\ncase "$*" in *devices*) printf 'List of devices attached\\nR5 device model:Galaxy_S24\\n';; *screencap*) printf '%s' '${PNG1}' | base64 -d;; esac\n`, { mode: 0o755 });
    writeFileSync(join(FB, 'cloudflared'), `#!/bin/sh\n[ "$1" = --version ] && { echo cloudflared 1; exit; }\necho 'https://petit-chat-vert.trycloudflare.com' >&2\nexec sleep 300\n`, { mode: 0o755 });
    await page('appareils'); await p.click('.rwf .sc [data-a="appcherche"]'); await p.waitForFunction(() => /Galaxy S24/.test(document.querySelector('.rwf')?.innerText), null, { timeout: 20000 }).catch(() => {}); note('appareils : le téléphone branché est trouvé', /Galaxy S24/.test(await p.innerText('.rwf'))); await p.screenshot({ path: join(PHOTOS, 'appareils.png') });
    await p.click('.rwf .sc [data-a="appva:android:R5"]').catch(() => {}); await attends(700); note('appareils : la page s’ouvre sur le téléphone', /-s R5 .*http:\/\/localhost:3000/.test(readFileSync(join(NUIT, 'adb'), 'utf8')));
    await p.click('.rwf .sc [data-a="appphoto:android:R5"]').catch(() => {}); await p.waitForSelector('.piece', { timeout: 8000 }).catch(() => {}); note('appareils : l’écran du téléphone est joint au message', /Écran du téléphone/.test(await corps())); await p.click('.piece button').catch(() => {}); await ferme();
    await page('partage'); await p.fill('#tunp', '3000'); await p.click('.rwf [data-a="tunnel"]'); await p.waitForSelector('[data-a^="tunfin:"]', { timeout: 20000 }).catch(() => {}); note('tunnel : l’adresse publique est donnée', /petit-chat-vert\.trycloudflare\.com/.test(await p.innerText('.rwf'))); await p.screenshot({ path: join(PHOTOS, 'partage.png') });
    await p.click('[data-a^="tunfin:"]').catch(() => {}); await attends(700); note('tunnel : il s’arrête', !await p.$('[data-a^="tunfin:"]') && !(await pont('tunnels')).r.length); await ferme();
    // Une autre machine, par SSH (le faux ssh garde ses appels).
    await page('distants'); await p.click('.rwf .sc [data-a="distneuf"]'); await p.fill('#di-n', 'Serveur'); await p.fill('#di-h', "x'; id"); await p.click('[data-a="distok:"]'); note('environnement distant : une adresse douteuse est refusée', await p.isVisible('#die'));
    await p.fill('#di-h', 'bob@203.0.113.7'); await p.fill('#di-d', '~'); await p.click('[data-a="distok:"]'); await attends(300); await p.screenshot({ path: join(PHOTOS, 'distants.png') }); await p.click('.rwf .sc [data-a^="distva:"]'); await attends(2500);
    note('environnement distant : le terminal s’ouvre dessus', await jusqua(() => /-t bob@203\.0\.113\.7 cd ~ && exec/.test(readFileSync(join(NUIT, 'appels'), 'utf8')))); await p.keyboard.press(CJ).catch(() => {}); await attends(300);
  }
  // Vidéo de la fenêtre.
  await action('video'); await p.waitForSelector('[data-a^="videook:"]', { timeout: 15000 }).catch(() => {}); if (await p.$('[data-a^="videook:"]')) {
    await a.evaluate(({ session }) => { globalThis.film = []; session.defaultSession.on('will-download', (e, x) => { globalThis.film.push(x.getFilename()); e.preventDefault(); }); }); await p.click('[data-a^="videook:"]'); await p.waitForSelector('#film', { timeout: 8000 }).catch(() => {}); note('vidéo : l’enregistrement commence', !!await p.$('#film')); await attends(2500); await p.click('[data-a="filmfin"]').catch(() => {}); await attends(1200);
    note('vidéo : elle est gardée dans un fichier', /^working-bob-.*\.(webm|mp4)$/.test((await a.evaluate(() => globalThis.film))[0] || '') && !await p.$('#film'));
  } else note('vidéo : une fenêtre à choisir', false);
  await ferme();
  // Fenêtre à part.
  await p.locator('nav.side .thr button', { hasText: 'Première demande' }).first().click(); await attends(500);
  const [w2] = await Promise.all([a.waitForEvent('window', { timeout: 15000 }), p.keyboard.press(CT + '+k').then(() => p.click('[data-a="raccfait:fenetre"]'))]); await w2.waitForFunction(() => document.documentElement.classList.contains('seule') && !!document.querySelector('#log'), null, { timeout: 15000 }).catch(() => {}); await attends(800);
  note('fenêtre à part : la discussion y est, sans le menu', /Quatrième demande/.test(await w2.innerText('body')) && !await w2.isVisible('nav.side')); await w2.screenshot({ path: join(PHOTOS, 'fenetre-a-part.png') }); await w2.close(); await attends(300);
  note('canal : gardé sur l’ordinateur', (await pont('canal', 'avance')).r === 'avance' && (await pont('canal')).r === 'avance' && (await pont('canal', '')).r === '');
  // Navigateur : un profil a ses propres connexions, rangées à part sur l'ordinateur.
  const couper = (part, oui) => a.evaluate(({ session }, [part, oui]) => session.fromPartition(part).webRequest.onBeforeRequest(oui ? { urls: ['https://*/*'] } : null, oui ? (d, ok) => ok({ cancel: true }) : null), [part, oui]);
  const va = async () => { await p.keyboard.press(CT + '+k'); await p.click('[data-a="raccfait:nav"]'); await p.waitForSelector('#atadr:visible'); await p.fill('#atadr', 'exemple.fr'); await p.press('#atadr', 'Enter'); await attends(700); return p.$eval('webview', w => w.getAttribute('partition')); };
  await couper('persist:navigateur', 1); await couper('persist:navigateur-travail', 1);
  await champ('navigateur', 'profils', 'Travail, Perso'); await reg('navigateur', 'rgat:profil:Travail');
  note('navigateur : le profil choisi a ses propres connexions', await va() === 'persist:navigateur-travail');
  await reg('navigateur', 'rgat:profil:');
  note('navigateur : retour au profil par défaut', await va() === 'persist:navigateur');
  note('navigateur : un profil au nom inventé est refusé', (await pont('navvide', '../x')).e === 'chemin' && await p.evaluate(() => new Promise(ok => { const w = document.createElement('webview'); w.setAttribute('partition', 'persist:autre'); w.src = 'https://exemple.fr/'; w.addEventListener('did-attach', () => ok(false)); document.body.append(w); setTimeout(() => { w.remove(); ok(true); }, 1200); })));
  await couper('persist:navigateur', 0); await couper('persist:navigateur-travail', 0);
  await p.keyboard.press(CT + '+,'); await p.click('.rwn [data-a="rg:convs"]'); await p.click('[data-a="rgremet"]'); await p.click('[data-a="rgremetok"]'); await p.keyboard.press('Escape'); await attends(300);
}

await a.close(); console.log(rates ? rates + ' ratés' : 'tout passe'); process.exit(rates ? 1 : 0);
