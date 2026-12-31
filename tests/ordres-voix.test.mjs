// Les commandes dites à Bob (docs/js/ordres-voix.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { nomBranche, ordre, proche } from '../docs/js/ordres-voix.js';

const CAS = [
  ['Bob, nouvelle session.', { k: 'neuve', depot: '', branche: '' }],
  ['Bob, nouvelle discussion dans le dépôt boutique sur la branche main', { k: 'neuve', depot: 'boutique', branche: 'main' }],
  ['Bob, neues Gespräch im Repository Laden auf dem Branch main', { k: 'neuve', depot: 'laden', branche: 'main' }],
  ['Bob, crée une nouvelle session dans le dépôt Working Bob sur la branche main.', { k: 'neuve', depot: 'working bob', branche: 'main' }],
  ['Dis Bob, ouvre une nouvelle discussion sur la branche feature slash paiement', { k: 'neuve', depot: '', branche: 'feature slash paiement' }],
  ['OK Bob, lance une session dans boutique', { k: 'neuve', depot: 'boutique', branche: '' }],
  ['Bob, new session in the repository shop on the branch dev', { k: 'neuve', depot: 'shop', branche: 'dev' }],
  ['Bob, va sur la branche développement', { k: 'branche', branche: 'developpement' }],
  ['Bob, crée une branche correction des prix', { k: 'branche', branche: 'correction des prix', neuve: 1 }],
  ['Bob, ouvre le repo api', { k: 'depot', depot: 'api' }], ['Bob, passe sur le dépôt du site', { k: 'depot', depot: 'du site' }],
  ['Bob, ajoute le dépôt api', { k: 'ajoute', depot: 'api' }], ['Bob, ouvre la discussion panier', { k: 'fil', titre: 'panier' }],
  ['Bob, prends Opus 5.6', { k: 'ia', ia: 'opus 5.6' }], ['Bob, session suivante', { k: 'faire', a: 'suiv' }],
  ['Bob, ouvre les paramètres', { k: 'page', page: 'par' }], ['Bob, montre les pull requests', { k: 'page', page: 'prs' }], ['Bob, terminal', { k: 'page', page: 'atterm' }],
  ['Bob, envoie !', { k: 'envoie' }], ['Bob, retour', { k: 'retour' }], ['Bob, arrête', { k: 'faire', a: 'arreter' }], ['Bob, aide', { k: 'aide' }],
];
for (const [t, o] of CAS) test(t, () => assert.deepEqual(ordre(t), o));
test('le reste d’un yap est du texte', () => { for (const t of ['Ouvre une nouvelle session', 'Je veux que Bob, le robot, ouvre la porte', 'Bob, le bouton du panier ne marche pas', 'Ajoute un bouton envoyer', '', 'Bob']) assert.equal(ordre(t), null, t); });
test('la voix ne donne jamais d’accord', () => { for (const t of ['Bob, accepte', 'Bob, écris dans les fichiers', 'Bob, supprime la session', 'Bob, fusionne la pull request', 'Bob, approve it', 'Bob, enregistre sur GitHub']) assert.deepEqual(ordre(t), { k: 'accord' }, t); });
test('un nom entendu de travers retrouve le bon projet', () => {
  const l = [['thanksbob-workingbob/workingbob-appPC', 1], ['moi/boutique', 2], ['moi/api-prix', 3]];
  assert.equal(proche('working bob app pc', l), 1); assert.equal(proche('boutiques', l), 2); assert.equal(proche('api tiret prix', l), 3); assert.equal(proche('jardinage', l), null); assert.equal(proche('', l), null);
});
test('un nom de branche se dicte', () => { assert.equal(nomBranche('Feature slash paiement tiret deux.'), 'feature/paiement-deux'); assert.equal(nomBranche('correction des prix'), 'correction-des-prix'); assert.equal(nomBranche('../../x; rm'), 'x-rm'); });
test('les exemples montrés dans chaque langue sont compris', async () => {
  const { readFileSync } = await import('node:fs'), { runInNewContext } = await import('node:vm');
  for (const l of ['en', 'de', 'es', 'ja', 'ko']) { const d = runInNewContext(readFileSync(new URL(`../docs/js/langues/${l}.js`, import.meta.url), 'utf8') + ';DICO', {}); for (const [k, v] of Object.entries(d)) if (/^Bob, /.test(k)) assert.equal(ordre(v)?.k, ordre(k)?.k, `${l} : ${v}`); }
});
test('un projet n’est pas un dépôt : le mot est réservé', () => {
  for (const x of ['Bob, ouvre le projet boutique', 'Bob, ajoute le projet api', 'Bob, crée un projet', 'Bob, nouvelle session dans le projet boutique', 'Bob, open the project shop']) assert.deepEqual(ordre(x), { k: 'projet' }, x);
  assert.deepEqual(ordre('Bob, ouvre le dépôt mon projet'), { k: 'depot', depot: 'mon projet' }); assert.equal(ordre('Bob, ouvre la discussion projet panier').k, 'fil'); assert.equal(ordre('Bob, va sur la branche projet').k, 'branche');
});
test('modes, écrans et tournures avec un trait d’union', () => {
  for (const [t, o] of [['Bob, passe en mode plan', { k: 'mode', mode: 1 }], ['Bob, mode question', { k: 'mode', mode: 'q' }], ['Bob, mets-toi en mode agent', { k: 'mode', mode: '' }], ['Bob, côte à côte', { k: 'faire', a: 'cotefils' }], ['Bob, relis les modifications', { k: 'faire', a: 'relire' }], ['Bob, demande à plusieurs IA', { k: 'faire', a: 'concours' }],
    ['Bob, arrête-toi', { k: 'faire', a: 'arreter' }], ['Bob, aide-moi', { k: 'aide' }], ['Bob, retourne en arrière', { k: 'retour' }], ['Bob, ouvre le dépôt boutique sur la branche essai', { k: 'depot', depot: 'boutique', branche: 'essai' }], ['Bob, change de dépôt pour boutique', { k: 'depot', depot: 'boutique' }]]) assert.deepEqual(ordre(t), o, t);
});
