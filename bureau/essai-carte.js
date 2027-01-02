// Les demandes d'accord en carte, dans la discussion : un vrai geste répond, rien d'autre ; la fenêtre de l'ordinateur reste en secours.
import { dossier, attends, note, ouvrir, jusqua } from './banc.js';

const D = dossier('carte', { 'a.js': 'const a = 1;\n', 'photos/un.txt': 'un\n', 'un.test.js': "const t = require('node:test'); t('un', () => {}); t('deux', () => {}); t('trois', () => { if (require('fs').existsSync('rate')) throw new Error('non'); });\n" }), { a, p, action, vus, R, envoie, calme, photo, projet, cartes, fin } = await ouvrir(D); await projet(); await action('atd'); cartes.pause = true; const n0 = await a.evaluate(() => globalThis.demandes.length);
const CT = process.platform === 'darwin' ? 'Meta' : 'Control', carte = () => p.waitForSelector('.carteac', { timeout: 15000 }), partie = () => jusqua(async () => !await p.$('.carteac'), 12), natives = () => a.evaluate(() => globalThis.demandes.length), der = () => JSON.stringify(vus.at(-1).messages.at(-1));
const demande = async (cmd, t = 'Lance') => { R.push([['lancer', { commande: cmd }]], ['Fini.']); await envoie(t); await carte(); };

await demande('node -e "console.log(40+2)"'); await attends(500);
const t = await p.innerText('.carteac'); note('la carte dit qui demande et montre la commande', /Bob veut lancer cette commande dans « carte »/.test(t) && t.includes('node -e "console.log(40+2)"') && /Lancer/.test(t) && /Refuser/.test(t)); await photo('carte-accord');
note('la fenêtre de l’ordinateur ne s’ouvre pas', await natives() === n0); note('la carte est au-dessus de la saisie, sans la couvrir', await p.evaluate(() => document.querySelector('.carteac').getBoundingClientRect().bottom <= document.querySelector('.say').getBoundingClientRect().top));
// Ni un clic fabriqué par un programme, ni une action de l'application (la voix passe par là) ne vaut accord.
await p.evaluate(() => { document.querySelector('.accb [data-acc="oui"]').click(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true })); }); await attends(500); note('un clic fabriqué ne répond pas', !!await p.$('.carteac') && vus.length === 1);
await p.click('.accb [data-acc="oui"]'); note('Lancer : la commande part, l’IA a le résultat', await partie() && await calme() && /42/.test(der()));
await demande('node -e "console.log(7)"'); await attends(500); await p.click('.accx'); note('la croix refuse', await partie() && await calme() && !/"7/.test(der()) && vus.length === 4);

// Au clavier : Ctrl + Entrée accepte, sauf si un message est en train de s'écrire.
await demande('node -e "console.log(11*11)"'); await attends(500); await p.fill('#say', 'un brouillon'); await p.focus('#say'); await p.keyboard.press(CT + '+Enter'); await attends(400); note('Ctrl + Entrée dans un message ne donne pas l’accord', !!await p.$('.carteac') && vus.length === 5);
if (await p.$('.fat')) await p.click('.fat [data-a^="sansrelance"]'); await p.fill('#say', ''); await p.keyboard.press(CT + '+Enter'); note('Ctrl + Entrée accepte quand rien n’est écrit', await partie() && await calme() && /121/.test(der()));

// La liste ouverte par « @ » s'en va avec le message : elle ne cache pas la carte.
R.push([['lancer', { commande: 'node -e "console.log(6)"' }]], ['Fini.']); await p.fill('#say', 'Lance @a.js'); await p.waitForSelector('#atprop'); await p.click('[data-a="send"]'); await carte(); await attends(500); note('la liste de fichiers ne reste pas devant la carte', !await p.$('#atprop')); await p.click('.accb [data-acc="oui"]', { timeout: 4000 }); await partie(); await calme();

// Ailleurs dans l'application, la carte suit ; une fenêtre ouverte par-dessus laisse la place à celle de l'ordinateur.
await demande('node -e "console.log(5*5)"'); await p.keyboard.press(CT + '+,'); note('dans les paramètres : la carte se pose en bas de la page', !!await p.waitForSelector('#accf .carteac', { timeout: 5000 }).catch(() => 0)); await photo('carte-ailleurs'); await attends(450); await p.click('#accf [data-acc="oui"]'); note('et répond de là', await jusqua(async () => /25/.test(der()), 20)); await p.keyboard.press('Escape'); await calme();
await a.evaluate(() => { globalThis.reponse = 0; }); R.push([['lancer', { commande: 'node -e "console.log(9*9)"' }]], ['Fini.']); await envoie('Lance'); await p.evaluate(() => { document.querySelector('#dlg').innerHTML = '<p>ouverte</p>'; document.querySelector('#dlg').showModal(); }); note('une fenêtre de l’application est ouverte : l’ordinateur demande', await jusqua(async () => await natives() === n0 + 1 && /81/.test(der()), 40)); await p.evaluate(() => document.querySelector('#dlg').close());
// « Arrêter » retire la question ; un accord vaut pour la même commande.
await calme(); await demande('node -e "console.log(3)"'); await action('stop'); note('arrêter : la carte s’en va avec la réponse', await jusqua(async () => !await p.$('#vif') && !await p.$('.carteac'), 12));
const n = vus.length; R.length = 0; R.push([['lancer', { commande: 'node -e "console.log(40+2)"' }]], ['Fini.']); await envoie('Encore'); note('la même commande n’est pas redemandée', await jusqua(async () => vus.length === n + 2, 30) && !await p.$('.carteac') && /42/.test(der()));

// Les couleurs : la carte est orange, le bouton bleu, et ce qui efface se voit en rouge, avec son nom.
const couleur = (s, k = 'backgroundColor') => p.$eval(s, (e, k) => getComputedStyle(e)[k], k);
await demande('rm -r photos && node --test'); await attends(500); note('couleurs : la carte est teintée d’orange, « Lancer » est en bleu de Bob', await couleur('.carteac') === 'rgb(58, 45, 23)' && await couleur('.accb [data-acc="oui"]') === 'rgb(61, 87, 255)' && !!await p.$('.accq svg'));
note('commande : seule la partie qui efface est en rouge, et la carte dit quoi', (await p.$$eval('.carteac mark', l => l.map(x => x.textContent))).join() === 'rm -r photos' && await p.textContent('.carteac pre') === 'rm -r photos && node --test' && await p.innerText('.accr') === 'Efface le dossier « photos »'); await photo('carte-efface');
await p.click('.accb [data-acc="oui"]'); await partie(); await calme(); await p.waitForSelector('.essv'); note('essais : une ligne verte à la fin de la réponse', /^Les 3 essais passent/.test(await p.innerText('.essv')) && !await p.$('.essv.ko') && !await p.$('[data-a="esscorrige"]'));
await demande('touch rate && node --test'); await attends(450); await p.click('.accb [data-acc="oui"]'); await partie(); await calme(); await p.waitForSelector('.essv.ko'); note('essais : ceux qui ne passent pas, et « Corriger »', /^1 essai sur 3 à corriger/.test(await p.$$eval('.essv', l => l.at(-1).innerText))); await photo('carte-essais');
R.push(['Corrigé.']); await p.click('[data-a="esscorrige"]'); await jusqua(() => /Des essais ne passent pas/.test(der()), 20); note('essais : « Corriger » le demande à l’IA, avec la commande', /Des essais ne passent pas/.test(der()) && der().includes('touch rate && node --test')); await calme();
await fin();
