// Thanks Bob et Working Bob, deux applications installées côte à côte : chacune s'ouvre sur ce qu'elle est, les deux vivent en même temps
// et partagent leurs données. THANKSBOB_APP et WORKINGBOB_APP : les applications installées. Sans elles, le dossier est essayé.
import { chromium } from 'playwright-core';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { THANKSBOB_APP: T, WORKINGBOB_APP: W } = process.env, dossier = !T && createRequire(import.meta.url)('electron');
const env = { ...process.env, THANKSBOB_DONNEES: mkdtempSync(join(tmpdir(), 'bob-')) }, attends = ms => new Promise(r => setTimeout(r, ms));
let rate = 0; const note = (t, ok) => { if (!ok) rate++; console.log(`${process.env.GITHUB_ACTIONS ? `::${ok ? 'notice' : 'error'}::` : ''}${process.platform} : ${ok ? 'ok' : 'RATÉ'} ${t}`); };
const lancer = working => { const p = spawn(dossier || (working ? W : T), [...dossier ? [import.meta.dirname, ...working ? ['--working'] : []] : [], ...process.platform === 'linux' ? ['--no-sandbox'] : [], '--remote-debugging-port=9334'], { env, stdio: 'ignore' }); return new Promise(r => p.once('exit', r)); };
const relier = async () => { for (let i = 0; ; i++) { await attends(1000); try { return await chromium.connectOverCDP('http://127.0.0.1:9334'); } catch (e) { if (i > 40) throw e; } } };
const fenetres = async (b, n) => { for (let i = 0; i < 60 && b.contexts()[0].pages().length < n; i++) await attends(300); const l = b.contexts()[0].pages(); for (const p of l) await p.waitForSelector('[data-a]', { timeout: 60000 }); await attends(2500); return l; };
const etat = p => p.evaluate(() => [thanksbobBureau.working, document.documentElement.classList.contains('wb'), document.title].join());
const WB = 'true,true,Working Bob', TB = 'false,false,Thanks Bob', fermer = async b => (await b.newBrowserCDPSession()).send('Browser.close').catch(() => {});

let fini = lancer(true), b = await relier(), [w] = await fenetres(b, 1);
note('Working Bob s’ouvre sur le code', await etat(w) === WB);
const seconde = await Promise.race([lancer(false).then(() => 1), attends(20000)]); let l = await fenetres(b, 2);
note('Thanks Bob s’ouvre à côté, dans sa fenêtre', seconde === 1 && l.length === 2 && (await Promise.all(l.map(etat))).sort().join('|') === [TB, WB].sort().join('|'));
const t = l.find(p => p !== w);
// Un réglage commun passe d'une fenêtre à l'autre ; l'apparence, non.
await t.evaluate(() => { const d = indexedDB.open('thanksbob', 1); return new Promise(ok => { d.onsuccess = () => ok(); }); });
const lire = p => p.evaluate(() => new Promise(ok => { const d = indexedDB.open('thanksbob', 1); d.onsuccess = () => { const q = d.result.transaction('etat').objectStore('etat'), c = q.getAllKeys(); c.onsuccess = () => { d.result.close(); ok(c.result.join()); }; }; }));
await t.evaluate(() => dispatchEvent(new Event('pagehide'))); await w.evaluate(() => dispatchEvent(new Event('pagehide'))); await attends(1000);
note('données communes, un écran gardé pour chacune', await lire(t) === await lire(w) && await lire(w) === 'etat,vue,vue-working');
await lancer(true); await attends(1000); note('relancer Working Bob ne crée pas de troisième fenêtre', b.contexts()[0].pages().length === 2);
// Aucune ne se change en l'autre : ni interrupteur, ni thème, ni bouton.
const passage = p => p.evaluate(() => !!document.querySelector('[data-a="bascule"],[data-a="theme:terminal"],[data-a^="wb:"]'));
await w.click('nav [data-a="go:par"]'); await attends(600); const wp = await passage(w);
await t.evaluate(() => { for (const a of ['go:home', 'go:par', 'rg:apparence']) { const b = document.createElement('button'); b.dataset.a = a; document.body.append(b); b.click(); b.remove(); } }); await attends(600);
note('aucun passage de l’une à l’autre dans les paramètres', !wp && !!await w.$('.rwf') && !await passage(t) && !!await t.$('[data-a="theme:dark"]'));
await t.evaluate(() => { const b = document.createElement('button'); b.dataset.a = 'theme:terminal'; document.body.append(b); b.click(); b.remove(); }); await attends(600);
note('chaque application reste ce qu’elle est', await etat(w) === WB && await etat(t) === TB);
await fermer(b); await fini;
for (const [working, bon] of [[true, WB], [false, TB]]) { await attends(1500); fini = lancer(working); b = await relier(); const [p] = await fenetres(b, 1); note(`rouverte seule : ${working ? 'Working Bob' : 'Thanks Bob'}`, await etat(p) === bon);
  if (working) { // sans activité, Bob dégaine et combat : l'application lit le film (docs/img/combat.webm), et le moindre geste le ramène
    const scene = oui => p.waitForFunction(oui => (document.querySelector('canvas.combat')?.style.opacity === '1') === oui && (oui || !document.querySelector('canvas.combat')), oui, { timeout: 20000 }).then(() => 1, () => 0);
    await p.evaluate(async () => (await import('./js/bob.js')).dormirApres(500)); const lutte = await scene(true); await attends(1500);
    if (process.env.PHOTOS) await p.screenshot({ path: join(process.env.PHOTOS, 'combat-bureau.png') });
    await p.evaluate(async () => (await import('./js/bob.js')).dormirApres(60000)); await p.mouse.move(200, 200); await p.mouse.move(240, 230); note('sans activité, Bob combat ; un geste le ramène', !!lutte && !!await scene(false));
  }
  await fermer(b); await fini; }
process.exit(rate ? 1 : 0);
