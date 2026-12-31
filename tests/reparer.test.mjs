// Démarrage : ce qui est relu sur l'appareil est remis d'aplomb, sans jamais lever d'erreur ni jeter ce qui est sain.
import test from 'node:test';
import assert from 'node:assert/strict';
import { reparer, reparerCles } from '../docs/js/reparer.js';

const OUTILS = ['ask', 'write', 'code'], bon = (plus = {}, p1 = {}) => ({ v: 'home', cur: 1, mem: [], perso: [], srv: null, conv: null, nid: 10, people: [{ id: 1, n: 'Moi', r: 'parent', ...p1 }], chats: [], ...plus });
const r = (e, o = { outils: OUTILS, nom: 'Moi' }) => reparer(JSON.parse(JSON.stringify(e)), o);

test('rien à garder : null, sans erreur', () => {
  for (const x of [null, undefined, 42, 'texte', [], [1, 2]]) assert.equal(reparer(x), null);
});

test('profils : vide, [null] ou pas une liste → un profil par défaut, et le profil ouvert existe', () => {
  for (const people of [[], [null], 'x', null, 7, [5, 'a']]) {
    const s = r(bon({ people }));
    assert.deepEqual(s.people, [{ id: 1, n: 'Moi', r: 'parent' }]); assert.equal(s.cur, 1);
  }
  const s = r(bon({ people: [null, { id: 3, n: 'Zoé', r: 'enfant' }, { n: '' }, { id: 3, n: 7 }], cur: 99 }));
  assert.equal(s.people.length, 3); assert.equal(s.people[0].n, 'Zoé'); assert.equal(s.people[0].r, 'enfant'); assert.equal(s.cur, 3);
  assert.equal(s.people[1].n, 'Moi', 'un prénom vide reçoit un nom'); assert.equal(s.people[2].n, '7', 'un prénom en chiffres devient un texte');
  assert.equal(new Set(s.people.map(p => p.id)).size, 3, 'chaque profil a son numéro');
  assert.ok(s.people.every(p => Number.isFinite(p.id) && p.r === (p.n === 'Zoé' ? 'enfant' : 'parent')));
});

test('profil : les champs du mauvais type sont retirés, les bons restent', () => {
  const p = r(bon({}, { model: 12345, niv: 'abc', fav: 'x', lent: 'y', bud: 'cher', allow: 7, conso: 'x', heures: [1], eff: 5, mis: { cle: 4 }, tu: 1, ton: 'doux' })).people[0];
  for (const k of ['model', 'niv', 'fav', 'lent', 'bud', 'allow', 'conso', 'heures', 'eff', 'mis']) assert.equal(p[k], undefined, k);
  assert.equal(p.tu, 1); assert.equal(p.ton, 'doux');
  const q = r(bon({}, { model: 'auto', niv: ['p-a', 5, null, {}], fav: ['a', 3, 'b'], bud: 20, conso: { '2026-12-01': { 'gpt-6-sol': [1, 2, 3, 4, 5, 6, 1, 0], casse: 'x', court: [1, 2] }, '2026-12-02': 'x' }, mis: { cle: 'k', l: ['m', 4] } })).people[0];
  assert.deepEqual(q.niv, { 0: 'p-a' }); assert.deepEqual(q.fav, ['a', 'b']); assert.equal(q.bud, 20); assert.equal(q.model, 'auto');
  assert.deepEqual(q.conso, { '2026-12-01': { 'gpt-6-sol': [1, 2, 3, 4, 5, 6, 1, 0] } }, 'une ligne de tokens abîmée ne fausse pas les autres');
  assert.deepEqual(q.mis, { cle: 'k', l: ['m'] });
});

test('discussions : sans messages, null, numéro absent, outil inconnu → réparées ou retirées', () => {
  const s = r(bon({ chats: [null, 'texte', { id: 'x' }, { id: 5, ms: null }, { id: 6, ms: [null, { t: 5 }, {}, 'a', { me: 1, t: 'Bonjour', ims: 'x', u: 'y' }], a: 'inconnu', who: 1, t: 12, ts: 'hier' }, { id: 6, ms: [] }, { id: 7, who: 99, a: 'code', t: 'T', ts: 3, ms: [{ t: 'ok', v: 0 }], vs: 'x', vc: 2 }], conv: 5, v: 'chat' }));
  assert.deepEqual(s.chats.map(c => c.id), [5, 6, 7], 'un numéro en double ne reste qu’une fois');
  assert.deepEqual(s.chats[0].ms, []); assert.equal(s.chats[0].a, 'ask'); assert.equal(s.chats[0].who, 1);
  assert.deepEqual(s.chats[1].ms, [{ t: '5' }, { t: '' }, { me: 1, t: 'Bonjour' }]); assert.equal(s.chats[1].a, 'ask'); assert.equal(s.chats[1].t, '12'); assert.equal(s.chats[1].ts, 0);
  assert.equal(s.chats[2].who, 1, 'la discussion d’un profil disparu revient au premier'); assert.equal(s.chats[2].vs, undefined); assert.equal(s.chats[2].ms[0].v, undefined, 'plus de version à montrer');
  assert.equal(s.conv, 5);
  assert.equal(r(bon({ conv: 999, v: 'chat' })).conv, null, 'la discussion ouverte n’existe plus');
  assert.deepEqual(r(bon({ chats: 'x' })).chats, []); assert.deepEqual(r(bon({ chats: null })).chats, []);
});

test('une réponse interrompue garde sa marque et sa raison', () => {
  const s = r(bon({ chats: [{ id: 5, who: 1, a: 'ask', t: 'T', ts: 1, ms: [{ me: 1, t: 'Q', i: 11 }, { t: 'Début', i: 12, nf: 1, pq: 'Coupée.' }] }] }));
  assert.deepEqual(s.chats[0].ms[1], { t: 'Début', i: 12, nf: 1, pq: 'Coupée.' });
});

test('serveur, IA ajoutées, souvenirs et champs communs', () => {
  assert.equal(r(bon({ srv: 'z' })).srv, null); assert.equal(r(bon({ srv: { url: 5, l: 'bob' } })).srv, null);
  assert.deepEqual(r(bon({ srv: { url: 'http://x', l: 'bob' } })).srv, { url: 'http://x', l: [], cle: '' });
  assert.deepEqual(r(bon({ srv: { url: 'http://x', cle: 'k', l: ['a', null, 5, 'b'] } })).srv, { url: 'http://x', cle: 'k', l: ['a', 'b'] });
  assert.deepEqual(r(bon({ perso: [null, 5, { id: 1 }, { id: 'x-a', n: 'A', url: 'https://huggingface.co/a.gguf' }] })).perso, [{ id: 'x-a', n: 'A', url: 'https://huggingface.co/a.gguf', e: '?' }]);
  assert.deepEqual(r(bon({ perso: 'y' })).perso, []);
  assert.deepEqual(r(bon({ mem: [null, 5, { t: 7 }, { id: 2, who: 1, t: 'Aime le thé' }] })).mem, [{ id: 2, who: 1, t: 'Aime le thé' }]); assert.deepEqual(r(bon({ mem: 'x' })).mem, []);
  const s = r(bon({ nid: 'abc', theme: 5, at: 'non', v: 12, br: 'x', gpu: false, big: true }));
  for (const k of ['nid', 'theme', 'at', 'v', 'br']) assert.equal(s[k], undefined, k);
  assert.equal(s.gpu, false); assert.equal(s.big, true);
});

test('un état sain ne change pas', () => {
  const e = bon({ srv: { url: 'http://x', cle: '', l: ['m'] }, at: { d: true }, br: { c: 5, t: 'Pas encore envoyé' }, chats: [{ id: 5, who: 1, a: 'code', t: 'Titre', ts: 9, vs: [{ t: 'v', h: '<p>' }], vc: 0, ms: [{ me: 1, t: 'Q', i: 3 }, { t: 'R', m: 'IA', v: 0, u: { i: 1, c: 0, w: 0, o: 2, d: 0, id: 'x' }, au: { n: 1, id: 'a' }, r: { q: 'q', s: [] }, ims: [['i1', 'vue']] }] }] }, { model: 'auto', niv: { 0: 'a' }, conso: { '2026-12-01': { a: [1, 2, 3, 4, 5, 6, 1, 0] } } });
  assert.deepEqual(r(e), e);
});

test('clés : fournisseur sans liste, liste abîmée, valeur inattendue', () => {
  assert.deepEqual(reparerCles(null), {}); assert.deepEqual(reparerCles([]), {}); assert.deepEqual(reparerCles('x'), {});
  assert.deepEqual(reparerCles({ 1: { openai: null, mistral: 'x' }, 2: 5 }), { 1: {} });
  assert.deepEqual(reparerCles({ 1: { openai: { cle: 'sk-a' } } }), { 1: { openai: { cle: 'sk-a', l: [] } } });
  assert.deepEqual(reparerCles({ 1: { openai: { cle: 'sk-a', l: [null, 5, {}, { id: 'gpt-6-sol' }, { id: 'gpt-6-luna', n: 'Luna', c: 9 }] } } }), { 1: { openai: { cle: 'sk-a', l: [{ id: 'gpt-6-sol', n: 'gpt-6-sol' }, { id: 'gpt-6-luna', n: 'Luna', c: 9 }] } } });
});

test('clés abîmées : la liste des IA s’ouvre quand même', async () => {
  const coffre = {}; globalThis.localStorage = { getItem: k => coffre[k] ?? null, setItem: (k, v) => { coffre[k] = v; }, removeItem: k => { delete coffre[k]; } };
  const pro = await import('../docs/js/pro.js');
  for (const v of ['zzz', '[]', '"x"', '{"1":{"openai":null}}', '{"1":{"openai":{"cle":"sk-aaaaaaaaaaaaaaaaaaaaaaaaaaaa"}}}', '{"1":{"openai":{"cle":"sk-aaaaaaaaaaaaaaaaaaaaaaaaaaaa","l":[null,5,{}]}}}']) { coffre['thanksbob-cles'] = v; assert.deepEqual(pro.modeles(1), [], v); }
  coffre['thanksbob-cles'] = '{"1":{"openai":{"cle":"sk-a","l":[null,{"id":"gpt-6-sol","n":"GPT-6 Sol"}]}}}'; assert.deepEqual(pro.modeles(1).map(m => m.api), ['gpt-6-sol']);
  // Appareil plein : écrire une clé ne fait pas tomber l'application.
  globalThis.localStorage.setItem = () => { throw new DOMException('plein', 'QuotaExceededError'); };
  assert.doesNotThrow(() => pro.poser(1, 'openai', { cle: 'k', l: [] })); assert.doesNotThrow(() => pro.oublier(1));
});

test('deux onglets : les messages se réunissent par numéro, aucun n’écrase l’autre', async () => {
  const { fondre } = await import('../docs/js/stock.js');
  const P = [{ me: 1, t: 'Un' }, { t: 'Réponse un' }], qA = { me: 1, t: 'A', i: 101 }, qB = { me: 1, t: 'B', i: 201 };
  // L'onglet A écrit sa réponse ; B, parti de la copie de A, a ajouté sa question et sa réponse.
  const gA = { t: 'Réponse A en cours, plus longue', i: 102, nf: 1 }, a = { id: 5, ms: [...P, qA, gA] };
  fondre(a, { id: 5, ms: [...P, qA, { t: 'Réponse A', i: 102, nf: 1 }, qB, { t: 'Rép', i: 202, nf: 1 }] }, true);
  assert.deepEqual(a.ms.map(g => g.i || g.t), ['Un', 'Réponse un', 201, 202, 101, 102]); assert.equal(a.ms.at(-1), gA, 'la réponse qui s’écrit ici reste la dernière, et le même objet');
  // A a fini : B, qui écrit encore sa réponse, prend la version finie de celle de A.
  const fini = { t: 'Réponse A finie', i: 102 }, gB = { t: 'Réponse B en cours', i: 202, nf: 1 }, b = { id: 5, ms: [...P, qA, { t: 'Réponse A', i: 102, nf: 1 }, qB, gB] };
  fondre(b, { id: 5, ms: [...P, qA, fini] }, true);
  assert.deepEqual(b.ms.map(g => g.t), ['Un', 'Réponse un', 'A', 'Réponse A finie', 'B', 'Réponse B en cours']); assert.equal(b.ms.at(-1), gB);
  // Plus personne n'écrit : ce qui est fini l'emporte sur une copie en cours, et rien n'est perdu.
  const c = { id: 5, ms: [...P, qA, fini] };
  fondre(c, { id: 5, ms: [...P, qA, { t: 'Réponse A', i: 102, nf: 1 }, qB, { t: 'Réponse B finie', i: 202 }] });
  assert.deepEqual(c.ms.map(g => g.t), ['Un', 'Réponse un', 'A', 'Réponse A finie', 'B', 'Réponse B finie']);
  // Des messages d'avant, sans numéro : reconnus à leur contenu, jamais doublés, même répétés.
  const d = { id: 6, ms: [{ me: 1, t: 'Oui' }, { t: 'Bien' }, { me: 1, t: 'Oui' }, { t: 'Bien' }] };
  fondre(d, { id: 6, ms: [{ me: 1, t: 'Oui' }, { t: 'Bien' }, { me: 1, t: 'Oui' }, { t: 'Bien' }, { me: 1, t: 'Encore', i: 9 }] });
  assert.equal(d.ms.length, 5);
  assert.doesNotThrow(() => fondre({ id: 1, ms: [] }, null)); assert.doesNotThrow(() => fondre({ id: 1, ms: [] }, { ms: 'x' }));
});
