import test from 'node:test';
import assert from 'node:assert/strict';
import { juger, lue, suivantes, touche } from '../outils/version.mjs';

test('numéro de version A.B.C : refonte, nouvelle fonction, corrections', () => {
  assert.deepEqual(lue("VERSION = '0.70.1'"), [0, 70, 1]); assert.equal(lue("VERSION = '0.70'"), null); assert.equal(lue('rien'), null);
  assert.deepEqual(suivantes([0, 70, 1]), ['0.70.2', '0.71.0', '1.0.0']);
});
test('le numéro avance quand l’application change, d’un seul pas, jamais en arrière', () => {
  assert.equal(touche(['docs/js/app.js', 'docs/js/config.js']), true);
  assert.equal(touche(['bureau/principal.js', 'README.md']), true);
  assert.equal(touche(['CLAUDE.md', 'tests/version.test.mjs', 'outils/version.mjs', 'docs/js/config.js']), false);
  assert.equal(touche(['bureau/essai.js', 'bureau/essai-code.js']), false);
  assert.equal(touche(['apple/ThanksBob/Essai.swift', 'apple/LISEZMOI.md']), false);   // le Mac porte le numéro du PC
  // Avant que chaque application ait son dépôt, ce numéro s'appelait VERSION_WB, à côté d'un autre : c'est lui qu'on lit sur une branche d'avant.
  assert.deepEqual(lue("VERSION = '2.4.4';\nexport const VERSION_WB = '3.0.0';"), [3, 0, 0]);
  const j = (change, ici, la) => !juger(change, ici, la);
  assert.ok(j(false, [1, 0, 0], [1, 0, 0]), 'rien ne change : le numéro reste'); assert.ok(!j(true, [1, 0, 0], [1, 0, 0]), 'un changement le fait avancer');
  assert.ok(j(true, [1, 1, 0], [1, 0, 4])); assert.ok(!j(true, [1, 2, 0], [1, 0, 4]), 'un seul pas'); assert.ok(!j(false, [0, 9, 0], [1, 0, 0]), 'jamais en arrière'); assert.ok(j(true, [1, 0, 0], null), 'premier numéro');
});
