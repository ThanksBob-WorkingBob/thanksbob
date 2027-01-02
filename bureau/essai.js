// Essai de la vraie application. WORKINGBOB_APP : l'exécutable installé, sinon le dossier. IA=1 : installe une IA (533 Mo) et lui parle.
import { _electron, chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const APP = process.env.WORKINGBOB_APP, ICI = import.meta.dirname, PHOTOS = join(ICI, 'sortie', 'photos'), ci = !!process.env.GITHUB_ACTIONS;
mkdirSync(PHOTOS, { recursive: true });
let rates = 0;
process.on('unhandledRejection', e => { note(String(e?.message || e).slice(0, 500), false); process.exit(1); });
const note = (t, c = true) => { if (!c) rates++; const m = `${process.platform} : ${c ? 'ok' : 'RATÉ'} ${t}`; console.log(ci ? `::${c ? 'notice' : 'error'}::${m}` : m); };
const attends = ms => new Promise(r => setTimeout(r, ms));
const donnees = mkdtempSync(join(tmpdir(), 'bob-'));
// Les langues se téléchargent d'ici, comme depuis la version publiée. « coupe » : plus d'Internet. L'installeur est celui de la page japonaise du site.
let coupe = false; const prises = [], lgs = createServer((q, r) => { const l = /^\/langue-([a-z]{2})\.js$/.exec(q.url)?.[1]; if (coupe || !l) return r.writeHead(503).end(); prises.push(l); r.end(readFileSync(join(ICI, '..', 'docs', 'js', 'langues', l + '.js'))); }).listen(0, '127.0.0.1');
await new Promise(r => lgs.once('listening', r));
const env = { ...process.env, WORKINGBOB_DONNEES: donnees, WORKINGBOB_LANGUES: `http://127.0.0.1:${lgs.address().port}/`, WORKINGBOB_LANGUE: 'ja' }, sans = process.platform === 'linux' ? ['--no-sandbox'] : [];
// L'application installée est lancée comme par une personne, puis observée de l'extérieur. Le dossier est lancé par Playwright, qui voit aussi son cœur.
async function installee() {
  const p = spawn(APP, [...sans, '--remote-debugging-port=9333'], { env, stdio: 'ignore' }), fini = new Promise(r => p.once('exit', r));
  let b; for (let i = 0; !b; i++) { await attends(1000); b = await chromium.connectOverCDP('http://127.0.0.1:9333').catch(e => { if (i > 60) throw e; }); }
  let page; while (!(page = b.contexts()[0].pages()[0])) await attends(300);
  return { firstWindow: () => page, close: async () => { await (await b.newBrowserCDPSession()).send('Browser.close').catch(() => {}); await fini; } };
}
const ouvre = async () => {
  const a = APP ? await installee() : await _electron.launch({ args: [ICI, ...sans], env, timeout: 60000 });
  const p = await a.firstWindow(); p.on('pageerror', e => note('page : ' + e.message, false));
  await p.waitForSelector('[data-a]', { timeout: 60000 });
  return [a, p];
};
const texte = p => p.innerText('body');

let [a, p] = await ouvre();
note(APP ? 'application installée' : 'dossier');
/** Une action de l'application, comme d'un bouton. */
const agir = async a => { await p.evaluate(a => { const b = document.createElement('button'); b.dataset.a = a; document.body.append(b); b.click(); b.remove(); }, a); await attends(400); };
const menu = () => p.innerText('nav.side');
// Les langues à la demande : celle de l'installeur au premier démarrage, puis celle qu'on choisit, et rien de plus.
{
  const mot = l => JSON.parse(/\{[\s\S]*\}/.exec(readFileSync(join(ICI, '..', 'docs', 'js', 'langues', l + '.js'), 'utf8'))[0]);
  note('langue de l’installeur au premier démarrage : ' + prises.join(), (await menu()).includes(mot('ja').Classeurs) && new Set(prises).size === 1 && prises[0] === 'ja');
  await agir('go:par'); await agir('rg:apparence'); await p.click('[data-a="langue"]'); await p.waitForSelector('dialog[open] [data-a="parler_:es"]');
  const reste = await p.$$eval('dialog[open] .langues .item:has(.soft)', l => l.map(x => x.lang).join());
  note('langues à télécharger : ' + reste, reste === 'en,es,de,ko'); await p.screenshot({ path: join(PHOTOS, process.platform + '-langues.png') });
  coupe = true; await p.click('[data-a="parler_:es"]'); await p.waitForFunction(t => document.body.innerText.includes(t), mot('ja')['Cette langue n’a pas pu être téléchargée. Vérifiez votre connexion à Internet.'], { timeout: 15000 });
  note('sans Internet : l’application le dit et garde sa langue', (await p.evaluate(() => document.documentElement.lang)) === 'ja');
  coupe = false; await p.click('[data-a="parler_:es"]'); await p.waitForFunction(() => document.documentElement.lang === 'es' && document.querySelector('nav.side'), null, { timeout: 20000 });
  note('langue choisie, téléchargée une fois : ' + prises.join(), (await menu()).includes(mot('es').Classeurs) && prises.filter(x => x === 'es').length === 1 && readdirSync(join(donnees, 'langues')).filter(f => f.endsWith('.js')).length === 2);
}
const e = await p.evaluate(async () => {
  const c = await caches.open('x').then(c => c.put('https://exemple.fr/a', new Response('b'))).then(() => 1, x => x.message);
  const d = await navigator.storage.getDirectory().then(() => 1, x => x.message), g = await navigator.gpu?.requestAdapter().catch(() => null);
  return { url: location.href, sur: isSecureContext, isole: crossOriginIsolated, caches: c, disque: d, node: typeof require, pont: Object.keys(window.thanksbobBureau || {}).join(), gpu: g ? g.info.vendor + ' ' + g.info.architecture + (g.info.isFallbackAdapter ? ' (secours)' : '') : 'aucune', place: Math.round((await navigator.storage.estimate()).quota / 1e9) };
});
note('page sûre, plusieurs cœurs, disque', e.sur && e.isole && e.caches === 1 && e.disque === 1);
note('page sans accès à la machine', e.node === 'undefined' && e.pont === (process.platform === 'darwin' ? 'maj,langue,langues,installee,atelier,suivre' : 'maj,langue,langues,installee,barre,atelier,suivre'));
note(`carte graphique : ${e.gpu} ; place : ${e.place} Go`);
note('fichiers hors du dossier refusés', await p.evaluate(async l => (await Promise.all(l.map(u => fetch(u).then(r => r.status)))).every(s => s >= 400), ['/..%2f..%2fpackage.json', '/..%5c..%5cpackage.json', '/%2e%2e/%2e%2e/etc/passwd', '/nexiste.pas', ...APP ? ['/site/index.html'] : []]));

// Le mini logo près de l'horloge : présent, et un clic ramène la fenêtre.
if (!APP && process.platform !== 'darwin') note('mini logo près de l’horloge', await a.evaluate(({ app, BrowserWindow }) => new Promise(ok => { const m = app.mini, w = BrowserWindow.getAllWindows()[0]; if (!m || m.isDestroyed()) return ok(false); w.hide(); setTimeout(() => { m.emit('click'); setTimeout(() => ok(w.isVisible()), 500); }, 400); })));

// Les services voient l'adresse du site ; leur refus reste un refus.
const vus = [], srv = createServer((q, r) => { vus.push(q.headers.origin); const ouvert = q.url !== '/ferme'; r.writeHead(200, { ...ouvert ? { 'Access-Control-Allow-Origin': q.headers.origin || '', 'Access-Control-Allow-Headers': 'x-essai' } : { 'Access-Control-Allow-Origin': 'https://autre.fr' } }); r.end('oui'); }).listen(0, '127.0.0.1');
await new Promise(r => srv.once('listening', r));
const base = `http://127.0.0.1:${srv.address().port}`;
const cors = await p.evaluate(b => Promise.all(['/ouvert', '/ferme'].map(u => fetch(b + u, { headers: { 'x-essai': '1' } }).then(r => r.text(), () => 'refus'))), base);
note('serveur local joint, refus respecté : ' + cors.join(), cors[0] === 'oui' && cors[1] === 'refus' && vus.every(o => o === 'http://localhost'));
srv.close();

// Une page extérieure s'ouvre dans le navigateur, jamais dans l'application.
if (!APP) await a.evaluate(({ shell }) => { globalThis.dehors = []; shell.openExternal = async u => { globalThis.dehors.push(u); }; });
await p.evaluate(() => { location.assign('https://accounts.google.com/essai'); }); await attends(700);
await p.evaluate(() => { window.open('https://github.com/essai'); window.open('file:///etc/passwd'); }); await attends(700);
const d = APP ? null : await a.evaluate(() => globalThis.dehors);
note('liens extérieurs hors de l’application', (APP || d.length === 2) && p.url() === 'bob://thanksbob/');

await a.close(); [a, p] = await ouvre(); // Playwright attend sinon la page qu'on vient de refuser

// La fenêtre porte le nom de l'application. Relancée, l'application ramène sa fenêtre ;
// si c'est l'application d'à côté qu'on lance, elle le dit : les deux partagent leurs données, une seule tourne à la fois.
if (!APP) {
  note('la fenêtre s’appelle Working Bob', await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getTitle()) === 'Working Bob');
  const vu = await a.evaluate(async ({ app, dialog, BrowserWindow }) => {
    const dits = [], w = BrowserWindow.getAllWindows()[0]; dialog.showMessageBox = async (...l) => { dits.push(l.at(-1).message); return { response: 0 }; };
    const attends = ms => new Promise(r => setTimeout(r, ms)), relance = async autre => { w.hide(); app.emit('second-instance', {}, ['x'], '', autre); await attends(500); return [w.isVisible(), dits.length, BrowserWindow.getAllWindows().length]; };
    return { meme: await relance({ working: true }), autre: await relance({ working: false }), dit: dits[0] };
  });
  note('relancée : sa fenêtre revient, sans rien dire ni en ouvrir une autre', vu.meme.join() === 'true,0,1');
  note('l’application d’à côté lancée pendant qu’elle tourne : ' + vu.dit, vu.autre.join() === 'true,1,1' && /Working Bob/.test(vu.dit || ''));
}

// Chaque langue s'affiche, menus compris ; la suite se fait en français.
const LANGUES = ['en', 'es', 'de', 'ja', 'ko', 'fr'];
const dire = await p.evaluate(async l => { const r = {}; for (const x of l) if (x !== 'fr') { const t = await (await fetch(`js/langues/${x}.js`)).text(); r[x] = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } return r; }, LANGUES);
for (const l of LANGUES) {
  await p.evaluate(l => { localStorage['thanksbob-langue'] = l; location.reload(); }, l); await attends(1500); await p.waitForSelector('nav.side [data-a="go:par"]');
  const m = APP ? '' : await a.evaluate(({ Menu }) => Menu.getApplicationMenu().items.at(-1).submenu.items.at(-1).label), k = 'Site de Working Bob', c = dire[l]?.Classeurs || 'Classeurs';
  note(`langue ${l} : ${c} ${m}`, (await menu()).includes(c) && (APP || m === (dire[l]?.[k] || k)));
}

// Premier lancement : l'accueil, sans compte. Le compte n'est demandé que plus tard, quand une fonction l'exige.
await p.screenshot({ path: join(PHOTOS, process.platform + '-accueil.png') });
note('accueil, sans compte demandé', !!await p.$('.wbd #say, #say') && !await p.$('dialog[open]') && await p.title() === 'Working Bob');
if (process.env.IA) {
  // Une IA s'installe sur l'ordinateur, reste après une fermeture, et répond.
  await agir('go:mod'); await p.click('[data-a="toutes"]'); await p.click('[data-a="use:q08"]'); let t = Date.now(); await p.click('[data-a="dl:q08"]');
  await p.waitForSelector('[data-a="use:q08"][aria-pressed="true"]', { timeout: 600000 }); note(`IA installée en ${Math.round((Date.now() - t) / 1000)} s`);
  await agir('go:home'); await attends(800); await a.close(); [a, p] = await ouvre();
  note('IA et choix gardés après fermeture', /Qwen3\.5 0\.8B/.test(await texte(p)));
  t = Date.now(); await p.fill('#say', 'Pourquoi le ciel est bleu ? Réponds en une phrase.'); await p.click('[data-a="send"]');
  await p.waitForSelector('[data-a="copy:1"]', { timeout: 600000 });
  const r = await p.innerText('.ai'); note(`réponse en ${Math.round((Date.now() - t) / 1000)} s : ${r.slice(0, 200)}`, r.length > 20 && !await p.$('.ai.err'));
  await p.screenshot({ path: join(PHOTOS, process.platform + '-reponse.png') });
} else await p.screenshot({ path: join(PHOTOS, process.platform + '-page.png') });

// Retour d'une connexion par le système.
const lien = async u => { if (APP) spawn(APP, [...sans, u], { env, stdio: 'ignore' }); else await a.evaluate(({ app }, u) => { app.emit('second-instance', {}, ['x', u]); }, u); await attends(4000); };
await lien('thanksbob://retour#access_token=vole&refresh_token=vole'); note('lien non demandé ignoré', p.url() === 'bob://thanksbob/' && !await p.evaluate(() => localStorage['thanksbob-compte']));
await p.evaluate(() => { localStorage['thanksbob-retour'] = JSON.stringify({ id: 'notion', etat: 'apple.essai', profil: 1, le: Date.now() }); });
await lien('thanksbob://retour?error=access_denied&state=apple.essai'); await p.waitForSelector('#toast:not([hidden])', { timeout: 15000 }).catch(() => {});
note('retour de connexion reçu', /Notion n’a pas été relié/.test(await p.innerText('#toast')));
await a.close(); lgs.close();
process.exit(rates ? 1 : 0);
