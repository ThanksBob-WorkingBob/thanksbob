// Les logos à côté du nom d'une session : son état, sa branche, sa pull request (docs/js/signes.js).
import assert from 'node:assert/strict';
import test from 'node:test';
const { BRANCHES, ETATS, brancheDe, demandeQuoi, dessin, etatDe, etatPr, nbPr, prCitee, suivrePr } = await import('../docs/js/signes.js');
const la = 1e12, c = (g, plus = {}) => ({ id: 1, ts: la, ms: [{ me: 1, t: 'a' }, ...g ? [g] : []], ...plus }), e = (x, o = {}) => etatDe(x, { la, ...o });

test('chaque état et chaque branche ont un logo différent', () => {
  const l = [...ETATS(), ...BRANCHES()].map(x => dessin(x[0])); assert.equal(new Set(l).size, l.length);
  for (const k of ['quest', 'ok', 'rate']) assert.doesNotMatch(dessin(k), /circle|rect|z"/, k + ' : sans contour');
});
test('l’état d’une session', () => {
  const r = c({ t: 'Fait.' });
  assert.equal(e(r), ''); assert.equal(e(r, { occupe: 1 }), 'run'); assert.equal(e(r, { occupe: 1, bloque: true }), 'cle'); assert.equal(e(r, { occupe: 2, bloque: true }), '');
  assert.equal(e({ ...r, nv: 1 }), 'ok'); assert.equal(e(c({ t: 'Quelle couleur ?' }, { nv: 1 })), 'quest'); assert.equal(e(c({ t: 'x', e: 1 })), 'rate');
  assert.equal(e(c({ t: 'Réponse arrêtée.', e: 1, stop: 1 })), 'stop'); assert.equal(e(c({ t: '1. …' }, { plan: 1 })), 'plan'); assert.equal(e(c({ t: 'Fait.' }, { gh: { d: 'a/b', ch: { 'x.js': {} } } })), 'oeil');
  assert.equal(e(c({ t: 'x', e: 1 }), { reprises: new Map([[1, la + 1]]) }), 'lune'); assert.equal(e(c({ t: 'x', e: 1 }), { reprises: new Map([[1, la - 1]]) }), 'rate'); assert.equal(e(r, { file: [1] }), 'sable');
  assert.equal(e({ ...c({ t: 'Quelle couleur ?' }), ts: la - 4 * 864e5 }), ''); assert.equal(e(c({ t: 'Voir ?', m: 'Bob' })), ''); assert.equal(e({ id: 1, ms: [] }), '');
  assert.ok(demandeQuoi('Je continue **avec le bleu ?**')); assert.ok(!demandeQuoi('Pourquoi ? Parce que.'));
});
test('la branche et la pull request', async () => {
  assert.equal(brancheDe({}), 'bulle'); assert.equal(brancheDe({ gh: { d: 'a/b', b: 'main' } }), 'branche'); assert.equal(brancheDe({ gh: { local: 'x', br: '' } }), 'dossier'); assert.equal(brancheDe({ gh: { local: 'x', copie: 1 } }), 'copie'); assert.equal(brancheDe({ gh: { local: 'x', copie: 2 } }), 'branche'); assert.equal(brancheDe({ gh: { d: 'a/b' }, pr: { e: 'fusion' } }), 'fusion');
  const o = { state: 'open', mergeable: true };
  assert.deepEqual([{ state: 'closed', merged: true }, { state: 'closed' }, { ...o, mergeable: false }, { ...o, draft: true }, { ...o, mergeable_state: 'unstable' }, { ...o, mergeable_state: 'clean' }, { state: 'open', mergeable: null, mergeable_state: 'unknown' }].map(etatPr), ['fusion', 'fermee', 'conflit', 'brouillon', 'verif', 'prete', 'ouverte']);
  const u = d => ({ t: `[Relire](https://github.com/${d}/pull/7)` }), s = c(u('Lea/site'), { gh: { d: 'lea/site', ch: {} } });
  assert.deepEqual(prCitee(s), ['Lea/site', 7]); assert.equal(prCitee(c(u('autre/site'), { gh: { d: 'lea/site' } })), null, 'une adresse d’un autre dépôt ne compte pas');
  assert.equal(await suivrePr(s, { demande: async () => ({ ...o, mergeable_state: 'clean' }) }), true); assert.deepEqual(s.pr, { d: 'Lea/site', n: 7, e: 'prete' });
  assert.equal(await suivrePr(s, { demande: async () => ({ ...o, mergeable_state: 'clean' }) }), false);
  const l = c({ t: 'Fait.' }, { gh: { d: 'site', local: 'x', br: 'menu', og: 'lea/site' } }), vus = [];
  await suivrePr(l, { demandeDe: async (...x) => { vus.push(x); return { number: 3 }; }, demande: async () => ({ state: 'closed', merged: true }) }); assert.deepEqual([vus, l.pr], [[['lea/site', 'menu']], { d: 'lea/site', n: 3, e: 'fusion' }]);
  l.gh.br = 'main'; await suivrePr(l, { demandeDe: assert.fail }); assert.equal(l.pr, undefined);
});
test('les autres pull requests d’une discussion se comptent une fois chacune', () => {
  const u = n => ({ t: `https://github.com/Lea/site/pull/${n} et https://github.com/autre/x/pull/1` }), s = c(null, { gh: { d: 'lea/site' }, pr: { d: 'lea/site', n: 9, e: 'ouverte' } }); s.ms.push(u(7), u(8), u(7), u(9), { me: 1, t: 'https://github.com/lea/site/pull/4' });
  assert.equal(nbPr(s), 3); assert.equal(nbPr(c({ t: 'rien' })), 0);
});
