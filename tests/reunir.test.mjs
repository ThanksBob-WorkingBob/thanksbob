// Réunion de deux versions d'une même ligne : node --test "tests/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { reunir, passer } from '../outils/reunir.mjs';

const base = "const titre = kid() ? 'Que veux-tu faire ?' : 'Que voulez-vous faire ?', bouton = btn('go', 'Changer de modèle');\n";

test('deux changements à deux endroits de la même ligne sont réunis', () => {
  const nous = base.replace('Changer de modèle', 'Changer d’IA');
  const eux = base.replace("'Que veux-tu faire ?'", 'L`Que veux-tu faire ?`').replace("'Que voulez-vous faire ?'", 'L`Que voulez-vous faire ?`');
  assert.equal(reunir(nous, base, eux), "const titre = kid() ? L`Que veux-tu faire ?` : L`Que voulez-vous faire ?`, bouton = btn('go', 'Changer d’IA');\n");
});

test('deux changements au même endroit restent à faire à la main', () => {
  assert.equal(reunir(base.replace('kid()', 'tu()'), base, base.replace('kid()', 'enfant()')), null);
  assert.equal(reunir(base.replace('Changer de modèle', 'Changer d’IA'), base, base.replace('Changer de modèle', 'Choisir une IA')), null);
});

test('un texte reformulé d’un côté et étiqueté pour la traduction de l’autre : les deux sont gardés', () => {
  assert.equal(reunir(base.replace('Changer de modèle', 'Changer d’IA'), base, base.replace("'Changer de modèle'", 'L`Changer de modèle`')), base.replace("'Changer de modèle'", 'L`Changer d’IA`'));
});

test('un seul côté a changé, ou les deux pareil : rien à décider', () => {
  const nous = base.replace('kid()', 'tu()');
  assert.equal(reunir(nous, base, base), nous);
  assert.equal(reunir(base, base, nous), nous);
  assert.equal(reunir(nous, base, nous), nous);
});

test('un grand morceau retiré d’un côté n’est pas réuni à l’aveugle', () => {
  assert.equal(reunir("const titre = a[2];\n", base, base.replace('go', 'aller')), null);
});

test('un fichier : les conflits réunis disparaissent, les autres gardent leurs marques', () => {
  const bloc = (n, b, e) => `<<<<<<< HEAD\n${n}||||||| base\n${b}=======\n${e}>>>>>>> main\n`;
  const [t, faits, restants] = passer('avant\n' + bloc(base.replace('modèle', 'IA'), base, base.replace('go', 'aller')) + 'milieu\n' + bloc(base.replace('kid()', 'tu()'), base, base.replace('kid()', 'enfant()')) + 'après\n');
  assert.deepEqual([faits, restants], [1, 1]);
  assert.match(t, /^avant\nconst titre = .*'aller', 'Changer de IA'\);\nmilieu\n<<<<<<< HEAD\n/);
  assert.match(t, />>>>>>> main\naprès\n$/);
});
