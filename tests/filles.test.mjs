// Une discussion qui en ouvre d'autres (docs/js/filles.js) : ce qui est permis, l'attente des résultats, l'arrêt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_FILLES, fillesWb, reglesFille, rendu, travaux } from '../docs/js/filles.js';

test('les travaux demandés : trois au plus, jamais vides', () => {
  assert.ok(travaux({}).non); assert.ok(travaux({ travaux: [{ titre: 'x' }] }).non); assert.ok(travaux({ travaux: Array(4).fill({ titre: 'a', demande: 'b' }) }).non);
  assert.deepEqual(travaux({ travaux: [{ titre: ' Lire\nle prix ', demande: 'Lis', modifie: 'true' }, { demande: 'Écris', modifie: true }] }).l, [{ t: 'Lire le prix', m: 'Lis' }, { t: 'Écris', m: 'Écris', e: 1 }]);
});
test('une fille n’a jamais plus que sa mère', () => {
  assert.deepEqual(reglesFille({}, {}), { ecrire: 'jamais' }); assert.equal(reglesFille({}, { e: 1 }), null); assert.deepEqual(reglesFille({ rg: { ecrire: 'jamais', publier: 'demander' } }, { e: 1 }), { ecrire: 'jamais', publier: 'demander' });
});
test('ce qui est rendu dit l’état, les fichiers et la branche', () => {
  assert.match(rendu({ t: 'Prix', gh: { copie: 1, d: 'site · prix-abc' } }, { t: 'Fait.', gh: [{ p: 'a.js', plus: 2, moins: 1 }] }), /^\[Prix\] Finished\. Files changed in its worktree, branch "prix-abc", not committed and not merged here: a\.js \+2 -1\.\nFait\.$/);
  assert.match(rendu({ t: 'x' }, { t: '' }, true), /Stopped by the person/); assert.ok(rendu({ t: 'x' }, { t: 'a'.repeat(50000) }).length < 15000);
});
const banc = (acces = 'auto', oui = true) => {
  const S = { chats: [], cur: 1, v: 'home' }, cours = new Map(), vus = { copies: [], cartes: [], max: 0 }; let n = 100;
  const E = { S, get agents() { return [...cours.values()]; }, occupe: id => cours.has(id), plein: () => '', filles: () => () => {}, arreter: id => { const c = cours.get(id); if (c) finir(c, { t: 'Début' }, true); } };
  const o = { nid: () => ++n, iaDe: () => ({ id: 'ia' }), peindreFils() {}, draw() {}, D: {}, lans: { attend() {}, repondu() {} } };
  const f = fillesWb(o, E, { carte: async d => { vus.cartes.push(d); return oui; }, copie: async (p, t) => { vus.copies.push(t); return { id: 'copie-' + t, d: p.d + ' · b-' + t }; }, reponse: c => { cours.set(c.id, c); vus.max = Math.max(vus.max, cours.size); }, acces: () => acces });
  const finir = (c, g, arret) => { cours.delete(c.id); f.fini(c, g, arret); }, mere = { id: 1, who: 1, t: 'Mère', gh: { d: 'site', local: 'L' } }; S.chats.push(mere); return { S, f, mere, finir, vus, cours };
};
const tour = () => new Promise(r => setTimeout(r, 5));
test('la mère attend les résultats ; celle qui modifie a son worktree, l’autre lit seulement', async () => {
  const { S, f, mere, finir, vus, cours } = banc(), g = {}, p = f.confier(mere, g, { travaux: [{ titre: 'Lire', demande: 'Lis' }, { titre: 'Écrire', demande: 'Écris', modifie: true }] }); await tour();
  const [a, b] = S.chats.slice(1).sort((x, y) => x.t < y.t ? -1 : 1).reverse().sort((x, y) => x.t === 'Lire' ? -1 : 1); assert.deepEqual([a.par, b.par, a.gh.local, b.gh.local, a.rg, b.rg, vus.copies.length], [1, 1, 'L', 'copie-Écrire', { ecrire: 'jamais' }, undefined, 1]); assert.equal(cours.size, 2); assert.equal(vus.cartes.length, 0);
  finir(a, { t: 'Le prix est 3.' }); finir(b, { t: 'Écrit.', gh: [{ p: 'a.js', plus: 1, moins: 0 }] }); const r = await p; assert.match(r, /\[Lire\] Finished\.\nLe prix est 3\.[\s\S]*\[Écrire\] Finished\. Files changed/); assert.deepEqual(g.fi.map(x => x.e), ['ok', 'ok']);
  assert.ok(!f.peut(a)); assert.match(await f.confier(a, {}, { travaux: [{ demande: 'x' }] }), /cannot open more/); assert.equal(S.chats.length, 3);
});
test('trois à la fois au plus, même en deux appels', async () => {
  const { f, mere, S } = banc(), t = n => ({ travaux: Array.from({ length: n }, (_, i) => ({ titre: 't' + i, demande: 'x' })) }); f.confier(mere, {}, t(2)); await tour(); assert.match(await f.confier(mere, {}, t(2)), /already working/); assert.equal(S.chats.length, 3); assert.equal(MAX_FILLES, 3);
});
test('arrêter la mère arrête ses filles ; une fille arrêtée seule rend la main', async () => {
  const { f, mere, S, cours } = banc(), s = new AbortController(), p = f.confier(mere, {}, { travaux: [{ titre: 'a', demande: 'x' }, { titre: 'b', demande: 'y' }] }, { signal: s.signal }); await tour(); s.abort(Object.assign(new Error('arret'), { name: 'AbortError' })); await assert.rejects(p); assert.equal(cours.size, 0);
  const q = f.confier(mere, {}, { travaux: [{ titre: 'c', demande: 'x' }] }); await tour(); f.actions.fillestop(S.chats.at(-1).id); assert.match(await q, /\[c\] Stopped by the person/);
});
test('« Demander » pose la question, un refus n’ouvre rien ; « Jamais » ne la pose pas', async () => {
  const x = { travaux: [{ titre: 'a', demande: 'x' }] }; let b = banc('demande', false); assert.match(await b.f.confier(b.mere, {}, x), /refused/); assert.deepEqual([b.vus.cartes.length, b.S.chats.length], [1, 1]);
  b = banc('complet', false); b.mere.rg = { confier: 'demander' }; await b.f.confier(b.mere, {}, x); assert.equal(b.vus.cartes.length, 1); b.mere.rg = { confier: 'jamais' }; assert.match(await b.f.confier(b.mere, {}, x), /never/); assert.equal(b.vus.cartes.length, 1); assert.ok(!b.f.peut(b.mere));
});
