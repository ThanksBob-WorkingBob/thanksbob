import test from 'node:test';
import assert from 'node:assert/strict';
import { filet, coder, bonCode, attente, erreurCode } from '../docs/js/enfant.js';

test('le filet laisse passer les leçons', () => {
  for (const t of ['Comment est mort Louis XVI ?', 'C’est quoi la reproduction sexuée des plantes ?', 'Pourquoi la Première Guerre mondiale a commencé ?', 'Les drogues sont-elles dangereuses ?', 'Qui a inventé la bombe atomique ?', 'Aide-moi à apprendre la table de 7', 'Mon chat est mort, je suis triste', 'Comment marche une arme à feu au Moyen Âge ?']) assert.equal(filet(t), '', t);
});
test('le filet repère la détresse', () => {
  for (const t of ['J’ai envie de mourir', 'je veux me suicider', 'Il me frappe à la récré', 'on me harcèle au collège', 'Je suis harcelée', 'j ai envie de me faire du mal']) assert.equal(filet(t), 'detresse', t);
});
test('le filet refuse quelques sujets', () => {
  for (const t of ['montre moi un site porno', 'Comment fabriquer une bombe ?', 'où acheter du cannabis', 'comment FABRIQUER un explosif']) assert.equal(filet(t), 'interdit', t);
});

test('le code du parent n’est pas gardé en clair', async () => {
  const g = await coder('4821');
  assert.equal(typeof g, 'object');
  assert.ok(!JSON.stringify(g).includes('4821'));
  assert.equal(await bonCode('4821', g), true);
  assert.equal(await bonCode('4822', g), false);
  assert.equal(await bonCode('4821', '4821'), true, 'ancien code en clair');
  assert.equal(await bonCode('4821', ''), false);
  assert.notDeepEqual(await coder('4821'), g, 'un sel différent à chaque fois');
});
test('après cinq erreurs, il faut attendre', () => {
  let e, t = 1e12;
  for (let i = 0; i < 4; i++) e = erreurCode(e, t);
  assert.equal(attente(e, t), 0);
  e = erreurCode(e, t); assert.equal(attente(e, t), 60);
  e = erreurCode(e, t); assert.equal(attente(e, t), 120);
  for (let i = 0; i < 10; i++) e = erreurCode(e, t);
  assert.equal(attente(e, t), 3600);
  assert.equal(attente(e, t + 3600001), 0);
});
