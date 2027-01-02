// Les étapes annoncées par l'IA, dans la vraie application : la carte au-dessus de la saisie, ses signes en couleur, ses états, sa fin.
// À lancer : node essai-etapes.js
import { dossier, attends, note, ouvrir, jusqua } from './banc.js';

const D = dossier('etapes', { 'a.js': 'const a = 1;\n' }), { p, cartes, action, vus, R, ia, dire, envoie, calme, photo, projet, fin } = await ouvrir(D); await projet(); await action('atd');
const E = (...l) => [['etapes', { etapes: ['Lire le calcul du prix', 'Ajouter le bouton « Payer »', 'Lancer les essais'].slice(0, l.length).map((texte, i) => ({ texte, etat: l[i] })) }]];
const etats = () => p.$$eval('.ft .avance li', l => l.map(x => x.dataset.e).join('')).catch(() => ''), tete = () => p.innerText('.ft .avance .avt').catch(() => ''), sur = (s, t = 15) => jusqua(async () => await etats() === s, t);
const teinte = s => p.$eval(`.ft .avance li[data-e=${s}] .avs`, e => getComputedStyle(e).color);

// Une liste de trois étapes : la carte apparaît, suit la liste, et s'en va quand tout est fait.
ia.lent = 1500; cartes.pause = true;
R.push(E('doing', 'todo', 'todo'), [['lire', { chemin: 'a.js' }]], E('done', 'doing', 'todo'), [['lancer', { commande: 'node -p 1' }]], E('done', 'done', 'doing'), E('done', 'done', 'done'), ['Tout est fait.']); await envoie('Ajoute un bouton Payer');
note('la carte apparaît avec la liste', await sur('cvv') && /^3 étapes\s*$/.test(await tete()) && (await p.$$eval('.ft .avance li span', l => l.map(x => x.textContent))).join('|') === 'Lire le calcul du prix|Ajouter le bouton « Payer »|Lancer les essais');
note('elle est au-dessus de la saisie', await p.evaluate(() => document.querySelector('.ft .avance').getBoundingClientRect().bottom <= document.querySelector('#say').getBoundingClientRect().top));
note('l’outil est donné à l’IA comme un fait, sans rien lui demander', (() => { const o = vus[0].tools.find(x => x.name === 'etapes'); return !!o && /^Shows the person/.test(o.description) && !/\b(must|should|always|never)\b/i.test(o.description) && !/steps of the work/i.test(JSON.stringify(vus[0].system)); })());
const violet = await teinte('c'), gris = await teinte('v'), encre = await p.$eval('.ft .avance li[data-e=c] span', e => getComputedStyle(e).color);
note('l’étape en cours tourne, avec sa durée', await p.$eval('.ft .avance li[data-e=c] .avs', e => getComputedStyle(e).animationName) === 'tourne' && /\d\s*s/.test(await p.innerText('.ft .avance li[data-e=c] .avd')));
const lueur = s => p.$eval(s, e => { const x = getComputedStyle(e); return { n: x.animationName, c: x.webkitBackgroundClip || x.backgroundClip, f: x.webkitTextFillColor, i: x.backgroundImage, l: e.getBoundingClientRect().width }; });
{ const a = await lueur('.ft .avance li[data-e=c] span'), b = await lueur('.ft .avance li[data-e=v] span'), x0 = await p.$eval('.ft .avance li[data-e=c] span', e => getComputedStyle(e).backgroundPositionX); await attends(300);
  const x1 = await p.$eval('.ft .avance li[data-e=c] span', e => getComputedStyle(e).backgroundPositionX).catch(() => ''), ligne = await p.$eval('.ft .avance li[data-e=c]', e => getComputedStyle(e).backgroundImage + getComputedStyle(e).backgroundColor).catch(() => 'nonergba(0, 0, 0, 0)');
  note('une lueur violette glisse sur les mots de l’étape en cours, et sur eux seuls ' + x0 + ' ' + x1, a.n === 'lueur' && a.c === 'text' && a.f === 'rgba(0, 0, 0, 0)' && /183, 148, 255/.test(a.i) && x0 !== x1 && b.n === 'none' && b.i === 'none' && ligne === 'nonergba(0, 0, 0, 0)');
  await p.emulateMedia({ reducedMotion: 'reduce' }); note('moins d’animations : elle ne bouge plus', (await lueur('.ft .avance li[data-e=c] span')).n === 'none'); await p.emulateMedia({ reducedMotion: null }); }
note('une étape faite passe au vert, la suivante est en cours', await sur('fcv') && /3 étapes · 1 faite/.test(await tete())); const vert = await teinte('f'); await photo('etapes-cours');
note('en attendant votre accord, l’étape le dit, en orange', await sur('fav') && /attend votre accord/.test(await p.innerText('.ft .avance li[data-e=a]')) && !!await p.$('.carteac')); const orange = await teinte('a'); await photo('etapes-accord');
note('chaque état a sa couleur ' + [vert, violet, gris, orange].join(' '), new Set([vert, violet, gris, orange, encre]).size === 5);
{ const l = await p.$$eval('.ft .avance, .ft .avance *', l => l.filter(e => !e.closest('svg')).map(e => { const s = getComputedStyle(e); return parseFloat(s.borderTopWidth) === 0 && s.outlineStyle === 'none' && !/inset|0px 0px 0px [1-9]/.test(s.boxShadow) ? '' : `${e.tagName}.${e.className} ${s.borderTopWidth} ${s.outlineStyle} ${s.boxShadow}`; }).filter(Boolean)); note('aucun contour ' + l.join(' | '), !l.length); }
await p.click('.ft .avance .avt'); await attends(250); const plie = !await p.isVisible('.ft .avance ul') && await p.getAttribute('.ft .avance .avt', 'aria-expanded') === 'false'; await p.click('.ft .avance .avt'); await attends(250);
note('la carte se replie et se rouvre', plie && await p.isVisible('.ft .avance ul') && await p.getAttribute('.ft .avance .avt', 'aria-expanded') === 'true');
cartes.pause = false; note('après l’accord, elle reprend', await sur('ffc', 20) && /3 étapes · 2 faites/.test(await tete()));
await calme(); await attends(400); note('tout est fait : la carte s’en va', !await p.$('.ft .avance') && /Tout est fait\./.test(await p.innerText('#log')));
note('les étapes annoncées ne se mêlent pas à ce que l’IA a fait', !/etapes/.test(await p.$eval('#log', e => e.textContent)));

// La réponse finit avant la liste : ce qui reste se voit, plus rien ne tourne ; un nouveau message l'efface.
ia.lent = 500; R.push(E('done', 'doing', 'todo'), ['Je m’arrête là.']); await dire('Continue');
note('réponse finie avant la liste : la carte reste, rien n’est « en cours »', await etats() === 'fvv' && /3 étapes · 1 faite/.test(await tete()) && !await p.$('.ft .avance .avs.c')); await photo('etapes-reste');
R.push(['De rien.']); await dire('Merci'); note('un nouveau message : la carte s’en va', !await p.$('.ft .avance'));

// Une seule étape : pas de carte.
R.push(E('doing'), ['Fait.']); await envoie('Une petite chose'); await attends(900); const seule = !await p.$('.ft .avance'); await calme();
note('une seule étape : pas de carte', seule && !await p.$('.ft .avance'));
await fin();
