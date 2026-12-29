// Ce qu'une vraie journée de travail demande aux fonctions de Working Bob : supprimer un fichier, choisir entre plusieurs IA, revenir en arrière sur deux dépôts,
// une IA qui refuse, une application fermée en pleine réponse, une petite fenêtre. À lancer : node essai-retours.js
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { attends, dossier, jusqua, note, ouvrir } from './banc.js';

const D = dossier('atelier', { 'a.js': 'const a = 1;\nconst b = 2;\n\n\n\n\n\nconst c = 3;\n', 'vieux.js': 'const v = 1;\nconst w = 2;\n', 'win.js': 'const x = 1;\r\nconst y = 2;\r\n' }), API = dossier('api', { 's.js': 'const s = 3000;\n' });
const lit = (d, f) => readFileSync(join(d, f), 'utf8'), la = (f, d = D) => existsSync(join(d, f)), fait = d => JSON.stringify(d.messages.at(-1).content).includes('tool_result');
const { a, p, action, vus, R, ia, dire, envoie, calme, corps, photo, projet, fin } = await ouvrir(D), ouvrirFil = t => p.evaluate(t => [...document.querySelectorAll('.thr button')].find(b => b.innerText.includes(t)).click(), t), taille = (l, h) => a.evaluate(({ BrowserWindow }, x) => BrowserWindow.getAllWindows()[0].setContentSize(...x), [l, h]);
await projet();

// Supprimer : comme toute modification, rien avant l'accord, et un retour possible.
R.push([['supprimer', { chemin: 'vieux.js' }]], [['lister', { texte: '' }]], [['ecrire', { chemin: 'temp.js', contenu: 'x' }]], [['supprimer', { chemin: 'temp.js' }]], ['Retiré.']); await dire('Retire vieux.js');
note('supprimer : attend l’accord', la('vieux.js') && /vieux\.js\s+Retiré/.test(await corps())); note('supprimer : l’IA ne le voit plus', !/vieux\.js/.test(JSON.stringify(vus.at(-3).messages.at(-1))));
await action('relire'); await p.waitForSelector('[data-a="rlok"]'); note('supprimer : se relit', /w = 2/.test(await p.innerText('.rlz')) && !/temp\.js/.test(await p.innerText('.rlz'))); await p.click('[data-a="rlok"]'); note('supprimer : fait après l’accord', await jusqua(() => !la('vieux.js')) && !la('temp.js')); await attends(500);
await action('atretour'); note('supprimer : revient en arrière', await jusqua(() => la('vieux.js')) && /w = 2/.test(lit(D, 'vieux.js')));

// Plusieurs IA : la suppression de celle qui est choisie est reprise, et leurs discussions se regardent encore après le choix.
await action('atneuf'); await p.fill('#say', 'Range'); await action('concours'); for (let i = 0; i < 6; i++) R.push(d => fait(d) ? ['Rangé.'] : [['supprimer', { chemin: 'vieux.js' }]]); await p.click('[data-a="concva"]'); await p.waitForSelector('.lot', { timeout: 30000 });
await jusqua(async () => await p.$$eval('.lotl small', l => l.length === 2 && l.every(x => /Terminé.*1 fichier/.test(x.innerText)))); R.length = 0; await action('refaire'); await attends(300); note('plusieurs IA : Refaire les redemande, sans effacer leur travail', await p.isVisible('[data-a="concva"]') && await p.locator('.lotl').count() === 2); await p.evaluate(() => document.querySelector('#dlg').close()); await p.fill('#say', ''); await p.click('[data-a="conccomp"]'); await p.waitForSelector('[data-a^="concgarde"]'); await attends(500); await p.click('[data-a^="concgarde"]'); await attends(600);
note('plusieurs IA : la suppression attend l’accord', la('vieux.js') && await p.isVisible('[data-a="atecrit"]')); await p.click('[data-a="atecrit"]'); note('plusieurs IA : elle est faite', await jusqua(() => !la('vieux.js'))); await attends(400);
await p.evaluate(() => document.querySelector('[data-a="conccote"]').click()); await attends(500); note('plusieurs IA : côte à côte, même après le choix', await p.$$eval('.tuile', l => l.length) === 2); note('copie : le fichier .git ne se montre pas', !/^\.git$/m.test(await p.innerText('#atarbre'))); await action('tuilefin');

// Deux dépôts : un passage refusé, une suppression, un point de retour, et son annulation.
await ouvrirFil('Retire vieux.js'); await attends(300); await action('atneuf'); await a.evaluate((_, d) => { globalThis.choisi = d; }, API); await action('depotplus'); await p.click('[data-a="depotdossier"]'); await jusqua(() => p.evaluate(() => /api/.test(document.querySelector('.sousay').innerText))); await p.evaluate(() => document.querySelector('#dlg').close()); await attends(200);
R.push([['modifier', { chemin: 'a.js', avant: 'a = 1', apres: 'a = 10' }], ['modifier', { chemin: 'a.js', avant: 'c = 3', apres: 'c = 30' }], ['supprimer', { chemin: '@api/s.js' }]], ['Fait.']); await dire('Change tout');
await action('relire'); await p.waitForSelector('[data-a="rlk:0.1:0"]'); await p.click('[data-a="rlk:0.1:0"]'); await p.click('[data-a="rlok"]'); note('deux dépôts : un passage refusé, la suppression faite', await jusqua(() => !la('s.js', API)) && /a = 10/.test(lit(D, 'a.js')) && /c = 3;/.test(lit(D, 'a.js'))); await attends(500);
await action('point:0'); await p.click('[data-a="pointok:0"]'); note('deux dépôts : le point de retour remet les deux', await jusqua(() => la('s.js', API) && /a = 1;/.test(lit(D, 'a.js')))); await attends(500); await p.click('#toast button'); note('deux dépôts : il s’annule', await jusqua(() => !la('s.js', API) && /a = 10/.test(lit(D, 'a.js')))); await attends(400);

// Sur place : une phrase n'entre pas dans le code, et les fins de ligne de Windows restent.
const surPlace = async t => { await p.click('#ated .cm-line:first-child'); await p.keyboard.press('Home'); await p.keyboard.press('Shift+End'); await p.keyboard.press('Control+i'); await p.waitForSelector('.cm-surplace input'); await p.keyboard.type(t); await p.keyboard.press('Enter'); };
await action('atouvre:win.js'); await jusqua(async () => /x = 1/.test(await p.innerText('#ated'))); await attends(300); R.push(['Désolé, je ne peux pas faire cela.']); await surPlace('fais'); note('sur place : ce que répond l’IA est dit, pas écrit', await jusqua(async () => /je ne peux pas/.test(await p.innerText('#toast'))) && !/Désolé/.test(lit(D, 'win.js')) && await p.isVisible('.cm-surplace')); await p.keyboard.press('Escape'); await attends(200);
R.push(['```js\nconst x = 100;\n```']); await surPlace('mets 100'); await p.waitForSelector('.cm-garde'); await p.click('.cm-garde'); note('sur place : les fins de ligne de Windows restent', await jusqua(() => lit(D, 'win.js') === 'const x = 100;\r\nconst y = 2;\r\n'));

// Une page sans couleur de fond : la photo est sur du blanc, et un trait qu'on dessine ne laisse pas de trace.
const s = createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end('<title>Nue</title><p>Bonjour'); }).listen(0, '127.0.0.1'); await new Promise(r => s.once('listening', r));
await action('raccfait:nav'); await p.fill('#atadr', `http://127.0.0.1:${s.address().port}/`); await p.press('#atadr', 'Enter'); await jusqua(() => a.evaluate(({ webContents }) => webContents.getAllWebContents().some(x => x.getType() === 'webview' && x.getTitle() === 'Nue'))); await attends(500); await action('desannoter'); await p.waitForSelector('#anc');
note('dessiner : la page sur du blanc', await p.$eval('#anc', c => [...c.getContext('2d').getImageData(c.width - 60, c.height - 60, 1, 1).data].join() === '255,255,255,255')); await p.evaluate(() => document.querySelector('#dlg').close());

// Petite fenêtre, l'éditeur au milieu : aucun bouton du haut n'en cache un autre.
await action('atdispo'); await taille(1000, 700); await attends(600);
{ const l = await p.evaluate(() => { const r = [...document.querySelectorAll('.top button, #fen button, #atd .att button')].filter(b => b.offsetParent || getComputedStyle(b.parentElement).position === 'fixed').map(b => [b.dataset.a || b.dataset.f, b.getBoundingClientRect()]).filter(x => x[1].width); return r.flatMap(([n, x], i) => r.slice(i + 1).filter(([, y]) => x.right > y.left + 1 && y.right > x.left + 1 && x.bottom > y.top + 1 && y.bottom > x.top + 1).map(([m]) => n + ' / ' + m)); }); note('petite fenêtre : rien ne se chevauche ' + l.join(', '), !l.length); } await photo('retours-etroit'); await taille(1600, 940); await action('atdispo');

// Fermée en pleine réponse : la discussion le dit, et « Réessayer » reprend la demande.
await action('atneuf'); ia.lent = 6000; R.length = 0; R.push(['Trop tard.']); await envoie('Coupé net'); await attends(900); await p.reload(); await p.waitForSelector('nav.side', { timeout: 15000 }); await attends(1000); await ouvrirFil('Coupé net'); await attends(400);
note('fermée en pleine réponse : c’est dit', /Réponse interrompue/.test(await corps()) && await p.isVisible('[data-a="refaire"]')); ia.lent = 100; R.length = 0; R.push(['Repris.']); await p.click('[data-a="refaire"]'); await attends(500); await calme(); note('fermée en pleine réponse : Réessayer répond', await jusqua(async () => /Repris\./.test(await corps())) && !/interrompue/.test(await corps()));
s.close(); await fin();
