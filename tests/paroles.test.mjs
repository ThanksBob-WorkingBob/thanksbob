// Ce que Bob dit pendant qu'il travaille : juste quand on sait, jamais inquiétant, jamais pressé.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { faitQuoi, ligneBob, petites, sait, songe } from '../docs/js/paroles.js';
import { lanceEssais } from '../docs/js/essais-lus.js';

const langue = l => { let DICO; eval(readFileSync(new URL(`../docs/js/langues/${l}.js`, import.meta.url), 'utf8')); return DICO; };

test('paroles : ce que Bob fait, dit simplement', () => {
  const dit = (k, t, et = []) => faitQuoi(k, t, [...et, [k, t]]);
  assert.equal(dit('lu', 'src/panier.js'), 'Bob lit panier.js'); assert.equal(dit('lu', '@api src\\prix.js'), 'Bob lit prix.js'); assert.equal(dit('lu', ''), 'Bob lit un fichier');
  assert.equal(dit('cherche', 'prix'), 'Bob cherche « prix »'); assert.equal(dit('liste', 'Tous les fichiers'), 'Bob regarde les fichiers'); assert.equal(dit('liste', 'src/'), 'Bob regarde src');
  assert.equal(dit('ecrit', 'src/a.js +3 −1'), 'Bob écrit dans a.js'); assert.equal(dit('ecrit', 'c.js', [['ecrit', 'a.js +1 −0'], ['pense', 'puis'], ['ecrit', 'b.js']]), 'Bob écrit dans 3 fichiers');
  assert.equal(dit('ecrit', 'a.js +2 −2', [['ecrit', 'a.js +1 −0']]), 'Bob écrit dans a.js', 'deux fois le même fichier'); assert.equal(dit('ecrit', 'c.js', [['ecrit', 'a.js'], ['lance', 'ls']]), 'Bob écrit dans c.js');
  assert.equal(dit('lu', 'src/a.js', [['ecrit', 'src/a.js +3 −1']]), 'Bob relit son travail'); assert.equal(dit('lu', 'lib/a.js', [['ecrit', 'src/a.js +3 −1']]), 'Bob lit a.js', 'un autre fichier du même nom');
  assert.equal(dit('lance', 'npm test'), 'Bob lance les essais'); assert.equal(dit('lance', 'git diff'), 'Bob relit son travail'); assert.equal(dit('lance', 'gh pr diff 12'), 'Bob compare avec la pull request 12'); assert.equal(dit('lance', 'npm run build'), 'Bob lance npm run build');
  assert.equal(dit('page', 'https://exemple.fr/a?b=1'), 'Bob ouvre exemple.fr'); assert.equal(dit('page', 'Navigateur'), 'Bob essaie dans le navigateur'); assert.equal(dit('fil', 'lit « Les prix »'), 'Bob lit « Les prix »'); assert.equal(dit('cle', 'GET api.exemple.fr'), 'Bob se sert de votre clé pour api.exemple.fr'); assert.equal(dit('pense', 'x'), '');
  const app = readFileSync(new URL('../docs/js/app.js', import.meta.url), 'utf8'), genres = [...app.match(/^const ETAPES = .*$/m)[0].matchAll(/(\w+): L`/g)].map(m => m[1]); assert.ok(genres.length > 9); for (const k of genres) assert.match(dit(k, 'x'), /^Bob /, 'chaque genre d’étape a sa phrase : ' + k);
  for (const c of ['npm run test:unit', 'cd api && npx vitest run', 'node --test tests/a.mjs', 'python -m pytest -q', 'cargo test', '/bin/bash -lc "npm test"']) assert.ok(lanceEssais(c), c);
  for (const c of ['cat test.txt', 'rm -r tests', 'npm install jest-dom', 'git add tests', 'npm run build']) assert.ok(!lanceEssais(c), c);
});

test('paroles : aucune ne parle d’attente, de lenteur ou de panne, et toutes sont traduites', () => {
  const l = petites(true, 'Claude'); assert.equal(l.length, 12); assert.equal(new Set(l).size, 12); assert.ok(l.includes('Bob fait équipe avec Claude…')); assert.ok(l.every(x => /^Bob .*…$/.test(x)));
  for (const x of l) assert.doesNotMatch(x, /attend|patien|lent|long|bientôt|presque|encore|erreur|panne|bug|essaie|cherche|perdu|\bréparer?\b|cassé/i, x);
  assert.ok(petites(false, 'Claude').every(x => !/code|fonction|accolade|parenthèse|pixel/.test(x)), 'sans dépôt, rien sur le code'); assert.ok(!petites(true, 'Bob 8B').some(x => /équipe/.test(x)));
  for (const c of ['en', 'es', 'de', 'ja', 'ko']) { const D = langue(c); for (const x of petites(true, '{0}')) assert.ok(D[x] && D[x] !== x, `${c} : ${x}`); }
});

test('paroles : la ligne ne change pas trop vite, et un lecteur d’écran n’entend pas les petites phrases', () => {
  const r = { c: { gh: {} }, ia: 'Claude' }; let h = 1e6; songe(r, h); const un = r.etat; assert.ok(petites(true, 'Claude').includes(un)); assert.equal(r.dit, 'Bob travaille');
  ligneBob(r, h + 8000); assert.equal(r.etat, un, 'neuf secondes au moins'); ligneBob(r, h += 9000); assert.notEqual(r.etat, un, 'puis une autre, jamais la même de suite'); assert.equal(r.dit, 'Bob travaille');
  // Une chose connue passe devant tout de suite ; la suivante laisse le temps de la lire.
  sait(r, 'Bob lit a.js', 'lu', h += 100); assert.equal(r.etat, 'Bob lit a.js'); sait(r, 'Bob lit b.js', 'lu', h += 50); assert.equal(r.etat, 'Bob lit a.js'); ligneBob(r, h += 1000); assert.equal(r.etat, 'Bob lit b.js');
  // Après une lecture rapide, pas de petite phrase avant deux secondes et demie.
  songe(r, h += 10); ligneBob(r, h + 2000); assert.equal(r.etat, 'Bob lit b.js'); ligneBob(r, h += 2600); assert.ok(petites(true, 'Claude').includes(r.etat));
  // Une étape finie avant d'avoir pu se montrer se montre quand même.
  sait(r, 'Bob écrit la réponse', '', h += 100); sait(r, 'Bob lit d.js', 'lu', h += 20); songe(r, h += 5); assert.equal(r.etat, 'Bob écrit la réponse'); ligneBob(r, h += 1000); assert.equal(r.etat, 'Bob lit d.js'); ligneBob(r, h += 2600); assert.ok(petites(true, 'Claude').includes(r.etat));
  // Une commande dure jusqu'à sa fin ; une lecture sans nouvelle, non.
  sait(r, 'Bob lance les essais', 'lance', h += 100); ligneBob(r, h += 600000); assert.equal(r.etat, 'Bob lance les essais'); sait(r, 'Bob lit c.js', 'lu', h += 1000); ligneBob(r, h += 4100); assert.ok(petites(true, 'Claude').includes(r.etat));
  // Dix nouvelles en deux secondes : une seule annonce.
  const s = { c: {}, ia: 'Claude' }, dits = new Set(); for (let i = 0; i < 10; i++) { sait(s, 'Bob lit ' + i, 'lu', h + i * 200); dits.add(s.dit); } assert.equal(dits.size, 1);
});
