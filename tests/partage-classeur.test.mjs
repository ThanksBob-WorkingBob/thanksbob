// Un classeur partagé entre plusieurs personnes (docs/js/partage-classeur.js), avec un faux serveur qui applique les mêmes droits que supabase/migrations.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../docs/js/partage-classeur.js';
import { chiffrer, nouveauCode } from '../docs/js/synchro.js';

const id = '11111111-2222-3333-4444-555555555555', cle = nouveauCode();
async function banc() {
  let l = null; const membres = {};
  const srv = { get l() { return l; }, membres, distant: q => ({ lire: async () => membres[q] ? { ...l, droit: membres[q].droit, membres: Object.entries(membres).map(([u, m]) => ({ u, ...m, moi: u === q })) } : null, ecrire: async (_, v, donnees) => { assert.notEqual(membres[q].droit, 'lire', 'un lecteur n’écrit jamais'); if (l.version !== v) return false; l = { version: v + 1, donnees }; return true; } }) };
  const personne = async (n, droit, u) => {
    const S = { nid: 100, cur: 1, mem: [], chats: [], cls: [{ id: 1, u, who: 1, n: 'Boulangerie', gh: [], c: [], pt: { id, cle, droit } }] }, txt = new Map(), k = S.cls[0]; membres[n] = { droit, nom: await P.nomChiffre(n, k.pt) };
    if (!l) l = { version: 1, donnees: await chiffrer(P.extrait(S, k, n), cle, id) }; return { S, k, txt, n, va: () => P.echangerClasseur({ S: () => S, k, nom: n, distant: srv.distant(n), lire: async f => txt.get(f.id), garder: async (f, t) => txt.set(f.id, t) }), change: () => P.changeClasseur(S, k, n) };
  }; return { srv, personne };
}
const dire = (p, t, ...ms) => { const c = { id: p.S.nid++, who: 1, a: 'code', cl: p.k.u, pt: 1, t, ts: 5, ms: ms.map((m, i) => i % 2 ? { t: m, m: 'Claude', u: { i: 3 } } : { me: 1, t: m, d: 'document joint' }) }; p.S.chats.push(c); return c; };

test('l’invitation porte la clé, le serveur n’en reçoit que l’empreinte', async () => {
  const i = await P.invitation({ id, cle }), x = await P.lireInvitation('Voici : ' + i.texte + ' \n'); assert.deepEqual([x.id, x.cle, x.jeton], [id, cle, i.jeton]); assert.ok(!i.jeton.includes(cle)); assert.equal(await P.lireInvitation('bonjour'), null);
});
test('instructions, souvenirs, fichiers et discussions partagées arrivent chez l’autre ; le reste ne part pas', async () => {
  const { personne } = await banc(), a = await personne('Romy', 'proprio', 'k'), b = await personne('Camille', 'modifier', 'autre');
  a.k.c.push('En euros'); a.k.gh.push({ d: 'local', local: 'd1' }, { d: 'moi/web', b: 'main' }); a.S.mem.push({ id: 1, who: 1, cl: 'k', t: 'Fermé le lundi' }, { id: 2, who: 1, t: 'à moi' }); a.k.f = [{ id: 7, n: 'tarifs.csv', t: 4 }, { id: 8, n: 'p.png', im: 1 }]; a.txt.set(7, 'flan'); dire(a, 'Page', 'fais la page', 'fait'); a.S.chats.push({ id: 9, who: 1, cl: 'k', a: 'code', t: 'Secrète', ms: [{ me: 1, t: 'chut' }] });
  assert.equal(a.change(), true); await a.va(); assert.equal(a.change(), false); const r = await b.va(); assert.equal(r.regles, true);
  assert.deepEqual([b.k.c, b.k.gh, b.S.mem.map(m => m.t), b.k.f.map(f => f.n), b.txt.get(b.k.f[0].id), b.S.chats.map(c => c.t)], [['En euros'], [{ d: 'moi/web', b: 'main' }], ['Fermé le lundi'], ['tarifs.csv'], 'flan', ['Page']]);
  assert.equal(b.S.chats[0].cl, 'autre'); assert.equal(b.S.chats[0].ms[0].par, 'Romy'); assert.equal(b.S.chats[0].ms[0].d, undefined, 'un document joint reste ici'); assert.deepEqual(b.k.pt.membres.map(m => m.n).sort(), ['Camille', 'Romy']); assert.equal(b.change(), false);
});
test('qui entre prend le nom du classeur, et ne l’impose à personne', async () => {
  const { personne } = await banc(), a = await personne('A', 'proprio', 'k'), b = await personne('B', 'modifier', 'z'); b.k.n = 'Classeur partagé'; b.k.k = 'gris'; await b.va(); assert.equal(b.k.n, 'Boulangerie'); await a.va(); assert.equal(a.k.n, 'Boulangerie'); b.k.n = 'Pains'; await b.va(); await a.va(); assert.equal(a.k.n, 'Pains');
});
test('chacun continue, rien ne se perd', async () => {
  const { personne } = await banc(), a = await personne('A', 'proprio', 'k'), b = await personne('B', 'modifier', 'k'); const c = dire(a, 'Page', '1', '2'); await a.va(); await b.va();
  b.S.chats[0].ms.push({ me: 1, t: '3' }, { t: '4', m: 'GPT' }); a.k.c.push('De A'); b.k.c.push('De B'); await b.va(); await a.va(); await b.va(); for (const x of [a, b]) assert.deepEqual([...x.k.c].sort(), ['De A', 'De B']); assert.equal(c.ms.length, 4); assert.equal(c.ms[0].d, 'document joint', 'ce qui était ici y reste'); assert.equal(c.ms[2].par, 'B');
  c.ms.push({ me: 1, t: 'suite A' }); b.S.chats[0].ms.push({ me: 1, t: 'suite B' }); await a.va(); await b.va(); assert.equal(b.S.chats.length, 2); assert.deepEqual(b.S.chats.map(x => x.ms.at(-1).t).sort(), ['suite A', 'suite B']); assert.equal(b.S.chats.filter(x => x.pt).length, 1);
});
test('qui lit seulement ne change rien chez les autres', async () => {
  const { srv, personne } = await banc(), a = await personne('A', 'proprio', 'k'), b = await personne('B', 'lire', 'k'); a.k.c.push('Règle'); dire(a, 'Page', '1', '2'); await a.va(); await b.va(); const v = srv.l.version;
  b.k.c.push('Pirate'); b.S.chats[0].ms.push({ me: 1, t: 'pour moi' }); await b.va(); assert.equal(srv.l.version, v); assert.deepEqual(b.k.c, ['Règle']); assert.equal(b.S.chats[0].ms.length, 3); await a.va(); assert.equal(a.S.chats[0].ms.length, 2);
});
test('retirer un partage : la discussion reste chez chacun ; une personne retirée ne reçoit plus rien', async () => {
  const { srv, personne } = await banc(), a = await personne('A', 'proprio', 'k'), b = await personne('B', 'modifier', 'k'); const c = dire(a, 'Page', '1', '2'); await a.va(); await b.va(); delete c.pt; await a.va(); await b.va(); assert.equal(b.S.chats.length, 1); assert.equal(b.S.chats[0].pt, undefined); assert.equal(a.S.chats.length, 1);
  delete srv.membres.B; await assert.rejects(b.va(), /sorti/); assert.equal(b.S.chats.length, 1);
});
