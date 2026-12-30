// Les IA qui ne répondent pas : ce que le mode Auto met de côté, pour combien de temps, et quand il les réessaie.
import test from 'node:test';
import assert from 'node:assert/strict';
import { juger, noter, lever, vider, indispo, groupe } from '../docs/js/pannes.js';

const T0 = 1e12, MIN = 60000;
const A = { id: 'p-gpt-6.3-astra', pro: 'openai', serveur: {} }, B = { id: 'p-gpt-6.1-terra', pro: 'openai', serveur: {} }, D = { id: 'p-deepseek~v4', pro: 'deepseek', serveur: {} };
const C = { id: 'cli-claude~haiku', cli: 'claude', serveur: { url: '', cle: '' } }, S = { id: 's-grand', serveur: { url: 'http://moi:1', cle: 'k' } }, Q = { id: 'q4', mo: 2741 };
const err = (m, o = {}) => Object.assign(new Error(m), o);

test('une panne met de côté le fournisseur, ou la seule IA quand elle seule est en cause', () => {
  assert.deepEqual(juger(A, err('x', { status: 401 }), T0), { k: 'openai', fin: Infinity });
  assert.deepEqual(juger(A, err('x', { status: 402 }), T0), { k: 'openai', fin: T0 + 30 * MIN });
  assert.deepEqual(juger(A, err('x', { status: 403 }), T0), { k: 'openai', fin: T0 + 30 * MIN });
  assert.deepEqual(juger(A, err('x', { status: 429 }), T0), { k: 'openai', fin: T0 + MIN });
  assert.deepEqual(juger(A, err('x', { status: 429, fin: T0 + 3600000 }), T0), { k: 'openai', fin: T0 + 3600000 }, 'la fin dite par le fournisseur est suivie');
  assert.deepEqual(juger(A, err('x', { status: 500 }), T0), { k: A.id, fin: T0 + 5 * MIN });
  assert.deepEqual(juger(A, err('x', { status: 404 }), T0), { k: A.id, fin: T0 + 60 * MIN });
  assert.deepEqual(juger(A, err('Failed to fetch'), T0), { k: 'openai', fin: T0 + MIN });
  assert.deepEqual(juger(S, err('HTTP 500'), T0), { k: S.id, fin: T0 + 5 * MIN });
  assert.deepEqual(juger(S, err('HTTP 401'), T0), { k: '@http://moi:1', fin: Infinity });
  assert.equal(groupe(C), 'cli-claude');
});
test('un abonnement qui échoue est mis de côté, même sans date de fin', () => {
  assert.deepEqual(juger(C, err('cli', { dit: 'Claude Code est déconnecté.' }), T0), { k: 'cli-claude', fin: T0 + 5 * MIN });
  assert.deepEqual(juger(C, err('cli', { dit: 'limite', limite: true }), T0), { k: 'cli-claude', fin: T0 + 15 * MIN });
  assert.deepEqual(juger(C, err('cli', { dit: 'limite', limite: true, fin: T0 + 7200000 }), T0), { k: 'cli-claude', fin: T0 + 7200000 });
  assert.equal(juger(C, err('cli', { dit: 'Sans votre accord…', refus: 1 }), T0), null, 'la personne a dit non : rien à remplacer');
});
test('rien n’est mis de côté quand une autre IA ne ferait pas mieux', () => {
  for (const e of [err('refus'), err('coupe'), err('budget'), err('web'), err('projet', { dit: 'x' }), err('reconnecter'), err('x', { status: 400 }), err('arrêt', { name: 'AbortError' }), err('x', { dit: 'expliqué' }), err('undefined is not a function')]) assert.equal(juger(A, e, T0), null, e.message);
  assert.equal(juger(Q, err('HTTP 500'), T0), null, 'une IA de l’appareil a ses propres secours');
});
test('les IA mises de côté le restent le temps dit, pour toute la liste, puis reviennent', () => {
  vider(); const l = [A, B, D, C, S, Q];
  noter(juger(A, err('x', { status: 429 }), T0), 'cle1');
  assert.deepEqual(indispo(l, { t: T0 + 1000, cle: () => 'cle1' }), [A.id, B.id]);
  assert.deepEqual(indispo(l, { t: T0 + MIN + 1, cle: () => 'cle1' }), [], 'après le délai, elle est réessayée');
  noter(juger(A, err('x', { status: 500 }), T0)); assert.deepEqual(indispo(l, { t: T0 + 1000 }), [A.id], 'une erreur 500 ne condamne pas tout le fournisseur');
  lever(A); assert.deepEqual(indispo(l, { t: T0 + 1000 }), []);
  noter(juger(C, err('cli', { dit: 'x' }), T0)); assert.deepEqual(indispo(l, { t: T0 + 1000 }), [C.id]);
  vider();
});
test('une clé refusée reste de côté jusqu’à ce qu’elle change', () => {
  vider(); noter(juger(A, err('x', { status: 401 }), T0), 'vieille');
  assert.deepEqual(indispo([A, B, D], { t: T0 + 1e10, cle: () => 'vieille' }), [A.id, B.id]);
  assert.deepEqual(indispo([A, B, D], { t: T0 + 1000, cle: () => 'neuve' }), []);
  assert.deepEqual(indispo([A, B, D], { t: T0 + 1000, cle: () => 'vieille' }), [], 'la clé neuve a levé la panne pour de bon');
});
test('les fins de limite déjà connues comptent aussi, fournisseurs compris', () => {
  vider(); assert.deepEqual(indispo([A, D, C], { t: T0, lims: { openai: T0 + 5, 'cli-claude': T0 - 5 } }), [A.id]);
  assert.deepEqual(indispo([A, D, C], { t: T0, lims: { 'cli-claude': T0 + 5 } }), [C.id]);
});
