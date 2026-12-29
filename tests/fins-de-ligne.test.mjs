// Sous Windows, Git réécrit les fins de ligne dans la copie de travail d'une IA : son travail doit quand même revenir dans le dossier (docs/js/depot.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { finsDe, memeTexte } from '../docs/js/depot.js';

test('le même texte, avec d’autres fins de ligne', () => {
  assert.ok(memeTexte('a\nb\n', 'a\r\nb\r\n')); assert.ok(memeTexte(null, null)); assert.ok(!memeTexte('a\n', 'b\r\n')); assert.ok(!memeTexte(null, '')); assert.ok(!memeTexte('a', null));
});
test('le fichier de la personne garde les siennes', () => {
  assert.equal(finsDe('a\r\nc\r\n', 'a\nb\n'), 'a\nc\n'); assert.equal(finsDe('a\nc\n', 'a\r\nb\r\n'), 'a\r\nc\r\n'); assert.equal(finsDe('neuf\r\n', null), 'neuf\r\n'); assert.equal(finsDe(null, 'a\n'), null);
});
