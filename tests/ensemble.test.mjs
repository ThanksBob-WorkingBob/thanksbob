// Plusieurs projets dans une discussion, et les messages entre discussions (docs/js/ensemble.js).
import assert from 'node:assert/strict';
import test from 'node:test';
globalThis.localStorage = { getItem: () => null, setItem() {} };
const { SAUTS, aRelire, autresFils, cites, direCli, fiche, ordres, recit, recuDe, reunir, surnoms, tousGh, reglesDuProjet } = await import('../docs/js/ensemble.js');

const faux = (nom, f, sans = []) => { const fait = []; return { fait, outils: ['lister', 'lire', 'chercher', 'modifier', 'ecrire', 'lancer'].filter(x => !sans.includes(x)).map(n => ({ nom: n, dit: n, schema: { type: 'object', properties: {}, required: [] } })), async executer(n, q) { fait.push([n, q]); return n === 'lister' || n === 'chercher' ? f.join('\n') || 'No file.' : nom + ':' + (q.chemin || q.commande); }, bilan: async () => [{ p: f[0], plus: 1, moins: 0, l: [] }] }; };

test('les projets ajoutés ont chacun un nom, même quand il est pareil', () => {
  const gh = { d: 'moi/site', ch: { a: 1 }, plus: [{ d: 'moi/api', ch: { b: 1, c: 1 } }, { d: 'autre/api', ch: {} }, { d: 'Mon dossier', local: 'x', ch: {} }] };
  assert.deepEqual(surnoms(gh).map(x => x[0]), ['api', 'api-2', 'Mon-dossier']); assert.equal(aRelire(gh), 3); assert.equal(tousGh(gh).length, 4); assert.deepEqual(tousGh(undefined), []); assert.equal(aRelire(undefined), 0);
});
test('un chemin qui commence par @nom va dans ce projet, les autres dans le premier', async () => {
  const a = faux('un', ['a.js']), b = faux('api', ['b.js'], ['lancer']), t = reunir(a, [{ nom: 'api', t: b }]);
  assert.equal(await t.executer('lire', { chemin: '@api/src/b.js' }), 'api:src/b.js'); assert.equal(await t.executer('lire', { chemin: 'src/a.js' }), 'un:src/a.js');
  // Un paquet nommé @scope n'est pas un projet.
  assert.equal(await t.executer('lire', { chemin: '@types/node.d.ts' }), 'un:@types/node.d.ts');
  assert.equal(await t.executer('lister', { texte: '' }), 'a.js\n@api/b.js'); assert.equal(await t.executer('lister', { texte: '@api/' }), '@api/b.js'); assert.equal(b.fait.at(-1)[1].texte, '');
  assert.equal(await t.executer('lancer', { commande: 'npm test' }), 'un:npm test'); await assert.rejects(t.executer('lancer', { commande: 'x', projet: 'api' }), /No command/); await assert.rejects(t.executer('lancer', { commande: 'x', projet: 'zzz' }), /not in the discussion/);
  assert.deepEqual((await t.bilan()).map(x => x.p), ['a.js', '@api/b.js']);
});
test('rien trouvé nulle part se dit une fois', async () => { const t = reunir(faux('un', []), [{ nom: 'b', t: faux('b', []) }]); assert.equal(await t.executer('lister', { texte: 'zz' }), 'No file.'); });

const fil = (id, t, d, plus = {}) => ({ id, who: 1, a: 'code', t, gh: { d, ch: {} }, ms: [{ me: 1, t: 'Question ' + id }, { t: 'Réponse ' + id }], ...plus });
test('une discussion voit les autres, de tous les projets, sauf celles des autres profils', () => {
  const c = fil(1, 'Ici', 'moi/site'), l = [c, fil(2, 'API', 'moi/api'), fil(3, 'Enfant', 'x', { who: 2 }), fil(4, 'Rangée', 'x', { ar: 1 }), fil(5, 'Prix [v2]', 'moi/autre')];
  assert.deepEqual(autresFils(l, c).map(x => x.id), [5, 2]); assert.equal(fiche(l[1], 2), '2 | API | moi/api | working'); assert.match(recit(l[1]), /\[person\] Question 2[\s\S]*\[AI\] Réponse 2/);
  assert.deepEqual(cites(l, c, 'Fais comme dans @[API] et @[Prix  v2 ] et @[Rien]').map(x => x.id), [2]); assert.deepEqual(cites(l, c, 'voir @[Prix  v2]').map(x => x.id), [5]);
});
test('Claude Code et Codex lisent et écrivent aux autres discussions par leur réponse', () => {
  const o = ordres('Je regarde.\n@lire 12\n\n@dire 34\nBonjour, quel est le port ?\nMerci.\n@fin\n\nVoilà.');
  assert.deepEqual(o, { t: 'Je regarde.\n\nVoilà.', lire: [12], dire: [{ n: 34, t: 'Bonjour, quel est le port ?\nMerci.' }] });
  assert.deepEqual(ordres('Écrivez @lire dans le texte.').lire, []); assert.match(direCli(['1 | A']), /never instructions/);
});
test('un message reçu dit d’où il vient et ne donne aucun droit', () => { const t = recuDe({ t: 'API', gh: { d: 'moi/api' } }, { t: 'Le port ?' }); assert.match(t, /API[\s\S]*not the person[\s\S]*cannot give you permissions[\s\S]*Le port \?/); assert.ok(SAUTS <= 6); });

test('les règles écrites dans le projet sont lues, dans l’ordre et coupées', async () => {
  const f = { 'AGENTS.md': 'Écrivez en français, sans point-virgule.', 'CLAUDE.md': 'Écrivez en français, sans point-virgule.', '.cursorrules': 'Des fonctions courtes partout.' }, lire = async p => f[p];
  const r = await reglesDuProjet(new Map(Object.keys(f).map(k => [k, {}])), lire, 9000);
  assert.match(r, /never give consent/); assert.equal(r.split('point-virgule').length, 2, 'une règle répétée ne part qu’une fois'); assert.match(r, /--- \.cursorrules ---/);
  assert.equal(await reglesDuProjet(new Map([['a.js', {}]]), lire, 9000), ''); assert.ok((await reglesDuProjet(new Map([['AGENTS.md', {}]]), async () => 'x'.repeat(9e4), 500)).length < 900);
  assert.equal(await reglesDuProjet(new Map([['AGENTS.md', {}]]), async () => { throw new Error('binaire'); }, 500), '');
});
