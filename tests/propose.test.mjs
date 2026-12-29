import test from 'node:test';
import assert from 'node:assert/strict';
import { assembler, morceaux } from '../docs/js/depot.js';
import { codeDe, demandeSuite, erreursDe, fenetre, lireSuite, refusDe } from '../docs/js/propose.js';

const appliquer = (t, l) => l.reduceRight((x, m) => x.slice(0, m.from) + m.insert + x.slice(m.to), t);
const essai = (t, neuf) => { const pos = t.indexOf('‸'), x = t.replace('‸', ''), f = fenetre(x, pos); return { x, pos, f, l: lireSuite('```js\n' + neuf + '\n```', x, pos, f) }; };

test('passages : chacun se garde ou se refuse', () => {
  const a = 'a\nb\nc\nd\ne\nf', b = 'a\nB\nc\nd\nX\ne\ng', l = morceaux(a, b);
  assert.deepEqual(l.map(x => [x.a, x.n, x.b, x.m]), [[1, 1, 1, 1], [4, 0, 4, 1], [5, 1, 6, 1]]);
  assert.equal(assembler(a, l, [0, 1, 2]), b); assert.equal(assembler(a, l, []), a); assert.equal(assembler(a, l, [1]), 'a\nb\nc\nd\nX\ne\nf');
  assert.deepEqual(morceaux(a, a), []); assert.equal(assembler('', morceaux('', 'x\ny'), [0]), 'x\ny'); assert.equal(assembler('x\ny', morceaux('x\ny', ''), [0]), '');
  for (let k = 0; k < 300; k++) { const t = () => Array.from({ length: Math.random() * 12 | 0 }, () => 'abc'[Math.random() * 3 | 0]).join('\n'), x = t(), y = t(), m = morceaux(x, y); assert.equal(assembler(x, m, m.map((_, i) => i)), y); assert.equal(assembler(x, m, []), x); }
});
test('suite : ce qui manque après le curseur', () => {
  const { l, pos, x } = essai('function somme(a, b) {\n  return‸\n}', 'function somme(a, b) {\n  return a + b;\n}');
  assert.deepEqual(l, [{ from: pos, to: pos, insert: ' a + b;' }]); assert.match(appliquer(x, l), /return a \+ b;/);
});
test('suite : plusieurs endroits', () => {
  const { l, x } = essai('const prixTotal‸ = 1;\nlog(prix);\nenvoie(prix);', 'const prixTotal = 1;\nlog(prixTotal);\nenvoie(prixTotal);');
  assert.equal(l.length, 2); assert.equal(appliquer(x, l), 'const prixTotal = 1;\nlog(prixTotal);\nenvoie(prixTotal);');
  const m = essai('let ab‸;\nf(a);\n// ok\nf(a);', 'let ab;\nf(ab);\n// ok\nf(ab);'); assert.equal(m.l.length, 2); assert.equal(appliquer(m.x, m.l), 'let ab;\nf(ab);\n// ok\nf(ab);');
});
test('suite : signes répétés, lignes neuves, rien à dire', () => {
  const a = essai('f(‸)\nx', 'f())\nx'); assert.equal(appliquer(a.x, a.l), 'f())\nx');
  const b = essai('a();\n‸', 'a();\nb();\nc();'); assert.equal(appliquer(b.x, b.l), 'a();\nb();\nc();');
  assert.deepEqual(essai('a‸', 'a').l, []); assert.deepEqual(essai(Array(20).fill('ligne de code').join('\n') + '‸', 'ligne').l, []);
  assert.equal(codeDe('```js\nx<|cursor|>y\n```'), 'xy'); assert.equal(codeDe('```js\ncoupé'), null);
  for (let k = 0; k < 300; k++) { const t = () => Array.from({ length: 3 + Math.random() * 5 | 0 }, () => 'aab('[Math.random() * 4 | 0].repeat(Math.random() * 3 | 0)).join('\n'), x = t(), y = t(), pos = Math.random() * x.length | 0, f = fenetre(x, pos), l = lireSuite('```\n' + y + '\n```', x, pos, f); if (l.length) for (let i = 1; i < l.length; i++) assert.ok(l[i].from >= l[i - 1].to); if (l.length && !l.some(z => z.to === pos)) { const r = appliquer(x, l); assert.ok(r === y || morceaux(r, y).every(m => !m.m || !m.plus.join('').trim() || m.moins.length), JSON.stringify([x, y, r])); } }
});
test('suite : la fenêtre reste autour du curseur', () => {
  const t = Array.from({ length: 100 }, (_, i) => 'l' + i).join('\n'), pos = t.indexOf('l50') + 1, f = fenetre(t, pos), n = f.bloc.split('\n');
  assert.equal(n[0], 'l40'); assert.equal(n.at(-1), 'l64'); assert.equal(t.slice(f.de, f.a), f.bloc); assert.match(demandeSuite('a.js', t, pos, f)[1], /l<\|cursor\|>50/);
  assert.equal(fenetre('', 0).bloc, ''); assert.equal(fenetre('a\nb', 3).bloc, 'a\nb');
});
test('erreurs lues dans ce qu’écrit une commande', () => {
  const c = ['src/a.ts', 'b.js', 'app/m.py', 'src/main.rs', 'main.go'];
  assert.deepEqual(erreursDe("src/a.ts(3,7): error TS2322: Type 'x' is wrong.\n", c), [{ p: 'src/a.ts', l: 3, c: 7, t: "Type 'x' is wrong." }]);
  assert.deepEqual(erreursDe('/home/x/projet/b.js\n  12:5  warning  Unexpected console  no-console\n', c), [{ p: 'b.js', l: 12, c: 5, t: 'Unexpected console', g: 'a' }]);
  assert.deepEqual(erreursDe('Traceback (most recent call last):\n  File "/p/app/m.py", line 4, in <module>\n    f()\n  File "/p/app/m.py", line 2, in f\n    1/0\nZeroDivisionError: division by zero\n', c), [{ p: 'app/m.py', l: 2, t: 'ZeroDivisionError: division by zero' }]);
  assert.deepEqual(erreursDe('/p/b.js:9\nfoo(\n   ^\n\nSyntaxError: missing ) after argument list\n    at wrapSafe (node:internal/modules/cjs/loader:1)\n', c), [{ p: 'b.js', l: 9, t: 'SyntaxError: missing ) after argument list' }]);
  assert.deepEqual(erreursDe('TypeError: x is not a function\n    at f (/p/b.js:3:2)\n    at g (/p/b.js:8:1)\n', c), [{ p: 'b.js', l: 3, c: 2, t: 'TypeError: x is not a function' }]);
  assert.deepEqual(erreursDe('error[E0308]: mismatched types\n --> src/main.rs:5:9\n', c), [{ p: 'src/main.rs', l: 5, c: 9, t: 'mismatched types' }]);
  assert.deepEqual(erreursDe('./main.go:7:2: undefined: x\n', c), [{ p: 'main.go', l: 7, c: 2, t: 'undefined: x' }]);
  assert.deepEqual(erreursDe('C:\\p\\src\\a.ts:1:2 - error TS1005: ; expected.', c), [{ p: 'src/a.ts', l: 1, c: 2, t: '; expected.' }]);
  assert.deepEqual(erreursDe('node_modules/x/i.js:1:1: error: non\nbonjour 12:30:15', c), []);
});
test('sur place : une phrase de l’IA n’est pas du code', () => {
  for (const t of ['Désolé, je ne peux pas faire cela.', 'I cannot help with that request']) assert.equal(refusDe(t, 'a.js'), t);
  for (const [t, n] of [['const a = 1;', 'a.js'], ['```js\nx\n```', 'a.js'], ['Une phrase tout à fait normale.', 'LISEZMOI.md'], ['return', 'a.js'], ['', 'a.js'], ['# un commentaire en Python', 'a.py']]) assert.equal(refusDe(t, n), '');
});
