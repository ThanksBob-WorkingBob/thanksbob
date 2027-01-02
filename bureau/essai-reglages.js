// Les réglages de Working Bob, dans la vraie application : chaque page s'ouvre, et les nouvelles fonctions font ce qu'elles disent.
// node essai-reglages.js. PHOTOS=dossier : garde une image de chaque page.
import { _electron } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { repondeur } from './banc.js';

const PHOTOS = process.env.PHOTOS || mkdtempSync(join(tmpdir(), 'photos-')), win = process.platform === 'win32'; mkdirSync(PHOTOS, { recursive: true });
let rate = 0; const note = (t, ok = true) => { if (!ok) rate++; console.log(`${process.env.GITHUB_ACTIONS ? `::${ok ? 'notice' : 'error'}::` : ''}${process.platform} : ${ok ? 'ok' : 'RATÉ'} ${t}`); }, attends = ms => new Promise(r => setTimeout(r, ms));
const D = mkdtempSync(join(tmpdir(), 'projet-')), M = mkdtempSync(join(tmpdir(), 'maison-')), git = (...a) => execFileSync('git', ['-C', D, ...a], { encoding: 'utf8' });
mkdirSync(join(D, 'src')); writeFileSync(join(D, 'README.md'), '# Boutique\n'); writeFileSync(join(D, 'src', 'prix.js'), 'export const prix = 1;\n');
git('init', '-q', '-b', 'main'); git('config', 'user.name', 'Essai'); git('config', 'user.email', 'essai@exemple.fr'); git('add', '-A'); git('commit', '-qm', 'Début');
// Sans ces dossiers, Windows ne donne pas à Electron la place de ses données.
if (win) for (const d of ['Roaming', 'Local']) mkdirSync(join(M, 'AppData', d), { recursive: true });
// Ce que Claude Code et Codex ont déjà sur cet ordinateur.
mkdirSync(join(M, '.claude', 'projects', 'x'), { recursive: true }); mkdirSync(join(M, '.codex'));
writeFileSync(join(M, '.claude.json'), JSON.stringify({ mcpServers: { notes: { command: 'node', args: ['notes.js'], env: { CLE: 'x' } } } }));
writeFileSync(join(M, '.claude', 'projects', 'x', 's1.jsonl'), [{ type: 'user', cwd: D, timestamp: '2026-12-20T10:00:00Z', message: { role: 'user', content: 'Change le prix du panier' } }, { type: 'assistant', cwd: D, timestamp: '2026-12-20T10:01:00Z', message: { role: 'assistant', content: [{ type: 'text', text: 'Le prix est changé.' }] } }].map(x => JSON.stringify(x)).join('\n') + '\n');

const a = await _electron.launch({ args: [import.meta.dirname, ...process.platform === 'linux' ? ['--no-sandbox'] : []], env: { ...process.env, ANDROID_HOME: '', ANDROID_SDK_ROOT: '', HOME: M, USERPROFILE: M, WORKINGBOB_DONNEES: mkdtempSync(join(tmpdir(), 'bob-')) } });
const p = await a.firstWindow(); p.on('pageerror', e => note('page : ' + e.message, false)); p.on('console', m => m.type() === 'error' && console.log('   ', m.text().slice(0, 300)));
await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1600, 940));
await a.evaluate(({ dialog, shell }, D) => { globalThis.demandes = []; dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [D] }); dialog.showMessageBox = async (...x) => { const o = x.at(-1); globalThis.demandes.push(o.message); return { response: 0, checkboxChecked: false }; }; shell.openExternal = async () => {}; shell.openPath = async () => ''; }, D); repondeur(a, p);
await p.waitForSelector('.wbd', { timeout: 30000 }); await p.evaluate(() => { localStorage['thanksbob-langue'] = 'fr'; location.reload(); }); await attends(1500); await p.waitForSelector('.wbd', { timeout: 15000 });
await p.click('.wbd [data-a="atdossier"]'); await p.waitForSelector('#ated .cm-content', { timeout: 20000 }); await attends(600);
const id = await p.evaluate(async () => (await thanksbobBureau.atelier('recents')).r[0].id);
const va = async (a, ms = 250) => { await p.evaluate(a => { const b = document.createElement('button'); b.dataset.a = a; document.querySelector('#app').append(b); b.click(); b.remove(); }, a); await attends(ms); };
const texte = () => p.innerText('.rwf, main'), dlg = () => p.innerText('#dlg');

// ---------- Chaque page ----------
await va('go:par', 500); const rub = await p.$$eval('.rwn [data-a^="rg:"]', l => l.map(x => x.dataset.a.slice(3)));
note('rubriques : ' + rub.length, rub.length > 20 && rub.includes('copies'));
for (const k of [...rub, 'mcp', 'projets', 'diag', 'flux', 'licences']) { await va('rg:' + k, 700); const t = await p.innerText('main'); note('page ' + k, t.length > 40 && !/undefined|\[object|NaN/.test(t)); { const trou = await p.$$eval('main .cartes', l => l.filter(g => { const n = [...g.querySelectorAll('.dess')].filter(d => d.querySelector('svg')).length; return n && n < g.querySelectorAll('.dess').length; }).map(g => g.getAttribute('aria-label'))); note('page ' + k + ' : chaque choix a son dessin', !trou.length); if (trou.length) console.log('    sans dessin :', trou.join(', ')); } await p.screenshot({ path: join(PHOTOS, 'r-' + k + '.png') }); }

// ---------- La liste des rubriques reste en place : celle qu'on touche ne saute pas en bas ----------
await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1200, 640)); await attends(400);
{ const lieu = k => p.$eval(`.rwn [data-a="rg:${k}"]`, e => Math.round(e.getBoundingClientRect().top)), bouge = [];
  for (const k of ['archives', 'versions', 'partage', 'nuit', 'voix']) { await p.$eval(`.rwn [data-a="rg:${k}"]`, e => e.scrollIntoView({ block: 'center' })); await p.$eval('.rwf .sc', e => { e.scrollTop = 9999; }); const y = await lieu(k); await p.click(`.rwn [data-a="rg:${k}"]`); await attends(300); const z = await lieu(k), h = await p.$eval('.rwf .sc', e => e.scrollTop); if (Math.abs(z - y) > 3 || h) bouge.push(`${k} ${y} → ${z}, page à ${h}`); }
  note('toucher une rubrique ne fait bouger ni la liste ni la page ' + bouge.join(' ; '), !bouge.length); }
await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1600, 940)); await attends(300);

// ---------- Une fausse IA ----------
const vus = [], REP = [], tetes = { 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' }; let tour = 0, lent = 0;
await a.context().route(/api\.anthropic\.com/, async r => {
  const q = r.request(), u = q.url(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...tetes, 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
  if (u.includes('/models')) return r.fulfill({ headers: tetes, json: { data: [['claude-opus-5-6', 'Claude Opus 5.6'], ['claude-haiku-5-5', 'Claude Haiku 5.5']].map(([id, display_name]) => ({ type: 'model', id, display_name, max_input_tokens: 1000000 })), has_more: false } });
  const b = q.postDataJSON(), suite = JSON.stringify(b.messages).includes('Here is the end of a discussion between a person'); if (!suite) vus.push(b); await attends(120 + lent); const x = suite ? 'NONE' : REP.shift() || 'Fait.'; if (x.limite) return r.fulfill({ status: 429, headers: { ...tetes, 'access-control-expose-headers': 'retry-after', 'retry-after': x.limite }, json: { type: 'error', error: { type: 'rate_limit_error', message: 'limite' } } }); const blocs = typeof x === 'string' ? [{ type: 'text', text: x }] : x, l = [{ type: 'message_start', message: { id: 'm' + ++tour, type: 'message', role: 'assistant', model: b.model, content: [], stop_reason: null, usage: { input_tokens: 1200, output_tokens: 1 } } },
    ...blocs.flatMap((y, n) => y.text ? [{ type: 'content_block_start', index: n, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: n, delta: { type: 'text_delta', text: y.text } }, { type: 'content_block_stop', index: n }] : [{ type: 'content_block_start', index: n, content_block: { type: 'tool_use', id: 't' + tour + n, name: y.nom, input: {} } }, { type: 'content_block_delta', index: n, delta: { type: 'input_json_delta', partial_json: JSON.stringify(y.q) } }, { type: 'content_block_stop', index: n }]),
    { type: 'message_delta', delta: { stop_reason: blocs.some(y => y.nom) ? 'tool_use' : 'end_turn', stop_sequence: null }, usage: { output_tokens: 20 } }, { type: 'message_stop' }];
  return r.fulfill({ headers: { ...tetes, 'content-type': 'text/event-stream' }, body: l.map(e => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('') });
});
const regle = async (k, v) => { await va('rg:general'); await va(v === undefined ? 'rgatb:' + k : `rgat:${k}:${v}`); await va('rgferme', 400); };
/** Un champ d'une page des réglages, écrit comme à la main. */
const champ = async (page, k, v) => { await va('rg:' + page); await p.$eval(`[data-at="${k}"]`, (e, v) => { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, v); await attends(200); await va('rgferme', 400); };
const fini = n => p.waitForFunction(n => document.querySelectorAll('.tools').length > n && !document.querySelector('#vif'), n, { timeout: 30000 }).then(() => attends(400));
const dire = async t => { const n = (await p.$$('.tools')).length; await p.fill('#say', t); await p.click('[data-a="send"]'); await fini(n); };
const dernier = () => p.$$eval('.ai', l => l.at(-1).innerHTML), neuf = () => va(`atprojet:${id}:boutique`, 700), syst = b => JSON.stringify(b.system);
await va('rgferme'); await va('procle:anthropic'); await p.fill('#pk', 'sk-ant-essai-' + 'a'.repeat(30)); await p.waitForSelector('#dlg', { state: 'hidden', timeout: 15000 });

// ---------- Formules, étapes ratées, fichiers cités, titre, réflexion ----------
await regle('titres'); await regle('etapes', 'rate'); await regle('effortvue', 'barres'); await neuf();
REP.push([{ nom: 'lire', q: { chemin: 'src/prix.js' } }, { nom: 'lire', q: { chemin: 'absent.js' } }], 'Voici $x^2 + 1 = \\frac{1}{2}$, dans `src/prix.js`.', '« Prix du panier »');
await dire('Explique le prix'); await attends(900); const h1 = await dernier();
note('formule dessinée', /<msup>/.test(h1) && /<mfrac>/.test(h1)); note('étapes : seulement celle qui a raté', await p.$$eval('.ai .etp li, .etps li', l => l.length) === 1 && /absent\.js/.test(await p.innerHTML('.etps')));
note('titre écrit par l’IA', /Prix du panier/.test(await p.innerText('.thr'))); note('réflexion en barres sous la saisie', await p.$$eval('.sousay .eff u', l => l.length) > 2);
await p.click('.ai code[data-a^="atcite"]'); await attends(600); note('fichier cité : ouvert dans le panneau', /export const prix/.test(await p.innerText('#ated')));
await regle('sansmaths'); await va('open:' + await p.evaluate(() => document.querySelector('.thr [data-a^="open"]').dataset.a.slice(5)), 400); note('formules coupées : le texte reste', !/<math/.test(await dernier()) && /\$x\^2/.test(await dernier()));

// ---------- Mise en forme pendant l'écriture ----------
await regle('riche'); await neuf(); await p.fill('#say', 'Du **gras** et `code`\n- un'); await attends(200);
const r0 = await p.evaluate(() => { const r = document.querySelector('#riche'), z = document.querySelector('#say'), a = r.getBoundingClientRect(), b = z.getBoundingClientRect(); return { t: r.textContent === z.value + '\n', p: Math.abs(a.left - b.left) < 2 && Math.abs(a.top - b.top) < 2, h: r.scrollHeight - z.scrollHeight, b: !!r.querySelector('b') }; });
note('mise en forme : même texte, même place ' + JSON.stringify(r0), r0.t && r0.p && r0.b && Math.abs(r0.h) < 3); await p.screenshot({ path: join(PHOTOS, 'riche.png') }); await p.fill('#say', '');

// ---------- Réglages d'un projet ----------
await va('projregle:' + id); await p.fill('#prn', 'La boutique'); await p.fill('#prc', 'Réponds avec le mot TOURNESOL.'); await p.selectOption('#pri', { label: 'Claude Haiku 5.5' }).catch(async () => { await p.$eval('#pri', e => { e.value = [...e.options].find(x => /Haiku/.test(x.text)).value; }); });
await va('projico:globe'); await p.screenshot({ path: join(PHOTOS, 'projet.png') }); await va('projok:' + id, 500); await va('go:home', 400); await neuf(); REP.push('Oui.', 'Titre'); await dire('Bonjour'); const bp = vus.findLast(x => /TOURNESOL/.test(syst(x)));
note('projet : ses consignes et son IA', !!bp && /haiku/.test(bp.model)); note('projet : son nom dans le menu', /La boutique/.test(await p.innerText('.thr')));

// ---------- Copie neuve pour chaque discussion ----------
await regle('lieudef', 'copie'); await neuf(); const co0 = git('worktree', 'list').trim().split('\n').length; REP.push('Prêt.', 'Titre'); await dire('Range le code'); await attends(500);
note('discussion dans une copie neuve', git('worktree', 'list').trim().split('\n').length === co0 + 1 && /bob\/range-le-code/.test(git('branch', '-a'))); await regle('lieudef', '');

// ---------- Suite d'étapes ----------
await va('rg:flux', 500); await va('fluxdossier', 500); await va('fluxrelit', 900); note('suites : l’exemple est là', /fluxva/.test(await p.innerHTML('main')));
await va('fluxva:0', 500); for (const i of await p.$$('#dlg input[type=text], #dlg textarea')) await i.fill('le panier'); const v0 = vus.length; const go = await p.$eval('#dlg [data-a^="fluxgo"]', b => b.dataset.a).catch(() => ''); if (go) await va(go, 500); await attends(5000);
note('suite : chaque étape part après la précédente ' + (vus.length - v0), vus.length - v0 >= 2); await p.screenshot({ path: join(PHOTOS, 'suite.png') });

// ---------- Reprendre de Claude Code ----------
await va('rg:mcp', 400); await va('mcpcherche', 900); note('MCP de Claude Code trouvé', /notes/.test(await p.innerText('main')));
await va('rg:projets', 400); await va('repcherche', 900); note('projets de Claude Code trouvés', /repliste/.test(await p.innerHTML('main')));
{ const x = await p.$eval('main [data-a^="repliste"]', b => b.dataset.a).catch(() => ''); if (x) { await va(x, 900); const y = await p.$eval('#dlg [data-a^="repprend"]', b => b.dataset.a).catch(() => ''); if (y) await va(y, 1200); } note('discussion reprise', /Change le prix du panier/.test(await p.innerText('main'))); }

// ---------- Partage en direct ----------
await va('rg:partage', 700); await va('porneuf', 400); { const x = await p.$eval('#dlg [data-a^="porneuf:"]', b => b.dataset.a).catch(() => ''); if (x) { await va(x, 600); const y = await p.$eval('#dlg [data-a^="porneuf:"]', b => b.dataset.a).catch(() => ''); if (y) await va(y, 900); } }
const por = (await p.evaluate(() => thanksbobBureau.atelier('portail'))).r; note('partage : le lien existe', por.liens.length === 1); if (por.liens[0]) { const u = por.adresses.at(-1) + por.liens[0].p, t = await (await fetch(u)).text(); note('partage : la page répond, sans rien montrer avant l’accord', t.length > 200 && !/TOURNESOL|panier/.test(t)); }

// ---------- L'IA dans le navigateur ----------
const site = createServer((q, r) => { r.setHeader('Content-Type', 'text/html'); r.end('<title>Panier</title><button onclick="document.title=\'cliqué\';this.textContent=\'Merci\'">Payer</button><input type="password" aria-label="Secret" value="abc123">'); }); await new Promise(r => site.listen(0, '127.0.0.1', r)); const SU = 'http://127.0.0.1:' + site.address().port + '/';
await regle('navia'); await va('go:home', 300); await neuf(); const dit = () => JSON.stringify(vus.at(-1).messages.at(-1));
REP.push([{ nom: 'page_ouvrir', q: { adresse: 'https://example.com' } }], [{ nom: 'page_ouvrir', q: { adresse: SU } }], [{ nom: 'page_cliquer', q: { numero: '0' } }], 'Le bouton marche.', 'Titre'); const vn = vus.length; await dire('Essaie le bouton'); await attends(500);
const m = vus.slice(vn).map(x => JSON.stringify(x.messages.at(-1))); note('IA : un site d’ailleurs refusé', /Only pages of this computer/.test(m[1])); note('IA : page locale lue, sans le mot de passe', /Payer/.test(m[2]) && !/abc123/.test(m[2])); note('IA : bouton cliqué', /Merci/.test(m[3])); await p.screenshot({ path: join(PHOTOS, 'navia.png') });
await regle('navflotte'); await va('go:home', 300); await p.evaluate(() => document.documentElement.classList.contains('atd') && document.querySelector('.wbh [data-a="atd"]')?.click()); await attends(500); note('aperçu flottant', await p.evaluate(() => { const z = document.querySelector('#atd'), r = z.getBoundingClientRect(); return document.documentElement.classList.contains('atf') && r.width > 200 && r.width < 420; })); await p.screenshot({ path: join(PHOTOS, 'flotte.png') });

// ---------- Messages de version ----------
writeFileSync(join(D, 'src', 'prix.js'), 'export const prix = 2;\n'); await regle('sanscredit'); await neuf(); await p.evaluate(() => dispatchEvent(new Event('focus'))); await attends(1200); await va('atvue:git', 700); await va('atversion', 500); await p.screenshot({ path: join(PHOTOS, 'version.png') }); REP.push('feat: change le prix'); await p.click('#dlg [data-a="atredige"]').catch(() => {}); await attends(1500);
note('message de version écrit par l’IA', /change le prix/.test(await p.inputValue('#atn').catch(() => ''))); await p.click('#dlg [data-a="atversok"]').catch(() => {}); await attends(1500); note('version enregistrée', /change le prix/.test(git('log', '--oneline', '-1')));

// ---------- Report, tâche dans une copie, diagnostics ----------
await champ('convs', 'reports', '45 min, vendredi, nimporte'); await va('go:home', 300); await va(await p.$eval('.thr [data-a^="open"]', b => b.dataset.a), 400); await va('reporter:' + (await p.$eval('.thr [data-a^="open"]', b => b.dataset.a.slice(5)))); note('report : les moments de la personne', /45 min/.test(await dlg()) && /vendredi/.test(await dlg()) && !/nimporte/.test(await dlg())); await p.keyboard.press('Escape');
await p.keyboard.press('Control+='); await attends(300); note('texte agrandi au clavier', await p.evaluate(() => parseFloat(document.documentElement.style.fontSize) > 90)); await p.keyboard.press('Control+0');

// ---------- Limite d'utilisation : le report jusqu'à sa fin ----------
await neuf(); REP.push({ limite: '7200' }); await p.fill('#say', 'Demande de trop'); await p.click('[data-a="send"]'); await attends(2500);
{ const q = await p.evaluate(() => document.querySelector('.thr [data-a^="open"]')?.dataset.a.slice(5) || ''); await va('reporter:' + q, 400); const t = await dlg(); note('report : jusqu’à la fin de la limite', /Fin de la limite de Claude/.test(t)); note('limite : l’heure de fin est dite tout de suite', /Votre limite chez Anthropic se termine \S+ \d\d:\d\d/.test(await dernier())); await p.screenshot({ path: join(PHOTOS, 'limite.png') });
  const b = await p.$eval('#dlg [data-a*=":f"]', b => b.dataset.a).catch(() => ''); if (b) await va(b, 600); note('report : la discussion quitte le menu', !!b && !await p.$(`.thr [data-a="open:${q}"]`)); }

// ---------- Verre ----------
await va('rg:apparence', 500); note('verre : réglage présent', !!await p.$('[data-at="verre"]')); await va('rgferme', 400); await champ('apparence', 'verre', '60');
for (const [m, n] of [['clair', 'clair'], ['sombre', '']]) {
  await regle('theme', n); await neuf(); await va('ia', 500); const c = await p.evaluate(() => { const d = [...document.querySelectorAll('dialog[open],.liste')].at(-1), s = d && getComputedStyle(d); return s ? [s.backgroundColor, s.backdropFilter] : []; });
  note(`verre ${m} : fenêtre translucide et floutée`, /0\.6\b/.test(c[0]) && /blur/.test(c[1])); if (!/0\.6\b/.test(c[0])) console.log(c); await p.screenshot({ path: join(PHOTOS, `verre-${m}.png`) }); await p.keyboard.press('Escape'); await attends(300);
}
await champ('apparence', 'verre', '100'); note('verre : à 100 %, rien ne change', !await p.evaluate(() => document.documentElement.classList.contains('verre')));

// ---------- Services de code ajoutés ----------
await va('go:home', 300); await va('forges', 400); note('services : GitCafe, TanStack Source et Cursor Origin proposés', /GitCafe[\s\S]*TanStack Source[\s\S]*Cursor Origin/.test(await dlg())); await va('forge:origin', 400); note('Cursor Origin : aucune clé demandée', !await p.$('#fg-cle')); await p.screenshot({ path: join(PHOTOS, 'origin.png') });
await va('forgeok:origin', 1500); note('Cursor Origin absent : c’est dit', /n’est pas installé/.test(await dlg())); await p.keyboard.press('Escape');

// Quitter dans les 20 ms qui suivent « Échap » laisse la fenêtre ouverte sous Linux, et l'essai attendait sans fin. Personne ne va si vite.
await attends(500); await a.close(); console.log(rate ? rate + ' RATÉ' : 'tout va'); process.exit(rate ? 1 : 0);
