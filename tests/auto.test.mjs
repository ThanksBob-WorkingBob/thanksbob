// Mode Auto : le tri des demandes et le choix de l'IA la moins chère qui suffit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { classer, choisir, effort } from '../docs/js/auto.js';

const p = (api, k = 'anthropic', c = 1e6) => ({ id: 'p-' + api, api, pro: k, serveur: {}, vue: true, fenetre: c, chez: k });
const H = p('claude-haiku-5-5'), S = p('claude-sonnet-5-6'), O = p('claude-opus-5-6'), F = p('claude-fable-5-2'), T = p('gpt-6.1-terra', 'openai'), L4 = { id: 'q4', mo: 2741, vue: true }, L0 = { id: 'q08', mo: 533 };

test('les demandes sont classées, dans les six langues', () => {
  const attendu = [
    ['Bonjour', 'Quelle est la capitale du Pérou ?', 'Traduis « bonjour » en anglais', 'What is the capital of Peru?', 'Hola, ¿qué tal?', 'Wie spät ist es?', 'こんにちは', '안녕하세요'],
    ['Corrige cette erreur dans le panier', 'Explique ce que fait cette fonction', 'Add a dark mode button', 'Arregla el formulario', 'Behebe den Fehler im Formular', 'このエラーを修正して', '이 오류를 수정해줘'],
    ['Crée une architecture pour gérer les paiements et la sécurisation', 'Refactor the entire codebase and fix the race condition', 'Optimiza y crea todo el proyecto desde cero', 'Erstelle die Architektur und optimiere den Code', '全体を設計して実装して', '전체 구조를 설계하고 구현해줘'],
  ];
  attendu.forEach((l, n) => { for (const t of l) assert.equal(classer(t).n, n, t); });
});
test('« oui » garde le niveau d’avant, « ça ne marche pas » monte d’un cran', () => {
  assert.equal(classer('Oui', { avant: 2 }).n, 2); assert.equal(classer('vas-y', { avant: 1 }).n, 1); assert.equal(classer('Continue.', { avant: 2 }).n, 2);
  assert.equal(classer('ça ne marche toujours pas', { avant: 1 }).n, 2); assert.equal(classer('Merci, et la capitale du Chili ?', { avant: 2 }).n, 0);
});
test('la moins chère qui suffit', () => {
  const l = [F, O, S, H, T];
  assert.deepEqual([0, 1, 2].map(n => choisir(n, l).id), [H.id, T.id, O.id]);
  assert.equal(choisir(0, [O, H, L4]).id, 'q4'); assert.equal(choisir(0, [O, H, L0]).id, H.id); assert.equal(choisir(2, [H, S]).id, S.id); assert.equal(choisir(0, [O]).id, O.id); assert.equal(choisir(1, []), undefined);
});
test('un projet ne va pas à une petite IA de l’appareil', () => { assert.equal(choisir(0, [O, H, L4], { projet: true }).id, H.id); assert.equal(choisir(0, [L4], { projet: true }).id, 'q4'); });
test('une longue discussion reste sur la même IA quand la relire ailleurs coûte plus cher', () => {
  const l = [O, S], o = { avec: O.id, chaud: true };
  assert.equal(choisir(1, l, { ...o, contexte: 1000 }).id, S.id); assert.equal(choisir(1, l, { ...o, contexte: 200000 }).id, O.id); assert.equal(choisir(1, l, { ...o, contexte: 200000, chaud: false }).id, S.id);
});
test('photo, place, lenteur et limite de dépense', () => {
  assert.equal(choisir(0, [H, { id: 'x', mo: 3000 }], { photo: true }).id, H.id); assert.equal(choisir(0, [H, p('claude-haiku-4-5', 'anthropic', 200000)], { contexte: 300000 }).id, H.id);
  assert.equal(choisir(0, [H, L4], { sans: ['q4'] }).id, H.id); assert.equal(choisir(2, [O, L4], { depense: false }).id, 'q4');
});
test('réflexion selon le niveau', () => { assert.deepEqual([0, 1, 2].map(n => effort(n, O)), ['low', 'medium', 'high']); assert.equal(effort(1, p('claude-haiku-4-5')), undefined); });
test('le tri prend moins d’une milliseconde', () => { const t = 'Ajoute une page de contact et corrige le menu. '.repeat(40), d = performance.now(); for (let i = 0; i < 200; i++) classer(t); assert.ok((performance.now() - d) / 200 < 1); });
