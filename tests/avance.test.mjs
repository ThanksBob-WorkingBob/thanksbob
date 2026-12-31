import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_ETAPES, OUTIL_ETAPES, aMontrer, avancer, bilan, deListe, finir, signe, vues } from '../docs/js/avance.js';
import { lireClaude, lireCodex } from '../bureau/cli.js';

test('étapes : une liste venue de l’IA, quelle que soit sa forme', () => {
  assert.deepEqual(deListe([{ content: ' Lire  le fichier ', status: 'completed' }, { content: 'Changer', status: 'in_progress' }, { content: 'Essayer', status: 'pending' }]), [['Lire le fichier', 'f'], ['Changer', 'c'], ['Essayer', 'v']]);
  assert.deepEqual(deListe([{ texte: 'Un', etat: 'done' }, { texte: 'Deux', etat: 'doing' }, { texte: 'Trois', etat: 'todo' }, { texte: 'Quatre', etat: 'failed' }]), [['Un', 'f'], ['Deux', 'c'], ['Trois', 'v'], ['Quatre', 'r']]);
  assert.deepEqual(deListe([{ text: 'Fait', completed: true }, { text: 'Reste', completed: false }, ['Paire', 'in_progress'], { content: '' }, null, { content: 'Inconnu', status: 'bizarre' }]), [['Fait', 'f'], ['Reste', 'v'], ['Paire', 'c'], ['Inconnu', 'v']]);
  assert.deepEqual(deListe('non'), []); assert.deepEqual(deListe(undefined), []);
  assert.equal(deListe(Array.from({ length: 80 }, (_, i) => ({ content: 'e' + i }))).length, MAX_ETAPES); assert.equal(deListe([{ content: 'x'.repeat(900) }])[0][0].length, 200);
});
test('étapes : une liste qui se remplace, ou qui se complète pas à pas', () => {
  let l = avancer([['Vieux', 'f']], ['tout', [{ content: 'A', status: 'in_progress' }, { content: 'B', status: 'pending' }]]); assert.deepEqual(l, [['A', 'c'], ['B', 'v']]);
  const avant = l; l = avancer(l, ['plus', 'C']); assert.deepEqual(l, [['A', 'c'], ['B', 'v'], ['C', 'v']]); assert.deepEqual(avant, [['A', 'c'], ['B', 'v']]);
  l = avancer(l, ['etat', 1, 'completed', '']); l = avancer(l, ['etat', 2, 'in_progress', 'B, autrement']); assert.deepEqual(l, [['A', 'f'], ['B, autrement', 'c'], ['C', 'v']]);
  assert.deepEqual(avancer(l, ['etat', 9, 'completed']), l); assert.deepEqual(avancer(l, ['plus', '  ']), l); assert.deepEqual(avancer(l, null), l); assert.deepEqual(avancer(undefined, ['plus', 'Seule']), [['Seule', 'v']]);
  l = avancer(l, ['etat', 3, 'deleted']); assert.deepEqual(vues(l), [['A', 'f'], ['B, autrement', 'c']]); assert.deepEqual(bilan(l), { n: 2, f: 1 });
  assert.deepEqual(avancer(l, ['etat', 3, 'in_progress'])[2], ['C', 'c']);   // une étape retirée garde son rang
});
test('étapes : la carte ne sert qu’à plusieurs, et tant qu’il en reste', () => {
  assert.equal(aMontrer([['A', 'c']], true), false); assert.equal(aMontrer(undefined, true), false); assert.equal(aMontrer([['A', 'f'], ['B', 'x']], true), false);
  assert.equal(aMontrer([['A', 'f'], ['B', 'f']], true), true); assert.equal(aMontrer([['A', 'f'], ['B', 'f']], false), false); assert.equal(aMontrer([['A', 'f'], ['B', 'v']], false), true);
});
test('étapes : à la fin de la réponse, plus rien n’est « en cours »', () => {
  assert.deepEqual(finir([['A', 'f'], ['B', 'c'], ['C', 'v']], false), [['A', 'f'], ['B', 'v'], ['C', 'v']]); assert.deepEqual(finir([['A', 'f'], ['B', 'c'], ['C', 'v']], true), [['A', 'f'], ['B', 'r'], ['C', 'v']]); assert.deepEqual(finir(undefined), []);
});
test('étapes : un signe par état, en couleur, et un outil qui ne demande rien à l’IA', () => {
  for (const [e, c] of [['f', 'sg-vert'], ['c', 'sg-violet'], ['v', 'sg-gris'], ['r', 'sg-rouge'], ['a', 'sg-orange']]) assert.match(signe(e), new RegExp(`^<svg class="avs [a-z ]*${c}"`));
  assert.equal(signe('?'), signe('v')); assert.equal(OUTIL_ETAPES.nom, 'etapes'); assert.doesNotMatch(OUTIL_ETAPES.dit, /\b(must|should|always|never|please)\b/i);
  assert.deepEqual(OUTIL_ETAPES.schema.properties.etapes.items.properties.etat.enum, ['todo', 'doing', 'done', 'failed']);
});
test('étapes : Claude Code et Codex tiennent leur liste, elle ne se mêle pas à ce qu’ils ont fait', () => {
  const dit = (content, parent = null) => JSON.stringify({ type: 'assistant', message: { content }, parent_tool_use_id: parent }), u = (name, input) => ({ type: 'tool_use', id: 't1', name, input });
  const r = lireClaude(dit([u('TodoWrite', { todos: [{ content: 'Lire', status: 'completed' }, { content: 'Changer', status: 'in_progress' }] }), u('Read', { file_path: '/d/a.js' })]));
  assert.deepEqual(r.pl, [['tout', [['Lire', 'completed'], ['Changer', 'in_progress']]]]); assert.deepEqual(r.o.map(x => x[0]), ['lu']); assert.equal(r.ids.length, 2);
  assert.deepEqual(lireClaude(dit([u('TaskCreate', { subject: 'Essayer', description: 'd' })])).pl, [['plus', 'Essayer']]); assert.deepEqual(lireClaude(dit([u('TaskUpdate', { taskId: '2', status: 'completed' })])).pl, [['etat', 2, 'completed', '']]);
  assert.equal(lireClaude(dit([u('TodoWrite', { todos: [{ content: 'Sous-agent', status: 'pending' }] })], 'toolu_parent')).pl, undefined);   // la liste d'un sous-agent n'est pas celle de la discussion
  assert.equal(lireClaude(dit([u('Read', { file_path: '/d/a.js' })])).pl, undefined); assert.deepEqual(lireClaude(dit([u('TaskList', {})])).o, []);
  assert.deepEqual(lireCodex(JSON.stringify({ type: 'item.updated', item: { type: 'todo_list', items: [{ text: 'Un', completed: true }, { text: 'Deux', completed: false }, { text: 'Trois', completed: false }] } })).pl, [['tout', [['Un', 'completed'], ['Deux', 'in_progress'], ['Trois', 'pending']]]]);
});
