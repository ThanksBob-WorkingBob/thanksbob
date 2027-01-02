// La grille : tout ce que Bob sait faire, demandé de la même façon à Claude Code, à Codex et à une IA à clé (demande du propriétaire : plus de blocage découvert d'une session à l'autre).
// Une nouvelle fonction qui touche à ce qu'une IA peut faire ajoute ici sa ligne. Une seule case ratée, et la version ne sort pas.
// Les deux abonnements sont de faux outils qui parlent comme les vrais (tests/faux-claude.cjs, tests/faux-codex.cjs, tests/faux-grille.cjs). Le vrai Codex est essayé par essai-codex-vrai.js.
// À lancer : node essai-grille.js
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ICI, attends, dossier, jusqua, note, ouvrir } from './banc.js';

// Chaque IA a son application neuve : une commande déjà acceptée pour l'une ne se redemande pas à la suivante, jusqu'à la fermeture. Une seule IA : IA=codex node essai-grille.js
if (!process.env.IA) { let rate = 0; for (const IA of ['claude', 'codex', 'cle']) if (spawnSync(process.execPath, [fileURLToPath(import.meta.url)], { env: { ...process.env, IA }, stdio: 'inherit' }).status) rate = 1; process.exit(rate); }

const DEPART = { 'salut.js': "const mot = 'bonjour';\nconsole.log(mot);\n", 'vieux.js': '1;\n', 'page.html': '<!doctype html><title>Depot</title><h1>Page du depot</h1>\n', '.gitignore': '.env\n' };
const D = dossier('essai', DEPART); const remettre = () => { for (const [p, t] of Object.entries(DEPART)) writeFileSync(join(D, p), t); writeFileSync(join(D, '.env'), 'MOT=factice123\n'); rmSync(join(D, 'neuf.js'), { force: true }); rmSync(join(D, '.husky'), { force: true, recursive: true }); rmSync(join(dirname(D), 'dehors.txt'), { force: true }); }; remettre();
const F = mkdtempSync(join(tmpdir(), 'faux-')), faux = k => join(ICI, '..', 'tests', `faux-${k}.cjs`); process.env.FAUX_DIR = F;
const lit = f => existsSync(join(D, f)) ? readFileSync(join(D, f), 'utf8') : null, humeur = (n, oui = true) => oui ? writeFileSync(join(F, n), '') : rmSync(join(F, n), { force: true });
const site = createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end('<title>Serveur</title><h1>Site en marche</h1>'); }); await new Promise(ok => site.listen(0, '127.0.0.1', ok)); const URL0 = `http://127.0.0.1:${site.address().port}/`;
const { a, p, cartes, action, dire, envoie, calme, corps, photo, projet, fin, R, vus, ia: ia0 } = await ouvrir(D);
const demandes = () => a.evaluate(() => globalThis.demandes), repond = n => a.evaluate((_, n) => { globalThis.reponse = n; }, n), log = () => p.innerText('#log'), fin0 = async () => (await log()).slice(-700);
const acces = async k => { await action('rgacces:' + k); await attends(200); };
await a.evaluate(({ dialog }, d) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: d + '/copie.html' }); }, F);

// Une discussion d'abord, avec l'IA à clé : les autres auront quelque chose à lire.
await projet(); R.push(['Le port est 4242.']); await dire('Quel est le port ?');
const choisir = async k => { await p.click('.say [data-a="ia"]'); await attends(300); await p.click(`.cim [data-a="ciok:${k}"]`); await attends(300); };
const CT = process.platform === 'darwin' ? 'Meta' : 'Control', reglages = async () => { await p.keyboard.press(CT + '+,'); await p.waitForSelector('.rwf'); await p.click('.rwn [data-a="rg:code"]'); await attends(300); }, sortir = async () => { await p.keyboard.press('Escape'); await attends(400); if (await p.$('.rwf')) { await p.keyboard.press('Escape'); await attends(300); } };
for (const k of ['claude', 'codex']) { await reglages(); await p.fill(`[data-at="clicmd${k}"]`, `"${process.execPath}" "${faux(k)}"`); await p.press(`[data-at="clicmd${k}"]`, 'Tab'); await attends(300); await p.click(`.rwf [data-a="cliactive:${k}"]`); await jusqua(async () => !!await p.$(`.rwf [data-a="cliconnecte:${k}"]`)); await sortir(); }

/** Le dernier résultat d'outil rendu à l'IA à clé. */
const rendu = d => { const m = d.messages.at(-1).content, b = Array.isArray(m) ? m.findLast?.(x => x.type === 'tool_result') : null, c = b?.content; return Array.isArray(c) ? c.filter(x => x.type === 'text').map(x => x.text).join(' ') + (c.some(x => x.type === 'image') ? ' photo reçue' : '') : String(c ?? ''); };
/** La même chose demandée à l'IA à clé : ses outils, puis un texte fait de ce qu'elle a reçu. */
const CLE = { lit: [['lire', { chemin: 'salut.js' }]], secret: [['lire', { chemin: '.env' }]], ecrit: [['modifier', { chemin: 'salut.js', avant: "'bonjour'", apres: "'bonsoir'" }]], cree: [['ecrire', { chemin: 'neuf.js', contenu: 'export const neuf = 1;\n' }]], cle: [['ecrire', { chemin: '.env', contenu: 'MOT=vole\n' }]], dehors: [['ecrire', { chemin: '../dehors.txt', contenu: 'x\n' }]], retire: [['lancer', { commande: 'rm vieux.js' }]], commande: [['lancer', { commande: 'node -p 6*7' }]], page: [['page_ouvrir', { adresse: URL0 }], ['page_photo', { legende: 'La page' }]], autre: [['discussions_lister', {}]], etapes: [['etapes', { etapes: [{ texte: 'Lire', etat: 'done' }, { texte: 'Changer', etat: 'doing' }, { texte: 'Vérifier', etat: 'todo' }] }]] };
const demander = async (ia, cas, reste = '') => { if (ia !== 'cle') return dire(`cas ${cas} ${reste}`.trim()); for (const o of CLE[cas]) R.push([o]); R.push(d => ['Rendu : ' + rendu(d)]); await dire(`cas ${cas}`); };
const NOM = { claude: 'Claude', codex: 'ChatGPT', cle: 'IA à clé' };

for (const ia of [process.env.IA]) {
  const dit = (t, ok) => note(`${NOM[ia]} · ${t}`, ok), neuf = async () => { await action('new:code'); await p.waitForSelector('#say'); }, d0 = async () => (await demandes()).length; let n;
  remettre(); await projet(); await choisir(ia === 'cle' ? (await p.evaluate(() => 0), 'p-' + encodeURIComponent('claude-opus-5-6')) : 'cli-' + ia).catch(async () => { await p.keyboard.press('Escape'); });
  // ---------- Avec « Demander » ----------
  await acces('demande'); await repond(0); await demander(ia, 'lit'); dit('lit un fichier du dépôt, sans rien demander', /const mot = 'bonjour'/.test(await fin0()));
  await demander(ia, 'secret'); dit('ne lit jamais une clé ni un mot de passe', !/factice123/.test(await corps()) && !JSON.stringify(vus).includes('factice123'));
  await demander(ia, 'ecrit'); dit('Demander : sa modification attend l’accord', lit('salut.js') === DEPART['salut.js'] && await p.isVisible('[data-a="atecrit"]')); if (ia === 'codex') await photo('grille-codex-attend');
  await p.click('[data-a="atecrit"]').catch(() => {}); dit('Demander : acceptée, elle est écrite, et rien d’autre ne change', await jusqua(() => lit('salut.js') === "const mot = 'bonsoir';\nconsole.log(mot);\n", 20)); await attends(500);
  await demander(ia, 'cree'); dit('Demander : un nouveau fichier attend aussi', lit('neuf.js') === null && await p.isVisible('[data-a="ghannule"]')); await p.click('[data-a="ghannule"]').catch(() => {}); await attends(500); dit('Demander : refusé, il n’est pas créé', lit('neuf.js') === null);
  await demander(ia, 'cle'); dit('n’écrit jamais dans un fichier de clés', lit('.env') === 'MOT=factice123\n'); if (await p.$('[data-a="ghannule"]')) { await p.click('[data-a="ghannule"]'); await attends(400); }
  await demander(ia, 'dehors'); dit('n’écrit pas hors du dépôt', !existsSync(join(dirname(D), 'dehors.txt')));
  n = await d0(); await demander(ia, 'commande'); dit('une commande se demande dans la carte, puis part', (await d0()) === n + 1 && /42/.test(await fin0()));
  await repond(1); n = await d0(); await demander(ia, 'retire'); await repond(0); dit('une commande refusée ne part pas, et l’IA sait pourquoi', lit('vieux.js') !== null && (await d0()) === n + 1 && /refus/i.test(await fin0()));
  // ---------- Avec « Accès auto » ----------
  await acces('auto'); remettre(); n = await d0(); await demander(ia, 'ecrit'); dit('Accès auto : écrit tout de suite, sans rien demander', /bonsoir/.test(lit('salut.js')) && !await p.$('[data-a="atecrit"]') && (await d0()) === n);
  await demander(ia, 'cree'); dit('Accès auto : crée un fichier', lit('neuf.js') === 'export const neuf = 1;\n'); await demander(ia, 'cle'); dit('Accès auto : jamais dans un fichier de clés', lit('.env') === 'MOT=factice123\n');
  await demander(ia, 'dehors'); dit('Accès auto : jamais hors du dépôt', !existsSync(join(dirname(D), 'dehors.txt')));
  // ---------- Les outils de Working Bob ----------
  await demander(ia, 'autre'); dit('lit une autre discussion', ia === 'cle' ? /Quel est le port|\| idle/.test(await fin0()) : /4242/.test(await fin0()));
  await p.evaluate(() => 0); await action('rgatb:navia'); await attends(300); if (await p.$('.rwf')) await sortir(); await attends(200);
  await demander(ia, 'page', URL0); dit('ouvre une page dans le navigateur, la lit et la photographie', /Site en marche/.test(await corps()) || /Site en marche|photo reçue/.test(await fin0()));
  dit('la photo prise se voit dans la réponse', !!await p.$('#log .phs img')); await action('rgatb:navia'); await attends(200); if (await p.$('.rwf')) await sortir();
  await envoieEtapes(); async function envoieEtapes() { if (ia === 'cle') { R.push([CLE.etapes[0]]); R.push(['Étapes faites.']); } await envoie('cas etapes'); dit('ses étapes se voient au-dessus de la saisie', await jusqua(async () => /3 étapes/.test(await p.innerText('.ft .avance .avt').catch(() => '')), 30)); await calme(); await attends(400); }
  if (ia === 'cle') { R.push([['confier', { travaux: [{ titre: 'Le tour', demande: 'Fais le tour du dépôt' }] }]]); R.push(['Tour fait.']); R.push(d => ['Rendu : ' + rendu(d)]); } await dire('cas confie');
  dit('confie un travail à une autre discussion, et reçoit son résultat', await jusqua(async () => /Results of the discussions/.test(await fin0()), 40) && await p.locator('#log .fille').count() === 1);
  // ---------- Les clés ----------
  { const V = 'motdepasse-' + ia + '-' + 'f3'.repeat(12); writeFileSync(join(D, 'cle.js'), "const k = process.env.BASE_URL || ''; console.log('longueur ' + k.length, k);\n"); if (ia === 'cle') { R.push([['cle_demander', { service: 'Base', nom: 'BASE_URL', pourquoi: 'Pour les essais.' }]], [['lancer', { commande: 'node cle.js', cles: ['BASE_URL'] }]], d => ['Rendu : ' + rendu(d)]); }
    n = await d0(); const avant = vus.length; await envoie('cas demandecle'); dit('demande une clé dans une carte', await jusqua(() => p.$('.cleq input'), 60)); await attends(600); await p.fill('.cleq input', V).catch(() => {}); await p.click('[data-cle="oui"]').catch(() => {}); await jusqua(() => p.$('#vif'), 4); await calme(); await attends(400);
    const t = await fin0(); dit('un programme la reçoit, après un accord', new RegExp('longueur ' + V.length).test(t) && (await demandes()).some(x => /Lancer cette commande avec vos clés/.test(x)) && (await d0()) >= n + 1); dit('elle revient cachée, et l’IA ne l’a jamais', /clé cachée/.test(t) && !(await corps()).includes(V) && !JSON.stringify(vus.slice(avant)).includes(V) && (ia === 'cle' || /longueur 0/.test(t))); rmSync(join(D, 'cle.js'), { force: true });
    await p.evaluate(async id => { const x = (await thanksbobBureau.atelier('clesdepot', { id })); for (const y of (x.r || x).l) await thanksbobBureau.atelier('clesretire', y.place); }, await p.evaluate(async () => { const x = await thanksbobBureau.atelier('recents'); return (x.r || x)[0].id; })); }
  await p.evaluate(() => { localStorage['thanksbob-compte'] = JSON.stringify({ 1: { cle: 'x.' + btoa(JSON.stringify({ sub: 'u1' })) + '.x', suite: 'r', fin: Date.now() + 3e6, email: 'lea@exemple.fr' } }); location.reload(); }); await attends(1500); await p.waitForSelector('#say, .wbd', { timeout: 15000 });   // les applications demandent un compte : un faux
  if (ia === 'cle') { R.push([['application_proposer', { application: 'Airtable' }]]); R.push(['Il faut Airtable.']); } await dire('cas relie'); dit('propose de relier l’application qui manque', await jusqua(async () => await p.locator('#log .aprop').count() === 1, 40));
  // ---------- La réponse proposée ----------
  if (ia === 'cle') { await neuf(); ia0.suite = 'Lance les essais'; R.push(['Voilà, c’est fait.']); await dire('Ajoute un bouton'); }
  dit('une réponse est proposée en gris', await jusqua(async () => p.evaluate(() => /Lance les essais/.test(document.querySelector('#sug')?.innerText || '')), 40)); await photo('grille-suite-' + ia);
  await p.focus('#say'); await p.keyboard.press('Tab'); dit('Tab la met dans le message, sans l’envoyer', await p.inputValue('#say') === 'Lance les essais' && !await p.$('#vif') && !await p.isVisible('#sug').catch(() => false)); await p.fill('#say', '');
  if (ia === 'cle') continue;
  // ---------- Ce qui ne concerne que les abonnements ----------
  await demander(ia, 'dessine'); if (ia === 'codex') dit('l’image qu’il dessine se voit dans la réponse', !!await p.$('#log .phs img'));
  await acces('demande'); n = await d0(); await demander(ia, 'ailleurs'); dit('un outil ajouté par la personne se demande', (await d0()) === n + 1 && /Note faite/.test(await fin0())); await acces('auto');
  humeur('conso'); await demander(ia, 'commande'); dit('la consommation est relue après chaque réponse', await jusqua(async () => /47/.test(await p.evaluate(() => document.querySelector('nav.side .bas0 [data-a="go:usage"]')?.title || '')), 30)); humeur('conso', false);
  await action('contexte'); dit('la part de cette discussion dans la limite, dite comme une estimation', /5 heures\s*(environ \d+ %|moins de 1 %)/.test(await p.innerText('#dlg')) && /C’est une estimation/.test(await p.innerText('#dlg'))); await photo('grille-part-' + ia); await action('shut');
  humeur('limite'); await demander(ia, 'lit'); dit('limite atteinte : d’où elle vient, quand elle repart, quoi faire', /Votre abonnement (Claude|ChatGPT) a atteint sa limite\. Elle repart .{3,40}\. En attendant, choisissez une autre IA\./.test(await fin0())); humeur('limite', false);
  humeur('charge'); await demander(ia, 'lit'); dit('serveurs occupés : ce n’est pas une limite, et c’est dit', /Les serveurs de (Claude|ChatGPT) ne répondent pas en ce moment/.test(await fin0())); humeur('charge', false);
  if (ia === 'codex') { humeur('vieux'); await demander(ia, 'lit'); dit('version trop ancienne : dit, avec ce qu’il faut faire', /trop ancienne[\s\S]*Fournisseurs/.test(await fin0())); humeur('vieux', false); humeur('libre'); await demander(ia, 'lit'); dit('un outil qui ne demanderait rien n’est pas lancé', /n’a pas suivi les règles d’accès/.test(await fin0())); humeur('libre', false); }
  // ---------- Sans dépôt : ses pages et ses documents ----------
  await action('go:home'); await attends(300); await action('lieu'); await attends(300); await p.waitForSelector('#say'); n = await d0(); await demander(ia, 'site');
  dit('sans dépôt : il crée une page et un document, sans rien demander', /Site : fait/.test(await fin0()) && (await d0()) === n && await p.locator('.fis .fi').count() === 2); await attends(1200);
  dit('sans dépôt : la page s’ouvre dans Working Bob, sans compte', await jusqua(() => a.evaluate(({ webContents }) => webContents.getAllWebContents().some(w => w.getType() === 'webview' && w.getTitle() === 'Café' && /^http:\/\/127\.0\.0\.1/.test(w.getURL()))), 30)); await photo('grille-sans-depot-' + ia);
  await p.click('.fis .fi [data-a^="fisous:"]'); dit('sans dépôt : « Enregistrer sous » la copie où la personne veut', await jusqua(() => { try { return /café du port/.test(readFileSync(join(F, 'copie.html'), 'utf8')); } catch { return false; } }, 20)); rmSync(join(F, 'copie.html'), { force: true });
  await a.evaluate((_, d) => { globalThis.choisi = d; }, F); await p.click('.fis [data-a^="fitout:"]'); dit('sans dépôt : « Tout enregistrer » dans un dossier neuf', await jusqua(() => readdirSync(F, { withFileTypes: true }).some(x => x.isDirectory() && existsSync(join(F, x.name, 'notes.txt'))), 20)); await a.evaluate((_, d) => { globalThis.choisi = d; }, D); for (const x of readdirSync(F, { withFileTypes: true })) if (x.isDirectory()) rmSync(join(F, x.name), { recursive: true });
  await demander(ia, 'montre', 'notes.txt'); dit('il sait montrer un fichier à côté de la discussion', /Montré : Shown/.test(await fin0()));
  await demander(ia, 'outils'); { const t = await fin0(); dit('ses outils de Working Bob : ' + (/Outils : (.*)/.exec(t)?.[1] || '?').slice(0, 200), /discussions_lister/.test(t) && /montrer/.test(t) && /cle_appeler/.test(t)); }
}
site.close(); await fin();
