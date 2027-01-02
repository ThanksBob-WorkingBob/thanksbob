// Les façons de travailler avec Bob dans la vraie application : question, plan, relecture par passage, points de retour, plusieurs agents en même temps.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { attends, dossier, git, jusqua, note, ouvrir } from './banc.js';

const D = dossier('atelier', { 'a.js': 'const a = 1;\n// milieu\n// milieu\n// milieu\n// milieu\nconst b = 2;\n', 'LISEZ.md': '# Atelier\n' });
const { p, action, vus, R, ia, dire, envoie, calme, corps, recu, photo, projet, fin } = await ouvrir(D), lit = f => readFileSync(join(D, f), 'utf8');
await projet(); await action('atd');

// ---------- Question ----------
await p.click('.sousay [data-a="plan:q"]'); note('question : le mode est choisi', await p.getAttribute('.sousay [data-a="plan:q"]', 'aria-pressed') === 'true');
R.push([['lire', { chemin: 'a.js' }]], ['`a` vaut 1.']); await dire('Que vaut a ?'); const q = vus.at(-1);
note('question : aucun outil pour écrire ou lancer', !q.tools.some(t => /^(modifier|ecrire|lancer|page_|appareil)/.test(t.name)) && q.tools.some(t => t.name === 'lire') && /Question mode/.test(JSON.stringify(q.system))); note('question : pas de plan à réaliser', !await p.$('[data-a="planok"]')); await photo('agents-question');

// ---------- Plan ----------
await p.click('.sousay [data-a="plan"]'); note('plan : un mode à la fois', await p.getAttribute('.sousay [data-a="plan:q"]', 'aria-pressed') === 'false');
R.push(['But : changer a.\n\n1. Mettre a à 10.\n\n```questions\n[{"q":"Et b ?","o":["Le laisser","Le doubler"]},{"q":"Des essais ?","o":["Oui","Non"]}]\n```']); await dire('Change a');
note('plan : les questions deviennent un formulaire', await p.$$eval('.pqs fieldset', l => l.length) === 2 && !/```questions/.test(await corps())); await p.click('.pqs label:has-text("Le doubler")'); await p.fill('#pqt1', 'Plus tard'); await photo('agents-plan');
R.push(['But : changer a et b.\n\n1. Mettre a à 10.\n2. Mettre b à 4.']); await p.click('[data-a="planrep"]'); await attends(700); await calme(); note('plan : les réponses partent', /Et b \?\\n→ Le doubler\\n\\nDes essais \?\\n→ Plus tard/.test(recu()));
await p.click('[data-a="planmodif"]'); await p.fill('#plt', 'But : changer a et b.\n\n1. Mettre a à 11.\n2. Mettre b à 4.'); await p.click('[data-a="planmodifok"]'); await attends(300); note('plan : il se modifie', /Mettre a à 11/.test(await corps()));
R.push([['modifier', { chemin: 'a.js', avant: 'a = 1', apres: 'a = 11' }], ['modifier', { chemin: 'a.js', avant: 'b = 2', apres: 'b = 4' }], ['ecrire', { chemin: 'neuf.js', contenu: 'export {};\n' }]], ['C’est fait.']); await p.click('[data-a="planok"]'); await attends(900); await calme(); await attends(300);
note('plan : c’est le plan modifié qui part', /Mettre a à 11/.test(JSON.stringify(vus.at(-2).messages.at(-1)))); note('plan : rien sur le disque sans accord', lit('a.js').includes('a = 1;'));

// ---------- Passage par passage ----------
await p.click('.enreg [data-a="relire"]'); await p.waitForSelector('.rlf'); note('relire : trois passages, deux fichiers', await p.$$eval('.rlf', l => l.length) === 2 && await p.$$eval('.rlm', l => l.length) === 2); await p.click('[data-a="rlk:0.1:0"]'); await photo('agents-relire');
await p.click('[data-a="rlk:1:0"]'); await attends(400); note('relire : le compte est dit', await p.innerText('[data-a="rlok"]') === 'Appliquer' && /^1 gardé\s+2 refusés$/.test(await p.innerText('.rlfin span'))); note('relire : « Garder » est vert, « Refuser » rouge', (await p.$$eval('.rlz .seg0 [aria-pressed="true"]', l => l.map(e => e.textContent + getComputedStyle(e).backgroundColor))).every(x => x === 'Garderrgb(26, 127, 55)' || x === 'Refuserrgb(182, 35, 36)')); await p.click('[data-a="rlok"]'); await jusqua(() => /a = 11/.test(lit('a.js')));
note('relire : seul ce qui est gardé est écrit', /a = 11/.test(lit('a.js')) && /b = 2/.test(lit('a.js')) && !existsSync(join(D, 'neuf.js')));

// ---------- Points de retour ----------
await action('atacces'); await p.click('[data-a="ataccesok:auto"]'); await attends(300); writeFileSync(join(D, 'moi.txt'), 'écrit par moi');
R.push([['modifier', { chemin: 'a.js', avant: 'b = 2', apres: 'b = 5' }], ['ecrire', { chemin: 'autre.js', contenu: 'x\n' }]], ['Écrit.']); await dire('Mets b à 5'); note('point : Bob a écrit', /b = 5/.test(lit('a.js')) && existsSync(join(D, 'autre.js')));
await p.locator('.wrap').last().hover(); await photo('agents-point'); await p.locator('.ptr').last().click(); await p.waitForSelector('[data-a^="pointok"]'); await attends(200); await photo('agents-point-accord'); note('point : les fichiers touchés sont dits', /a\.js/.test(await p.innerText('#dlg')) && /autre\.js/.test(await p.innerText('#dlg')) && !/moi\.txt/.test(await p.innerText('#dlg')));
await p.locator('#dlg [data-a^="pointok"]').first().click(); await jusqua(() => /b = 2/.test(lit('a.js'))); note('point : les fichiers reviennent, le reste ne bouge pas', /a = 11/.test(lit('a.js')) && !existsSync(join(D, 'autre.js')) && lit('moi.txt') === 'écrit par moi' && !/point/.test(git(D, 'for-each-ref')));
await p.click('#toast button'); await jusqua(() => /b = 5/.test(lit('a.js'))); note('point : annuler le retour', /b = 5/.test(lit('a.js')) && existsSync(join(D, 'autre.js')));
const nb = await p.$$eval('#log .me', l => l.length); await p.locator('.wrap').last().hover(); await p.locator('.ptr').last().click(); await p.waitForSelector('[data-a^="pointok"]'); await p.locator('#dlg [data-a$=":1"]').click(); await jusqua(async () => (await p.$$eval('#log .me', l => l.length)) === nb - 1); note('point : la discussion repart d’ici', await p.inputValue('#say') === 'Mets b à 5' && await p.$$eval('#log .me', l => l.length) === nb - 1); await p.fill('#say', '');

// ---------- Plusieurs agents ----------
ia.lent = 3500; R.push(d => ['Réponse à : ' + d.messages.at(-1).content.slice(-3)], d => ['Réponse à : ' + d.messages.at(-1).content.slice(-3)]); await envoie('Question UN'); await attends(600);
await action('atneuf'); note('agents : une discussion neuve pendant que l’autre travaille', !await p.$('#vif') && !!await p.$('#say')); await p.click('.say [data-a="ia"]'); await p.waitForSelector('.cim'); await p.fill('#ciq', 'haiku'); await p.keyboard.press('Enter'); await attends(400); await envoie('Question DEUX'); await attends(700);
note('agents : deux travaillent en même temps', await p.$$eval('nav.side .thr .sig', l => l.filter(x => x.dataset.k === 'run').length) === 2 || (console.log(await p.$$eval('nav.side .thr .sig', l => l.map(x => x.dataset.k).join())), false)); await photo('agents-deux'); await calme(); await jusqua(async () => (await p.$$eval('nav.side .thr .sig', l => l.filter(x => x.dataset.k === 'run').length)) === 0);
note('agents : chacun sa réponse', /Réponse à : EUX/.test(await corps()) && !/Réponse à :\s+UN/.test(await p.innerText('#log'))); note('agents : chacun son IA', new Set(vus.slice(-2).map(x => x.model)).size === 2);
await p.locator('nav.side .thr [data-a^="open:"]:not([aria-current])').first().click(); await attends(400); note('agents : la première a la sienne, et son IA revient', /Réponse à :\s+UN/.test(await p.innerText('#log')) && /Opus/.test(await p.innerText('.say'))); ia.lent = 120;

// ---------- Arrêter une commande lancée par Bob ----------
const ouvrirFil = t => p.evaluate(t => [...document.querySelectorAll('.thr button')].find(b => b.innerText.includes(t)).click(), t);
await action('atneuf'); R.length = 0; R.push([['lancer', { commande: 'node -e "setTimeout(()=>{},600000)"' }]], ['Jamais dit.']); await envoie('Lance une commande sans fin');
note('arrêter : la commande de Bob tourne', await jusqua(() => p.$('#atsor [data-a^="atarrete"]')) && !!await p.$('#vif')); await attends(500); await p.click('[data-a="stop"]');
note('arrêter : le bouton de la discussion arrête la commande et rend la main', await jusqua(async () => !await p.$('#vif') && !await p.$('#atsor [data-a^="atarrete"]'), 16) && !/Jamais dit/.test(await corps())); R.length = 0; await action('atterm');

// ---------- Deux discussions, le même fichier ----------
// Écriture directe, en même temps : chaque carte ne compte que ce que sa discussion a changé.
{ const f = d => { const m = JSON.stringify(d.messages); return m.includes('tool_result') ? ['Fait.'] : m.includes('agent UN') ? [['modifier', { chemin: 'a.js', avant: 'a = 11', apres: 'a = 111' }]] : [['modifier', { chemin: 'a.js', avant: 'b = 2', apres: 'b = 222' }]]; }; R.push(f, f, f, f); }
await action('atneuf'); ia.lent = 1500; await envoie('agent UN change a'); await attends(250); await action('atneuf'); await attends(250); await envoie('agent DEUX change b');
note('même fichier, deux agents : les deux changements sont écrits', await jusqua(() => /a = 111/.test(lit('a.js')) && /b = 222/.test(lit('a.js'))) || (console.log(lit('a.js'), await corps()), false)); await attends(2500); await calme(); await attends(600); ia.lent = 120;
note('même fichier : la carte de la seconde compte sa ligne', /a\.js\s+\+1 −1/.test(await p.innerText('#log'))); await ouvrirFil('agent UN'); await attends(600);
note('même fichier : la carte de la première aussi, pas celle de l’autre', /a\.js\s+\+1 −1/.test(await p.innerText('#log')) || (console.log(await p.innerText('#log')), false));
// Avec accord : deux propositions à deux endroits du fichier. La seconde acceptée se réunit avec la première ; au même endroit, elle est refusée.
await action('atacces'); await p.click('[data-a="ataccesok:demande"]'); await attends(300); R.length = 0;
await action('atneuf'); R.push([['modifier', { chemin: 'a.js', avant: 'a = 111', apres: 'a = 1000' }]], ['A prêt.']); await dire('proposition A sur a');
await action('atneuf'); R.push([['modifier', { chemin: 'a.js', avant: 'b = 222', apres: 'b = 5000' }]], ['B prêt.']); await dire('proposition B sur b');
await action('atneuf'); R.push([['modifier', { chemin: 'a.js', avant: 'b = 222', apres: 'b = 7' }]], ['C prêt.']); await dire('proposition C sur b');
await ouvrirFil('proposition B'); await attends(500); await p.click('[data-a="atecrit"]'); note('deux propositions : la première acceptée est écrite', await jusqua(() => /a = 111;/.test(lit('a.js')) && /b = 5000/.test(lit('a.js')))); await attends(600);
await ouvrirFil('proposition A'); await attends(500); await p.click('[data-a="atecrit"]'); note('deux propositions : la seconde se réunit avec elle', await jusqua(() => /a = 1000;/.test(lit('a.js')) && /b = 5000/.test(lit('a.js'))) || (console.log(lit('a.js'), await p.innerText('#toast')), false)); await attends(600);
await ouvrirFil('proposition C'); await attends(500); await p.click('[data-a="atecrit"]'); note('deux propositions : au même endroit, rien n’est écrit et c’est dit', await jusqua(async () => /a changé entre-temps/.test(await p.innerText('#toast'))) && /b = 5000/.test(lit('a.js')) && !/b = 7/.test(lit('a.js')));
await fin();
