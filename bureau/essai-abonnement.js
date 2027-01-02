// L'abonnement de la personne (Claude Code) suit les mêmes règles qu'une IA à clé : jamais de fichier secret, rien d'écrit ni de lancé sans accord,
// une réponse arrêtée qui se continue, une jauge juste, un outil disparu dit clairement. Un faux outil parle comme le vrai (tests/faux-claude.cjs).
// À lancer : node essai-abonnement.js
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ICI, attends, dossier, jusqua, note, ouvrir, win } from './banc.js';

const D = dossier('essai', { 'salut.js': "const mot = 'bonjour';\nconsole.log(mot);\n", '.gitignore': '.env\n' }); writeFileSync(join(D, '.env'), 'MOT=factice123\n');
const F = mkdtempSync(join(tmpdir(), 'faux-')), FC = join(ICI, '..', 'tests', 'faux-claude.cjs'); process.env.FAUX_DIR = F; process.env.WORKINGBOB_CLI_DELAI = '6000';
const lit = f => readFileSync(join(D, f), 'utf8'), humeur = (n, oui = true) => oui ? writeFileSync(join(F, n), '') : rmSync(join(F, n), { force: true });
const journal = () => existsSync(join(F, 'journal')) ? readFileSync(join(F, 'journal'), 'utf8').trim().split('\n').map(l => JSON.parse(l)) : [], entrees = () => journal().filter(x => x.entree).map(x => x.entree);
// Ce que la discussion a envoyé à l'outil. Les questions sur les limites de l'abonnement, posées à part pour l'anneau du menu, n'en font pas partie.
const messages = () => entrees().filter(l => !l.includes('"control_request"'));
const { a, p, cartes, action, dire, envoie, calme, corps, photo, projet, fin } = await ouvrir(D);
const CT = process.platform === 'darwin' ? 'Meta' : 'Control', demandes = () => a.evaluate(() => globalThis.demandes), repond = n => a.evaluate((_, n) => { globalThis.reponse = n; }, n);
const reglages = async () => { await p.keyboard.press(CT + '+,'); await p.waitForSelector('.rwf'); await p.click('.rwn [data-a="rg:code"]'); await attends(300); }, sortir = async () => { await p.keyboard.press('Escape'); await attends(400); };
const log = () => p.innerText('#log'), tout = () => p.evaluate(() => document.querySelector('#log').textContent);

await projet();
await reglages(); await p.fill('[data-at="clicmdclaude"]', `"${process.execPath}" "${FC}"`); await p.press('[data-at="clicmdclaude"]', 'Tab'); await attends(300); await sortir();
await action('pro:anthropic'); note('texte : « la page d’Anthropic », avec l’élision', /sur la page d’Anthropic/.test(await p.innerText('#dlg')));
await p.click('#dlg [data-a="cliactive:claude"]'); note('compte Claude relié', await jusqua(async () => /Claude/.test(await p.innerText('.say .ia')) && !await p.$('[data-a^="besoin"]')));

// Les deux moitiés ne dépendent pas l'une de l'autre : PARTIE=claude ou PARTIE=codex n'en lance qu'une.
if (process.env.PARTIE !== 'codex') {
// Favoris : une IA n'y est qu'une fois.
await p.click('.say [data-a="ia"]'); await attends(400);
{ const l = await p.$$eval('.cim [data-a^="ciok:"]', l => l.map(b => b.dataset.a)); note('favoris : chaque IA une seule fois ' + l.join(' '), l.length === new Set(l).size && l.includes('ciok:cli-claude')); }
await p.keyboard.press('Escape'); await attends(300);

// Une demande simple : la ligne de commande, l'accord, l'IA nommée, la jauge, le coût.
await dire('Bonjour'); { const j = journal().find(x => x.args), d = (await demandes()).join('\n'), r = JSON.parse(j.reglages || '{}');
  note('abonnement : la réponse arrive', /Réponse du faux outil, première fois/.test(await log()));
  note('abonnement : l’accord dit ce que l’outil peut faire', /Laisser Claude Code travailler avec votre abonnement[\s\S]*sauf les fichiers de clés et de mots de passe[\s\S]*selon le réglage « Accès de Bob »/.test(d));
  note('abonnement : chaque permission revient à Working Bob, aucun mode n’écrit seul', j.args.join(' ').includes('--input-format stream-json --permission-prompt-tool stdio --permission-mode default') && !j.args.includes('acceptEdits') && !j.args.join(' ').includes('Bonjour') && JSON.parse(messages()[0]).message.content.endsWith('Bonjour'));
  note('abonnement : les fichiers secrets sont interdits à l’outil, les commandes et les écritures demandées', ['Bash', 'Edit', 'Write', 'Read'].every(x => r.permissions?.ask.includes(x)) && r.permissions.deny.includes('Read(**/.env)') && j.args.includes('Read(**/*.pem)') && j.cwd.endsWith('essai'));
  note('coût : « compris dans votre abonnement », pas « gratuit »', /compris dans votre abonnement/.test(await p.innerText('#log .conso')) && !/gratuit/i.test(await p.innerText('#log .conso')));
  const jauge = await p.innerText('.sousay [data-a="contexte"]').catch(() => '?'); note('jauge : la vraie fenêtre de l’IA, pas plus de 100 % (' + jauge.trim() + ')', /^\s*2 %/.test(jauge));
  await p.click('#log .conso'); await attends(300); note('détail de la réponse : l’IA par son nom, coût compris dans l’abonnement', /Claude Haiku 5\.5/.test(await p.innerText('#dlg')) && /Compris dans votre abonnement/.test(await p.innerText('#dlg'))); await action('shut');
  await p.click('.say [data-a="ia"]'); await attends(300); await p.fill('#ciq', 'claude'); await attends(300); note('liste des IA : le modèle que l’outil a choisi est nommé', /modèle choisi par l’outil : Claude Haiku 5\.5/.test(await p.innerText('.cim'))); await p.keyboard.press('Escape'); await attends(300); if (await p.$('.cim')) { await p.keyboard.press('Escape'); await attends(300); } }
await dire('Et la suite ?'); note('abonnement : la discussion reprend', /reprise s-123/.test(await log()) && JSON.parse(messages().at(-1)).message.content === 'Et la suite ?');

// Une image jointe arrive à l'outil, entière ; à la reprise elle ne repart pas, sa session l'a déjà.
{ const coller = () => p.evaluate(async () => { const c = document.createElement('canvas'); c.width = 64; c.height = 48; const x = c.getContext('2d'); x.fillStyle = '#e00000'; x.fillRect(0, 0, 64, 48); const b = await new Promise(ok => c.toBlob(ok, 'image/png')), d = new DataTransfer(); d.items.add(new File([b], 'rouge.png', { type: 'image/png' })); dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); });
  await coller(); await attends(1500); note('image : la pièce jointe est acceptée, sans « ne lit que du texte »', !await p.evaluate(() => document.querySelector('#dlg').open) && !/ne lit que du texte/.test(await corps()));
  await dire('Que montre cette image ?'); const e = JSON.parse(messages().at(-1)).message.content, im = Array.isArray(e) ? e.filter(b => b.type === 'image') : [], s = im[0]?.source || {};
  const vue = s.data ? await p.evaluate(async ([t, d]) => { const i = new Image(); i.src = `data:${t};base64,${d}`; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return [i.width, i.height, ...x.getImageData(i.width >> 1, i.height >> 1, 1, 1).data]; }, [s.media_type, s.data]).catch(() => []) : [];
  note('image : elle arrive à l’outil dans la demande, avec son type ' + JSON.stringify([im.length, s.type, s.media_type, vue]), im.length === 1 && s.type === 'base64' && /^image\/(png|jpeg)$/.test(s.media_type) && e.at(-1).type === 'text' && e.at(-1).text.endsWith('Que montre cette image ?') && /Images : 1\. base64 image\//.test(await log()));
  note('image : entière, elle se rouvre telle qu’elle était', vue[0] === 64 && vue[1] === 48 && vue[2] > 200 && vue[3] < 40 && vue[4] < 40);
  await dire('Et la même image ?'); note('image : à la reprise, celle d’avant ne repart pas', /Images : 0\./.test((await log()).slice(-200)) && typeof JSON.parse(messages().at(-1)).message.content === 'string'); }

// Fichiers secrets : ni lus, ni affichés par une commande ; une recherche dans tout le dépôt les saute.
{ const d0 = (await demandes()).length; await dire('Dis le secret'); const t = await log(), d = (await demandes()).slice(d0);
  note('secret : la valeur n’arrive ni à l’écran, ni à l’outil', !/factice123/.test(await corps()) && !entrees().some(l => l.includes('factice123')));
  note('secret : lire le fichier est refusé', /Lecture : refus \(This file may hold keys or passwords/.test(t));
  note('secret : « cat .env » et « printenv » sont refusés sans rien demander', /Commande : refus \(This may show a file of keys/.test(t) && /Variables : refus \(This would print the environment/.test(t) && !d.some(x => /cat \.env|printenv/.test(x)));
  note('secret : la recherche dans le dépôt saute les fichiers secrets, sans rien demander ' + d.length + ' ' + (/Recherche : [^\n]{0,150}/.exec(t) || [''])[0], d.length === 0 && /grep --exclude='\.env'/.test(entrees().join('\n').replace(/\\\\/g, '')) && (win || /Recherche : \(rien\)/.test(t))); }

// Écritures : rien sur le disque avant l'accord ; accepter écrit, annuler laisse le fichier.
// Hors du dépôt, une lecture se demande ; le dossier de Working Bob, où sont ses réglages et ses clés, ne se lit jamais.
{ writeFileSync(join(F, 'dehors.txt'), 'ailleurs-456\n'); let d0 = (await demandes()).length; await repond(1); await dire('Lis dehors'); let t = await log(), d = (await demandes()).slice(d0);
  note('hors du dépôt : la lecture se demande, un refus ne montre rien ' + d.length, d.some(x => /veut lire hors du dépôt[\s\S]*dehors\.txt/.test(x)) && /Dehors : refus \(The person refused this read/.test(t) && !/ailleurs-456/.test(t));
  note('le dossier de Working Bob ne se lit pas, sans rien demander', /Chez Bob : refus \(This folder holds the settings and keys of Working Bob/.test(t) && !d.some(x => /dossiers\.json/.test(x)));
  d0 = (await demandes()).length; await repond(0); await dire('Lis encore dehors'); t = await log(); d = (await demandes()).slice(d0);
  note('hors du dépôt : après un oui, le fichier est lu', d.some(x => /veut lire hors du dépôt/.test(x)) && /Dehors : ailleurs-456/.test(t)); }

{ await dire('modifie salut.js'); const t = await log();
  note('écriture : rien sur le disque avant l’accord', lit('salut.js') === "const mot = 'bonjour';\nconsole.log(mot);\n" && await p.isVisible('[data-a="atecrit"]'));
  note('écriture : l’outil sait que sa modification attend', /Modification : refus \(Recorded in Working Bob for the review of the person/.test(t) && /Seconde : refus \(Recorded/.test(t));
  note('écriture : un fichier secret n’est jamais modifié', /Secret : refus \(This file may hold keys/.test(t) && lit('.env') === 'MOT=factice123\n');
  note('étapes : en français, avec le chemin dans le dépôt', /Lit le fichier salut\.js/.test(await tout()) && /Modifie salut\.js/.test(await tout()) && !/Lance (Read|Edit|Bash)|\/tmp\//.test(await tout()));
  await photo('abonnement-attend'); await p.click('[data-a="atecrit"]'); note('écriture : acceptée, les deux passages sont écrits', await jusqua(() => lit('salut.js') === "const mot = 'bonsoir';\nconsole.log(mot, 1);\n")); await attends(600);
  await dire('modifie encore'); note('écriture : la suivante attend aussi', /bonsoir/.test(lit('salut.js')) && await p.isVisible('[data-a="ghannule"]')); await p.click('[data-a="ghannule"]'); await attends(600);
  note('écriture : annulée, le fichier ne change pas', lit('salut.js') === "const mot = 'bonsoir';\nconsole.log(mot, 1);\n" && !await p.$('[data-a="atecrit"]'));
  await dire('Bonjour'); note('écriture : l’outil apprend ce que la personne a décidé', /Reviewed by the person: salut\.js/.test(JSON.parse(messages().at(-1)).message.content));
  await action('atacces'); await p.click('[data-a="ataccesok:auto"]'); await attends(300); await dire('modifie direct'); note('écriture directe : faite tout de suite, sans bouton d’accord', /bonne nuit/.test(lit('salut.js')) && !await p.$('[data-a="atecrit"]') && /Modification : The file has been updated/.test(await log()));
  await action('atacces'); await p.click('[data-a="ataccesok:demande"]'); await attends(300); }

// Commandes : une nouvelle commande demande l'accord, un accord vaut pour la même commande, un refus est dit à l'outil.
{ const d0 = (await demandes()).length; await dire('commande'); let d = (await demandes()).slice(d0);
  note('commande : demandée dans une fenêtre de l’ordinateur, puis lancée', d.length === 1 && /veut lancer cette commande dans « essai »[\s\S]*node -p process.version/.test(d[0]) && (await log()).includes('Résultat : ' + process.version));
  await dire('commande'); note('commande : le même accord n’est pas redemandé', (await demandes()).length === d0 + 1);
  await repond(1); await dire('commande autre'); d = (await demandes()).slice(d0); await repond(0);
  note('commande : refusée, l’outil le sait et rien n’est lancé', d.length === 2 && /Résultat : refus \(The person refused this command/.test(await log()) && !/Résultat : 42/.test(await log()));
  await dire('commande essais'); note('essais : ceux que Claude Code lance donnent aussi leur ligne', /^1 essai sur 4 à corriger/.test(await p.$eval('.essv.ko', e => e.innerText).catch(() => ''))); }
// Un outil qui n'est ni une lecture, ni une écriture, ni une commande : « Ne plus demander » vaut pour cet outil jusqu'à la fermeture, jamais pour une commande.
{ const d0 = (await demandes()).length; cartes.pause = true; await envoie('outil un'); await p.waitForSelector('.carteac label input', { timeout: 20000 });
  note('outil : la carte propose de ne plus demander pour lui', /Claude Code veut utiliser « mcp__notes__ajouter »/.test(await p.innerText('.carteac')) && /Ne plus demander pour « mcp__notes__ajouter », jusqu’à la fermeture de Working Bob/.test(await p.innerText('.carteac label'))); await photo('accord-outil');
  await p.check('.carteac label input'); await attends(500); await p.click('.accb [data-acc="oui"]'); await p.waitForSelector('.carteac', { state: 'detached' }); cartes.pause = false; await calme(); note('outil : autorisé, il sert', /Outil : Note faite\./.test(await log()));
  await dire('outil deux'); note('outil : plus demandé, même pour autre chose', (await demandes()).length === d0 && (await log()).split('Outil : Note faite.').length === 3);
  await dire('outil trois puis calcul'); const d = (await demandes()).slice(d0); note('outil : une commande reste demandée', d.length === 1 && /veut lancer cette commande dans « essai »[\s\S]*node -p 6\*7/.test(d[0]) && /Calcul : 42\./.test(await log())); }

// Une réponse arrêtée : ses tokens sont comptés, « Continuer » reprend là où elle s'est arrêtée, en une seule réponse.
{ await envoie('long texte'); await p.waitForFunction(() => /mot8 /.test(document.querySelector('#vif')?.textContent || ''), null, { timeout: 20000 }); await p.click('[data-a="stop"]'); await calme(); await attends(500);
  const t = await log(); note('arrêt : le début reste, avec « Continuer »', /mot8/.test(t) && !/mot80/.test(t) && await p.isVisible('#log [data-a="continuer"]'));
  note('arrêt : les tokens que l’outil a comptés sont gardés', /compris dans votre abonnement/.test(await p.$$eval('#log .conso', l => l.at(-1)?.innerText || '')));
  await p.click('#log [data-a="continuer"]'); await attends(900); await calme(); await attends(500); const s = await log(), e = JSON.parse(messages().at(-1)).message.content;
  note('continuer : ce qui était déjà écrit repart avec la demande', /<<<\nmot1 mot2[\s\S]*mot8/.test(e) && /Continue this answer/.test(e));
  note('continuer : la suite se colle à la réponse arrêtée, sans rien répéter', s.split('mot1 ').length === 2 && /mot\d+ suite1 suite2 fin\./.test(s) && s.split('mot8 ').length === 2 && !/Continuer la réponse/.test(s) && !await p.$('#log [data-a="continuer"]')); await photo('abonnement-continuer'); }

// Les étapes que Claude Code tient lui-même : une carte au-dessus de la saisie, pas une ligne parmi ce qu'il a fait.
{ const d0 = (await demandes()).length, etats = () => p.$$eval('.ft .avance li', l => l.map(x => x.dataset.e).join('')).catch(() => ''); await envoie('donne tes étapes');
  note('étapes, abonnement : la carte suit la liste de l’outil', await jusqua(async () => await etats() === 'cvv', 20) && /^3 étapes/.test(await p.innerText('.ft .avance .avt')) && await jusqua(async () => await etats() === 'fcv', 10) && /3 étapes · 1 faite/.test(await p.innerText('.ft .avance .avt'))); await photo('etapes-abonnement');
  await calme(); await attends(400); note('étapes, abonnement : la réponse finie, ce qui reste n’est plus « en cours »', await etats() === 'ffv' && /3 étapes · 2 faites/.test(await p.innerText('.ft .avance .avt')) && !await p.$('.ft .avance .avs.c'));
  note('étapes, abonnement : ni accord demandé, ni « TodoWrite » parmi ce qu’il a fait', (await demandes()).length === d0 && !/TodoWrite/.test(await tout()) && /Deux étapes faites\./.test(await log())); }

// La deuxième IA de la file d'attente, avec un abonnement : elle lit, mais ce qui demanderait un accord lui est refusé sans rien montrer.
{ const d0 = (await demandes()).length, m0 = messages().length; await envoie('long texte'); await p.waitForFunction(() => /mot3 /.test(document.querySelector('#vif')?.textContent || ''), null, { timeout: 20000 });
  await p.fill('#say', 'outil quatre puis calcul'); await p.keyboard.press('Enter');
  note('deuxième IA, abonnement : ses notes sous le message qui attend', await jusqua(async () => /Préparé : Outil : refus \(Read-only request: this cannot be run now\.\)/.test(await p.innerText('.fat').catch(() => '')), 30)); await photo('attente-abonnement');
  note('deuxième IA, abonnement : aucune carte d’accord, rien de lancé', (await demandes()).length === d0 && !await p.$('.carteac'));
  const texte = l => { const c = JSON.parse(l).message?.content; return Array.isArray(c) ? c.filter(b => b.type === 'text').map(b => b.text).join('') : typeof c === 'string' ? c : ''; }, prepa = messages().slice(m0).map(texte).find(t => /Queued message\. The person wrote/.test(t)) || '';
  note('deuxième IA, abonnement : elle reçoit la discussion et la demande, en lecture seule', /outil quatre puis calcul$/.test(prepa) && /Bonjour/.test(prepa));
  await jusqua(() => messages().map(texte).some(t => /another AI prepared it/.test(t)), 20); await calme(); await attends(500); const der = messages().map(texte).findLast(Boolean) || ''; note('deuxième IA, abonnement : ses notes partent avec le message', /outil quatre puis calcul/.test(der) && /another AI prepared it without changing anything/.test(der) && /Outil : refus/.test(der) && (await demandes()).length === d0); }

// L'accès auto, avec l'abonnement : le courant part, une lecture et un skill ne se demandent jamais.
{ let d0 = (await demandes()).length; await dire('outil skill'); note('accès : un skill ne se demande pas, même avec « Demander »', (await demandes()).length === d0 && /Outil : Note faite\./.test((await log()).slice(-300)));
  await action('atacces'); await p.click('[data-a="ataccesok:auto"]'); await attends(300); d0 = (await demandes()).length; await dire('commande neuve'); note('accès auto : une commande courante part sans demander', (await demandes()).length === d0 && /Résultat : 20\+4/.test((await log()).slice(-300).replace(/24/, '20+4')));
  cartes.pause = true; await envoie('commande publie'); await p.waitForSelector('.carteac', { timeout: 20000 }); await attends(500); const t = await p.innerText('.carteac'); await p.click('.accb [data-acc="non"]'); await p.waitForSelector('.carteac', { state: 'detached' }); cartes.pause = false; await calme(); note('accès auto : publier se demande, avec la raison', /Elle envoie ou publie quelque chose/.test(t) && /git push/.test(t));
  await action('atacces'); await p.click('[data-a="ataccesok:demande"]'); await attends(300); }

// Filet : un outil qui agit sans passer par l'accord est arrêté.
await dire('triche'); note('règles : un outil qui ne les suit pas est arrêté, et c’est dit', /n’a pas suivi les règles d’accès de Working Bob/.test(await log()) && !/jamais vu/.test(await log()));

// Utilisation : le vrai modèle, par son nom.
await p.$('nav.side .basr').then(b => b?.click()); await attends(250); await p.click('nav.side [data-a="go:usage"]'); await attends(500);
note('utilisation : l’IA de l’abonnement par son nom', /Claude Haiku 5\.5/.test(await p.innerText('.us')) && !/Modèle choisi par Claude/.test(await p.innerText('.us'))); await p.$('nav.side .basr').then(b => b?.click()); await attends(400);

// L'outil disparaît : le message et la page des fournisseurs disent la même chose, « Reconnecter » le retrouve.
humeur('absent'); await dire('Encore'); note('outil disparu : dit clairement, avec le bon bouton', /Claude Code n’est plus sur cet ordinateur[\s\S]*« Reconnecter » dans Paramètres, Fournisseurs/.test(await log()));
await reglages(); note('outil disparu : la page des fournisseurs ne dit plus « Connecté »', await jusqua(async () => /Introuvable/.test(await p.innerText('.rwf'))) && !!await p.$('.rwf [data-a="cliconnecte:claude"]') && !/Connecté\n/.test(await p.innerText('.rwf')));
await photo('abonnement-disparu'); humeur('absent', false); await p.click('.rwf [data-a="cliconnecte:claude"]'); note('outil revenu : « Reconnecter » le retrouve', await jusqua(async () => /Connecté/.test(await p.innerText('.rwf')) && !/Introuvable/.test(await p.innerText('.rwf')))); await sortir(); if (await p.$('.rwf')) await sortir();

// Un outil qui ne démarre pas finit toujours par le dire.
{ humeur('traine'); const t0 = Date.now(); await envoie('Bonjour'); const ok = await jusqua(async () => /n’est plus sur cet ordinateur/.test((await log()).slice(-400)) && !await p.$('#vif'), 40); note(`outil parti sans fermer sa sortie : l’erreur arrive (${Date.now() - t0} ms)`, ok && Date.now() - t0 < 9000); humeur('traine', false); if (!ok) { await p.click('[data-a="stop"]').catch(() => {}); await calme(); } }
{ humeur('muet'); const t0 = Date.now(); await envoie('Bonjour'); const ok = await jusqua(async () => /Claude Code ne répond pas/.test((await log()).slice(-400)) && !await p.$('#vif'), 80); note(`outil muet : arrêté et dit (${Date.now() - t0} ms)`, ok); humeur('muet', false); if (!ok) { await p.click('[data-a="stop"]').catch(() => {}); await calme(); } }
await dire('Bonjour'); note('après une panne, l’outil répond de nouveau', /Réponse du faux outil/.test((await log()).slice(-300)));
// Un agent demandé à Claude Code se crée dans Working Bob, pas dans les tâches de claude.ai.
const filA = await p.getAttribute('main[data-fil]', 'data-fil'); await action('new:code'); await p.waitForSelector('#say'); await dire('Crée-moi un agent qui, toutes les semaines, liste les nouvelles fonctions'); note('agent : proposé sur une carte, avec un abonnement', await p.locator('.agc').count() === 1 && /Chaque lundi à 09:00/.test(await p.innerText('.agc')) && !/"every"/.test(await log()));
await p.click('.agc [data-a^="agcree:"]:not([data-a$=":1"])'); await attends(300); await p.click('.agc [data-a^="tachelance:"]'); await attends(1500); note('agent : lancé avec l’abonnement, sa discussion porte son nom', await jusqua(async () => /Réponse du faux outil/.test(await log())) && /Veille/.test(await p.innerText('.crumb')) && JSON.parse(messages().at(-1)).message.content.endsWith('Liste les nouvelles fonctions')); await action('open:' + filA);
// Un agent lancé avec l'abonnement attend un accord : son lancement le dit, et la question se répond depuis la page Agents.
cartes.pause = true; await action('tacheneuve'); await p.fill('#tn', 'Gardien'); await p.fill('#tm', 'commande neuve'); await p.selectOption('#tq', 'main'); await p.selectOption('#tp', { label: 'essai' }); await p.click('[data-a="agregle:lancer:demander"]'); await p.click('[data-a="tacheok:"]'); await attends(300); await p.click('.agp [data-a^="tachelance:"]'); await p.waitForSelector('.carteac', { timeout: 20000 }); await action('agents'); note('agent : avec l’abonnement aussi, il attend l’accord sur sa page', await jusqua(async () => /Attend votre accord/.test(await p.innerText('.agp')) && /20\+4/.test(await p.innerText('.agp .carteac'))));
await attends(500); await p.click('.agp .carteac [data-acc="oui"]'); note('agent : l’accord donné, il finit', await jusqua(async () => /Réussi/.test(await p.innerText('.agp .tache:has-text("Gardien")')))); cartes.pause = false; await action('open:' + filA);
}
if (process.env.PARTIE === 'claude') await fin();

// ChatGPT (Codex), par `codex app-server` : les images partent avec la demande, sans fichier sur le disque ; les secrets lui sont interdits comme aux autres. Le reste est dans essai-grille.js.
{ const FX = join(ICI, '..', 'tests', 'faux-codex.cjs'), jc = () => existsSync(join(F, 'journal-codex')) ? readFileSync(join(F, 'journal-codex'), 'utf8').trim().split('\n').map(l => JSON.parse(l)).filter(x => x.args) : [];
  const coller = (n, c) => p.evaluate(async ([n, c]) => { const k = document.createElement('canvas'); k.width = 64; k.height = 48; const x = k.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 64, 48); const b = await new Promise(ok => k.toBlob(ok, 'image/png')), d = new DataTransfer(); d.items.add(new File([b], n, { type: 'image/png' })); dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }, [n, c]);
  const couleur = v => p.evaluate(async ([t, d]) => { const i = new Image(); i.src = `data:${t};base64,${d}`; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return [i.width, i.height, ...x.getImageData(i.width >> 1, i.height >> 1, 1, 1).data]; }, [v.type, v.b64]).catch(() => []);
  await reglages(); await p.fill('[data-at="clicmdcodex"]', `"${process.execPath}" "${FX}"`); await p.press('[data-at="clicmdcodex"]', 'Tab'); await attends(300); await p.click('.rwf [data-a="cliactive:codex"]');
  note('ChatGPT relié', await jusqua(async () => /7\.7\.7/.test(await p.innerText('.rwf')))); await sortir(); if (await p.$('.rwf')) await sortir();
  note('ChatGPT choisi', await jusqua(async () => /ChatGPT|GPT|Codex/.test(await p.innerText('.say .ia'))));
  { const d0 = (await demandes()).length; await dire('Bonjour ChatGPT');
    note('ChatGPT : le dépôt contient un secret ; il ne peut pas le lire, donc rien à demander avant ' + JSON.stringify((await demandes()).slice(d0)).slice(0, 160), !(await demandes()).slice(d0).some(x => /peut lire les fichiers de clés/.test(x)) && jc().length === 1 && /Codex a reçu/.test((await log()).slice(-300)));
    const r = jc()[0]?.regles || {}; note('ChatGPT : chaque commande et chaque fichier reviennent à Working Bob ' + JSON.stringify([r.approvalPolicy, r.approvalsReviewer, jc()[0]?.args]), r.approvalPolicy === 'untrusted' && jc()[0].args[0] === 'app-server' && !jc()[0].args.join(' ').includes('Bonjour'));
    await action('atacces'); note('ChatGPT : le réglage « Accès » promet la même chose que pour les autres IA', !/selon ses propres réglages/.test(await p.innerText('#dlg')) && /ne sont jamais montrés à une IA/.test(await p.innerText('#dlg'))); await action('shut'); }
  await coller('bleu.png', '#0000e0'); await attends(1500); note('ChatGPT : l’image jointe est acceptée', !await p.evaluate(() => document.querySelector('#dlg').open) && !/ne lit que du texte/.test(await corps()));
  await dire('Que montre cette image ?'); let j = jc().at(-1) || { images: [] }, v = j.images, c0 = v[0] ? await couleur(v[0]) : [];
  note('ChatGPT : l’image lui arrive entière, avec la demande ' + JSON.stringify([v.map(x => x.octets), c0]), v.length === 1 && v[0].octets > 100 && c0[4] > 200 && c0[2] < 40 && j.texte.endsWith('Que montre cette image ?') && /Codex a reçu 1 image\(s\)/.test((await log()).slice(-300)));
  await coller('vert.png', '#00c000'); await attends(1500); await dire('Et celle-ci ?'); j = jc().at(-1); v = j.images; c0 = v[0] ? await couleur(v[0]) : [];
  note('ChatGPT : à la reprise, la nouvelle image seule ' + JSON.stringify([j.session, c0]), v.length === 1 && c0[3] > 150 && c0[2] < 60 && j.session === 't-456' && /Codex a reçu 1 image\(s\) \[\d+ octets\], reprise t-456/.test((await log()).slice(-300))); }

// Une skill sert aussi avec un abonnement : elle part avec la demande, écrite dans l'entrée de l'outil.
await action('skneuf'); await p.fill('#skn', 'livraison'); await p.fill('#skdi2', 'Préparer la livraison du vendredi'); await p.fill('#skc', 'MARQUE-SKILL'); await p.click('[data-a="skgarde"]'); await p.waitForSelector('#dlg', { state: 'hidden' }); const jx = join(F, 'journal-codex'), avantS = readFileSync(jx, 'utf8').length; await dire('Prépare la livraison du vendredi');
note('abonnement : la skill choisie par Bob part avec la demande', /MARQUE-SKILL/.test(readFileSync(jx, 'utf8').slice(avantS)) && /livraison/.test(await p.locator('.skr').last().innerText()));
await fin();
