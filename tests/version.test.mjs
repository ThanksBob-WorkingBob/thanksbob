import test from 'node:test';
import assert from 'node:assert/strict';
import { juger, lue, suivantes, touche } from '../outils/version.mjs';

test('numéro de version A.B.C : refonte, nouvelle fonction, corrections', () => {
  assert.deepEqual(lue("VERSION = '0.70.1'"), [0, 70, 1]); assert.deepEqual(lue("VERSION = '0.70'"), [0, 70, 0]); assert.equal(lue('rien'), null);
  assert.deepEqual(suivantes([0, 70, 1]), ['0.70.2', '0.71.0', '1.0.0']);
});
test('l’application et le site ont chacun leur numéro', () => {
  assert.deepEqual(lue('{ "version": "1.2.3" }'), [1, 2, 3]);
  assert.deepEqual(touche(['docs/site/index.html', 'outils/site/en.json', 'docs/site/version.json']), { site: true, app: false });
  assert.deepEqual(touche(['docs/js/app.js', 'docs/js/config.js']), { site: false, app: true });
  assert.deepEqual(touche(['bureau/principal.js', 'docs/site/site.css']), { site: true, app: true });
  assert.deepEqual(touche(['CLAUDE.md', 'tests/version.test.mjs', 'outils/version.mjs', 'docs/js/config.js']), { site: false, app: false });
  const j = (change, ici, la) => !juger('Le site', 'x', change, ici, la);
  assert.ok(j(false, [1, 0, 0], [1, 0, 0]), 'rien ne change : le numéro reste'); assert.ok(!j(true, [1, 0, 0], [1, 0, 0]), 'un changement le fait avancer');
  assert.ok(j(true, [1, 1, 0], [1, 0, 4])); assert.ok(!j(true, [1, 2, 0], [1, 0, 4]), 'un seul pas'); assert.ok(!j(false, [0, 9, 0], [1, 0, 0]), 'jamais en arrière'); assert.ok(j(true, [1, 0, 0], null), 'premier numéro');
});
