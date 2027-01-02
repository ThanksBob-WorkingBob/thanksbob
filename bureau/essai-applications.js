// La page Applications, dans la vraie application : les sujets, la recherche, le catalogue public, l'ajout par adresse, les règles de chacune, et Bob qui s'en sert ou propose celle qui manque.
// Aucun vrai service : un faux serveur d'outils tourne ici, et le catalogue public est remplacé.
import { createServer } from 'node:http';
import { attends, dossier, jusqua, note, ouvrir } from './banc.js';

// Un service de notes : lire, ajouter, supprimer. Il garde ce qu'on lui demande.
const fait = [], OUT = { tools: [
  { name: 'search_notes', description: 'Search the notes', annotations: { readOnlyHint: true }, inputSchema: { type: 'object', properties: { query: { type: 'string' } } } },
  { name: 'add_note', description: 'Adds a note', inputSchema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] } },
  { name: 'delete_note', description: 'Deletes a note', annotations: { destructiveHint: true }, inputSchema: { type: 'object', properties: { id: { type: 'string' } } } }] };
const srv = createServer((q, r) => {
  const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Expose-Headers': '*', 'Content-Type': 'application/json' }; if (q.method === 'OPTIONS') { r.writeHead(204, h); return r.end(); }
  let t = ''; q.on('data', x => { t += x; }).on('end', () => { let m = {}; try { m = JSON.parse(t); } catch {} if (m.method === 'tools/call') fait.push([m.params.name, m.params.arguments]);
    const result = m.method === 'initialize' ? { protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'notes', version: '1' } } : m.method === 'tools/list' ? OUT : m.method === 'tools/call' ? { content: [{ type: 'text', text: m.params.name === 'search_notes' ? 'Note 7 : acheter du pain' : 'fait' }] } : null;
    r.writeHead(result ? 200 : 202, h); r.end(result ? JSON.stringify({ jsonrpc: '2.0', id: m.id, result }) : ''); });
}); await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); const URL_ = `http://localhost:${srv.address().port}/mcp`;

const D = dossier('boutique', { 'a.js': 'export const prix = 3;\n' }), b = await ouvrir(D, { acces: 'complet' }), { a, p, action, vus, R, calme, envoie, photo, cartes } = b; cartes.pause = true; p.setDefaultTimeout(8000);
const dernier = () => JSON.stringify(vus.at(-1)?.messages?.at(-1) || ''), page = () => p.innerText('.apps');
const cherches = []; await p.route('https://registry.modelcontextprotocol.io/**', r => { cherches.push(new URL(r.request().url()).searchParams.get('search')); r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, json: { servers: [
  { server: { name: 'io.github.marin/tides-mcp', title: 'Météo marine', description: 'Marées et vents <b>gras</b>', remotes: [{ type: 'streamable-http', url: 'https://marine.exemple.org/mcp' }] }, _meta: { 'io.modelcontextprotocol.registry/official': { status: 'active', isLatest: true } } },
  { server: { name: 'com.exemple/sans-chiffre', title: 'Sans chiffrement', remotes: [{ type: 'streamable-http', url: 'http://exemple.org/mcp' }] } } ] } }); });

// Les applications demandent un compte : un faux, sans serveur derrière.
await p.evaluate(() => { localStorage['thanksbob-compte'] = JSON.stringify({ 1: { cle: 'x.' + btoa(JSON.stringify({ sub: 'u1' })) + '.x', suite: 'r', fin: Date.now() + 3e6, email: 'lea@exemple.fr' } }); location.reload(); }); await attends(1500); await p.waitForSelector('.wbd', { timeout: 15000 });
// ---------- La page ----------
await action('go:cx'); await attends(400); const t0 = await page(); await photo('applications');
note('la page range les applications par sujet', ['Travail en équipe', 'Création', 'Vente, publicité et argent', 'Développement', 'Recherche et vie pratique'].every(x => t0.includes(x)) && /Canva/.test(t0) && /Stripe/.test(t0)); note('ni Zapier, ni celles qui n’ont pas pu être vérifiées', !/Zapier|HubSpot|Windsor|Wolfram|Slack|Figma/.test(t0));
note(`${await p.locator('.apc').count()} applications`, await p.locator('.apc').count() > 60); note('chaque logo s’affiche', await p.$$eval('.apps .pic img', l => l.length > 30 && l.every(x => x.complete && x.naturalWidth > 0)));
await p.click('[data-a="apsuj:v"]'); await attends(200); note('un sujet n’en montre que les siennes', /Stripe/.test(await page()) && !/Canva/.test(await page())); await p.click('[data-a="apsuj:"]');
await p.click('[data-a="apvoir:stripe"]'); { const t = await p.innerText('#dlg'); note('avant de relier une application d’argent : chaque paiement se demandera, même en accès complet', /Éditeur vérifié/.test(t) && /chaque paiement/.test(t) && /accès complet/.test(t) && /ne voit pas votre mot de passe/.test(t)); } await p.click('#dlg [data-a="shut"]');
await p.fill('#apq', 'marine'); note('la recherche va aussi dans le catalogue public', await jusqua(async () => /Météo marine[\s\S]*Éditeur peu connu/.test(await page()))); note('ce qui en vient reste du texte, et une adresse sans chiffrement n’y est pas', /<b>gras<\/b>/.test(await page()) && !/Sans chiffrement/.test(await page())); await photo('applications-catalogue');
await p.click('[data-a="appub:0"]'); { const t = await p.innerText('#dlg'); note('éditeur peu connu : son adresse se voit, et même lire se demandera', /marine\.exemple\.org/.test(t) && /même pour lire/.test(t)); } await p.click('#dlg [data-a="shut"]');

// ---------- Relier par son adresse, puis ses règles ----------
await p.fill('#apq', ''); await p.click('[data-a="appurl"]'); await p.fill('#au', URL_); await p.click('#dlg [data-a="appok"]'); note('reliée par son adresse', await jusqua(async () => /Ajoutées par vous/.test(await page())));
const id = await p.evaluate(() => document.querySelector('.apc[data-r="1"] [data-a^="apvoir:"]').dataset.a.split(':')[1]);

// ---------- Bob s'en sert ----------
const clic = async oui => { const s = `.carteac .btn[data-acc="${oui ? 'oui' : 'non'}"]`; await p.waitForSelector(s); await attends(500); await p.click(s); };
const nom = await p.evaluate(() => document.querySelector('.apc[data-r="1"] b').textContent);
await action('go:home'); R.push([['applications', { application: nom }]], [['application_utiliser', { application: nom, outil: 'search_notes', arguments: { query: 'pain' } }]], ['Note trouvée.']); await envoie('Cherche dans mes notes');
await clic(true); await calme(); note('sans dépôt, Bob voit les outils et lit, après un oui : l’éditeur est inconnu', fait.at(-1)?.[0] === 'search_notes' && /acheter du pain/.test(JSON.stringify(vus.at(-1).messages)));
R.push([['application_utiliser', { application: nom, outil: 'add_note', arguments: { text: 'lait' } }]], ['Refusé.']); await envoie('Ajoute du lait'); await clic(false); await calme(); note('ajouter se demande, même en accès complet ; un non n’envoie rien', !fait.some(x => x[0] === 'add_note') && /refused/.test(JSON.stringify(vus.at(-1).messages)));
R.push([['application_utiliser', { application: nom, outil: 'add_note', arguments: { text: 'lait' } }]], ['Ajouté.']); await envoie('Ajoute du lait, oui'); await p.waitForSelector('.carteac'); note('la carte dit quelle application, et tout ce qui part', /texte|text : lait/i.test(await p.innerText('.carteac')) && (await p.innerText('.carteac')).includes(nom)); await photo('applications-accord'); await clic(true); await calme(); note('un oui l’envoie', fait.at(-1)?.[1]?.text === 'lait');
await action('go:cx'); await p.click(`[data-a="apvoir:${id}"]`); await p.click(`[data-a="apregle:${id}:suppr:jamais"]`); await p.click(`[data-a="apregle:${id}:ecrire:jamais"]`); await attends(200); await photo('applications-regles'); note('ses règles se choisissent, et jamais « Oui » pour modifier', await p.locator(`[data-a="apregle:${id}:ecrire:oui"]`).count() === 0); await p.click('#dlg [data-a="shut"]');
await action('go:home'); { const n = fait.length; R.push([['applications', { application: nom }]], [['application_utiliser', { application: nom, outil: 'delete_note', arguments: { id: '7' } }]], ['Impossible.']); await envoie('Supprime la note 7'); await calme(); const t = JSON.stringify(vus.at(-1).messages); note('« Jamais » : Bob ne voit pas l’outil, et la demande est refusée sans carte', fait.length === n && /has no tool/.test(t) && !/delete_note \(asks/.test(t)); }

// ---------- Celle qui manque ----------
R.push([['application_proposer', { application: 'Airtable' }]], ['Il faut Airtable.']); await envoie('Mets mes ventes dans Airtable'); await calme(); note('Bob propose l’application qui manque, dans la discussion', /Relier Airtable \?[\s\S]*Il faut cette application/.test(await p.innerText('#log'))); await photo('applications-proposee');
await p.click('[data-a^="appas:"]'); await attends(200); note('« Pas maintenant » retire la carte', await p.locator('.aprop').count() === 0);
srv.close(); await b.fin();
