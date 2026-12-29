// Paramètres de Working Bob : ordre du menu et archives (docs/js/fenetre.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
globalThis.document ??= { addEventListener() {} };
const src = (await readFile(new URL('../docs/js/fenetre.js', import.meta.url), 'utf8')).replace(/^import .*$/gm, '').split('export function fenetre(')[0];
const { rangee, rangs } = await import('data:text/javascript,' + encodeURIComponent(src));
const J = 864e5, c = (id, d, x) => ({ id, gh: d && { d, local: d }, ...x });

test('archives : à la main, après un délai, et retour', () => {
  assert.equal(rangee({ ar: 1 }), true); assert.equal(rangee({ ts: 1 }, {}), false);
  assert.equal(rangee({ ts: 0 + 1 }, { clos: '7' }, 8 * J), true); assert.equal(rangee({ ts: 2 * J }, { clos: '7' }, 8 * J), false);
  assert.equal(rangee({ ts: 1, ar: 0 }, { clos: '7' }, 80 * J), false);
});
test('menu : par projet, par nom, en cours', () => {
  const l = [c(1, 'b'), c(2, 'a'), c(3, 'b'), c(4, 'z', { nv: 1 })];
  assert.deepEqual(rangs(l).l.map(([k, x]) => [k, x.map(y => y.id)]), [['z', [4]], ['b', [3, 1]], ['a', [2]]]);
  assert.deepEqual(rangs(l, { ordre: 'nom' }).l.map(x => x[0]), ['a', 'b', 'z']);
  const r = rangs(l, { encours: true }, id => id === 2); assert.deepEqual(r.haut.map(x => x.id), [4, 2]); assert.deepEqual(r.l.map(x => x[0]), ['b']);
  assert.deepEqual(rangs(l, { aplat: true }).l.map(([, x]) => x.map(y => y.id)), [[4, 3, 2, 1]]);
});
