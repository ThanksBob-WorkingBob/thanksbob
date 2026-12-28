import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Le module lit la page dès son chargement : une page vide suffit ici.
globalThis.document = { documentElement: {} };
const { passages } = await import('../docs/js/terminal.js');
const vu = t => passages(t).map(([g, a, b]) => g + ':' + t.slice(a, b));

test('coloration : un mot-clé dans une chaîne ou un commentaire n’en est pas un', () => {
  assert.deepEqual(vu('const a = "return"; // if 3'), ['mot:const', 'texte:"return"', 'note:// if 3']);
  assert.deepEqual(vu('# commentaire\nx = 12 # fin'), ['note:# commentaire', 'nombre:12', 'note:# fin']);
});

test('coloration : une adresse et une couleur ne sont pas des commentaires', () => {
  assert.deepEqual(vu('curl https://exemple.fr/a'), []);
  assert.deepEqual(vu('color: #fff;'), []);
  assert.deepEqual(vu('#menu { top: 0 }'), ['nombre:0']);
});

test('coloration : un long texte sans fin de chaîne reste rapide', () => {
  const t = performance.now(); passages(('"' + 'a\\'.repeat(50) + '\n').repeat(600)); passages('/*' + ' *'.repeat(30000));
  assert.ok(performance.now() - t < 500);
});

test('thème : textes lisibles, au moins 4,5 pour 1', () => {
  const css = readFileSync(new URL('../docs/terminal.css', import.meta.url), 'utf8'), v = {};
  for (const [, n, c] of css.matchAll(/--([a-z]+):(#[0-9a-f]{6}|var\(--[a-z]+\))[;}]/g)) v[n] ??= c;
  const hex = c => c.startsWith('var') ? hex(v[c.slice(6, -1)]) : c;
  const lum = c => [1, 3, 5].map(i => parseInt(hex(c).slice(i, i + 2), 16) / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((s, x, i) => s + x * [.2126, .7152, .0722][i], 0);
  const c = (a, b) => { const [x, y] = [lum(v[a]), lum(v[b])].sort((m, n) => n - m); return (x + .05) / (y + .05); };
  for (const [t, f] of [['ink', 'bg'], ['ink', 'doux'], ['soft', 'bg'], ['soft', 'card'], ['soft', 'plat'], ['soft', 'doux'], ['mot', 'doux'], ['bad', 'card'], ['on', 'main']]) assert.ok(c(t, f) >= 4.5, `${t} sur ${f} : ${c(t, f).toFixed(2)}`);
});

test('Working Bob ne change que des couleurs : ni police, ni taille, ni forme', () => {
  const css = readFileSync(new URL('../docs/terminal.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const vus = [...css.matchAll(/(?<=[;{]\s*)([a-z-]+)\s*:(?=[^{}]*[;}])/g)].map(m => m[1]).filter(n => !n.startsWith('--'));
  assert.ok(vus.length > 10);
  assert.deepEqual([...new Set(vus)].filter(n => !['color', 'background', 'filter'].includes(n)), []);
});
