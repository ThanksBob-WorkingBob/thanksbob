import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileAttente, MAX_ATTENTE } from '../docs/js/attente.js';

const T = (f, id = 1) => f.liste(id).map(e => e.t);
test('file d’attente : dans l’ordre, un par un', () => {
  const f = fileAttente(); f.ajouter(1, { t: 'un' }); f.ajouter(1, { t: ' deux ' }); f.ajouter(2, { t: 'autre' });
  assert.deepEqual(T(f, 1), ['un', 'deux']); assert.equal(f.prendre(1).t, 'un'); assert.equal(f.prendre(1).t, 'deux'); assert.equal(f.prendre(1), null); assert.deepEqual(T(f, 2), ['autre']);
});
test('file d’attente : passer devant, retirer, mettre en premier', () => {
  const f = fileAttente(); f.ajouter(1, { t: 'a' }); f.ajouter(1, { t: 'b' }); f.ajouter(1, { t: 'c' }); f.ajouter(1, { t: 'urgent' }, true);
  assert.deepEqual(T(f, 1), ['urgent', 'a', 'b', 'c']); f.premier(1, 3); assert.deepEqual(T(f, 1), ['c', 'urgent', 'a', 'b']);
  assert.equal(f.retirer(1, 1).t, 'urgent'); assert.equal(f.retirer(1, 9), null); assert.deepEqual(T(f, 1), ['c', 'a', 'b']);
});
test('file d’attente : en pause, rien ne part ; vide, la pause tombe', () => {
  const f = fileAttente(); f.pause(1); assert.equal(f.enPause(1), false, 'rien à mettre en pause');
  f.ajouter(1, { t: 'a' }); f.pause(1); assert.equal(f.prendre(1), null); assert.deepEqual(T(f, 1), ['a']); f.reprendre(1); assert.equal(f.prendre(1).t, 'a');
  f.ajouter(1, { t: 'b' }); f.pause(1); f.retirer(1, 0); assert.equal(f.enPause(1), false);
});
test('file d’attente : ni message vide, ni plus de vingt', () => {
  const f = fileAttente(); assert.equal(f.ajouter(1, { t: '  ' }), false);
  for (let i = 0; i < MAX_ATTENTE; i++) assert.equal(f.ajouter(1, { t: 'm' + i }), true); assert.equal(f.ajouter(1, { t: 'trop' }), false); assert.equal(f.liste(1).length, MAX_ATTENTE);
});
test('file d’attente : une pièce jointe suffit, un message refusé reprend sa place', () => {
  const f = fileAttente(); assert.equal(f.ajouter(1, { t: '', p: { nom: 'a.png' } }), true); f.ajouter(1, { t: 'b' }); assert.equal(f.prete(1), true);
  const e = f.prendre(1); assert.equal(e.p.nom, 'a.png'); f.remettre(1, e); assert.equal(f.prete(1), false); assert.equal(f.enPause(1), true); assert.deepEqual(T(f), ['', 'b']);
});
