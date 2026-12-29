// Règles de Working Bob qui se calculent seules (docs/js/regles-wb.js), et formules (docs/js/maths.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { colorer, duree, etapesFlux, global, guides, moment, moments, quandOk, sansCredit } from '../docs/js/regles-wb.js';
import { formule, maths } from '../docs/js/maths.js';
import { md } from '../docs/js/texte.js';

const T = new Date(2026, 11, 29, 10, 0).getTime(), a = (q, m) => new Date(moment(q, T, m));   // un mardi, 10 h
test('moments : durées, heures et jours, dans plusieurs langues', () => {
  assert.equal(moment('45 min', T) - T, 45 * 6e4); assert.equal(moment('2h', T) - T, 72e5); assert.equal(moment('3 j', T) - T, 3 * 864e5);
  assert.equal(a('18:30').getHours(), 18); assert.equal(a('9:00').getDate(), 30, 'une heure passée part le lendemain');
  for (const v of ['vendredi', 'friday', 'viernes', 'Freitag', '金曜', '금요일']) { assert.equal(a(v).getDay(), 5, v); assert.equal(a(v).getHours(), 9); }
  assert.equal(a('vendredi', 7).getHours(), 7); assert.equal(a('vendredi 14:30').getMinutes(), 30); assert.ok(a('mardi').getTime() > T);
  for (const v of ['', 'x', '25:00', '0 min', 'demain peut-être', '1 an']) assert.equal(moment(v, T), 0, v);
  assert.deepEqual(moments('30 min, nimporte, 2 h, 30 min'), ['30 min', '2 h']);
});
test('suites : une étape par titre', () => { assert.deepEqual(etapesFlux('Avant\r\n## Un\r\nFais A\r\n\r\n## Seul\n'), ['Fais A', 'Seul']); assert.deepEqual(etapesFlux(''), []); });
test('guides de relecture', () => assert.deepEqual(guides('# Sécurité\nCherche les fautes\n# Vide\n# Style\nCourt'), [{ n: 'Sécurité', t: 'Cherche les fautes' }, { n: 'Style', t: 'Court' }]));
test('signatures des IA retirées, celles des personnes gardées', () => assert.equal(sansCredit('Titre\n\nTexte\n\nCo-Authored-By: Claude <a@b.c>\nCo-Authored-By: Jean <j@x.fr>\n🤖 Generated with [Claude Code](x)'), 'Titre\n\nTexte\n\nCo-Authored-By: Jean <j@x.fr>'));
test('raccourci pour tout l’ordinateur', () => { assert.equal(global('ctrl+shift+x'), 'CommandOrControl+Shift+X'); assert.equal(global('x'), ''); assert.equal(global('ctrl+enter'), ''); });
test('raccourcis selon l’endroit', () => { assert.ok(quandOk('', {})); assert.ok(quandOk('sansterm', {})); assert.ok(!quandOk('sansterm', { term: true })); assert.ok(quandOk('nav', { nav: true })); assert.ok(!quandOk('nav', {})); });
test('écriture mise en forme : mêmes caractères, rien d’exécuté', () => { for (const t of ['**a** `b` *c*', '- x\n1. y\n# z', '```\n**x**\n```', '<img src=x onerror=alert(1)>', 'a*b*c **']) { const h = colorer(t); assert.equal(h.replace(/<\/?(b|i|u|em|code)>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'), t + '\n'); assert.ok(!/<img/.test(h)); } });
test('durées', () => { assert.match(duree(30), /1 min/); assert.match(duree(7300), /2 h/); });
test('formules : dessinées, jamais prises pour des prix, jamais dangereuses', () => {
  assert.match(maths('\\frac{a}{b}'), /<mfrac><mi>a<\/mi><mi>b<\/mi><\/mfrac>/); assert.match(maths('x_1^2'), /<msubsup>/); assert.match(maths('\\text{a b}'), /<mtext>a b<\/mtext>/);
  assert.ok(formule('x^2')); assert.ok(!formule('5 et ')); assert.ok(!/<math/.test(md('Entre $5 et $10, puis 3 $.'))); assert.ok(!/<math/.test(md('`$x^2$`'))); assert.ok(!/<math/.test(md('$x^2$', { formules: false })));
  assert.match(md('$$\nx = 1\n$$\nSuite'), /<math display="block">[\s\S]*<p>Suite/); assert.ok(!/<(img|script)/.test(md('$\\text{<img src=x onerror=1>} = 1$ \\(<script>\\)')));
  for (const t of ['{'.repeat(500), '\\frac', '\\begin{pmatrix}', '\\left(', '\\sqrt[', '^_^', '\\'.repeat(9)]) assert.match(maths(t), /^<math/);   // une formule cassée ne bloque rien
});
