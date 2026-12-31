// Les classeurs, sans rien de la page (docs/js/classeurs.js, docs/js/repartir.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
globalThis.window ??= globalThis; globalThis.location ??= { origin: 'http://x', pathname: '/', search: '', hash: '' }; globalThis.document ??= { documentElement: { lang: 'fr' }, addEventListener() {} };
const M = await import('../docs/js/classeurs.js'), { DIT_REPARTIR, travauxDe } = await import('../docs/js/repartir.js'), { reparer } = await import('../docs/js/reparer.js'), { plat } = await import('../docs/js/texte.js');
const { rangs } = await import('data:text/javascript,' + encodeURIComponent((await readFile(new URL('../docs/js/fenetre.js', import.meta.url), 'utf8')).replace(/^import .*$/gm, '').split('export function fenetre(')[0]));

const base = () => ({ cur: 1, memOn: true, mem: [], chats: [], cls: [], at: { projs: { d1: { n: 'Boulangerie', i: 'globe', ia: 'claude', acces: 'direct', c: 'Prix en euros' } } } });
const fil = (id, x = {}) => ({ id, who: 1, a: 'code', t: 'Discussion ' + id, ts: id, ms: [{ me: 1, t: 'bonjour' }], ...x });

test('un classeur reprend les réglages et les instructions écrits pour son premier dépôt', () => {
  const S = base(), k = M.neuf(S, { id: 1, u: 'a', g: { d: 'boulangerie-web', local: 'd1' } }); S.cls.push(k);
  assert.deepEqual([k.n, k.i, k.ia, k.acces, k.c, k.gh], ['Boulangerie', 'globe', 'claude', 'direct', ['Prix en euros'], [{ d: 'boulangerie-web', local: 'd1' }]]);
  assert.equal(M.attacher(S, k, { d: 'boulangerie-web', local: 'd1' }), false, 'deux fois le même dépôt : une seule place');
  assert.deepEqual(M.instructionsDe(S, { cl: 'a', gh: { local: 'd1' } }), [{ de: 'cl', t: 'Prix en euros' }], 'la même instruction ne part pas deux fois');
});
test('sans instruction, l’IA ne reçoit rien de plus', () => {
  const S = base(); S.at = {}; S.cls.push(M.neuf(S, { id: 1, u: 'a', n: 'Vide' })); assert.deepEqual(M.instructionsDe(S, { cl: 'a' }), []); assert.equal(S.cls[0].prop, undefined);
});
test('une discussion entre et sort, et « Annuler » la remet où elle était', () => {
  const S = base(), c = fil(5, { cl: 'a', grp: 'Avant' }), f = M.ranger(c, 'b'); assert.equal(c.cl, 'b'); assert.equal(c.grp, undefined);
  f(); assert.deepEqual([c.cl, c.grp], ['a', 'Avant']); M.ranger(c, ''); assert.equal('cl' in c, false); assert.equal(M.ranger(c, ''), null);
});
test('supprimer un classeur garde ses discussions, et se défait', () => {
  const S = base(), c = fil(5, { cl: 'a' }); S.chats.push(c); S.cls.push(M.neuf(S, { id: 1, u: 'a', n: 'A' })); S.mem.push({ id: 1, who: 1, cl: 'a', t: 'x' }); S.at.taches = [{ id: 1, cl: 'a' }];
  const f = M.defaire(S, S.cls[0]); assert.deepEqual([S.cls.length, S.chats.length, c.cl, S.mem.length, S.at.taches[0].cl], [0, 1, undefined, 0, undefined]);
  f(); assert.deepEqual([S.cls.length, c.cl, S.mem.length, S.at.taches[0].cl], [1, 'a', 1, 'a']);
});
test('les souvenirs d’un classeur ne sortent pas de lui', () => {
  const S = base(); S.cls.push(M.neuf(S, { id: 1, u: 'a', n: 'A' }), M.neuf(S, { id: 2, u: 'b', n: 'B' })); S.mem.push({ who: 1, t: 'général' }, { who: 1, t: 'de A', cl: 'a' }, { who: 1, t: 'de 9', p: 9 });
  const dit = c => M.souvenirsDe(S, c).map(m => m.t).join(); assert.equal(dit({ id: 1, cl: 'a' }), 'général,de A'); assert.equal(dit({ id: 1, cl: 'b' }), 'général'); assert.equal(dit({ id: 9 }), 'général,de 9');
  S.cls[0].sansmem = 1; assert.equal(dit({ id: 1, cl: 'a' }), 'de A'); S.memOn = false; assert.equal(dit({ id: 1, cl: 'a' }), '');
});
test('les blocs se rangent : épinglés, dernier message, nom, à la main', () => {
  const l = [{ cle: 'c:a', n: 'Zoo', le: 1 }, { cle: 'c:b', n: 'Bar', le: 3 }, { cle: 'c:c', n: 'Mer', le: 2, ep: 1 }], o = (...x) => M.ordonner(l, ...x).map(y => y.cle.slice(2)).join('');
  assert.equal(o(), 'cba'); assert.equal(o('nom'), 'cba'); assert.equal(o('main', ['c:a', 'c:b', 'c:c']), 'cab'); assert.deepEqual(M.placer(['x', 'y', 'z'], 'z', 'x'), ['z', 'x', 'y']); assert.deepEqual(M.placer(['x', 'y'], 'x'), ['y', 'x']);
});
test('les propositions de l’IA : ni répétées, ni déjà refusées', () => {
  const k = { c: ['Les prix sont en euros'], ref: ['Pas de bandeau'] };
  assert.deepEqual(M.lirePropositions('Voici : [{"t":"Les prix sont en euros.","n":3},{"t":"pas de bandeau"},{"t":"Pages en français","n":2},{"t":"pages en français !"}]', k), [{ t: 'Pages en français', n: 2 }]);
  assert.deepEqual(M.lirePropositions('rien', k), []); const m = M.matiere([fil(1, { ms: [{ me: 1, t: 'ma règle' }, { t: 'réponse' }, { me: 1, t: 'd’une autre IA', de: 3 }] })]); assert.ok(m.includes('ma règle') && !m.includes('réponse') && !m.includes('autre IA'));
});
test('la recherche trouve le classeur, le titre, puis ce qui s’est dit', () => {
  const l = [fil(1, { t: 'Page contact' }), fil(2, { ms: [{ me: 1, t: 'Un formulaire de contact' }] }), fil(3)], r = M.chercher(l, [{ u: 'a', n: 'Contacts utiles' }], 'contact', plat, c => plat(c.ms.map(g => g.t).join()));
  assert.deepEqual([r.cls.length, r.titres.map(c => c.id), r.messages.map(c => c.id)], [1, [1], [2]]);
});
test('l’utilisation se compte par mois et reste après la discussion', () => {
  const S = base(), k = M.neuf(S, { id: 1, u: 'a', n: 'A' }), t = +new Date(2026, 4, 3); M.noter(k, { i: 10, c: 0, w: 0, o: 5 }, .2, t); M.noter(k, { i: 1, c: 0, w: 0, o: 0 }, null, t); S.cls.push(k);
  assert.deepEqual(M.depense(S, k, t).mois, [16, .2, 1]); S.chats.push(fil(1, { cl: 'a', ms: [{ t: '', u: { i: 1, c: 2, w: 3, o: 4, d: .5 } }] })); assert.deepEqual(M.depense(S, k, t).tout, [10, .5, 0]);
});
test('un worktree reste avec le dépôt dont il vient', () => {
  const { l } = rangs([fil(1, { gh: { d: 'x', local: 'd1' } }), fil(2, { gh: { d: 'x', local: 'w', src: 'd1' } })]); assert.equal(l.length, 1); const S = base(); assert.equal(M.instructionsDe(S, { gh: { local: 'w', src: 'd1' } })[0].t, 'Prix en euros');
});
test('le répartiteur : une liste à relire, jamais un dépôt inconnu', () => {
  const r = travauxDe('Trois morceaux.\n```travaux\n[{"t":"Page","d":"web","m":"Faire la page"},{"t":"Api","d":"inconnu","m":"Faire l’API"},{"t":"Vide"}]\n```', ['web', 'api']);
  assert.equal(r.t, 'Trois morceaux.'); assert.deepEqual(r.l.map(x => [x.t, x.d]), [['Page', 'web'], ['Api', 'web']]); assert.deepEqual(travauxDe('Rien à découper.').l, []); assert.ok(DIT_REPARTIR(['web']).includes('web'));
});
test('des données abîmées n’empêchent pas d’ouvrir, et ne font pas perdre les discussions', () => {
  const S = reparer({ people: [{ id: 1, n: 'M' }], cur: 1, chats: [fil(1, { cl: 'a' })], cls: [{ u: 'a', n: 'A', gh: 'x', c: [1, 'ok'], f: [{ id: 'x' }], us: 3 }, { n: 'sans numéro' }, 4] });
  assert.equal(S.cls.length, 1); assert.deepEqual([S.cls[0].gh, S.cls[0].c, S.cls[0].f, S.cls[0].us, S.chats[0].cl], [[], ['ok'], [], undefined, 'a']); assert.equal(reparer({ people: [{ id: 1, n: 'M' }], chats: [] }).cls, undefined);
});

test('le filtre du menu : état, environnement, date ; la discussion ouverte reste, et rien n’est caché sans filtre', () => {
  const J = 864e5, t = 100 * J, l = [{ id: 1, ts: t, gh: { d: 'a', local: 'x' } }, { id: 2, ts: t - 10 * J, gh: { d: 'l/b' }, nv: 1 }, { id: 3, ts: t - 40 * J, pr: { e: 'ouverte' }, gh: { d: 'l/c' } }, { id: 4, ts: t, pr: { e: 'fusion' } }];
  const etat = c => ({ 1: 'quest', 2: 'ok', 3: 'run' })[c.id] || '', ids = (a, garde) => M.filtrer(l, a, { etat, garde, t }).map(c => c.id).join('');
  assert.equal(M.filtree({}), false); assert.equal(ids({}), '1234'); assert.equal(ids({ fet: 'vous' }), '1'); assert.equal(ids({ fet: 'nlu' }), '2'); assert.equal(ids({ fet: 'run' }), '3'); assert.equal(ids({ fet: 'pr' }), '3', 'une fusionnée ne compte pas');
  assert.equal(ids({ fou: 'ici' }), '1'); assert.equal(ids({ fou: 'gh' }), '23'); assert.equal(ids({ fde: 7 }), '14'); assert.equal(ids({ fde: 30, fou: 'gh' }), '2'); assert.equal(ids({ fet: 'vous' }, c => c.id === 4), '14'); assert.equal(ids({ fet: 'inconnu' }), '1234');
});

test('retirer des discussions, puis annuler : chacune reprend sa place, les nouvelles restent ; un classeur archivé n’est plus montré', () => {
  const c = n => ({ id: n, ms: [1] }), S = { cur: 'a', chats: [c(1), c(2), c(3), c(4)], cls: [{ u: 'x', who: 'a' }, { u: 'y', who: 'a', ar: 1 }, { u: 'z', who: 'b' }] };
  const f = M.oter(S, [S.chats[1], S.chats[3]]); assert.deepEqual(S.chats.map(x => x.id), [1, 3]); S.chats.push(c(5)); S.chats = S.chats.filter(x => x.id !== 1); f();
  assert.deepEqual(S.chats.map(x => x.id), [2, 3, 4, 5]); assert.deepEqual(M.actifs(S).map(k => k.u), ['x']);
});

test('une collection existe seule : vide, avec une discussion sans classeur, ou avec un classeur sans discussion', () => {
  const c = n => ({ id: n, who: 'a', ms: [1] }), S = { cur: 'a', people: [{ id: 'a' }], mem: [], chats: [c(1), c(2), c(3)], cls: [{ u: 'x', who: 'a', gh: [], c: [] }] };
  M.creerCol(S, 'Maison'); M.creerCol(S, 'Maison'); assert.deepEqual(M.collections(S), ['Maison']);                       // vide, et une seule fois
  const f = M.rangerCol(S.chats[0], 'Maison'); assert.equal(M.colDe(S, S.chats[0]), 'Maison'); assert.deepEqual(M.directes(S, 'Maison').map(x => x.id), [1]);
  S.cls[0].col = 'Maison'; M.ranger(S.chats[1], 'x'); assert.equal(M.colDe(S, S.chats[1]), 'Maison'); assert.equal(M.colDe(S, S.chats[2]), '');
  // Entrer dans un classeur fait quitter la collection ; annuler y ramène.
  const g = M.ranger(S.chats[0], 'x'); assert.equal(S.chats[0].col, undefined); g(); assert.equal(S.chats[0].col, 'Maison'); assert.equal(S.chats[0].cl, undefined);
  // Le classeur supprimé, sa discussion reste dans la collection ; annuler la remet dans le classeur.
  const h = M.defaire(S, S.cls[0]); assert.equal(S.chats[1].col, 'Maison'); assert.equal(S.chats[1].cl, undefined); h(); assert.equal(S.chats[1].cl, 'x'); assert.equal(S.chats[1].col, undefined);
  assert.equal(M.renommerCol(S, 'Maison', 'Perso'), true); assert.deepEqual(M.collections(S), ['Perso']); assert.equal(S.cls[0].col, 'Perso'); assert.equal(S.chats[0].col, 'Perso');
  // La collection supprimée, tout reste ; annuler la ramène avec ce qu'elle réunissait. Sans la collection, un nom resté sur une discussion ne compte plus.
  const d = M.defaireCol(S, 'Perso'); assert.deepEqual(M.collections(S), []); assert.equal(S.cls.length, 1); assert.equal(S.chats.length, 3); assert.equal(S.chats[0].col, undefined);
  d(); assert.deepEqual(M.collections(S), ['Perso']); assert.equal(S.cls[0].col, 'Perso'); assert.equal(S.chats[0].col, 'Perso');
  S.people[0].cols = []; assert.equal(M.colDe(S, S.chats[0]), ''); f(); assert.equal(S.chats[0].col, undefined);
});
