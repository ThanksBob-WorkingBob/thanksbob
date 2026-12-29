// Working Bob pour Mac a les mêmes thèmes que le web, à la couleur près. Le calcul en Swift s'essaie sur Mac (swift test) avec le tableau vérifié ici.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { GRIS, THEMES, palette, teinte } from '../docs/js/themes.js';
const F = new URL('../apple/Atelier/Tests/AtelierTests/CouleursTests.swift', import.meta.url), lire = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
// Dans l'ordre de Couleurs.toutes.
const V = ['bg', 'card', 'fill', 'cote', 'sel', 'doux', 'hit', 'ink', 'soft', 'rule', 'main', 'on', 'mot', 'bad', 'ok', 'plus', 'moins', 'c-mot', 'c-texte', 'c-note', 'c-nombre', 'c-action', 'c-type'];
const tableau = () => THEMES().flatMap(([k, , t]) => (t === null ? ['#c2410c', '#7a7a7a'] : ['']).flatMap(c => [false, true].map(clair => { const p = palette(t ?? teinte(c), clair); return [k || '-', clair ? 'clair' : 'sombre', c || '-', ...V.map(v => p['--' + v].slice(1).padEnd(8, 'f'))].join(' '); }))).join('\n');

test('thèmes du Mac : le tableau des essais Swift suit les thèmes du web', () => {
  const s = readFileSync(F, 'utf8'), neuf = s.replace(/(let attendu = """\n)[^]*?(\n *""")/, (_, a, b) => a + tableau().replace(/^/gm, '    ') + b);
  assert.ok(neuf.includes(tableau().split('\n').at(-1)));
  if (process.env.REFAIRE) writeFileSync(F, neuf);
  assert.equal(readFileSync(F, 'utf8'), neuf, 'relancez avec REFAIRE=1, puis corrigez Couleurs.swift');
});
test('thèmes du Mac : mêmes clés, mêmes gris', () => {
  const s = lire('apple/Atelier/Sources/Atelier/Couleurs.swift'), noms = lire('apple/ThanksBob/Code/ChoixTheme.swift');
  assert.deepEqual(JSON.parse('[' + /static let cles = \[(.*?)\]/.exec(s)[1] + ']'), THEMES().map(t => t[0]));
  for (const [n, l] of Object.entries(GRIS)) assert.ok(s.includes(`"${n}": ["${l[0]}", "${l[1]}"]`), n);
  for (const [, n] of THEMES()) assert.ok(noms.includes(`L("${n}")`), n);
});
