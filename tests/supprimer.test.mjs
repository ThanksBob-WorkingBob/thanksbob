// L'IA retire un fichier : cela attend l'accord comme une modification, se défait, et part vers GitHub comme une suppression.
import test from 'node:test';
import assert from 'node:assert/strict';
import { outilsCode } from '../docs/js/outils-code.js';

const monter = direct => {
  const disque = { 'a.js': 'a\n', 'b.js': 'b\n' }, gh = { ch: {}, av: {} }, etapes = [], e = { tous: new Map(Object.keys(disque).map(p => [p, { path: p, sha: 's' + p }])), fichiers: [] };
  const depot = { contenu: async (g, e, p) => g.ch?.[p] ? g.ch[p].h ?? undefined : disque[p], ecrire: async (g, l) => { for (const [p, x] of Object.entries(l)) { g.av[p] = { h: disque[p], s: 'n' }; if (x.h === null) delete disque[p]; else disque[p] = x.h; } } };
  return { disque, gh, etapes, o: outilsCode({ depot, gh, e, direct, etape: (k, t) => etapes.push([k, t]) }) };
};
test('supprimer : attend l’accord, et le fichier n’est plus vu', async () => {
  const { disque, gh, etapes, o } = monter(false); assert.ok(o.outils.some(x => x.nom === 'supprimer')); assert.match(await o.executer('supprimer', { chemin: 'a.js' }), /waits for the approval/);
  assert.deepEqual(gh.ch, { 'a.js': { h: null, s: 'sa.js' } }); assert.equal(disque['a.js'], 'a\n'); assert.equal(etapes.at(-1)[0], 'retire'); assert.deepEqual((await o.bilan()).map(x => [x.p, x.r]), [['a.js', 1]]);
  await assert.rejects(o.executer('supprimer', { chemin: 'a.js' })); assert.ok(!/a\.js/.test(await o.executer('lister', { texte: '' })));
  await o.executer('ecrire', { chemin: 'a.js', contenu: 'neuf' }); assert.deepEqual(gh.ch['a.js'], { h: 'neuf', s: 'sa.js' }, 'il peut revenir');
});
test('supprimer : un fichier créé dans la même discussion ne laisse rien', async () => {
  const { gh, o } = monter(false); await o.executer('ecrire', { chemin: 'c.js', contenu: 'c' }); await o.executer('supprimer', { chemin: 'c.js' }); assert.deepEqual(gh.ch, {}); assert.deepEqual(await o.bilan(), []);
});
test('supprimer : jamais un fichier secret, ni un fichier absent', async () => { const { o } = monter(false); await assert.rejects(o.executer('supprimer', { chemin: '.env' }), /secrets/); await assert.rejects(o.executer('supprimer', { chemin: 'zzz.js' })); });
test('supprimer : tout de suite quand la personne l’a choisi', async () => { const { disque, gh, o } = monter(true); assert.match(await o.executer('supprimer', { chemin: 'a.js' }), /written on disk/); assert.ok(!('a.js' in disque)); assert.equal(gh.av['a.js'].h, 'a\n'); });
