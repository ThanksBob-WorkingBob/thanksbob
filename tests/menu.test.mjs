// Le menu de gauche, sans rien de la page (docs/js/classeurs.js) : des listes courtes, « À vous », et les discussions ouvertes par une autre.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.window ??= globalThis; globalThis.location ??= { origin: 'http://x', pathname: '/', search: '', hash: '' }; globalThis.document ??= { documentElement: { lang: 'fr' }, addEventListener() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const M = await import('../docs/js/classeurs.js'), { point } = await import('../docs/js/signes.js');
const fil = (id, x = {}) => ({ id, who: 1, a: 'code', t: 'Discussion ' + id, ts: id, ms: [{ me: 1, t: 'bonjour' }], ...x }), n = l => l.map(c => c.id);

test('cinq lignes au plus, dans l’ordre, sans cacher ce qui presse', () => {
  const l = [1, 2, 3, 4, 5, 6, 7, 8].map(i => fil(i));
  assert.deepEqual(M.courte(l.slice(0, 5), 5).map(n), [[1, 2, 3, 4, 5], []], 'cinq : tout se voit');
  assert.deepEqual(M.courte(l, 5).map(n), [[1, 2, 3, 4, 5], [6, 7, 8]]);
  assert.deepEqual(M.courte(l, 5, c => c.id === 8 ? 9 : c.id === 7 ? 1 : 0).map(n), [[1, 2, 3, 7, 8], [4, 5, 6]], 'celle qui presse prend une place, à son rang');
  assert.equal(M.courte(l, 5, () => 9)[0].length, 5, 'jamais plus de cinq, même si tout presse');
});
test('« À vous » : ce qui attend ou vient de finir, jusqu’à ce que la personne l’ait vu', () => {
  assert.equal(M.aVoir(fil(1, { nv: 1 }), 'quest'), true); assert.equal(M.aVoir(fil(1), 'quest'), false, 'déjà vue');
  assert.equal(M.aVoir(fil(1, { nv: 1 }), 'ok'), true); assert.equal(M.aVoir(fil(1, { nv: 1 }), 'rate'), true); assert.equal(M.aVoir(fil(1, { nv: 1 }), 'run'), false);
  assert.equal(M.aVoir(fil(1), 'cle'), true, 'un accord demandé reste : l’IA est arrêtée');
  assert.equal(M.aVoir(fil(1, { nv: 1, tache: 7 }), 'ok'), false, 'un agent qui a fini ne dérange pas'); assert.equal(M.aVoir(fil(1, { nv: 1, tache: 7 }), 'quest'), true, 'un agent qui a besoin de la personne, si');
});
test('le passage d’un agent quitte le menu, sauf si la personne s’en est servie', () => {
  assert.equal(M.duAgent(fil(1, { tache: 7 })), true); assert.equal(M.duAgent(fil(1)), false);
  assert.equal(M.duAgent(fil(1, { tache: 7, ep: 1 })), false); assert.equal(M.duAgent(fil(1, { tache: 7, ms: [{ me: 1, t: 'a' }, { t: 'b' }, { me: 1, t: 'et ensuite ?' }] })), false);
});
test('une discussion ouverte par une autre se range sous elle, sur un seul étage', () => {
  const { tetes, filles } = M.familles([fil(1), fil(2, { par: 1 }), fil(3, { par: 2 }), fil(4), fil(5, { par: 99 })]);
  assert.deepEqual(n(tetes), [1, 4, 5], 'sans sa mère, elle est une discussion comme une autre'); assert.deepEqual(n(filles.get(1)), [2, 3]);
  assert.deepEqual(n(M.familles([fil(1, { par: 2 }), fil(2, { par: 1 }), fil(3, { par: 3 })]).tetes), [1, 2, 3], 'une boucle ne fait rien disparaître');
  assert.deepEqual(n(M.familles([fil(1), fil(2)]).tetes), [1, 2], 'les anciennes discussions ne changent pas');
});
test('tout ce qu’une discussion a ouvert se retrouve, même en boucle', () => {
  const S = { chats: [fil(1), fil(2, { par: 1 }), fil(3, { par: 2 }), fil(4), fil(5, { par: 6 }), fil(6, { par: 5 })] };
  assert.deepEqual(n(M.descendance(S, 1)).sort(), [2, 3]); assert.deepEqual(n(M.descendance(S, 4)), []); assert.deepEqual(n(M.descendance(S, 5)), [6]);
});
test('un point seulement s’il se passe quelque chose', () => {
  assert.match(point('quest', 'role="img" aria-label="Attend votre réponse"'), /class="sig pt" data-k="quest" role="img"/); for (const k of ['', 'stop', false]) assert.doesNotMatch(point(k), /sig/);
});
