// Conditions d'utilisation et autorisations : première ouverture, refus, accord, terminal qui ne redemande plus.
import { mkdirSync, mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron } from 'playwright-core';
const ICI = import.meta.dirname, PHOTOS = join(ICI, 'sortie', 'photos'), D = mkdtempSync(join(tmpdir(), 'bob-')); mkdirSync(PHOTOS, { recursive: true });
let rates = 0; const note = (t, ok = true) => { if (!ok) rates++; console.log(process.platform, ':', ok ? 'ok' : 'RATÉ', t); }, attends = ms => new Promise(r => setTimeout(r, ms));
// Une fenêtre à peine ouverte n'est pas toujours dessinée : la photo se reprend, trois fois au plus.
const photo = async (w, nom) => { for (let i = 0; ; i++) try { return await w.screenshot({ path: join(PHOTOS, nom) }); } catch (e) { if (i === 2) throw e; await attends(1500); } };
const ouvre = async () => { const a = await _electron.launch({ args: [ICI, ...process.platform === 'linux' ? ['--no-sandbox'] : [], '--lang=fr', '--use-fake-device-for-media-stream', 'thanksbob://workingbob'], env: { ...process.env, LANGUAGE: 'fr', LANG: 'fr_FR.UTF-8', THANKSBOB_DONNEES: D, THANKSBOB_ACCORD: '1' }, timeout: 60000 }); return [a, await a.firstWindow()]; };
const garde = () => JSON.parse(readFileSync(join(D, 'accords.json'), 'utf8')), fin = a => new Promise(r => a.on('close', r));

let [a, p] = await ouvre(); await p.waitForSelector('#lu');
note('premier démarrage : les conditions d’abord, rien d’autre', a.windows().length === 1 && /accord/.test(p.url()) && await p.isDisabled('button[type=submit]'));
await photo(p, 'conditions.png');
{ const f = fin(a); await p.click('button[type=button]').catch(() => {}); await Promise.race([f, attends(10000).then(() => note('refuser ferme l’application', false))]); note('refus : rien de gardé', !existsSync(join(D, 'accords.json'))); }

[a, p] = await ouvre(); await p.waitForSelector('#lu'); await p.check('#lu'); await p.click('button[type=submit]'); await p.waitForSelector('.choix');
note('aucune autorisation cochée d’avance', await p.$$eval('.choix input', l => l.length === 3 && l.every(x => !x.checked))); note('rien de gardé avant la fin', !existsSync(join(D, 'accords.json')));
const suivante = a.waitForEvent('window'); await p.click('button[type=submit]'); p = await suivante; await p.waitForSelector('.wbd', { timeout: 30000 });
note('accepté : l’application s’ouvre, sans les autorisations refusées', garde().v === 2 && garde().terminal === false && garde().micro === false);
await a.evaluate(({ dialog }) => { globalThis.vus = []; dialog.showMessageBox = async (...x) => { globalThis.vus.push(x.at(-1).message); return { response: 0 }; }; });
const vus = () => a.evaluate(() => globalThis.vus.splice(0)), tty = () => p.evaluate(async () => { const r = await thanksbobBureau.atelier('tty', '', 80, 24); if (r.r) await thanksbobBureau.atelier('ttyfin', r.r.k); return !!r.r; });
note('terminal : demandé une fois', await tty() && (await vus()).length === 1); note('terminal : plus jamais ensuite', await tty() && await tty() && !(await vus()).length && garde().terminal === true);
note('notifications : demandées, puis gardées', await p.evaluate(() => Notification.permission) !== 'granted' && await p.evaluate(() => Notification.requestPermission()) === 'granted' && (await vus()).length === 1 && await p.evaluate(() => Notification.permission) === 'granted');
await p.evaluate(() => navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => {})); note('micro : demandé', (await vus()).length === 1);
note('la page ne peut pas répondre elle-même', await p.evaluate(() => typeof accord === 'undefined'));
await a.close();

[a, p] = await ouvre(); await p.waitForSelector('.wbd', { timeout: 30000 }); note('au démarrage suivant : l’application, sans rien demander');
await a.evaluate(({ dialog }) => { globalThis.vus = []; dialog.showMessageBox = async (...x) => { globalThis.vus.push(x.at(-1).message); return { response: 1 }; }; });
note('terminal : accord gardé après fermeture', await tty() && !(await vus()).length);
const reglages = a.waitForEvent('window'); await p.keyboard.press('Control+,'); await p.click('.rwn [data-a="rg:prive"]'); await p.click('[data-a="atautor"]'); const w = await reglages; await w.waitForSelector('#terminal');
note('paramètres : autorisations à changer', await w.isChecked('#terminal') && !await w.$('#lu')); await photo(w, 'autorisations.png');
await w.uncheck('#terminal'); await w.click('button[type=submit]').catch(() => {}); await attends(500); note('terminal retiré : la question revient', !await tty() && (await vus()).length === 1);
await a.close(); console.log(rates ? rates + ' ratés' : 'tout passe'); process.exit(rates ? 1 : 0);
