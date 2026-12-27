// Essai de la vraie application. THANKSBOB_APP : l'exécutable installé, sinon le dossier. IA=1 : installe une IA (533 Mo) et lui parle.
import { _electron } from 'playwright-core';
import { createServer } from 'node:http';
import { mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const APP = process.env.THANKSBOB_APP, ICI = import.meta.dirname, PHOTOS = join(ICI, 'sortie', 'photos'), ci = !!process.env.GITHUB_ACTIONS;
mkdirSync(PHOTOS, { recursive: true });
let rates = 0;
const note = (t, c = true) => { if (!c) rates++; const m = `${process.platform} : ${c ? 'ok' : 'RATÉ'} ${t}`; console.log(ci ? `::${c ? 'notice' : 'error'}::${m}` : m); };
const attends = ms => new Promise(r => setTimeout(r, ms));
const donnees = mkdtempSync(join(tmpdir(), 'bob-'));
const ouvre = async () => {
  const a = await _electron.launch({ ...APP ? { executablePath: APP } : {}, args: [...APP ? [] : [ICI], ...process.platform === 'linux' ? ['--no-sandbox'] : []], env: { ...process.env, THANKSBOB_DONNEES: donnees }, timeout: 90000 });
  const p = await a.firstWindow(); p.on('pageerror', e => note('page : ' + e.message, false));
  await p.waitForSelector('[data-a]', { timeout: 60000 });
  return [a, p];
};
const texte = p => p.innerText('body');

let [a, p] = await ouvre();
note('version ' + await a.evaluate(({ app }) => app.getVersion() + ', Electron ' + process.versions.electron));
const e = await p.evaluate(async () => {
  const c = await caches.open('x').then(c => c.put('https://exemple.fr/a', new Response('b'))).then(() => 1, x => x.message);
  const d = await navigator.storage.getDirectory().then(() => 1, x => x.message), g = await navigator.gpu?.requestAdapter().catch(() => null);
  return { url: location.href, sur: isSecureContext, isole: crossOriginIsolated, caches: c, disque: d, node: typeof require, pont: Object.keys(window.thanksbobBureau || {}).join(), gpu: g ? g.info.vendor + ' ' + g.info.architecture + (g.info.isFallbackAdapter ? ' (secours)' : '') : 'aucune', place: Math.round((await navigator.storage.estimate()).quota / 1e9) };
});
note('page sûre, plusieurs cœurs, disque', e.sur && e.isole && e.caches === 1 && e.disque === 1);
note('page sans accès à la machine', e.node === 'undefined' && e.pont === 'maj');
note(`carte graphique : ${e.gpu} ; place : ${e.place} Go`);
note('fichiers hors du dossier refusés', await p.evaluate(async l => (await Promise.all(l.map(u => fetch(u).then(r => r.status)))).every(s => s >= 400), ['/..%2f..%2fpackage.json', '/..%5c..%5cpackage.json', '/%2e%2e/%2e%2e/etc/passwd', '/nexiste.pas', ...APP ? ['/site/index.html'] : []]));

// Les services voient l'adresse du site ; leur refus reste un refus.
const vus = [], srv = createServer((q, r) => { vus.push(q.headers.origin); const ouvert = q.url !== '/ferme'; r.writeHead(200, { ...ouvert ? { 'Access-Control-Allow-Origin': q.headers.origin || '', 'Access-Control-Allow-Headers': 'x-essai' } : { 'Access-Control-Allow-Origin': 'https://autre.fr' } }); r.end('oui'); }).listen(0, '127.0.0.1');
await new Promise(r => srv.once('listening', r));
const base = `http://127.0.0.1:${srv.address().port}`;
const cors = await p.evaluate(b => Promise.all(['/ouvert', '/ferme'].map(u => fetch(b + u, { headers: { 'x-essai': '1' } }).then(r => r.text(), () => 'refus'))), base);
note('serveur local joint, refus respecté : ' + cors.join(), cors[0] === 'oui' && cors[1] === 'refus' && vus.every(o => o === 'http://localhost'));
srv.close();

// Une page extérieure s'ouvre dans le navigateur, jamais dans l'application.
await a.evaluate(({ shell }) => { globalThis.dehors = []; shell.openExternal = async u => { globalThis.dehors.push(u); }; });
await p.evaluate(() => { location.assign('https://accounts.google.com/essai'); }); await attends(700);
await p.evaluate(() => { window.open('https://github.com/essai'); window.open('file:///etc/passwd'); }); await attends(700);
const d = await a.evaluate(() => globalThis.dehors);
note('liens ouverts dehors : ' + d.length, d.length === 2 && p.url() === 'bob://thanksbob/');

await a.close(); [a, p] = await ouvre(); // Playwright attend sinon la page qu'on vient de refuser

// Premier lancement, sans compte.
await p.screenshot({ path: join(PHOTOS, process.platform + '-accueil.png') });
await p.click('text=Commencer'); await p.click('text=Continuer sans compte'); await p.waitForSelector('[data-a="choix:q2"]');
if (process.env.IA) {
  if (!await p.$('[data-a="choix:q08"]')) await p.click('[data-a="tout"]');
  await p.click('[data-a="choix:q08"]'); let t = Date.now(); await p.click('[data-a="dl:q08"]');
  await p.waitForSelector('text=Votre IA est prête', { timeout: 600000 }); note(`IA installée en ${Math.round((Date.now() - t) / 1000)} s`);
  await p.click('[data-a="entrer"]'); await a.close(); [a, p] = await ouvre();
  note('IA et choix gardés après fermeture', /Qwen3\.5 0\.8B/.test(await texte(p)));
  t = Date.now(); await p.fill('#say', 'Pourquoi le ciel est bleu ? Réponds en une phrase.'); await p.click('[data-a="send"]');
  await p.waitForSelector('[data-a="copy:1"]', { timeout: 600000 });
  const r = await p.innerText('.ai'); note(`réponse en ${Math.round((Date.now() - t) / 1000)} s : ${r.slice(0, 200)}`, r.length > 20 && !await p.$('.ai.err'));
  await p.screenshot({ path: join(PHOTOS, process.platform + '-reponse.png') });
} else { await p.click('text=Plus tard'); await attends(500); note('accueil', /Que voulez-vous faire/.test(await texte(p))); await p.screenshot({ path: join(PHOTOS, process.platform + '-page.png') }); }

// Retour d'une connexion par le système.
const lien = async u => { await a.evaluate(({ app }, u) => { app.emit('second-instance', {}, ['x', u]); }, u); await attends(1500); };
await lien('thanksbob://retour#access_token=vole&refresh_token=vole'); note('lien non demandé ignoré', p.url() === 'bob://thanksbob/' && !await p.evaluate(() => localStorage['thanksbob-compte']));
await p.evaluate(() => { localStorage['thanksbob-retour'] = JSON.stringify({ id: 'notion', etat: 'apple.essai', profil: 1, le: Date.now() }); });
await lien('thanksbob://retour?error=access_denied&state=apple.essai'); await p.waitForSelector('#toast:not([hidden])', { timeout: 15000 }).catch(() => {});
note('retour de connexion reçu', /Notion n’a pas été relié/.test(await p.innerText('#toast')));
await a.close();
if (rates) process.exitCode = 1;
