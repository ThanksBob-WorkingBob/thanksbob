// Working Bob dans la vraie application : les classeurs (menu, page, instructions, souvenirs, fichiers, worktrees, collections, tâches, répartiteur). Fausse IA, aucun envoi.
import { _electron } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { repondeur } from './banc.js';

const ICI = import.meta.dirname, PHOTOS = join(ICI, 'sortie', 'photos'), ci = !!process.env.GITHUB_ACTIONS, win = process.platform === 'win32'; mkdirSync(PHOTOS, { recursive: true });
let rates = 0; const note = (t, c = true) => { if (!c) rates++; const m = `${process.platform} : ${c ? 'ok' : 'RATÉ'} ${t}`; console.log(ci ? `::${c ? 'notice' : 'error'}::${m}` : m); };
const attends = ms => new Promise(r => setTimeout(r, ms)), jusqua = async f => { for (let i = 0; i < 60; i++) { if (await Promise.resolve().then(f).catch(() => 0)) return true; await attends(250); } return false; };
process.on('unhandledRejection', e => { note(String(e?.message || e).slice(0, 700), false); process.exit(1); });

const dossier = (nom, f) => { const d = join(mkdtempSync(join(tmpdir(), 'cls-')), nom); mkdirSync(d); for (const [p, h] of Object.entries(f)) writeFileSync(join(d, p), h); for (const a of [['init', '-q', '-b', 'main'], ['add', '-A'], ['-c', 'user.name=E', '-c', 'user.email=e@exemple.fr', 'commit', '-qm', 'Début']]) execFileSync('git', ['-C', d, ...a]); return d; };
const SITE = dossier('site', { 'accueil.js': 'export const port = 80;\n' }), API = dossier('api', { 'serveur.js': 'export const port = 3000;\n' });
const a = await _electron.launch({ args: [ICI, ...process.platform === 'linux' ? ['--no-sandbox'] : [], 'thanksbob://workingbob'], env: { ...process.env, ...win ? {} : { HOME: mkdtempSync(join(tmpdir(), 'maison-')) }, THANKSBOB_DONNEES: mkdtempSync(join(tmpdir(), 'donnees-')) } });
const p = await a.firstWindow(); p.on('pageerror', e => note('page : ' + e.message, false)); p.on('console', m => m.type() === 'error' && console.log('   ', m.text().slice(0, 300)));
await a.evaluate(({ BrowserWindow, dialog }, D) => { BrowserWindow.getAllWindows()[0].setContentSize(1600, 940); globalThis.choisi = D; globalThis.demandes = []; dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [globalThis.choisi] }); dialog.showMessageBox = async (...x) => { globalThis.demandes.push(x.at(-1).message); return { response: 0, checkboxChecked: false }; }; }, SITE); repondeur(a, p); p.setDefaultTimeout(8000);
await p.waitForSelector('.wbd', { timeout: 30000 }); await p.evaluate(() => { localStorage['thanksbob-langue'] = 'fr'; location.reload(); }); await attends(1500); await p.waitForSelector('.wbd', { timeout: 15000 });
const action = async x => { await p.evaluate(x => { const b = document.createElement('button'); b.dataset.a = x; document.querySelector('#app').append(b); b.click(); b.remove(); }, x); await attends(350); };

// Fausses IA : ce qu'elles répondent, dans l'ordre.
const vus = [], R = [], tetes = { 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' }; let n = 0;
await a.context().route(/api\.anthropic\.com/, async r => {
  const q = r.request(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...tetes, 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
  if (q.url().includes('/models')) return r.fulfill({ headers: tetes, json: { data: [{ type: 'model', id: 'claude-opus-5-6', display_name: 'Claude Opus 5.6', max_input_tokens: 1000000 }], has_more: false } });
  vus.push(q.postDataJSON()); const l = R.shift() || ['(rien de prévu)'], outils = l.some(x => typeof x !== 'string');
  const ev = [{ type: 'message_start', message: { id: 'm' + ++n, type: 'message', role: 'assistant', model: 'claude-opus-5-6', content: [], stop_reason: null, usage: { input_tokens: 900, output_tokens: 1 } } }, ...l.flatMap((x, i) => typeof x === 'string'
    ? [{ type: 'content_block_start', index: i, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: i, delta: { type: 'text_delta', text: x } }, { type: 'content_block_stop', index: i }]
    : [{ type: 'content_block_start', index: i, content_block: { type: 'tool_use', id: 'o' + n + i, name: x[0], input: {} } }, { type: 'content_block_delta', index: i, delta: { type: 'input_json_delta', partial_json: JSON.stringify(x[1]) } }, { type: 'content_block_stop', index: i }]), { type: 'message_delta', delta: { stop_reason: outils ? 'tool_use' : 'end_turn', stop_sequence: null }, usage: { output_tokens: 20 } }, { type: 'message_stop' }];
  await attends(120); return r.fulfill({ headers: { ...tetes, 'content-type': 'text/event-stream' }, body: ev.map(e => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('') });
});
await action('procle:anthropic'); await p.fill('#pk', 'sk-ant-essai-' + 'a'.repeat(30)); await p.waitForSelector('#dlg', { state: 'hidden', timeout: 15000 });
const calme = () => jusqua(() => p.evaluate(() => !document.querySelector('#vif'))), dire = async t => { await p.fill('#say', t); await p.click('[data-a="send"]'); await attends(700); await calme(); await attends(300); }, corps = () => p.innerText('body');
const recu = () => JSON.stringify(vus.at(-1).messages);   // tout ce que l'IA a sous les yeux

const photo = x => p.screenshot({ path: join(PHOTOS, `classeurs-${x}.png`) }), tout = () => JSON.stringify(vus.at(-1)), menu = () => p.innerText('nav.side .thr'), visible = x => p.isVisible(x);
const toast = () => p.innerText('#toast').catch(() => ''), cls = async n => (await p.$$eval('nav.side .clnom', (l, n) => l.find(x => x.innerText.trim() === n)?.dataset.a.split(':')[1], n));

// ---------- Avant tout classeur : le menu reste comme il était ----------
await p.click('[data-a="atdossier"]'); await p.waitForSelector('.sousay [data-a="depotplus"]', { timeout: 15000 });
R.push(['Bonjour.']); await dire('Les prix sont en euros, taxes comprises'); await attends(300);
note('sans classeur : rangé par dépôt', /site[\s\S]*Les prix sont/.test(await menu()) && !await p.$('nav.side .clnom'));

// ---------- Un classeur à partir d'un dépôt ----------
await action('rgatb:rien'); await p.hover('nav.side .gpr'); await p.click('nav.side [data-a^="clsdepot:"]'); await p.waitForSelector('#cln');
note('créer : le nom du dépôt est proposé', await p.inputValue('#cln') === 'site'); await p.fill('#cln', 'Boulangerie'); await p.click('[data-a="clsico:globe"]'); await p.click('[data-a="clscoul:vert"]'); await photo('creer'); await p.click('[data-a^="clsok"]'); await attends(500);
const A = await cls('Boulangerie'); note('créer : le classeur est dans le menu avec sa discussion', !!A && await visible('nav.side .thr>button.cldans')); note('page : la discussion y est', /Les prix sont en euros/.test(await corps())); await photo('page');

// ---------- Instructions : aucune au départ, puis proposées ----------
await p.click('[data-a="clsong:instr"]'); await attends(300); note('instructions : aucune au départ', /Aucune instruction pour l’instant/.test(await corps()));
R.push(['[{"t":"Les prix sont en euros, taxes comprises","n":1},{"t":"Garder le bandeau de Noël","n":1},{"t":"Écrire en français simple","n":2}]']); await p.click('.clpage [data-a^="clsinstr:"]'); await p.waitForSelector('#dlg .clprop', { timeout: 15000 });
note('instructions : l’IA en propose d’après la discussion', /taxes comprises/.test(tout()) && await p.$$eval('#dlg .clprop', l => l.length) === 3); await photo('propositions');
await p.click('#dlg [data-a^="clspropok"]'); await attends(200); await p.click('#dlg [data-a^="clspropnon"]'); await attends(200); await p.click('#dlg .clprop [data-a^="clsinstr"]'); await p.fill('#clx', 'Écrire en français très simple'); await p.click('[data-a^="clsinstrok"]'); await attends(300);
note('instructions : validée, refusée, modifiée', await p.$$eval('.clpage .rwc .clt', l => l.map(x => x.innerText).join('|')) === 'Les prix sont en euros, taxes comprises|Écrire en français très simple');

// ---------- Souvenirs et fichiers ----------
await p.click('[data-a="clsong:souv"]'); await p.click('[data-a^="clsmem:"]'); await p.fill('#mt', 'Le fournil ferme le lundi'); await p.click('#dlg [data-a^="clsmemok"]'); await attends(300);
await p.click('[data-a="clsong:fich"]'); const [ch] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-a^="clsfplus"]')]); await ch.setFiles({ name: 'tarifs.csv', mimeType: 'text/csv', buffer: Buffer.from('produit;prix\ncroissant;1,20\nflan;3,40\n') }); note('fichiers : le fichier est rangé', await jusqua(async () => /tarifs\.csv/.test(await corps()))); await photo('fichiers');

// ---------- Une discussion du classeur reçoit tout cela, et on le voit ----------
await p.click('.cltete [data-a^="clsneuve"]'); await attends(400); note('nouvelle discussion : le classeur est montré au-dessus de la saisie', /Boulangerie/.test(await p.innerText('.lieu'))); await photo('accueil');
R.push([['classeur_fichier', { nom: 'tarifs.csv' }]], ['Le flan coûte 3,40 €.']); await dire('Combien coûte le flan ?');
note('contexte : instructions, souvenir et fichier arrivent à l’IA', /Écrire en français très simple/.test(tout()) && /fournil ferme le lundi/.test(tout()) && /flan;3,40/.test(tout()));
await p.click('.top .clchip'); await p.waitForSelector('#dlg'); note('contexte : la personne voit ce que l’IA reçoit', /fournil/.test(await p.innerText('#dlg')) && /tarifs\.csv/.test(await p.innerText('#dlg'))); await photo('recu'); await p.click('#dlg [data-a="shut"]');

// ---------- Entrer, sortir, annuler ----------
await action('go:home'); await action('lieu'); await action('clsprend'); R.push(['Oui.']); await dire('Recette de tarte'); const hors = await p.evaluate(() => document.querySelector('nav.side [aria-current]').dataset.a.slice(5));
note('hors du classeur : ni instructions, ni souvenirs', !/fournil|français très simple/.test(tout())); await action('clsdans:' + hors); await photo('deplacer'); await p.click(`#dlg [data-a="clsmet:${hors}:${A}"]`); await attends(300);
const dans = () => p.$eval(`nav.side [data-a="open:${hors}"]`, x => x.classList.contains('cldans')); note('déplacer : elle entre', await dans()); note('déplacer : annuler est proposé', /Déplacée dans Boulangerie/.test(await toast())); await p.click('#toast button'); await attends(300); note('déplacer : annuler la remet dehors', !await dans());

// ---------- Plier, ranger, chercher ----------
await p.click('nav.side .clb .plie'); await attends(250); note('plier : seul le nom et le nombre restent', !await p.$('nav.side .thr>button.cldans') && /Boulangerie/.test(await menu()) && await p.$eval('nav.side .clb em', x => x.innerText) === '2'); await photo('plie'); await p.click('nav.side .clb .plie');
await p.click('[data-a="clsranger"]'); await p.waitForSelector('.clran'); await photo('ranger'); await p.selectOption('[data-clrg="par"]', 'plat'); await attends(250); note('ranger : la petite fenêtre reste ouverte', await p.isVisible('.clran')); await p.keyboard.press('Escape'); await attends(200); note('ranger : à plat, plus aucun bloc', !await p.$('nav.side .clnom')); await action('clspar:depot'); note('ranger : par dépôt', (await p.$$eval('nav.side .gpr', l => l.map(x => x.innerText.trim()))).includes('site') && !await p.$('nav.side .clnom')); await action('clspar'); note('ranger : par classeur', !!await cls('Boulangerie'));
await p.fill('#q', 'flan'); await attends(300); note('chercher : le mot est trouvé dans les messages, avec son extrait', /Combien coûte le flan/.test(await menu())); await p.fill('#q', '3,40'); await attends(300); note('chercher : partie « Dans les messages »', /Dans les messages/i.test(await menu()) && await p.innerText('nav.side mark') === '3,40'); await photo('chercher'); await p.fill('#q', 'boulang'); await attends(300); note('chercher : le classeur se trouve par son nom', !!await p.$('nav.side [data-a="clsva:' + A + '"]')); await p.fill('#q', ''); await attends(300);

// ---------- À vous ----------
await action('clsneuve:' + A); R.push([['modifier', { chemin: 'accueil.js', avant: '80', apres: '81' }]], ['Changé.']); await dire('Passe le port à 81'); await p.click('[data-a="clsvue:vous"]'); await attends(300);
note('à vous : la discussion à relire, avec le nom de son classeur', /Vous attendent[\s\S]*Passe le port[\s\S]*Boulangerie/i.test(await menu()) && await p.innerText('.clvues .clatt') === '1'); await photo('avous'); await p.click('[data-a="clsvue:"]'); note('à vous : la pastille du classeur la compte', await p.innerText('nav.side .clb .clatt') === '1');

// ---------- Collections ----------
await action('clsneuf'); await p.fill('#cln', 'Impôts'); await p.click('[data-a^="clsok"]'); await attends(400); const B = await cls('Impôts'); await action('clscolmet:' + B + ':Maison'); await action('clscolmet:' + A + ':Clients'); await attends(200);
await p.click('[data-a="clsou"]'); await p.waitForSelector('.clou'); await photo('quoi'); note('quoi montrer : tout, sans classeur, les collections, les classeurs, puis ce qu’on ajoute', /Tous les classeurs\s+Sans classeur\s+Clients[\s\S]*Maison[\s\S]*Boulangerie[\s\S]*Impôts[\s\S]*Nouveau classeur\s+Ouvrir un dossier\s+Dépôt GitHub/.test(await p.innerText('#dlg'))); await p.click('#dlg [data-a="clsporte:col:Maison"]'); await attends(300); note('collection : seuls ses classeurs restent, et ce qui attend', !await cls('Boulangerie') && !!await cls('Impôts') && /Hors de cette collection[\s\S]*Passe le port/i.test(await menu())); await photo('collection'); note('collection : son nom est sur le bouton', /Maison/.test(await p.innerText('.clou'))); await action('clsporte'); await attends(300);
await action('clsbouge:' + B + ':-1'); await action('clsbouge:' + A + ':-1'); note('ordre : à la main', await p.$$eval('nav.side .clnom', l => l.map(x => x.innerText.trim()).join()) === 'Boulangerie,Impôts'); await action('clsep:' + B); note('ordre : l’épinglé passe devant', await p.$$eval('nav.side .clnom', l => l[0].innerText.trim()) === 'Impôts');

// ---------- Un worktree par discussion ----------
await action('clsva:' + A + ':regl'); await photo('reglages'); note('réglages : comme le réglage général au départ', /Comme le réglage général/.test(await corps())); await p.click('[data-a^="clswt"]'); await attends(200); await p.fill('[data-clr="b"]', 'main'); await p.press('[data-clr="b"]', 'Tab'); await p.selectOption('[data-clr="acces"]', 'direct').catch(() => p.evaluate(() => { const s = document.querySelector('[data-clr="acces"]'); s.value = 'direct'; s.dispatchEvent(new Event('change', { bubbles: true })); })); await attends(300); note('réglages : réglé pour ce classeur', /Réglé pour ce classeur/.test(await corps()));
await action('clsneuve:' + A); R.push([['modifier', { chemin: 'accueil.js', avant: '80', apres: '99' }]], ['Fait.']); await p.fill('#say', 'Essaie le port 99'); await attends(200); await p.click('[data-a="send"]'); await jusqua(() => R.length === 0); await calme(); await attends(600);
const arbres = execFileSync('git', ['-C', SITE, 'worktree', 'list']).toString().trim().split('\n'), copie = arbres[1]?.split(' ')[0]; note('worktree : la discussion a le sien', arbres.length === 2 && /99/.test(readFileSync(join(copie, 'accueil.js'), 'utf8')) && /80/.test(readFileSync(join(SITE, 'accueil.js'), 'utf8'))); note('worktree : elle garde ses instructions et reste dans le classeur', /français très simple/.test(tout()) && await p.$eval('nav.side [aria-current].cldans b', x => /Essaie le port/.test(x.innerText))); await photo('worktree');

// ---------- Un second dépôt, choisi une fois ----------
await a.evaluate((_, d) => { globalThis.choisi = d; }, API); await action('clsva:' + A + ':depots'); await action('clsdossier:' + A); await jusqua(async () => /api/.test(await p.innerText('.clpage'))); await photo('depots'); await action('clswt:' + A); await action('clsneuve:' + A); note('dépôts : la nouvelle discussion les reçoit tous', /api/.test(await p.innerText('.lieu')));

// ---------- Le répartiteur ----------
await action('clsrep:' + A); await action('clsrepva:' + A); R.push(['Deux travaux.\n```travaux\n[{"t":"Port du site","d":"site","m":"Dis le port du site"},{"t":"Port de l’API","d":"api","m":"Dis le port de l’API"}]\n```']); await dire('Vérifie les ports partout');
note('répartiteur : la liste se relit avant d’ouvrir', await p.$$eval('.cltrav [data-tr]', l => l.length) === 2 && /Splitting mode, chosen by the person/.test(tout())); await photo('repartir'); R.push(['Le port est bon.'], ['Le port est bon.']); await p.click('[data-a^="clstrok"]'); note('répartiteur : deux discussions s’ouvrent dans le classeur', await jusqua(async () => /Port du site[\s\S]*Port de l’API|Port de l’API[\s\S]*Port du site/.test(await menu()) && await visible('[data-a^="clsbilan"]'))); await photo('repartir-etat');

// ---------- Une tâche planifiée ----------
await action('tacheneuve::' + A); await p.fill('#tn', 'Contrôle du matin'); await p.fill('#tm', 'Tout va bien ?'); await p.click('[data-a^="tacheok"]'); await action('clsva:' + A + ':tach'); note('tâche : elle est rangée dans le classeur', /Contrôle du matin/.test(await p.innerText('.clpage')));
R.push(['Tout va bien.']); await p.click('.clpage [data-a^="tachelance"]'); await attends(900); await calme(); note('tâche : ses passages sont repliés à part', /Passages des tâches/.test(await menu()) && !await p.$$eval('nav.side .thr>button.cldans', l => l.some(x => /Tout va bien/.test(x.innerText)))); await photo('taches');

// ---------- Un dossier déplacé ----------
const SITE2 = SITE + '-deplace'; renameSync(SITE, SITE2); await action('clsva:' + A + ':depots'); note('dossier perdu : c’est dit, le classeur est intact', await jusqua(async () => /Dossier introuvable/.test(await p.innerText('.clpage'))) && /Boulangerie/.test(await menu())); await photo('perdu');
await a.evaluate((_, d) => { globalThis.choisi = d; }, SITE2); await p.click('[data-a^="clsretrouve"]'); note('dossier perdu : retrouvé, sous son nouveau nom', await jusqua(async () => { const t = await p.innerText('.clpage'); return !/Dossier introuvable/.test(t) && /site-deplace/.test(t); }));

// ---------- Tout reste après un redémarrage, et la suppression ne perd rien ----------
await attends(700); await p.reload(); await p.waitForSelector('nav.side .clnom', { timeout: 20000 }); note('redémarrage : les classeurs sont là', !!await cls('Boulangerie') && !!await cls('Impôts')); await action('clsva:' + A + ':fich'); await p.click('[data-a^="clsfvoir"]'); note('redémarrage : le fichier de référence aussi', await jusqua(async () => /croissant;1,20/.test(await p.innerText('#dlg')))); await p.click('#dlg [data-a="shut"]');
await action('clssup:' + A); await p.click('#dlg [data-a$=":1"]'); await attends(400); note('supprimer : les discussions restent, sans classeur', !await cls('Boulangerie') && /Combien coûte le flan/.test(await menu())); await p.click('#toast button'); await attends(300); note('supprimer : annuler ramène tout', !!await cls('Boulangerie'));

// ---------- Comme dans T3 Code et Claude : options d'une ligne, archivées, filtres, lignes détaillées ----------
{ const ligneDe = t => p.locator('nav.side .thr>button[data-a^="open:"]', { hasText: t }).first(), un = async x => { await p.locator('#dlg [data-a^="dufil:' + x + ':"]').click(); await attends(350); };
  await action('go:home'); await ligneDe('Recette de tarte').hover(); await photo('survol'); await ligneDe('Recette de tarte').locator('.filp').click(); await p.waitForSelector('#dlg[open]'); await photo('options'); note('options : un clic sur « … » n’ouvre pas la discussion', await p.isVisible('.ouv') && /Archiver[\s\S]*Renommer[\s\S]*Supprimer/.test(await p.innerText('#dlg')));
  await un('nonlue'); note('options : marquée comme non lue', await ligneDe('Recette de tarte').locator('.sig[data-k="ok"]').count() === 1);
  await ligneDe('Combien coûte').click(); await attends(400); const ouverte = await p.innerText('.top .crumb b'); await ligneDe('Recette de tarte').click({ button: 'right' }); await p.waitForSelector('#dlg[open]'); note('clic droit : le même menu, et la discussion ouverte reste', /Marquer comme lue/.test(await p.innerText('#dlg')) && await p.innerText('.top .crumb b') === ouverte);
  await un('acote'); note('options : ouverte à côté', await p.$$eval('.tuile', l => l.length) === 2); await action('tuilefin'); await attends(300); await ligneDe('Combien coûte').click(); await attends(300);
  await ligneDe('Recette de tarte').click({ button: 'right' }); await un('archive'); note('archivée : elle quitte le menu, l’écran ne bouge pas', !/Recette de tarte/.test(await menu()) && await p.innerText('.top .crumb b') === ouverte && /Archivées\s*1/.test(await p.innerText('.clbas')));
  await p.click('nav.side .clar'); await attends(250); note('archivées : dépliées en bas du menu', /Recette de tarte/.test(await p.innerText('.clbas .thr'))); await photo('archivees'); await p.click('.clbas .thr button', { button: 'right' }); await un('desarchive'); note('archivées : remise dans le menu', /Recette de tarte/.test(await menu()) && !await p.$('nav.side .clar'));
  await p.click('nav.side .clnom', { button: 'right' }); note('clic droit sur un classeur : ses options', /Ouvrir le classeur/.test(await p.innerText('#dlg'))); await p.keyboard.press('Escape'); await attends(200);
  await p.click('[data-a="clsranger"]'); await p.selectOption('[data-clrg="fet"]', 'vous'); await attends(250); note('filtre : le menu ne garde que ce qui attend, et le dit', /Filtre : \d+ discussions? cachées?/.test(await menu()) && !/Recette de tarte/.test(await menu()) && await p.$eval('[data-a="clsranger"]', e => e.classList.contains('actif'))); await photo('filtre'); await p.click('#dlg [data-a="clstout"]'); await attends(250); note('filtre : tout montrer', /Recette de tarte/.test(await menu()) && !/Filtre/.test(await menu()));
  await p.click('[data-a="clsranger"]'); await p.selectOption('[data-clrg="lignes"]', 'det'); await p.keyboard.press('Escape'); await attends(250); note('lignes détaillées : le dépôt et la machine se lisent', /site[\s\S]*Combien coûte[\s\S]*Cet ordinateur/.test(await ligneDe('Combien coûte').innerText())); await photo('detail'); await p.click('[data-a="clsranger"]'); await p.selectOption('[data-clrg="lignes"]', ''); await p.keyboard.press('Escape');
  // Ce que le menu montre : un classeur seul, ce qui n'est dans aucun, puis tout.
  await p.click('[data-a="clsou"]'); await p.click('#dlg [data-a="clsporte:k:' + A + '"]'); await attends(300); note('un classeur seul : son nom est sur le bouton, le reste est caché', /Boulangerie/.test(await p.innerText('.clou')) && await p.$eval('.clou', e => e.classList.contains('choisi')) && !/Recette de tarte|Impôts/.test(await menu()) && /Combien coûte/.test(await menu())); await photo('seul');
  await ligneDe('Combien coûte').click(); await attends(300); await p.click('[data-a="clsou"]'); note('quoi montrer : le choix est coché', /^Boulangerie/.test(await p.$eval('#dlg [aria-checked="true"]', e => e.innerText.trim()))); await p.click('#dlg [data-a="clsporte:sans"]'); await attends(300); note('sans classeur : le reste, et la discussion ouverte à part', /Recette de tarte[\s\S]*Dans un classeur[\s\S]*Combien coûte/.test(await menu()) && /Sans classeur/.test(await p.innerText('.clou')));
  await p.click('[data-a="clsou"]'); await p.click('#dlg [data-a="clsporte"]'); await attends(300); note('tout : le menu revient entier', /^Classeurs$/.test((await p.innerText('.clou')).trim()) && /Recette de tarte/.test(await menu()) && !/Dans un classeur/.test(await menu()));
  await p.click('[data-a="clsou"]'); await p.click('#dlg [data-a="clsneuf"]'); await attends(300); note('quoi montrer : un nouveau classeur se crée de là', !!await p.$('#dlg #clsn, #dlg input')); await p.keyboard.press('Escape'); await attends(200);
  await p.click('[data-a="clsranger"]'); const change = () => p.$$eval('#dlg label.change', l => l.length), c0 = await change(); await p.selectOption('[data-clrg="fils"]', 'nom'); await attends(200); await photo('affichage'); note('affichage : ce qui est changé se voit', await change() === c0 + 1); await p.click('#dlg [data-a="clsremet"]'); await attends(200); note('affichage : revenir au départ, il n’y a alors plus rien à rétablir', await change() === 0 && await p.isVisible('.clran') && await p.$eval('#dlg [data-a="clsremet"]', e => e.disabled)); await p.keyboard.press('Escape'); await attends(200); }

// ---------- Beaucoup de discussions : le menu n'en dessine qu'une partie ----------
{ const F = join(mkdtempSync(join(tmpdir(), 'gros-')), 's.json'); writeFileSync(F, JSON.stringify({ format: 2, souvenirs: [], classeurs: [{ cle: 'g', nom: 'Gros', instructions: [], souvenirs: [], depots: [{ depot: 'lea/site', branche: 'main' }] }], discussions: Array.from({ length: 160 }, (_, i) => ({ titre: 'Rang ' + i, cle: 'code', classeur: 'g', date: new Date(Date.now() - i * 6e4).toISOString(), messages: [{ de: 'moi', texte: 'q' }, { de: 'Claude', texte: 'r' }] })) }));
  const [ch] = await Promise.all([p.waitForEvent('filechooser'), action('import')]); await ch.setFiles(F); await p.waitForSelector('[data-a="importok"]'); await p.click('[data-a="importok"]'); await jusqua(() => cls('Gros')); await attends(800);
  const n = () => p.$$eval('nav.side .thr>button.cldans', l => l.filter(x => /Rang \d/.test(x.innerText)).length), n0 = await n(); note('long bloc : les 25 plus récentes', n0 === 25); note('nuage : ce classeur est sur GitHub, l’autre sur l’ordinateur', await p.$$eval('nav.side .clb', l => l.map(x => !!x.querySelector('.nua') + x.innerText)).then(l => /^true/.test(l.find(x => /Gros/.test(x))) && /^false/.test(l.find(x => /Boulangerie/.test(x))))); await p.click('nav.side .clsuite'); await attends(400); note('long bloc : « Voir les autres » en montre 100 de plus', await n() === 125); note('flèche d’un bloc : jamais ovale', await p.$eval('nav.side .thr .plie', e => parseFloat(getComputedStyle(e).borderTopLeftRadius) <= 8)); await photo('long'); }
await attends(400); await a.close(); console.log(rates ? rates + ' raté(s)' : 'tout passe'); process.exit(rates ? 1 : 0);
