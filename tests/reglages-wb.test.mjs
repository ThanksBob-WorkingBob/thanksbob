// Réglages de Working Bob : raccourcis clavier, thèmes, modifications côte à côte, dictée.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TOUS, commande, de, donner, ecrit, possible, touches } from '../docs/js/raccourcis.js';
import { THEMES, couleurs, ecart, palette, teinte } from '../docs/js/themes.js';
import { cotes, sansEspaces } from '../docs/js/depot.js';
import { dictionnaire, nettoyer } from '../docs/js/texte.js';

test('raccourcis : touches lues, écrites, uniques au début', () => {
  assert.equal(touches({ key: 'K', ctrlKey: true, shiftKey: true }), 'ctrl+shift+k'); assert.equal(touches({ key: 'p', metaKey: true }), 'ctrl+p');
  assert.equal(touches({ key: 'Control', ctrlKey: true }), ''); assert.equal(touches({ key: '&', code: 'Digit1', ctrlKey: true }), 'ctrl+1');
  assert.equal(touches({ key: '€', ctrlKey: true, altKey: true, getModifierState: k => k === 'AltGraph' }), '');
  assert.equal(ecrit('ctrl+shift+k', false), 'Ctrl + Maj + K'); assert.equal(ecrit('ctrl+alt+arrowdown', true), '⌘ ⌥ ↓'); assert.equal(ecrit(''), '');
  const l = TOUS().map(x => x[2]).filter(Boolean); assert.equal(new Set(l).size, l.length); assert.ok(l.every(possible));
  assert.equal(new Set(TOUS().map(x => x[0])).size, TOUS().length);
  assert.ok(!possible('y') && !possible('shift+y') && possible('f6') && possible('alt+y'));
});
test('raccourcis : en changer un retire les mêmes touches à l’autre', () => {
  const a = {}; assert.equal(commande('ctrl+j', a)[0], 'terminal'); assert.equal(commande('ctrl+3', a)[4], 3); assert.equal(commande('', a), null);
  assert.equal(donner(a, 'terminal', 'ctrl+b'), 'Panneau de droite'); assert.equal(commande('ctrl+b', a)[0], 'terminal'); assert.equal(commande('ctrl+j', a), null);
  assert.equal(de(TOUS().find(x => x[0] === 'droite'), a), '');
  donner(a, 'palette', 'ctrl+3'); assert.equal(commande('ctrl+3', a)[0], 'palette');
  donner(a, 'terminal', 'ctrl+j'); donner(a, 'droite', 'ctrl+b'); donner(a, 'palette', 'ctrl+k'); assert.deepEqual(a, {});
});
test('thèmes : lisibles en clair et en sombre, rien de posé au début', () => {
  for (const [, , t] of THEMES()) for (const clair of [false, true]) for (const c of [60, 100, 160]) {
    const p = palette(t ?? 40, clair, c);
    assert.ok(ecart(p['--ink'], p['--bg']) >= 7, `texte ${t} ${clair} ${c}`); assert.ok(ecart(p['--soft'], p['--bg']) >= 3.5); assert.ok(ecart(p['--on'], p['--main']) >= 4.3, `bouton ${t} ${clair}`);
  }
  assert.deepEqual(couleurs({}), { clair: false, v: {} }); assert.deepEqual(Object.keys(couleurs({ contraste: '140' }).v), ['--ink', '--soft', '--rule', '--line']);
  assert.equal(couleurs({ jeu: 'sys' }, true).clair, true); assert.equal(couleurs({ jeu: 'sys' }, false).clair, false); assert.ok(Object.keys(couleurs({ jeu: 'clair' }).v).length > 20);
  assert.equal(teinte('#ff0000'), 0); assert.equal(teinte('#00ff00'), 120); assert.equal(teinte('pas une couleur'), 232);
  assert.notEqual(couleurs({ theme: 'perso', couleur: '#ff8800' }).v['--bleu'], couleurs({ theme: 'ocean' }).v['--bleu']);
});
test('modifications : espaces masqués, côte à côte', () => {
  const l = [[' ', 'a'], ['-', '  b'], ['-', 'c'], ['+', 'b'], ['+', 'c '], ['-', 'x'], ['+', 'y'], ['+', 'z']];
  assert.deepEqual(sansEspaces(l), { l: [[' ', 'a'], [' ', 'b'], [' ', 'c '], ['-', 'x'], ['+', 'y'], ['+', 'z']], plus: 2, moins: 1 });
  assert.deepEqual(cotes(l).map(x => x[0][0] + x[1][0]), ['  ', '-+', '-+', '-+', '+']);
});
test('dictée : nettoyée, écrite avec les mots de la personne', () => {
  assert.equal(nettoyer('euh bonjour, heu je je voudrais  le le fichier , nous nous levons'), 'Bonjour, je voudrais le fichier, nous nous levons.');
  assert.equal(nettoyer('ça marche ?'), 'Ça marche ?'); assert.equal(nettoyer(' euh '), '');
  assert.equal(dictionnaire('ouvre reacte et tes scripte avec maelys', 'React, TypeScript, Maëlys'), 'ouvre React et tes scripte avec Maëlys');
  assert.equal(dictionnaire('working bob et le chat', 'Working Bob'), 'Working Bob et le chat'); assert.equal(dictionnaire('rien', ''), 'rien');
});
