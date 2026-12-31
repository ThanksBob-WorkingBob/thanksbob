// Sous une réponse, dans la vraie application : les logos (copier, épingler, écouter, question à part, branche, répondre) et la date.
import { dossier, attends, note, ouvrir } from './banc.js';

const D = dossier('atelier', { 'a.js': 'const a = 1;\n' }), { a, p, action, vus, R, dire, corps, photo, projet, fin } = await ouvrir(D); await projet(); await action('atd');
const rangs = () => p.$$('.gestes'), envoye = () => JSON.stringify(vus.at(-1).messages);
R.push(['La première réponse parle de pommes.\n\nPuis de poires.']); await dire('Question un'); R.push(['La seconde parle de cerises.']); await dire('Question deux');

note('en haut de la discussion : le titre, sans mascotte', /Question un/.test(await p.innerText('.crumb')) && !await p.$('.top .bob'));
await p.mouse.move(5, 5); await attends(300); const opac = () => p.$$eval('.gestes', l => l.map(t => +getComputedStyle(t.querySelector('.ge')).opacity)); note('au repos, les logos sont cachés ' + await opac(), (await opac()).join() === '0,0');
await p.hover('#log .ai >> nth=1'); await attends(300); note('la souris sur la dernière réponse montre ses logos, et eux seuls ' + await opac(), (await opac()).join() === '0,1'); await photo('messages-logos');
{ const l = await p.$$eval('.gestes >> nth=1', ([t]) => [...t.querySelectorAll('.ge')].map(b => [b.dataset.a.split(':')[0], b.title, b.offsetTop, b.offsetWidth])).catch(() => p.evaluate(() => [...[...document.querySelectorAll('.gestes')][1].querySelectorAll('.ge')].map(b => [b.dataset.a.split(':')[0], b.title, b.offsetTop, b.offsetWidth])));
  note('les sept logos, dans l’ordre, sur une ligne, chacun avec son nom', l.map(x => x[0]).join() === 'copy,epm,hear,msgpart,msgbranche,msgrep,skrep' && l.every(x => x[1] && x[2] === l[0][2] && x[3] === 32)); }
const heure = () => p.$eval('.gestes:last-of-type time, .gestes time', e => [...document.querySelectorAll('.gestes time')].at(-1).textContent); note('la date : ' + await heure(), await heure() === 'À l’instant');
await p.evaluate(() => { [...document.querySelectorAll('.gestes time')].at(-1).dataset.ts = Date.now() - 6 * 36e5; }); await p.waitForFunction(() => /6\s?h/.test([...document.querySelectorAll('.gestes time')].at(-1).textContent), null, { timeout: 25000 }).then(() => note('la date avance toute seule', true), () => note('la date avance toute seule', false));

await action('copy:1'); note('copier : tout le message', /pommes[\s\S]*poires/.test(await a.evaluate(({ clipboard }) => clipboard.readText())));
await action('epm:1'); await attends(200); note('épingler : le message le garde, la discussion le compte', await p.$eval('[data-a="epm:1"]', b => b.getAttribute('aria-pressed')) === 'true' && (await p.innerText('.epms')).trim() === '1');
await action('shut'); await p.click('.epms'); await attends(200); await photo('messages-epingles'); note('épinglés : la liste', /pommes/.test(await p.innerText('#dlg'))); await p.click('#dlg [data-a="versmsg:1"]'); await attends(300); note('épinglés : un clic y mène', await p.$eval('#log .ai', e => e.classList.contains('vise')));
await p.click('.epms'); await p.click('#dlg [data-a="epm:1"]'); await attends(200); note('désépingler : plus rien en haut', !await p.$('.epms') && !await p.$('#dlg[open]'));

// Répondre : à tout le message, ou au passage sélectionné.
await p.evaluate(() => { const e = [...document.querySelectorAll('#log .ai')][0].lastElementChild, r = document.createRange(); r.selectNodeContents(e); getSelection().removeAllRanges(); getSelection().addRange(r); });
await p.hover('#log .ai >> nth=0'); await p.click('[data-a="msgrep:1"]'); await attends(200); await photo('messages-repondre'); note('répondre : le passage choisi est au-dessus de la saisie', (await p.innerText('.citep')).trim() === 'Puis de poires.');
await p.click('[data-a="sanscite"]'); note('répondre : on peut changer d’avis', !await p.$('.citep')); await p.evaluate(() => getSelection().removeAllRanges()); await p.hover('#log .ai >> nth=0'); await p.click('[data-a="msgrep:1"]');
R.push(['Des poires mûres.']); await dire('Lesquelles ?'); note('répondre : l’IA reçoit le passage puis la demande', /replies to this part[\s\S]*> Puis de poires\.[\s\S]*Lesquelles \?/.test(envoye()) && !await p.$('.citep')); note('répondre : le message montre à quoi il répond', /pommes/.test(await p.innerText('.defil')));

// Une branche : la suite n'y est pas, l'originale ne change pas.
await p.hover('#log .ai >> nth=0'); await p.click('[data-a="msgbranche:1"]'); await attends(400); await photo('messages-branche'); let t = await corps(); note('branche : jusqu’à cette réponse, et elle dit d’où elle vient', /pommes/.test(t) && !/cerises/.test(t) && /Branche de « Question un »/.test(t));
R.push(['Suite de la branche.']); await dire('Autre chemin'); note('branche : son titre se distingue', /Question un \(2\)/.test(await p.innerText('nav.side'))); note('branche : l’IA connaît le début, pas la suite', /pommes/.test(envoye()) && !/cerises/.test(envoye())); await p.click('[data-a^="versfil:"]'); await attends(400); t = await p.innerText("#log"); note('branche : l’originale est intacte', /cerises/.test(t) && !/Suite de la branche/.test(t));

// Une question à part : à côté, en lecture seule, avec toute la discussion.
await p.hover('#log .ai >> nth=2'); await p.click('[data-a="msgpart:5"]'); await attends(500); note('à part : à côté de la discussion', await p.$$eval('.tuile', l => l.length) === 2 && await p.$eval('.tuile.la', e => /Question à part/.test(e.innerText)));
R.push(['Réponse à part.']); await dire('Et le prix ?'); note('à part : la réponse est sous les yeux', await p.evaluate(() => { const z = document.querySelector('.tuile.la .sc').getBoundingClientRect(), r = [...document.querySelectorAll('.tuile.la .ai')].at(-1).getBoundingClientRect(); return r.bottom <= z.bottom + 1 && r.top >= z.top; })); await photo('messages-apart'); const outils = (vus.at(-1).tools || []).map(x => x.name); note('à part : tout le contexte, sans pouvoir écrire ' + outils, /cerises/.test(envoye()) && !outils.some(x => /^(modifier|ecrire|lancer)/.test(x)));
const u = await p.$$eval('.tuile', l => l.map(x => x.innerText)); note('à part : l’originale ne change pas', !/Réponse à part/.test(u[0]) && /Réponse à part/.test(u[1])); await p.click('.tuile:nth-child(1) [data-a^="tuileseul"]'); await attends(300);
// Jamais posée, elle ne laisse rien.
const n = () => p.evaluate(() => document.querySelectorAll('nav.side .thr [data-a^="open:"]').length), av = await n(); await p.hover('#log .ai >> nth=2'); await p.click('[data-a="msgpart:5"]'); await attends(400); await p.click('.tuile:nth-child(1) [data-a^="tuileseul"]'); await attends(300); await action('atneuf'); await attends(400); note(`à part, jamais posée : rien ne reste ${av} ${await n()}`, await n() <= av + 1);
await fin();
