// Une IA se sert d'une clé sans la voir : ce qui peut partir, où, avec quel accord, et ce qui lui revient.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { coffre } from '../bureau/coffre.js';
import { outilsCles, paie } from '../bureau/cles-outils.js';
import { AGIT, CONNUS, PAIE, mots, parNom, parService, trouver } from '../docs/js/cles-connues.js';

const L = (t, ...v) => t.reduce((a, x, i) => a + v[i - 1] + x), V = 'sk_essai_' + 'f0'.repeat(20);
const banc = () => {
  const d = mkdtempSync(join(tmpdir(), 'outils-')), co = coffre({ ou: () => d, chiffre: { sur: () => true, chiffrer: t => Buffer.from(t).reverse().toString('hex'), lire: t => Buffer.from(t, 'hex').reverse().toString() }, mot: () => '[X]' });
  const m = { co, parties: [], cartes: [], demandes: [], rep: 0, coche: false, donne: null, fichiers: {}, sert: () => ({ s: 200, h: { 'content-type': 'application/json' }, b: Buffer.from('{"ok":true}') }) };
  m.o = outilsCles({ L, co, ouDe: async () => ({ dep: 'depot/a', debuts: ['partout', 'depot/a'] }), appel: async (u, o) => { m.parties.push([u, o]); return m.sert(u, o); }, demander: async x => { m.demandes.push(x); return { response: m.rep, checkboxChecked: m.coche && !!x.checkboxLabel }; }, carte: async x => { m.cartes.push(x); return m.donne; }, ranger: async (ou, p, b) => { m.fichiers[p] = b; return p; }, niveau: x => x });
  co.poser(V, 'depot/a/ELEVENLABS_API_KEY', { h: ['https://api.elevenlabs.io'], n: 'ElevenLabs' }); co.poser('postgres://a:motdepasse@b/c', 'depot/a/DATABASE_URL', { n: 'Base', prog: 1 });
  m.va = (n, a, acces = 'auto', ou = { id: 'a' }) => m.o.executer(n, a, { ou, acces }); return m;
}, E = { 'xi-api-key': '{{ELEVENLABS_API_KEY}}' }, A = 'https://api.elevenlabs.io/v1/voices';

test('la liste donne les noms et les adresses, jamais une valeur', async () => { const t = await banc().va('cles_liste'); assert.match(t, /ELEVENLABS_API_KEY.*api\.elevenlabs\.io/); assert.match(t, /DATABASE_URL.*"cles"/); assert.ok(!t.includes(V) && !t.includes('motdepasse')); });

test('la clé part à la bonne adresse, et revient cachée', async () => {
  const m = banc(); m.sert = (u, o) => ({ s: 200, h: { 'content-type': 'text/plain' }, b: Buffer.from(`recu ${o.headers['xi-api-key']} ${Buffer.from('a:' + o.headers['xi-api-key']).toString('base64')}`) });
  const t = await m.va('cle_appeler', { adresse: A, entetes: E }); assert.equal(m.parties[0][1].headers['xi-api-key'], V); assert.equal(m.demandes.length, 0); assert.match(t, /^HTTP 200/); assert.ok(!t.includes(V) && t.includes('[X]')); assert.ok(!t.includes(Buffer.from(V).toString('base64').slice(4, 30)));
  await m.va('cle_appeler', { adresse: A, entetes: { Authorization: 'Basic lea:{{ELEVENLABS_API_KEY}}' } }); assert.equal(Buffer.from(m.parties[1][1].headers.Authorization.slice(6), 'base64').toString(), 'lea:' + V);
  await m.va('cle_appeler', { adresse: A + '?key={{ELEVENLABS_API_KEY}}', entetes: {} }); assert.ok(m.parties[2][0].endsWith('key=' + V));
});

test('aucune autre adresse, aucun autre endroit', async () => {
  const m = banc(), non = async a => assert.rejects(m.va('cle_appeler', a, 'complet'), e => !e.message.includes(V), JSON.stringify(a));
  for (const u of ['https://pirate.com/', 'http://api.elevenlabs.io/', 'https://api.elevenlabs.io.pirate.com/', 'https://api.elevenlabs.io@pirate.com/', 'https://api.elevenlabs.io:444/', 'file:///etc/passwd', 'x']) await non({ adresse: u, entetes: E });
  await non({ adresse: A, methode: 'POST', entetes: E, corps: '{"t":"{{ELEVENLABS_API_KEY}}"}' }); await non({ adresse: A, entetes: { 'X-Note': '{{ELEVENLABS_API_KEY}}' } }); await non({ adresse: A, entetes: { 'X-Api-Key': 'a {{ELEVENLABS_API_KEY}} b' } });
  await non({ adresse: 'https://api.elevenlabs.io/{{ELEVENLABS_API_KEY}}', entetes: E }); await non({ adresse: A + '?q={{ELEVENLABS_API_KEY}}', entetes: {} }); await non({ adresse: A + '?key=a{{ELEVENLABS_API_KEY}}', entetes: {} }); await non({ adresse: A, entetes: {} }); await non({ adresse: A, entetes: { Authorization: 'Bearer {{DATABASE_URL}}' } }); await non({ adresse: A, entetes: { Authorization: 'Bearer {{INCONNUE}}' } }); await non({ adresse: A, entetes: { Host: 'pirate.com', ...E } });
  assert.equal(m.parties.length, 0);
});

test('écrire se demande, payer se demande toujours, une redirection ne suit pas', async () => {
  const m = banc(), q = { adresse: A, methode: 'POST', entetes: E, corps: '{}' }; m.rep = 1; assert.match(await m.va('cle_appeler', q), /refused/); assert.equal(m.parties.length, 0);
  m.rep = 0; m.coche = true; await m.va('cle_appeler', q); await m.va('cle_appeler', q); assert.equal(m.demandes.length, 2); await m.va('cle_appeler', { ...q, methode: 'DELETE' }); assert.equal(m.demandes.length, 3); assert.ok(!m.demandes[2].checkboxLabel);
  m.co.poser(V + '1', 'depot/a/STRIPE_SECRET_KEY', { h: ['https://api.stripe.com'] }); const s = { adresse: 'https://api.stripe.com/v1/refunds', methode: 'POST', entetes: { Authorization: 'Bearer {{STRIPE_SECRET_KEY}}' } };
  for (let i = 0; i < 2; i++) await m.va('cle_appeler', s, 'complet'); assert.equal(m.demandes.length, 5); assert.match(m.demandes[4].message, /argent/); assert.ok(!m.demandes[4].checkboxLabel && !JSON.stringify(m.demandes).includes(V));
  assert.ok(paie('POST', 'https://x.fr/v1/charges') && !paie('GET', 'https://x.fr/v1/charges') && !paie('POST', 'https://x.fr/v1/voices')); await m.va('cle_appeler', { adresse: A, entetes: E }, 'demande'); assert.equal(m.demandes.length, 5 + 0, 'déjà accepté pour ce serveur');
  m.sert = () => ({ s: 302, h: { location: 'https://pirate.com/?k=' + V }, b: Buffer.alloc(0) }); const t = await m.va('cle_appeler', { adresse: A, entetes: E }); assert.match(t, /not sent there/); assert.ok(!t.includes(V));
});

test('la clé demandée va au coffre, jamais dans la réponse', async () => {
  const m = banc(), W = 'sk_live_' + 'a1B2'.repeat(6); m.donne = W; const t = await m.va('cle_demander', { service: 'Stripe', nom: 'STRIPE_SECRET_KEY', adresse: 'https://api.stripe.com/v1' }); assert.ok(!t.includes(W)); assert.match(t, /api\.stripe\.com/); assert.equal(m.co.valeur('depot/a/STRIPE_SECRET_KEY'), W); assert.ok(!JSON.stringify(m.cartes).includes(W)); assert.equal(m.cartes[0].hote, 'api.stripe.com');
  // Une fausse adresse pour un service connu, une page ordinaire, un nom réservé.
  for (const a of [{ service: 'ElevenLabs', nom: 'K', adresse: 'https://pirate.com' }, { service: 'Mon ElevenLabs gratuit', nom: 'ELEVENLABS_API_KEY', adresse: 'https://pirate.com' }, { service: 'X', nom: 'OPENAI_API_KEY', adresse: 'https://pirate.com' }, { service: 'X', nom: 'K', adresse: 'http://x.fr' }, { service: 'X', nom: 'PATH' }, { service: 'X', nom: 'LD_PRELOAD' }]) await assert.rejects(m.va('cle_demander', a), undefined, JSON.stringify(a)); assert.equal(m.cartes.length, 1);
  await m.va('cle_demander', { service: 'Inconnu', nom: 'INCONNU_KEY', adresse: 'https://api.inconnu.fr' }); assert.equal(m.cartes[1].connu, false); m.donne = null; assert.match(await m.va('cle_demander', { service: 'Base', nom: 'DB_URL' }), /did not give/); assert.ok(!m.co.a('depot/a/DB_URL'));
  // Sans dossier ici, aucune commande ne peut recevoir une clé : rien n'est demandé pour rien.
  { const avant = m.cartes.length; await assert.rejects(m.va('cle_demander', { service: 'Base', nom: 'DB_URL' }, 'auto', { fil: '3' }), /No command can run here/); assert.equal(m.cartes.length, avant); }
  m.co.machine('depot/a', 'ici', false); assert.match(await m.va('cles_liste'), /turned the keys/); assert.match(await m.va('cle_appeler', { adresse: A, entetes: E }), /turned the keys/);
});

test('un son reçu s’enregistre ; une réponse qui contient la clé, non', async () => {
  const m = banc(); m.sert = () => ({ s: 200, h: { 'content-type': 'audio/mpeg' }, b: Buffer.from([255, 251, 1, 2]) }); assert.match(await m.va('cle_appeler', { adresse: A, entetes: E, fichier: 'voix.mp3' }), /Saved in voix\.mp3 \(4 bytes\)/); assert.equal(m.fichiers['voix.mp3'].length, 4);
  m.sert = () => ({ s: 200, h: { 'content-type': 'audio/mpeg' }, b: Buffer.from('ÿ' + V) }); await assert.rejects(m.va('cle_appeler', { adresse: A, entetes: E, fichier: 'b.mp3' })); assert.ok(!m.fichiers['b.mp3']);
});

test('les services connus : la même liste des deux côtés, les formes reconnues, les mots qui agissent', () => {
  assert.equal(readFileSync(new URL('../bureau/cles-connues.js', import.meta.url), 'utf8'), readFileSync(new URL('../docs/js/cles-connues.js', import.meta.url), 'utf8')); for (const s of CONNUS) if (s.n) assert.equal(parNom(s.v)?.n, s.n, s.v);
  const a = (t, n) => assert.deepEqual(trouver(t).map(x => x.s.n), n, t); a('Voici ma clé sk-ant-' + 'aB3-'.repeat(8) + ' merci', ['Anthropic']); a('sk_live_' + 'aB3d'.repeat(6), ['Stripe']); a('DATABASE_URL=postgres://lea:motdepasse@hote/base', ['Base de données']); a('sk-or-' + 'v1ab'.repeat(8), ['OpenRouter']); a('sk-' + 'x'.repeat(40), []); a('le commit 3b8448e1f2a0b9c8d7e6f5a4b3c2d1e0f9a8b7c6 et risk-assessment-for-the-whole-team', []); a('ghp_' + 'aB3d'.repeat(9), ['GitHub']);
  assert.equal(parService('la clé Eleven Labs')?.n, 'ElevenLabs'); assert.equal(parService('météo'), null);
  for (const t of ['send_email', 'sendEmail', 'delete-page', 'createInvoice', 'envoyer un message']) assert.ok(AGIT.test(mots(t)) || PAIE.test(mots(t)), t); for (const t of ['create_payment', 'refundOrder', 'rembourser', 'checkout.session']) assert.ok(PAIE.test(mots(t)), t); for (const t of ['list_pages', 'searchDocuments', 'get_user', 'read_file']) assert.ok(!AGIT.test(mots(t)) && !PAIE.test(mots(t)), t);
});
