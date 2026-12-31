// Les agents demandés dans une discussion (docs/js/taches.js) : ce que l'IA propose, et ce qui les lance.
import assert from 'node:assert/strict';
import test from 'node:test';
import { aLancer, agentsDe, ditAgents, nomCourt, parleAgent, sansAgents } from '../docs/js/taches.js';
import { ordre } from '../docs/js/ordres-voix.js';

const F = '```', bloc = x => `${F}agent\n${typeof x === 'string' ? x : JSON.stringify(x)}\n${F}`;
test('la proposition d’une IA', () => {
  const r = agentsDe('Voici.\n\n' + bloc({ name: 'Veille', message: 'Cherche les nouveautés', every: 'week', day: 'Monday', time: '9:05' }) + '\n\nBonne journée.');
  assert.equal(r.t, 'Voici.\n\nBonne journée.'); assert.deepEqual(r.l, [{ n: 'Veille', m: 'Cherche les nouveautés', q: 'hebdo', h: '09:05', j: 1, x: 6 }]);
  assert.deepEqual(agentsDe(bloc({ run: 'Veille' })).l, [{ va: 'Veille' }]);
  for (const x of ['pas du JSON', { name: 'x' }, { name: 'x', message: 'y', every: 'toString' }, { name: 'x', message: 'y' }, [null]]) { const t = 'a\n' + bloc(x); assert.deepEqual(agentsDe(t), { t, l: [] }); }
  const y = agentsDe(bloc({ name: 'x', message: 'y', every: 'hours', hours: 9999, time: '29:00' })).l[0]; assert.deepEqual([y.x, y.h], [168, '09:00']);
  assert.equal(agentsDe('Du code :\n```js\nconst agent = 1;\n```').l.length, 0);
});
test('le bloc ne se voit pas pendant que la réponse s’écrit', () => { for (const t of ['Voici.\n```agent', 'Voici.\n```agent\n{"name":', 'Voici.\n' + bloc({ a: 1 })]) assert.equal(sansAgents(t), 'Voici.'); assert.equal(sansAgents('```js\na\n```'), '```js\na\n```'); assert.equal(sansAgents('a\n' + bloc('{}') + '\nb'), 'a\n\nb'); });
test('quand l’IA apprend ce que Working Bob sait faire', () => {
  for (const t of ['créer moi un agent qui, toutes les semaines, fais une verification', 'Rappelle-moi les factures chaque lundi', 'Every morning, summarise my mails', 'Jeden Montag die Tests starten', 'Cada semana, un informe', '毎週レポートを作成', '매주 보고서']) assert.ok(parleAgent(t), t);
  for (const t of ['Corrige ce bug', 'Quel temps fait-il ?', 'Fix the login page']) assert.ok(!parleAgent(t), t);
  assert.match(ditAgents([{ n: 'Veille' }]), /"Veille"/); assert.match(ditAgents([]), /agents: none/);
});
test('lancer sans IA', () => {
  const l = [{ id: 1, n: 'Veille Claude' }, { id: 2, n: 'Résumé du matin' }]; assert.equal(nomCourt(l[1].n), 'resume-du-matin');
  for (const [t, n] of [['/agent-veille-claude', 1], ['Lance l’agent veille claude', 1], ['lance l\'agent « Résumé du matin ».', 2], ['Run the agent veille claude', 1]]) assert.equal(aLancer(t, l)?.id, n, t);
  for (const t of ['lance l’agent inconnu', 'Lance les essais', 'crée un agent veille claude', '/agent', 'Explique comment on lance l’agent veille claude']) assert.equal(aLancer(t, l), null, t);
});
test('à la voix', () => {
  for (const [t, r] of [['Bob, lance l’agent veille', { k: 'agent', nom: 'veille' }], ['Bob, ouvre mes agents', { k: 'agent', nom: '' }], ['Bob, crée un agent', { k: 'faire', a: 'agentneuf' }], ['Bob, start the agent watch', { k: 'agent', nom: 'watch' }], ['Bob, passe en mode agent', { k: 'mode', mode: '' }]]) assert.deepEqual(ordre(t), r, t);
});
