// Le démarrage de Working Bob : il s'ouvre sur sa page, une seule fenêtre même relancé, son écran gardé à part dans la base,
// et rien dans les paramètres ne le change en autre chose. WORKINGBOB_APP : l'application installée. Sans elle, le dossier est essayé.
import { chromium } from 'playwright-core';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const W = process.env.WORKINGBOB_APP, dossier = !W && createRequire(import.meta.url)('electron');
const env = { ...process.env, WORKINGBOB_DONNEES: mkdtempSync(join(tmpdir(), 'bob-')) }, attends = ms => new Promise(r => setTimeout(r, ms));
let rate = 0; const note = (t, ok) => { if (!ok) rate++; console.log(`${process.env.GITHUB_ACTIONS ? `::${ok ? 'notice' : 'error'}::` : ''}${process.platform} : ${ok ? 'ok' : 'RATÉ'} ${t}`); };
const lancer = () => { const p = spawn(dossier || W, [...dossier ? [import.meta.dirname] : [], ...process.platform === 'linux' ? ['--no-sandbox'] : [], '--remote-debugging-port=9334'], { env, stdio: 'ignore' }); return new Promise(r => p.once('exit', r)); };
const relier = async () => { for (let i = 0; ; i++) { await attends(1000); try { return await chromium.connectOverCDP('http://127.0.0.1:9334'); } catch (e) { if (i > 40) throw e; } } };
const fenetres = async (b, n) => { for (let i = 0; i < 60 && b.contexts()[0].pages().length < n; i++) await attends(300); const l = b.contexts()[0].pages(); for (const p of l) await p.waitForSelector('[data-a]', { timeout: 60000 }); await attends(2500); return l; };
const etat = p => p.evaluate(() => [document.documentElement.classList.contains('terminal'), document.documentElement.classList.contains('wb'), document.title].join());
const WB = 'true,true,Working Bob', fermer = async b => (await b.newBrowserCDPSession()).send('Browser.close').catch(() => {});

let fini = lancer(), b = await relier(), [w] = await fenetres(b, 1);
note('Working Bob s’ouvre sur le code', await etat(w) === WB);
// Son écran est gardé à part (« vue-working ») : l'application installée à côté, qui ouvre la même base, garde le sien sous un autre nom.
const lire = p => p.evaluate(() => new Promise(ok => { const d = indexedDB.open('thanksbob', 1); d.onsuccess = () => { const q = d.result.transaction('etat').objectStore('etat'), c = q.getAllKeys(); c.onsuccess = () => { d.result.close(); ok(c.result.join()); }; }; }));
await w.evaluate(() => dispatchEvent(new Event('pagehide'))); await attends(1000);
note('données communes, et son écran gardé à part', await lire(w) === 'etat,vue-working');
const seconde = await Promise.race([lancer().then(() => 1), attends(20000)]); await attends(1000);
note('relancer Working Bob ne crée pas de deuxième fenêtre', seconde === 1 && b.contexts()[0].pages().length === 1);
// Rien ne le change en autre chose : ni interrupteur, ni thème, ni bouton.
await w.click('nav [data-a="go:par"]'); await attends(600);
note('aucun passage vers une autre application dans les paramètres', !!await w.$('.rwf') && !await w.$('[data-a="bascule"],[data-a^="theme:"],[data-a^="logo:"],[data-a^="wb:"]'));
await w.evaluate(() => { for (const a of ['theme:dark', 'logo:thanks', 'go:plus', 'go:who']) { const b = document.createElement('button'); b.dataset.a = a; document.body.append(b); b.click(); b.remove(); } }); await attends(600);
note('il reste ce qu’il est', await etat(w) === WB);
await fermer(b); await fini;
{ await attends(1500); fini = lancer(); b = await relier(); const [p] = await fenetres(b, 1); note('rouvert : Working Bob', await etat(p) === WB);
  // sans activité, Bob dégaine et combat : l'application lit le film (docs/img/combat.webm), et le moindre geste le ramène
  const scene = oui => p.waitForFunction(oui => (document.querySelector('canvas.combat')?.style.opacity === '1') === oui && (oui || !document.querySelector('canvas.combat')), oui, { timeout: 20000 }).then(() => 1, () => 0);
  await p.evaluate(async () => (await import('./js/bob.js')).dormirApres(500)); const lutte = await scene(true); await attends(1500);
  if (process.env.PHOTOS) await p.screenshot({ path: join(process.env.PHOTOS, 'combat-bureau.png') });
  await p.evaluate(async () => (await import('./js/bob.js')).dormirApres(60000)); await p.mouse.move(200, 200); await p.mouse.move(240, 230); note('sans activité, Bob combat ; un geste le ramène', !!lutte && !!await scene(false));
  await fermer(b); await fini; }
process.exit(rate ? 1 : 0);
