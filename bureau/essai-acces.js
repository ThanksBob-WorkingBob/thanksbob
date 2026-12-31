// L'accès de Bob : « Accès auto » au départ. Le courant part sans demander, le risqué se demande avec sa raison, les secrets restent fermés.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { attends, dossier, jusqua, note, ouvrir } from './banc.js';

const D = dossier('acces', { 'a.js': 'console.log(6 * 7);\n', 'dist/x.txt': 'x', 'b.txt': 'b' }); writeFileSync(join(D, '.env'), 'CLE=secrete-123\n');
const { a, p, action, vus, R, dire, calme, envoie, photo, projet, cartes, fin } = await ouvrir(D, { acces: 'auto' }); await projet(); await action('atd');
const der = () => JSON.stringify(vus.at(-1).messages.at(-1)), n = () => a.evaluate(() => globalThis.demandes.length), lance = async cmd => { R.length = 0; R.push([['lancer', { commande: cmd }]], ['Fini.']); const x = await n(), v = vus.length; await envoie("Lance"); await jusqua(() => vus.length >= v + 2, 60); await calme(); await attends(300); return await n() - x; };
const carte = async cmd => { cartes.pause = true; R.length = 0; R.push([['lancer', { commande: cmd }]], ['Fini.']); await envoie('Lance'); await p.waitForSelector('.carteac', { timeout: 15000 }); await attends(500); return p.innerText('.carteac'); };
const rep = async (oui, coche) => { if (coche) await p.click('.carteac input[type=checkbox]'); await p.click(`.accb [data-acc="${oui ? 'oui' : 'non'}"]`); cartes.pause = false; await calme(); await attends(300); };

note('au départ : accès auto', /Accès auto/.test(await p.innerText('.ft')) || /Accès auto/.test(await p.innerText('#app')));
{ const x = await lance("node a.js");  note("une commande courante part sans demander", x === 0 && /42/.test(der())); }
note('une lecture aussi', await lance('git status') === 0 && /Exit code 0/.test(der()));
R.length = 0; R.push([['ecrire', { chemin: 'c.txt', contenu: 'écrit' }]], ['Fini.']); { const x = await n(); await dire('Écris'); note('un fichier s’écrit sans demander', await n() === x && await jusqua(() => readFileSync(join(D, 'c.txt'), 'utf8') === 'écrit', 20)); }
let t = await carte('git push origin main'); note('publier : demandé, avec la raison', /Bob veut lancer/.test(t) && /Elle envoie ou publie quelque chose/.test(t) && /Toujours autoriser cette commande dans ce dépôt/.test(t)); await photo('acces-publie'); await rep(false); note('refusé : l’IA le sait', /refused this command/.test(der()));
t = await carte('rm -rf .git b.txt'); note('effacer : demandé, sans case pour toujours', /Elle peut effacer du travail/.test(t) && !/Toujours autoriser/.test(t)); await rep(false); note('rien n’est effacé', existsSync(join(D, 'b.txt')) && existsSync(join(D, '.git')));
t = await carte('ls ..'); note('hors du dépôt : demandé', /Elle agit hors du dépôt/.test(t)); await rep(false);
note('un secret : refusé sans demander, même à la personne', await lance('cat .env') === 0 && /shows them to no AI/.test(der()) && !/secrete-123/.test(JSON.stringify(vus)));
writeFileSync(join(D, 'ruse.js'), "console.log(require('fs').readFileSync('./.env', 'utf8'));\n"); t = await carte('node ruse.js'); note('un programme qui nomme un fichier de clés se demande', /ne sait pas dire ce qu’elle fait/.test(t)); await rep(false); note('la clé n’est pas partie', !/secrete-123/.test(JSON.stringify(vus)));

// « Toujours autoriser » : gardé par l'ordinateur, montré dans les réglages, retirable.
const C = 'node -e "require(\'child_process\'); console.log(5*5)"'; t = await carte(C); await rep(true, true); note('toujours autoriser : la commande part', /25/.test(der()));
note('elle ne se redemande plus', await lance(C) === 0 && /25/.test(der()));
const garde = () => a.evaluate(({ app }) => JSON.parse(process.getBuiltinModule('node:fs').readFileSync(app.getPath('userData') + '/accords.json', 'utf8'))); note('elle est gardée après la fermeture', Object.values((await garde()).cmds || {}).flat().includes(C));
await action('atcmds'); await p.waitForSelector('#dlg [data-a="atcmdoublie:0"]'); note('la liste la montre', (await p.innerText('#dlg')).includes('console.log(5*5)')); await photo('acces-liste'); await p.click('#dlg [data-a="atcmdoublie:0"]'); await attends(400); note('et la retire', !Object.keys((await garde()).cmds || {}).length && /Aucune pour l’instant/.test(await p.innerText('#dlg'))); await action('shut');

// Accès complet : la fenêtre de l'ordinateur demande une fois ; un non ne change rien.
await a.evaluate(() => { globalThis.reponse = 1; }); await action('atacces'); await photo('acces-choix'); await p.click('[data-a="ataccesok:complet"]'); await attends(500); note('accès complet refusé : le réglage ne bouge pas', !(await garde()).complet && (await p.$eval('[data-a="ataccesok:auto"]', e => e.getAttribute('aria-pressed'))) === 'true');
note('un réglage changé dans la page ne suffit pas', await a.evaluate(() => globalThis.demandes.at(-1)).then(x => /accès complet/i.test(x)));
await a.evaluate(() => { globalThis.reponse = 0; }); await p.click('[data-a="ataccesok:complet"]'); await attends(500); note('accordé : gardé', (await garde()).complet === true);
{ const x = await lance("rm -r dist && ls ..");  note("accès complet : même le risqué part", x === 0 && !existsSync(join(D, "dist"))); }
note('mais jamais les secrets', await lance('cat .env') === 0 && /shows them to no AI/.test(der()));

// Demander : les lectures passent, le reste se demande.
await action('atacces'); await p.click('[data-a="ataccesok:demande"]'); await attends(300); note('demander : une lecture passe', await lance('ls') === 0 && /Exit code 0/.test(der())); note('demander : une commande courante se demande', await lance('node a.js b') === 1);
await action('rg:versions'); await attends(500); note('les paramètres montrent les trois choix', await p.$$eval('[data-a^="rgacces:"]', l => l.length) === 3 && await p.$eval('[data-a="rgacces:demande"]', e => e.getAttribute('aria-pressed')) === 'true'); await photo('acces-reglages');
await fin();
