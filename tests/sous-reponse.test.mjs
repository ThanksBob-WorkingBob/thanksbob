// Les logos sous une réponse : la date, la copie d'une discussion, la citation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avecCitation, copieDe, ilYa, numerote } from '../docs/js/sous-reponse.js';

test('date : relative pendant un jour, puis le jour et l’heure', () => {
  const t = new Date(2026, 11, 30, 18, 0).getTime(), v = min => ilYa(t - min * 6e4, t, 'fr-FR').replace(/\s/g, ' ');
  assert.equal(v(0), 'À l’instant'); assert.equal(v(-3), 'À l’instant', 'une horloge en avance'); assert.equal(v(1), 'Il y a 1 minute'); assert.equal(v(4), 'Il y a 4 minutes'); assert.equal(v(59), 'Il y a 59 minutes');
  assert.equal(v(60), 'Il y a 1 h'); assert.equal(v(6 * 60 + 59), 'Il y a 6 h'); assert.equal(v(1439), 'Il y a 23 h'); assert.match(v(1440), /^29 déc\.,? (à )?18:00$/); assert.match(ilYa(new Date(2025, 0, 2, 9, 5).getTime(), t, 'fr-FR'), /^2 janv\. 2025.*09:05$/);
});
test('branche : la discussion jusqu’à la réponse, sans la suite, ni la session de l’outil, ni ce qui attend sur l’ordinateur', () => {
  const c = { id: 1, who: 2, a: 'code', t: 'Titre', mo: 'x', cli: { claude: 's' }, vif: 1, ep: 1, res: { n: 4, t: 'r' }, gh: { d: 'a', b: 'm', local: 'l', ch: { f: 1 }, plus: [{ d: 'o/b', b: 'm', ch: { g: 1 } }] }, ms: [{ me: 1, t: 'a' }, { t: 'b', ep: 1 }, { me: 1, t: 'c' }, { t: 'd' }] };
  const n = copieDe(c, 1, 9); assert.deepEqual(n.ms, [{ me: 1, t: 'a' }, { t: 'b' }]); assert.deepEqual(n.br, { de: 1, t: 'Titre', n: 2 }); for (const k of ['cli', 'vif', 'ep', 'res']) assert.equal(n[k], undefined, k);
  assert.deepEqual(n.gh, { d: 'a', b: 'm', ch: {}, local: 'l', plus: [{ d: 'o/b', b: 'm', ch: {} }] }); n.ms[0].t = 'z'; assert.equal(c.ms[0].t, 'a'); assert.equal(c.ms[1].ep, 1);
  const f = copieDe(c, 3, 9); assert.deepEqual(f.gh.ch, {}, 'sur l’ordinateur : à l’original'); assert.deepEqual(f.gh.plus[0].ch, { g: 1 }, 'sur GitHub : la suite repart du même point'); assert.deepEqual(f.res, c.res);
  const w = copieDe({ ...c, gh: undefined, vs: [{ h: 1 }, { h: 2 }, { h: 3 }], vc: 2, ms: [{ me: 1, t: 'a' }, { t: 'b', v: 0 }, { me: 1, t: 'c' }, { t: 'd', v: 1 }, { t: 'e', v: 2 }] }, 3, 9); assert.equal(w.vs.length, 2); assert.equal(w.vc, 1); assert.equal(w.gh, undefined);
});
test('branche : un titre à elle', () => { assert.equal(numerote('A', ['A']), 'A (2)'); assert.equal(numerote('A (2)', ['A', 'A (2)']), 'A (3)'); });
test('répondre : l’IA sait de quel passage il s’agit', () => { assert.equal(avecCitation({ t: 'Oui' }), 'Oui'); assert.match(avecCitation({ t: 'Pourquoi ?', rp: { i: 1, t: 'un\ndeux' } }), /answer:\]\n> un\n> deux\n\nPourquoi \?$/); });
