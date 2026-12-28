// Lecture des résultats de recherche : node --test "tests/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { lire, lireExa, lireParallel, auMieux } from '../docs/js/resultats.js';

const EXA = `Title: Prix du gaz en 2027
URL: https://www.exemple.fr/gaz
Published: 2026-12-20T08:00:00.000Z
Author: Léa
Highlights:
Le prix repère baisse de 2 % en janvier.

---

Title: Tarifs réglementés
URL: https://service.exemple.org/tarifs
Text:
Les tarifs changent chaque mois.`;

test('Exa, forme habituelle', () => {
  const l = lire(lireExa, EXA);
  assert.equal(l.length, 2);
  assert.deepEqual({ ...l[0], x: l[0].x.trim() }, { t: 'Prix du gaz en 2027', u: 'https://www.exemple.fr/gaz', d: '2026-12-20', x: 'Le prix repère baisse de 2 % en janvier.' });
});

test('Parallel, forme habituelle', () => {
  const l = lire(lireParallel, JSON.stringify({ results: [{ title: 'A', url: 'https://a.exemple.fr/x', publish_date: '2026-11-02', excerpts: ['un', 'deux'] }] }));
  assert.deepEqual(l, [{ t: 'A', u: 'https://a.exemple.fr/x', d: '2026-11-02', x: 'un\ndeux' }]);
});

test('Exa change ses libellés : la lecture large prend le relais', () => {
  const l = lire(lireExa, `## Prix du gaz en 2027\nLink: https://www.exemple.fr/gaz\nDate: 2026-12-20\nLe prix repère baisse de 2 % en janvier.\n\n## Tarifs réglementés\nLink: https://service.exemple.org/tarifs\nLes tarifs changent chaque mois.`);
  assert.equal(l.length, 2);
  assert.deepEqual(l[0], { t: 'Prix du gaz en 2027', u: 'https://www.exemple.fr/gaz', d: '2026-12-20', x: 'Le prix repère baisse de 2 % en janvier.' });
  assert.equal(l[1].u, 'https://service.exemple.org/tarifs');
});

test('Exa répond en JSON, Parallel range ses résultats ailleurs', () => {
  assert.deepEqual(lire(lireExa, JSON.stringify({ results: [{ title: 'A', url: 'https://a.exemple.fr/', text: 'Du texte.', publishedDate: '2026-10-01T00:00:00Z' }] })), [{ t: 'A', u: 'https://a.exemple.fr/', d: '2026-10-01', x: 'Du texte.' }]);
  assert.deepEqual(lire(lireParallel, 'Voici :\n' + JSON.stringify({ data: { items: [{ name: 'B', link: 'https://b.exemple.fr/', snippet: 'Un extrait.' }] } })), [{ t: 'B', u: 'https://b.exemple.fr/', d: undefined, x: 'Un extrait.' }]);
});

test('liste numérotée avec liens Markdown', () => {
  const l = auMieux('1. [Guide du compost](https://jardin.exemple.fr/compost)\nMélangez le vert et le brun.\n2. [Erreurs à éviter](https://jardin.exemple.fr/erreurs)\nTrop d’eau fait pourrir le tas.');
  assert.deepEqual(l.map(x => [x.t, x.u, x.x]), [['Guide du compost', 'https://jardin.exemple.fr/compost', 'Mélangez le vert et le brun.'], ['Erreurs à éviter', 'https://jardin.exemple.fr/erreurs', 'Trop d’eau fait pourrir le tas.']]);
});

test('rien d’utilisable : une liste vide, pas d’erreur', () => {
  assert.deepEqual(lire(lireParallel, 'Service indisponible'), []);
  assert.deepEqual(lire(lireExa, ''), []);
});
