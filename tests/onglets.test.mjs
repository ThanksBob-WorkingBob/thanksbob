// Les onglets du panneau de droite, sans rien de la page (docs/js/onglets.js) : qui prend la place d'un onglet fermé, et comment un onglet se nomme.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.window ??= globalThis; globalThis.location ??= { origin: 'http://x', pathname: '/', search: '', hash: '' }; globalThis.document ??= { documentElement: { lang: 'fr' }, addEventListener() {} }; globalThis.localStorage ??= {};
const { memePage, nomPage, releve } = await import('../docs/js/onglets.js');

test('le suivant prend la place, sinon celui d’avant, sinon rien', () => {
  assert.equal(releve(['a', 'b', 'c'], 0), 'b'); assert.equal(releve(['a', 'b', 'c'], 1), 'c'); assert.equal(releve(['a', 'b', 'c'], 2), 'b'); assert.equal(releve(['a'], 0), null);
});
test('un onglet porte le titre de la page, sinon son fichier, sinon le site', () => {
  const p = x => nomPage({ t: '', doc: '', u: '', ...x });
  assert.equal(p({ t: 'Boutique', u: 'https://exemple.fr/' }), 'Boutique'); assert.equal(p({ doc: 'pages/maquette.html', u: 'http://127.0.0.1:1/pages/maquette.html' }), 'maquette.html'); assert.equal(p({ u: 'https://www.exemple.fr/a?b' }), 'exemple.fr'); assert.equal(p({}), 'Nouvelle page'); assert.equal(p({ t: 'x'.repeat(500) }).length, 80);
});
test('la même page, même plus bas', () => { assert.ok(memePage('http://a/b#c', 'http://a/b')); assert.ok(!memePage('http://a/b?1', 'http://a/b')); assert.ok(!memePage('', '')); });
