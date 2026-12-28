import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOGUE } from '../docs/js/modeles.js';
import { LECTURE, echec, plusMaligne, proposee, reussite, tropGrande } from '../docs/js/appareil.js';

const ia = id => CATALOGUE.find(x => x.id === id), telephone = ['q08', 'q2', 'm3'].map(ia);

test('sur un téléphone, une IA prévue pour 16 Go est trop grande ; sur un ordinateur, non', () => {
  assert.equal(tropGrande(ia('m8'), true), true);
  assert.equal(tropGrande(ia('m8'), false), false);
  for (const x of telephone) assert.equal(tropGrande(x, true), false, x.n);
  // Une IA en ligne ou ajoutée par un lien n'a pas de taille connue : rien n'est dit.
  assert.equal(tropGrande({ id: 's-x', serveur: {} }, true), false);
  assert.equal(tropGrande({ id: 'x-perso' }, true), false);
});

test('une IA qui ne s’ouvre pas : elle et les plus grandes sont marquées, pas les plus petites', () => {
  echec(ia('q4'));
  assert.equal(tropGrande(ia('q4'), false), true);
  assert.equal(tropGrande(ia('q9'), false), true);
  assert.equal(tropGrande(ia('m3'), false), false);
  // Un second échec, avec une IA plus grande, ne déplace pas la limite.
  echec(ia('q9'));
  assert.equal(tropGrande(ia('e4b'), false), true);
});

test('elle finit par s’ouvrir : la marque disparaît', () => {
  reussite(ia('q4'));
  assert.equal(tropGrande(ia('q4'), false), false);
  assert.equal(tropGrande(ia('q9'), false), false);
});

test('une IA rapide : le niveau au-dessus est proposé, une seule fois', () => {
  const [rapide, equilibre, malin] = telephone;
  assert.equal(plusMaligne(rapide, telephone, { mobile: true }), null, 'aucune vitesse mesurée : rien');
  // La suivante irait moins vite, en proportion de sa taille : il faut qu'elle reste au-dessus de la vitesse de lecture.
  reussite(rapide, LECTURE * equilibre.mo / rapide.mo - 2);
  assert.equal(plusMaligne(rapide, telephone, { mobile: true }), null, 'trop juste');
  reussite(rapide, LECTURE * equilibre.mo / rapide.mo + 2);
  assert.equal(plusMaligne(rapide, telephone, { mobile: true }), equilibre);
  proposee(equilibre);
  assert.equal(plusMaligne(rapide, telephone, { mobile: true }), null, 'déjà proposée');
  // Rien au-dessus du dernier niveau, ni pour une IA choisie hors des trois niveaux.
  reussite(malin, 500); reussite(ia('p4'), 500);
  assert.equal(plusMaligne(malin, telephone, { mobile: true }), null);
  assert.equal(plusMaligne(ia('p4'), telephone, { mobile: true }), null);
});

test('la suivante n’est pas proposée si elle est trop grande ici, ou déjà trouvée lente', () => {
  const [, equilibre, malin] = telephone;
  reussite(equilibre, 500);
  assert.equal(plusMaligne(equilibre, telephone, { mobile: true }), malin);
  echec(malin);
  assert.equal(plusMaligne(equilibre, telephone, { mobile: true }), null, 'elle ne s’est pas ouverte ici');
  reussite(malin, LECTURE - 5);
  assert.equal(plusMaligne(equilibre, telephone, { mobile: true }), null, 'ouverte, mais lente');
  reussite(malin, LECTURE + 5);
  assert.equal(plusMaligne(equilibre, telephone, { mobile: true }), malin);
  // Un appareil qui déclare 4 Go : pas d'IA qui en demande 6. Et le conseil, lui, peut être redit.
  assert.equal(plusMaligne(equilibre, telephone, { mobile: true, memoire: 4 }), null);
  proposee(malin);
  assert.equal(plusMaligne(equilibre, telephone, { mobile: true }), null);
  assert.equal(plusMaligne(equilibre, telephone, { mobile: true, redire: true }), malin);
});

test('jamais une IA prévue pour 16 Go proposée d’office, même sur un ordinateur rapide', () => {
  const ordinateur = ['q2', 'm3', 'm8'].map(ia);
  reussite(ia('m3'), 5000);
  assert.equal(plusMaligne(ia('m3'), ordinateur, { memoire: 8 }), null);
});
