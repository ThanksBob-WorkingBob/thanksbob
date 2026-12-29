import test from 'node:test';
import assert from 'node:assert/strict';
import { place, traits, vise } from '../docs/js/reperes.js';
import { flaque, reflet } from '../docs/js/flaque.js';

test('graduation : rien pour un seul échange, une place limitée ensuite', () => {
  assert.equal(place(1), 0); assert.equal(place(2), 36); assert.equal(place(500), 180);
});
test('graduation : elle se resserre, puis un trait vaut plusieurs échanges', () => {
  assert.deepEqual(traits(5, 300), { m: 5, pas: 12 });
  assert.equal(traits(20, 168).m, 20); assert.ok(traits(20, 168).pas < 12);
  const t = traits(300, 168); assert.equal(t.m, 33); assert.ok(t.m * t.pas <= 168.01);
});
test('graduation : chaque échange se vise, du premier au dernier', () => {
  assert.equal(vise(-3, 40, 168), 0); assert.equal(vise(999, 40, 168), 39);
  const vus = new Set(); for (let y = 0; y < 168; y++) vus.add(vise(y, 40, 168)); assert.equal(vus.size, 40);
});
test('flaque : elle tient dans la place du message, étroite ou large', () => {
  for (const [l, h] of [[220, 56], [444, 56], [720, 76]]) for (const d of [flaque(l, h), reflet(l, h)]) {
    assert.doesNotMatch(d, /NaN|undefined/);
    for (const [, x, y] of d.replace(/a[^M]*/g, '').matchAll(/(-?[\d.]+),(-?[\d.]+)/g)) assert.ok(+x >= 0 && +x <= l && +y >= 0 && +y <= h, `${x},${y} dans ${l} × ${h}`);
  }
});
