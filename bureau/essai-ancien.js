// La reprise des données de l'ancien dossier (ancien.js), dans la vraie application : de vraies données écrites par l'application dans un faux « Thanks Bob »,
// puis un dossier neuf. La reprise se fait une fois, par copie ; l'ancien dossier reste tel quel, octet pour octet ; tenu par une autre application, il n'est pas copié.
import { _electron } from 'playwright-core';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ICI, attends, dossier, jusqua, note, ouvrir, ratees } from './banc.js';

const BASE = mkdtempSync(join(tmpdir(), 'bob-ancien-')), A = join(BASE, 'Thanks Bob'), N = join(BASE, 'Working Bob'), N2 = join(BASE, 'Working Bob 2');
const photo = d => readdirSync(d, { recursive: true, withFileTypes: true }).filter(x => !x.isDirectory()).map(x => { const f = join(x.parentPath, x.name); return f.slice(d.length) + ' ' + (x.isFile() ? createHash('sha256').update(readFileSync(f)).digest('hex') : 'lien'); }).sort().join('\n');
const temoin = d => { try { return JSON.parse(readFileSync(join(d, 'reprise.json'), 'utf8')); } catch { return null; } };
const lancer = (donnees, env = {}) => _electron.launch({ args: [ICI, ...process.platform === 'linux' ? ['--no-sandbox'] : []], env: { ...process.env, WORKINGBOB_LANGUE: 'fr', WORKINGBOB_DONNEES: donnees, ...env }, timeout: 60000 });
const page = async a => { const p = await a.firstWindow(); await p.waitForSelector('.wbd, #log', { timeout: 60000 }); await attends(1200); return p; };
/** Ce que la page a dans sa base : les discussions (titre, nombre de messages, dernier texte) et les réglages de Working Bob. */
const base = p => p.evaluate(() => new Promise(ok => { const d = indexedDB.open('thanksbob', 1); d.onsuccess = () => { const t = d.result.transaction(['etat', 'chats']), e = t.objectStore('etat').get('etat'), c = t.objectStore('chats').getAll(); t.oncomplete = () => { d.result.close(); ok(JSON.stringify({ chats: c.result.filter(x => x?.ms?.length).map(x => [x.t, x.ms.length, x.ms.at(-1).t]), at: e.result?.at || null, cle: !!localStorage.getItem('thanksbob-cles') })); }; }; }));
const fermer = async (a, p) => { if (p) { await p.evaluate(() => dispatchEvent(new Event('pagehide'))).catch(() => {}); await attends(1200); } await a.close().catch(() => {}); await attends(800); };
const dit = a => a.evaluate(() => globalThis.repriseDite?.message || '');

// ---------- 1. L'ancien dossier : une discussion, un réglage, une clé, un accord, écrits par l'application elle-même ----------
const D = dossier('ancien', { 'a.js': 'const a = 1;\n' });
let avant;
{ const x = await ouvrir(D, { donnees: A }); x.R.push(['Réponse d’avant le déménagement.']); await x.dire('Bonjour depuis l’ancien dossier'); await x.action('rgatb:sanscout');
  note('ancien dossier : une vraie discussion, écrite par l’application', /Réponse d’avant le déménagement/.test(await x.corps()));
  await x.p.evaluate(() => dispatchEvent(new Event('pagehide'))); await attends(1500); avant = await base(x.p); await x.a.close().catch(() => {}); await attends(1000); }
writeFileSync(join(A, 'accords.json'), JSON.stringify({ v: 2, le: '2026-12-01T10:00:00.000Z', terminal: true, micro: true, notifs: false }));
for (const n of ['Cache', 'journaux']) { mkdirSync(join(A, n), { recursive: true }); writeFileSync(join(A, n, 'pas-a-copier'), 'x'); }
const vu = JSON.parse(avant), image = photo(A);
note('ancien dossier : discussion, réglage et clé sont sur le disque', vu.chats.length === 1 && vu.chats[0][1] === 2 && vu.at?.sanscout === true && vu.cle && existsSync(join(A, 'IndexedDB')) && existsSync(join(A, 'Local Storage')));

// ---------- 2. Premier lancement sur un dossier neuf : tout est repris, rien n'est dit, l'ancien ne bouge pas ----------
{ const a = await lancer(N, { WORKINGBOB_ANCIEN: A }), p = await page(a);
  note('dossier neuf : l’application tourne sur le sien', await a.evaluate(({ app }) => app.getPath('userData')) === N);
  const t = temoin(N); note('reprise faite, avec son témoin : ' + JSON.stringify({ fichiers: t?.fichiers, lies: t?.lies, sans: t?.sans }), !!t?.fait && t.de === A && t.fichiers > 5 && !t.sans.length && !existsSync(join(N, 'reprise.encours')) && !existsSync(N + '.reprise'));
  note('reprise : la discussion, le réglage et la clé sont là', await base(p) === avant && /Bonjour depuis l’ancien dossier/.test(await p.innerText('nav.side')));
  await p.click('nav.side .thr [data-a^="open:"]'); await attends(600); note('reprise : la discussion s’ouvre, avec sa réponse', /Réponse d’avant le déménagement/.test(await p.innerText('#log')));
  note('reprise : ce qui avait été accepté', readFileSync(join(N, 'accords.json'), 'utf8') === readFileSync(join(A, 'accords.json'), 'utf8') && await a.evaluate(() => !globalThis.repriseDite));
  note('reprise : ni les caches, ni les journaux, ni les verrous ne sont copiés', !existsSync(join(N, 'Cache', 'pas-a-copier')) && !existsSync(join(N, 'journaux', 'pas-a-copier')) && !existsSync(join(A, 'SingletonLock')));
  await fermer(a, p);
  note('l’ancien dossier est intact, octet pour octet', photo(A) === image && !existsSync(join(A, 'reprise.json'))); }

// ---------- 3. Deuxième lancement : rien n'est recopié, ce qui a changé ici reste ----------
{ const t0 = readFileSync(join(N, 'reprise.json'), 'utf8'); writeFileSync(join(N, 'accords.json'), JSON.stringify({ v: 2, terminal: true, micro: true, notifs: true })); writeFileSync(join(N, 'marque.txt'), 'à moi');
  const a = await lancer(N, { WORKINGBOB_ANCIEN: A }), p = await page(a);
  note('deuxième lancement : pas de nouvelle copie', readFileSync(join(N, 'reprise.json'), 'utf8') === t0 && JSON.parse(readFileSync(join(N, 'accords.json'), 'utf8')).notifs === true && readFileSync(join(N, 'marque.txt'), 'utf8') === 'à moi' && !readdirSync(N).some(n => n.startsWith('avant-reprise-')) && await base(p) === avant);
  await fermer(a, p); note('deuxième lancement : l’ancien dossier n’a toujours pas bougé', photo(A) === image); }

// ---------- 4. L'ancien dossier est tenu par une autre application : rien n'est copié, la personne le sait ----------
{ const tient = await lancer(A), pt = await page(tient); await tient.evaluate(({ app }) => { globalThis.derange = 0; app.on('second-instance', () => { globalThis.derange++; }); });
  let a = await lancer(N2, { WORKINGBOB_ANCIEN: A, WORKINGBOB_ANCIEN_CHOIX: '1' }), p = await page(a);
  note('ancien dossier tenu : dit à la personne : ' + await dit(a), /Thanks Bob est ouvert/.test(await dit(a)) && /Continuer sans/.test(await a.evaluate(() => globalThis.repriseDite.buttons.join())));
  note('ancien dossier tenu : rien n’est copié, l’application s’ouvre sans', JSON.parse(await base(p)).chats.length === 0 && !!temoin(N2)?.attend && !temoin(N2)?.fait && !existsSync(join(N2, 'accords.json')));
  note('ancien dossier tenu : l’application qui le tient n’est pas dérangée', await tient.evaluate(() => globalThis.derange) === 0 && !!await pt.$('[data-a]'));
  await fermer(a, p);
  a = await lancer(N2, { WORKINGBOB_ANCIEN: A, WORKINGBOB_ANCIEN_CHOIX: '0' }); p = await page(a);
  note('toujours tenu au lancement suivant : rien n’est demandé, rien n’est copié', await dit(a) === '' && !!temoin(N2)?.attend && JSON.parse(await base(p)).chats.length === 0); await fermer(a, p);
  await fermer(tient, pt);
  // Libre : la reprise est proposée. « Plus tard » ne fait rien ; « Reprendre mes discussions » relance, puis ce qui a été fait ici depuis est mis de côté.
  a = await lancer(N2, { WORKINGBOB_ANCIEN: A, WORKINGBOB_ANCIEN_CHOIX: '1' }); p = await page(a);
  note('ancien dossier libre : la reprise est proposée : ' + await dit(a), /Reprendre vos discussions de Thanks Bob/.test(await dit(a)) && !!temoin(N2)?.attend); await fermer(a, p);
  const image2 = photo(A);
  a = await lancer(N2, { WORKINGBOB_ANCIEN: A, WORKINGBOB_ANCIEN_CHOIX: '0' }).catch(() => null); await jusqua(() => !!temoin(N2)?.demande, 80); if (a) await Promise.race([new Promise(r => a.on('close', r)), attends(15000)]); await a?.close().catch(() => {}); await attends(800);
  note('« Reprendre mes discussions » : noté, et l’application s’arrête pour repartir', !!temoin(N2)?.demande);
  a = await lancer(N2, { WORKINGBOB_ANCIEN: A }); p = await page(a); const t = temoin(N2);
  note('reprise demandée : faite, et ce qui était ici est mis de côté, pas effacé', !!t?.fait && !!t.cote && existsSync(join(t.cote, 'IndexedDB')) && JSON.parse(await base(p)).chats.length === 1 && /Bonjour depuis l’ancien dossier/.test(await p.innerText('nav.side')));
  await fermer(a, p); note('reprise demandée : l’ancien dossier n’a pas bougé pendant la copie', photo(A) === image2); }

// ---------- 5. Sans ancien dossier : rien à reprendre, rien n'est dit ----------
{ const N3 = join(BASE, 'Seul'), a = await lancer(N3, { WORKINGBOB_ANCIEN: join(BASE, 'absent') }), p = await page(a);
  note('sans ancien dossier : l’application s’ouvre, sans rien dire ni noter', await dit(a) === '' && !temoin(N3) && JSON.parse(await base(p)).chats.length === 0); await fermer(a, p); }
console.log(ratees() ? `${ratees()} ratés` : 'tout passe'); process.exit(ratees() ? 1 : 0);
