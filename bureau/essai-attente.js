// File d'attente, dans la vraie application : pièce jointe, discussion quittée, panne, « Arrêter et envoyer », reprise.
import { dossier, attends, note, ouvrir, jusqua } from './banc.js';

const D = dossier('attente', { 'a.js': 'const a = 1;\n' }), { p, action, vus, prepas, R, ia, corps, photo, projet, fin } = await ouvrir(D); await projet(); await action('atd');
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
// ---------- La deuxième IA : dès qu'un message attend, elle le prépare, puis ses notes partent avec lui ----------
note('pièce jointe et « Arrêter et envoyer » : pas de deuxième IA pour eux', !prepas.some(d => /Que montre-t-elle|Sixième/.test(JSON.stringify(d.messages.at(-1)))));
const sysP = () => JSON.stringify(prepas.at(-1).system), demP = () => JSON.stringify(prepas.at(-1).messages.at(-1)), outilsP = () => (prepas.at(-1).tools || []).map(x => x.name);
await action('new:code'); await action('atdossier'); await attends(1500); R.length = 0; prepas.length = 0;
ia.prepa = ['Compris : ajouter un bouton « Payer ».\n\nFichier concerné : `a.js`. Rien d’autre à prévoir.']; ia.lent = 4000; R.push(['Première réponse.'], ['Bouton ajouté.']); await ecrire('Explique a.js'); const v2 = vus.length; await ecrire('Ajoute un bouton Payer');
note('deuxième IA : elle part dès que le message attend', await jusqua(() => prepas.length === 1, 10) && /Queued message\. The person wrote/.test(sysP()) && /Ajoute un bouton Payer/.test(demP()));
note('deuxième IA : elle connaît la discussion', /Explique a\.js/.test(JSON.stringify(prepas.at(-1).messages)));
note('deuxième IA : aucun outil qui modifie ou lance', outilsP().length > 0 && outilsP().every(n => /^(lister|lire|chercher|chercher_sens|relations|documentation|competence|classeur|discussion)/.test(n)));
note('deuxième IA : ses notes se voient sous le message qui attend', await jusqua(async () => /Préparé : Compris : ajouter un bouton « Payer »\./.test(await p.innerText('.fat')), 10) && vus.length === v2); await photo('attente-preparee');
await p.click('.fat [data-a="fileprepa:0"]'); await attends(300); note('deuxième IA : les notes en entier, à la demande', /Fichier concerné/.test(await p.innerText('#dlg')) && /sans rien modifier/.test(await p.innerText('#dlg'))); await photo('attente-notes'); await p.keyboard.press('Escape'); await attends(200);
ia.lent = 120; note('deuxième IA : ses notes partent avec le message, vers l’IA de la discussion', await jusqua(() => vus.length === v2 + 1, 30) && /Ajoute un bouton Payer/.test(der()) && /another AI prepared it without changing anything/.test(der()) && /Fichier concerné/.test(der()) && await calme());
note('deuxième IA : sous le message parti, ce qu’elle a préparé', /Préparé par .+ pendant l’attente/.test(await p.innerText('#log')) && /Bouton ajouté\./.test(await p.innerText('#log'))); await p.click('#log .prepa summary'); await attends(200); await photo('attente-remise');
note('deuxième IA : rien d’elle dans le menu', !/Notes de la deuxième|Compris : ajouter/.test(await p.innerText('nav.side')) && (await p.$$('nav.side .thr [data-a^="open:"]')).length === await p.evaluate(() => new Set([...document.querySelectorAll('nav.side .thr [data-a^="open:"]')].map(b => b.dataset.a)).size));

// Elle n'a pas fini quand Bob est libre : le message l'attend, ou part tout de suite si la personne le demande.
ia.prepa = ['Notes lentes.']; ia.lentPrepa = 3500; ia.lent = 700; R.push(['Trois.'], ['Quatre.']); await ecrire('Message A'); const v3 = vus.length, p3 = prepas.length; await ecrire('Message B'); await jusqua(async () => !await p.$('#vif'), 10); await attends(300);
note('préparation plus longue que la réponse : le message l’attend', vus.length === v3 && !!await p.$('.fat [data-a="filepart"]')); await photo('attente-sans-attendre');
note('puis il part avec ses notes', await jusqua(() => vus.length === v3 + 1, 15) && /Notes lentes/.test(der()) && prepas.length === p3 + 1 && await calme());
R.push(['Cinq.'], ['Six.']); await ecrire('Message C'); const v4 = vus.length; await ecrire('Message D'); await jusqua(async () => !!await p.$('.fat [data-a="filepart"]'), 10); await p.click('.fat [data-a="filepart"]');
note('« Envoyer sans attendre » : il part tout de suite, sans notes', await jusqua(() => vus.length === v4 + 1, 6) && /Message D/.test(der()) && !/another AI prepared/.test(der()) && await calme());

// Retiré pendant sa préparation : elle s'arrête, rien ne part, et le suivant est préparé à son tour.
ia.lentPrepa = 1500; ia.lent = 5000; R.push(['Sept.'], ['Huit.']); await ecrire('Message E'); const v5 = vus.length, p5 = prepas.length; await ecrire('Message F'); await ecrire('Message G'); await attends(300);
note('une préparation à la fois, dans l’ordre', prepas.length === p5 + 1 && /Message F/.test(demP())); await p.click('.fat [data-a="sansrelance:0"]'); 
note('retiré pendant sa préparation : le suivant est préparé', await jusqua(() => prepas.length === p5 + 2 && /Message G/.test(demP()), 10)); ia.lent = 120; ia.lentPrepa = 120;
note('et seul celui qui reste part', await jusqua(() => vus.length === v5 + 1, 30) && /Message G/.test(der()) && await calme() && !/Message F/.test(await p.innerText('#log')));
await fin();
