import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileAttente, MAX_ATTENTE, MAX_PREPA, DIT_PREPA, aPreparer, apercuPrepa, peutPartir, remise } from '../docs/js/attente.js';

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

// La deuxième IA : elle prépare un message qui attend, sans rien modifier ; ses notes partent avec lui.
test('deuxième IA : une préparation à la fois, dans l’ordre de la file', () => {
  const a = { t: 'un' }, b = { t: 'deux' }, c = { t: 'trois' };
  assert.equal(aPreparer([a, b, c]), a); a.pr = { etat: 'cours' }; assert.equal(aPreparer([a, b, c]), null);
  a.pr = { etat: 'fait', t: 'notes' }; assert.equal(aPreparer([a, b, c]), b); b.pr = { etat: 'sans' }; assert.equal(aPreparer([a, b, c]), c); c.pr = { etat: 'rate' }; assert.equal(aPreparer([a, b, c]), null); assert.equal(aPreparer([]), null);
});
test('deuxième IA : un message ne part pas pendant sa préparation', () => {
  assert.equal(peutPartir(null), false); assert.equal(peutPartir({ t: 'a' }), true); assert.equal(peutPartir({ t: 'a', pr: { etat: 'cours' } }), false);
  for (const etat of ['fait', 'rate', 'sans']) assert.equal(peutPartir({ t: 'a', pr: { etat } }), true);
});
test('deuxième IA : ses notes partent avec le message, comme un fait, et jamais sans fin', () => {
  assert.equal(remise(''), ''); assert.equal(remise('  \n'), ''); assert.equal(remise(undefined), '');
  const r = remise('  Le prix est dans a.js.  '); assert.match(r, /^\n\n\[Working Bob: while this message waited, another AI prepared it without changing anything\. Its notes:\]\nLe prix est dans a\.js\.$/);
  assert.equal(remise('x'.repeat(MAX_PREPA + 500)).split(']\n')[1].length, MAX_PREPA);
});
test('deuxième IA : la première ligne de ses notes, sans signes de mise en forme', () => {
  assert.equal(apercuPrepa('\n\n## **Compris** : ajouter un `bouton`.\n\nSuite.'), 'Compris : ajouter un bouton.'); assert.equal(apercuPrepa('- premier point\n- second'), 'premier point');
  assert.equal(apercuPrepa(''), ''); assert.equal(apercuPrepa(undefined), ''); assert.equal(apercuPrepa('y'.repeat(400)).length, 160);
});
test('deuxième IA : ce qui lui est dit ne contient que des faits, et dit qu’elle ne modifie rien', () => {
  assert.match(DIT_PREPA, /^Queued message\./); assert.match(DIT_PREPA, /nothing is changed/i); assert.doesNotMatch(DIT_PREPA, /\byou (must|should)\b|please|always|never/i);
});
