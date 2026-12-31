// File d'attente, dans la vraie application : pièce jointe, discussion quittée, panne, « Arrêter et envoyer », reprise.
import { dossier, attends, note, ouvrir, jusqua } from './banc.js';

const D = dossier('attente', { 'a.js': 'const a = 1;\n' }), { p, action, vus, R, ia, corps, photo, projet, fin } = await ouvrir(D); await projet(); await action('atd');
const ecrire = async (t, touche = 'Enter') => { await p.fill('#say', t); await p.keyboard.press(touche); await attends(200); }, der = () => JSON.stringify(vus.at(-1).messages.at(-1)), calme = () => jusqua(async () => !await p.$('#vif') && !await p.$('.fat'), 30);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

// Une image jointe pendant la réponse attend avec son message, et part avec lui.
ia.lent = 6000; R.push(['Un.'], ['Deux.']); await ecrire('Premier');
{ const [z] = await Promise.all([p.waitForEvent('filechooser'), action('joindre')]); await z.setFiles({ name: 'capture.png', mimeType: 'image/png', buffer: PNG }); } await jusqua(async () => /capture/.test(await p.innerText('.ft')), 10); await ecrire('Que montre-t-elle ?');
await photo('attente-image'); note('pièce jointe : elle attend avec son message', /capture\.png/.test(await p.innerText('.fat'))); 
ia.lent = 120; note('pièce jointe : partie avec lui', await jusqua(() => /Que montre-t-elle/.test(der()), 30) && /"type":"image"/.test(der()) && await calme());

// La personne ouvre une autre discussion : la file avance quand même.
ia.lent = 2000; R.push(['Trois.'], ['Quatre.']); await ecrire('Troisième'); await ecrire('Quatrième'); await action('atneuf'); await attends(300); ia.lent = 120;
note('discussion quittée : le message en attente part', await jusqua(async () => /Quatrième/.test(der()), 20)); await attends(800); await p.click('nav.side .thr [data-a^="open:"]'); await attends(400); note('discussion quittée : la réponse y est', /Quatre\./.test(await corps()));

// « Arrêter Bob et envoyer » : ce message passe devant, le reste de la file suit.
await action('rgatb:ctrlinverse'); ia.lent = 2500; R.push(['Cinq.'], ['Six.'], ['Sept.']); await ecrire('Cinquième'); await ecrire('Septième'); const n = vus.length; await ecrire('Sixième', 'Control+Enter'); ia.lent = 120;
note('arrêter et envoyer : le message passe devant, la file suit', await jusqua(async () => vus.length === n + 2, 20) && await calme() && /Sixième/.test(JSON.stringify(vus.at(-2).messages.at(-1))) && /Septième/.test(der()));

// « Arrêter » met la file en pause ; « Reprendre » la relance.
R.length = 0; ia.lent = 2500; R.push(['Huit.']); await ecrire('Huitième'); await ecrire('Neuvième'); await action('stop'); await jusqua(async () => !await p.$('#vif'), 10); await attends(400); const m = vus.length;
note('arrêter : la file est en pause', /File en pause : 1/.test(await p.innerText('.fat')) && vus.length === m); await photo('attente-pause'); ia.lent = 120; R.length = 0; R.push(['Neuf.']); await p.click('[data-a="filereprend"]');
note('reprendre : la suite part', await jusqua(async () => vus.length === m + 1, 10) && await calme() && /Neuvième/.test(der()));
await fin();
