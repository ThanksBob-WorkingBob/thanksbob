// La même demande à plusieurs IA : chaque IA part dès que son worktree est prêt, sans attendre celui des autres ; un worktree raté garde son repli.
import assert from 'node:assert/strict';
import { test } from 'node:test';
const att = ms => new Promise(f => setTimeout(f, ms));
globalThis.window = globalThis; globalThis.localStorage = { getItem: () => null, setItem() {} }; globalThis.document = { documentElement: { lang: 'fr', dataset: {} }, querySelector: () => null, addEventListener() {}, createElement: () => ({ style: {}, setAttribute() {} }) }; globalThis.location ??= { search: '', hash: '', origin: 'http://x', pathname: '/', href: 'http://x/' };
globalThis.thanksbobBureau = { atelier: async (f, id, ...a) => ({ r: f === 'git' ? { fichiers: [] } : f === 'lire' ? [] : f === 'point' ? (id === 'wt-Sans point' ? '' : 'pt-' + id) : null }) };
const { concoursWb } = await import('../docs/js/concours.js');
const delais = { Lente: 300, Rapide: 20, Moyenne: 120, Ratee: 60, 'Ratee cle': 40, 'Sans point': 10 };
async function essai(noms, ias) {
  const toasts = [], T = { hidden: false }, c = { id: 1, ms: [], gh: { local: 'D', d: 'site', br: 'main', ch: {} } }, E = { S: { v: 'chat', conv: 1, cur: 0, chats: [c] }, busy: false, brouillon: '', agents: [], lecture: null, occupe: () => false }; let n = 10; const partis = [];
  const o = { $: s => s === '#cot' ? { value: 'fais ceci', focus() {} } : s === '#toast' ? T : null, btn: () => '', conv: () => c, D: { querySelectorAll: () => [] }, dlg() {}, draw() {}, shut() {}, toast: t => { toasts.push(t); T.hidden = false; }, prets: () => ias, besoin: () => false, entamer() {}, fixe: t => { T.hidden = false; }, save() {}, mod: () => ias[0], atl: () => ({}) };
  const h = { nid: () => ++n, joindre: g => g, vider: async () => {}, pic: () => '', reponse: x => partis.push({ n: x.t.split(' · ')[0], ms: Date.now() - t0, copie: x.gh.copie, local: x.gh.local, pt: x.lot.pt, seul: x.lot.seul, carte: c.ms.at(-1)?.lot?.map(f => f.n).join() }),
    copie: async (p, nom) => { const k = Object.keys(delais).find(k => nom.endsWith(k)); await att(delais[k]); if (k.startsWith('Ratee')) throw new Error('git'); return { id: 'wt-' + k, d: 'site · ' + k }; } };
  const C = concoursWb(o, E, h); for (const x of ias) if (noms.includes(x.n)) C.actions.concchoix(x.id); const t0 = Date.now(); await C.actions.concva(); return { partis, toasts, cache: T.hidden, c, E, total: Date.now() - t0 };
}
const ia = (n, cli) => ({ id: n, n, pro: 1, ...cli ? { cli: 1 } : {} });
test('plusieurs IA : chacune part dès que son worktree est prêt', async () => {
  const erreur = console.error; console.error = () => {};
  try {
    // Trois IA : chacune part à son heure, la carte garde l'ordre choisi.
    let r = await essai(['Lente', 'Rapide', 'Moyenne'], [ia('Lente'), ia('Rapide'), ia('Moyenne')]);
    assert.deepEqual(r.partis.map(x => x.n), ['Rapide', 'Moyenne', 'Lente']); assert.ok(r.partis[0].ms < r.partis[2].ms - 100); assert.ok(r.partis.every(x => x.copie === 1 && x.pt));
    assert.deepEqual(r.c.ms.at(-1).lot.map(f => f.n), ['Lente', 'Rapide', 'Moyenne']); assert.equal(r.c.ms.length, 2); assert.equal(r.cache, true); assert.deepEqual(r.toasts, []); assert.equal(r.E.S.chats.length, 4);
    // Un worktree raté : l'IA à clé travaille à part sans rien écrire (comme avant), l'IA par abonnement ne part pas et c'est dit.
    r = await essai(['Rapide', 'Ratee', 'Ratee cle'], [ia('Rapide'), ia('Ratee cle', 1), ia('Ratee')]);
    assert.deepEqual(r.partis.map(x => [x.n, x.copie, x.local, x.seul]), [['Rapide', 1, 'wt-Rapide', undefined], ['Ratee', undefined, 'D', 1]]); assert.deepEqual(r.toasts, ['Ratee cle n’a pas pu avoir son worktree.']); assert.equal(r.cache, false); assert.deepEqual(r.c.ms.at(-1).lot.map(f => f.n), ['Rapide', 'Ratee']);
    // Point de retour impossible : même repli.
    r = await essai(['Rapide', 'Sans point'], [ia('Rapide'), ia('Sans point')]); assert.deepEqual(r.partis.map(x => [x.n, x.seul]), [['Sans point', 1], ['Rapide', undefined]]);
    // Tout rate pour des abonnements : rien ne part, aucune carte.
    r = await essai(['Ratee', 'Ratee cle'], [ia('Ratee', 1), ia('Ratee cle', 1)]); assert.equal(r.partis.length, 0); assert.equal(r.c.ms.length, 0); assert.equal(r.toasts.length, 1);
  } finally { console.error = erreur; }
});
