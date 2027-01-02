// Working Bob dans la vraie application : plusieurs dépôts dans une discussion, des discussions qui se parlent, toutes les IA d'un compte. Fausses IA, aucun envoi.
import { _electron } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { repondeur } from './banc.js';

const ICI = import.meta.dirname, PHOTOS = join(ICI, 'sortie', 'photos'), ci = !!process.env.GITHUB_ACTIONS, win = process.platform === 'win32'; mkdirSync(PHOTOS, { recursive: true });
let rates = 0; const note = (t, c = true) => { if (!c) rates++; const m = `${process.platform} : ${c ? 'ok' : 'RATÉ'} ${t}`; console.log(ci ? `::${c ? 'notice' : 'error'}::${m}` : m); };
const attends = ms => new Promise(r => setTimeout(r, ms)), jusqua = async f => { for (let i = 0; i < 60; i++) { if (await Promise.resolve().then(f).catch(() => 0)) return true; await attends(250); } return false; };
process.on('unhandledRejection', e => { note(String(e?.message || e).slice(0, 700), false); process.exit(1); });

const dossier = (nom, f) => { const d = join(mkdtempSync(join(tmpdir(), 'ens-')), nom); mkdirSync(d); for (const [p, h] of Object.entries(f)) writeFileSync(join(d, p), h); for (const a of [['init', '-q', '-b', 'main'], ['add', '-A'], ['-c', 'user.name=E', '-c', 'user.email=e@exemple.fr', 'commit', '-qm', 'Début']]) execFileSync('git', ['-C', d, ...a]); return d; };
const SITE = dossier('site', { 'accueil.js': 'export const port = 80;\n' }), API = dossier('api', { 'serveur.js': 'export const port = 3000;\n' });
const web = createServer((q, r) => { r.setHeader('Content-Type', 'text/html'); r.end('<title>Local</title><h1>Mon site</h1>'); }); await new Promise(r => web.listen(0, '127.0.0.1', r));
const a = await _electron.launch({ args: [ICI, ...process.platform === 'linux' ? ['--no-sandbox'] : []], env: { ...process.env, ...win ? {} : { HOME: mkdtempSync(join(tmpdir(), 'maison-')) }, WORKINGBOB_DONNEES: mkdtempSync(join(tmpdir(), 'donnees-')) } });
const p = await a.firstWindow(); p.on('pageerror', e => note('page : ' + e.message, false)); p.on('console', m => m.type() === 'error' && console.log('   ', m.text().slice(0, 300)));
await a.evaluate(({ BrowserWindow, dialog }, D) => { BrowserWindow.getAllWindows()[0].setContentSize(1600, 940); globalThis.choisi = D; globalThis.demandes = []; dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [globalThis.choisi] }); dialog.showMessageBox = async (...x) => { globalThis.demandes.push(x.at(-1).message); return { response: 0, checkboxChecked: false }; }; }, SITE); repondeur(a, p);
await p.waitForSelector('.wbd', { timeout: 30000 }); await p.evaluate(() => { localStorage['thanksbob-langue'] = 'fr'; location.reload(); }); await attends(1500); await p.waitForSelector('.wbd', { timeout: 15000 });
const action = async x => { await p.evaluate(x => { const b = document.createElement('button'); b.dataset.a = x; document.querySelector('#app').append(b); b.click(); b.remove(); }, x); await attends(350); };
await action('rgacces:demande');   // cet essai regarde la relecture ; le réglage de départ a le sien (essai-acces.js)

// Fausses IA : ce qu'elles répondent, dans l'ordre.
const vus = [], R = [], tetes = { 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' }; let n = 0;
await a.context().route(/api\.anthropic\.com/, async r => {
  const q = r.request(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...tetes, 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
  if (q.url().includes('/models')) return r.fulfill({ headers: tetes, json: { data: [{ type: 'model', id: 'claude-opus-5-6', display_name: 'Claude Opus 5.6', max_input_tokens: 1000000 }], has_more: false } });
  const suite = JSON.stringify(q.postDataJSON().messages).includes('Here is the end of a discussion between a person'); if (!suite) vus.push(q.postDataJSON()); const l = suite ? ['NONE'] : R.shift() || ['(rien de prévu)'], outils = l.some(x => typeof x !== 'string');
  const ev = [{ type: 'message_start', message: { id: 'm' + ++n, type: 'message', role: 'assistant', model: 'claude-opus-5-6', content: [], stop_reason: null, usage: { input_tokens: 900, output_tokens: 1 } } }, ...l.flatMap((x, i) => typeof x === 'string'
    ? [{ type: 'content_block_start', index: i, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: i, delta: { type: 'text_delta', text: x } }, { type: 'content_block_stop', index: i }]
    : [{ type: 'content_block_start', index: i, content_block: { type: 'tool_use', id: 'o' + n + i, name: x[0], input: {} } }, { type: 'content_block_delta', index: i, delta: { type: 'input_json_delta', partial_json: JSON.stringify(x[1]) } }, { type: 'content_block_stop', index: i }]), { type: 'message_delta', delta: { stop_reason: outils ? 'tool_use' : 'end_turn', stop_sequence: null }, usage: { output_tokens: 20 } }, { type: 'message_stop' }];
  await attends(120); return r.fulfill({ headers: { ...tetes, 'content-type': 'text/event-stream' }, body: ev.map(e => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('') });
});
await action('procle:anthropic'); await p.fill('#pk', 'sk-ant-essai-' + 'a'.repeat(30)); await p.waitForSelector('#dlg', { state: 'hidden', timeout: 15000 });
const calme = () => jusqua(() => p.evaluate(() => !document.querySelector('#vif'))), dire = async t => { await p.fill('#say', t); await p.click('[data-a="send"]'); await attends(700); await calme(); await attends(300); }, corps = () => p.innerText('body');
const recu = () => JSON.stringify(vus.at(-1).messages);   // tout ce que l'IA a sous les yeux

// ---------- Plusieurs dépôts dans une discussion ----------
await p.click('[data-a="atdossier"]'); await p.waitForSelector('.sousay [data-a="depotplus"]', { timeout: 15000 });
await a.evaluate((_, d) => { globalThis.choisi = d; }, API); await p.click('.sousay [data-a="depotplus"]'); await p.click('[data-a="depotdossier"]'); await jusqua(() => p.evaluate(() => /api/.test(document.querySelector('.sousay').innerText))); await attends(300);
await p.screenshot({ path: join(PHOTOS, 'ensemble-projets.png') }); note('dépôts : un second dépôt s’ajoute à la discussion', /api/.test(await p.innerText('.sousay')) && await p.$$eval('#dlg [aria-pressed="true"]', l => l.length) === 1); await p.click('#dlg .btn[data-a="shut"]');
R.push([['lister', { texte: '' }], ['lire', { chemin: '@api/serveur.js' }]], [['modifier', { chemin: '@api/serveur.js', avant: '3000', apres: '4000' }], ['modifier', { chemin: 'accueil.js', avant: '80', apres: '4000' }]], ['Les deux projets ont le même port.']);
await dire('Mets le même port dans les deux dépôts');
note('dépôts : l’IA voit les fichiers des deux', /accueil\.js\\n@api\/serveur\.js/.test(recu()) && /port = 3000/.test(recu())); note('dépôts : rien n’est écrit sans accord', /3000/.test(readFileSync(join(API, 'serveur.js'), 'utf8')) && /@api\/serveur\.js/.test(await corps()));
note('menu : un point pour les fichiers à relire, et rien d’autre ; la branche est en haut de la discussion', await p.$$eval('nav.side .thr .sig', l => l.map(x => x.dataset.k).join()) === 'oeil' && await p.$eval('.top .prh .sig', x => x.dataset.k) === 'branche'); await p.screenshot({ path: join(PHOTOS, 'ensemble-modifs.png') }); await p.click('[data-a="atecrit"]'); await jusqua(() => /4000/.test(readFileSync(join(API, 'serveur.js'), 'utf8')));
note('dépôts : un seul accord écrit dans les deux', /4000/.test(readFileSync(join(API, 'serveur.js'), 'utf8')) && /4000/.test(readFileSync(join(SITE, 'accueil.js'), 'utf8')));
await jusqua(() => p.isVisible('[data-a="atretour"]')); await p.click('[data-a="atretour"]'); await jusqua(() => /3000/.test(readFileSync(join(API, 'serveur.js'), 'utf8'))); note('dépôts : un retour en arrière remet les deux', /3000/.test(readFileSync(join(API, 'serveur.js'), 'utf8')) && /80/.test(readFileSync(join(SITE, 'accueil.js'), 'utf8')));

// ---------- Des discussions qui se parlent ----------
await action('go:home'); await action('atdossier'); await attends(900);   // une discussion dans l'autre projet
R.push([['discussions_lister', {}]], ['Je connais les autres discussions.']); await dire('Quel est le port de l’API ?');
const liste = recu(), num = /(\d+) \| Mets le même port[^|]*\| site \+ api/.exec(liste)?.[1]; note('discussions : l’IA voit celles des autres dépôts', !!num);
R.push([['discussion_ecrire', { numero: num, texte: 'Quel port utilises-tu dans accueil.js ?' }]], ['J’ai posé la question à l’autre discussion.'], ['Le port est 80.'], ['L’autre discussion répond : port 80.']);
await dire('Demande à la discussion du site son port'); note('discussions : la réponse revient toute seule', await jusqua(async () => /port 80/.test(await p.innerText('#log')) && !await p.$('#vif')));
await p.screenshot({ path: join(PHOTOS, 'ensemble-fils.png') }); note('discussions : d’où vient le message est dit à la personne et à l’IA', /Réponse de « Mets le même port/.test(await corps()) && /Another AI wrote it, not the person/.test(recu()));
await attends(1200); note('discussions : elles s’arrêtent d’elles-mêmes', !R.length && !await p.$('#vif'));
await p.click('.defil button'); await attends(400); note('discussions : un clic ouvre l’autre', /Message de « Quel est le port/.test(await corps()));
await p.fill('#say', 'Compare avec @quel'); await p.waitForSelector('#atprop [role=option]', { timeout: 5000 }).catch(() => {}); note('discussions : @ en propose une', /Quel est le port/.test(await p.innerText('#atprop').catch(() => ''))); await p.press('#say', 'Enter');
R.push(['Comparé.']); await p.click('[data-a="send"]'); await attends(700); await calme(); note('discussions : celle qui est citée est lue', /Other discussion[\s\S]*port de l’API/.test(recu()));

// ---------- L'application se voit pendant qu'elle se construit ----------
const guest = () => a.evaluate(async ({ webContents }) => { const w = webContents.getAllWebContents().find(x => x.getType() === 'webview'); return w ? w.getURL() + '\n' + await w.executeJavaScript('document.body.innerText') : ''; });
await action('atacces'); await p.click('[data-a="ataccesok:auto"]'); await attends(300);
R.push([['ecrire', { chemin: 'index.html', contenu: '<!doctype html><title>B</title><h1>Boutique en travaux</h1>' }]], ['La page est là.']); await dire('Fais la page d’accueil');
note('en direct : la page créée s’ouvre à côté', await jusqua(async () => /Boutique en travaux/.test(await guest())));
R.push([['modifier', { chemin: 'index.html', avant: 'en travaux', apres: 'ouverte' }]], ['C’est ouvert.']); await dire('Ouvre la boutique'); note('en direct : elle se recharge à chaque modification', await jusqua(async () => /Boutique ouverte/.test(await guest()))); await p.screenshot({ path: join(PHOTOS, 'ensemble-direct.png') });

// ---------- Le plan d'abord : rien ne change tant que la personne n'a pas dit oui ; les règles du projet sont suivies ----------
{ writeFileSync(join(SITE, 'AGENTS.md'), 'Toujours écrire les prix en euros.'); await action('plan'); await attends(200); note('plan : le bouton est allumé', await p.getAttribute('.sousay [data-a="plan"]', 'aria-pressed') === 'true');
  R.push([['modifier', { chemin: 'index.html', avant: 'ouverte', apres: 'fermée' }]], ['Plan : 1. changer le titre.']); await dire('Ferme la boutique');
  note('plan : l’IA est prévenue, et une modification est refusée', /Plan mode, chosen by the person/.test(JSON.stringify(vus.at(-1))) && /Arguments invalides|nothing can be changed/.test(recu()) && !/fermée/.test(readFileSync(join(SITE, 'index.html'), 'utf8'))); note('règles du projet : AGENTS.md part avec la demande', /prix en euros/.test(JSON.stringify(vus.at(-1)))); await p.screenshot({ path: join(PHOTOS, 'ensemble-plan.png') });
  note('logos : le plan attend', await p.isVisible('nav.side .thr [aria-current] .sig[data-k="plan"]'));
  R.push([['modifier', { chemin: 'index.html', avant: 'ouverte', apres: 'fermée' }]], ['C’est fait.']); await p.click('[data-a="planok"]'); await calme(); await attends(500); note('plan : « Réaliser ce plan » rend la main à l’IA', /fermée/.test(await corps()) || /fermée/.test(readFileSync(join(SITE, 'index.html'), 'utf8'))); note('plan : le bouton s’est éteint', await p.getAttribute('.sousay [data-a="plan"]', 'aria-pressed') === 'false'); }

// ---------- L'IA sur un vrai site : l'accord de la personne d'abord ----------
await a.evaluate(({ session }) => { globalThis.clics = 0; session.fromPartition('persist:navigateur').protocol.handle('https', q => { if (q.url.includes('/envoi')) globalThis.clics++; return new Response(q.url.includes('/envoi') ? '<h1>Message parti</h1>' : '<h1>Mon compte</h1><button onclick="document.querySelector(`h1`).textContent=`Menu ouvert`">Menu</button><form method="post" action="/envoi"><input name="m"><input type="password" value="tres-secret"><button>Envoyer</button></form>', { headers: { 'content-type': 'text/html; charset=utf-8' } }); }); });
const lance = async t => { await p.fill('#say', t); await p.click('[data-a="send"]'); };
R.push([['page_ouvrir', { adresse: 'https://exemple.fr/' }]], ['Refusé.']); await action('atneuf'); await attends(300);
await p.keyboard.press((process.platform === 'darwin' ? 'Meta' : 'Control') + '+,'); await p.waitForSelector('.rwf'); await p.click('.rwn [data-a="rg:navigateur"]'); await p.click('.rwf [data-a="rgatb:navia"]'); await attends(200); await p.click('.rwf [data-a="rgatb:navsites"]'); await attends(200); await p.screenshot({ path: join(PHOTOS, 'ensemble-reglage-nav.png') }); await p.keyboard.press('Escape'); await attends(300);
await lance('Regarde mon compte'); note('vrai site : l’accord est demandé', await jusqua(() => p.isVisible('#dlg [data-a="siteia:1"]')) && /exemple\.fr/.test(await p.innerText('#dlg'))); note('logos : la clé dit qu’un accord est attendu', await p.isVisible('nav.side .thr .sig[data-k="cle"]')); await p.screenshot({ path: join(PHOTOS, 'ensemble-site.png') }); await p.keyboard.press('Escape'); await calme(); await attends(400); note('vrai site : fermer, c’est refuser', /refused this website/.test(recu()));
await a.evaluate(() => 0); await action('go:home'); await p.evaluate(() => 0); await action('atdossier'); await attends(700);
R.push([['page_ouvrir', { adresse: 'https://boutique.exemple.org/' }]], [['page_cliquer', { numero: '0' }], ['page_ecrire', { numero: '2', texte: 'x' }]], [['page_cliquer', { numero: '3' }]], ['Fini.']);
await lance('Va sur la boutique'); await jusqua(() => p.isVisible('#dlg [data-a="siteia:2"]')); await p.click('#dlg [data-a="siteia:2"]');
note('vrai site : envoyer redemande l’accord', await jusqua(async () => /Envoyer/.test(await p.innerText('#dlg h1')))); await p.click('#dlg [data-a="siteia:0"]'); await calme(); await attends(400);
note('vrai site : lu et utilisé, jamais le mot de passe, rien d’envoyé', /Menu ouvert/.test(recu()) && /must fill this field/.test(recu()) && !/tres-secret/.test(recu()) && /refused this click/.test(recu()) && await a.evaluate(() => globalThis.clics) === 0);

// ---------- Les logos à côté des noms ----------
{ R.push(['Quelle couleur voulez-vous **pour le menu ?**']); await dire('Change la couleur du menu'); note('logos : l’IA a posé une question', await p.isVisible('nav.side .thr [aria-current] .sig[data-k="quest"]'));
  R.push(['C’est fait.']); await lance('Bleu'); await attends(60); const cours = await p.$('nav.side .thr .sig[data-k="run"]'); await action('go:home'); await calme(); note('logos : en cours, puis c’est bon tant qu’elle n’est pas ouverte', !!cours && await jusqua(() => p.isVisible('nav.side .thr .sig[data-k="ok"]'))); await p.screenshot({ path: join(PHOTOS, 'ensemble-logos.png') });
  await p.locator('nav.side .thr button:has([data-k="ok"])').first().click(); await attends(400); note('logos : ouverte, la coche s’en va', !await p.$('nav.side .thr .sig[data-k="ok"]'));
  await action('signes'); note('logos : leur sens est expliqué', /Attend votre réponse[\s\S]*Prête à fusionner/.test(await p.innerText('#dlg')) && await p.$$eval('#dlg .sg', l => l.length) === 21); await p.screenshot({ path: join(PHOTOS, 'ensemble-logos-aide.png') }); await p.click('#dlg [data-a="shut"]'); await attends(300);
  const g = (...x) => execFileSync('git', ['-C', SITE, ...x]); g('remote', 'add', 'origin', 'https://x:cle-secrete@github.com/lea/site.git');
  const t = await p.evaluate(async () => { const f = (...x) => thanksbobBureau.atelier(...x).then(r => r?.r ?? r), l = []; for (const x of await f('recents')) l.push(await f('git', x.id).catch(() => 0)); return JSON.stringify(l); }).catch(e => String(e)); note('logos : le dépôt GitHub du dossier est reconnu, sans la clé de son adresse', /"origine":"lea\/site"/.test(t) && !/cle-secrete/.test(t)); if (!/lea/.test(t)) console.log(t.slice(0, 300)); }

// ---------- Toutes les IA du compte Claude, réflexion et Ultracode, avec un faux Claude Code ----------
const FC = join(mkdtempSync(join(tmpdir(), 'cli-')), 'faux.cjs');
writeFileSync(FC, `const a = process.argv.slice(2), fs = require('fs'), mcp = require(${JSON.stringify(join(ICI, '..', 'tests', 'faux-mcp.cjs'))}); if (a.includes('--version')) { console.log('9.9.9 (Faux)'); process.exit(0); } if (a[0] === 'auth') { console.log('{"loggedIn":true}'); process.exit(0); }
let lu = '', fait = false; process.stdin.on('end', () => process.exit(0)).on('data', async x => { lu += x; if (fait || !lu.includes('\\n')) return; fait = true; const t = JSON.parse(lu.split('\\n')[0]).message.content; const i = a.indexOf('--settings'), o = x => console.log(JSON.stringify(x)); fs.appendFileSync(__filename + '.vu', JSON.stringify({ a, t, r: i < 0 ? '' : fs.readFileSync(a[i + 1], 'utf8') }) + '\\n');
  o({ type: 'system', subtype: 'init', session_id: 's-1' }); let d = 'Réponse du faux outil';
  if (/lis l’autre/.test(t)) { const c = JSON.parse(fs.readFileSync(a[a.indexOf('--mcp-config') + 1], 'utf8')).mcpServers.bob, pont = { url: c.url, jeton: c.headers.Authorization.slice(7) }, l = (await mcp(pont, 'discussions_lister', {})).s, n = /(\\d+) \\| Mets le même/.exec(l); d = n ? 'J’ai lu : ' + (/port 80|même port/.exec((await mcp(pont, 'discussion_lire', { numero: n[1] })).s) || ['rien'])[0] : 'Pas trouvée : ' + l; }
  o({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: d } } }); o({ type: 'result', is_error: false, result: 'x', session_id: 's-1', usage: { input_tokens: 1, output_tokens: 1 } }); });`);
await p.keyboard.press((process.platform === 'darwin' ? 'Meta' : 'Control') + '+,'); await p.waitForSelector('.rwf'); await p.click('.rwn [data-a="rg:code"]'); await p.fill('[data-at="clicmdclaude"]', `"${process.execPath}" "${FC}"`); await p.press('[data-at="clicmdclaude"]', 'Tab'); await attends(300);
await p.click('.rwf .sc [data-a="cliactive:claude"]'); await jusqua(() => p.evaluate(() => /Version 9\.9\.9/.test(document.querySelector('.rwf')?.innerText))); await p.keyboard.press('Escape'); await attends(300);
await action('go:home'); await action('atdossier'); await attends(900); await p.click('.sousay [data-a="depotplus"]'); await p.locator('#dlg [data-a^="depotbas:"]', { hasText: 'site' }).first().click(); await p.click('#dlg .btn[data-a="shut"]');
await p.click('.say [data-a="ia"]'); await p.waitForSelector('.cim'); await p.fill('#ciq', 'claude'); await attends(200);
{ const t = await p.innerText('.cim'); note('IA : tous les modèles du compte Claude sont proposés', /Opus 5\.6/.test(t) && /Sonnet 5\.6/.test(t) && /Haiku 5\.5/.test(t)); }
await p.click('.cim [data-a="ciok:cli-claude~claude-opus-5-6"]'); await attends(300); if (!await p.$('dialog.cia[open]')) await p.click('.say [data-a="ia"]'); await attends(300); await p.click('[data-a="ciultra"]'); await attends(200); await p.screenshot({ path: join(PHOTOS, 'ensemble-ultracode.png') }); await p.keyboard.press('Escape'); await attends(300);
await dire('Va lire et lis l’autre discussion'); const lus = existsSync(FC + '.vu') ? readFileSync(FC + '.vu', 'utf8').trim().split('\n').map(l => JSON.parse(l)) : [], un = lus[0] || { a: [], t: '' };
note('Claude Code : le modèle, l’Ultracode et l’autre dépôt lui sont donnés', un.a.join(' ').includes('--model claude-opus-5-6') && /"ultracode":true/.test(un.r) && un.a[un.a.indexOf('--add-dir') + 1]?.endsWith('site') && /Other repository folders/.test(un.t));
note('Claude Code : il lit une autre discussion, d’un seul trait', lus.length === 1 && /J’ai lu : (port 80|même port)/.test(await corps()));
await a.close(); web.close(); console.log(rates ? rates + ' ratés' : 'tout passe'); process.exit(rates ? 1 : 0);
