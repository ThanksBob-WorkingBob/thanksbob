// node essais/synchro.mjs : vérifie la synchronisation avec deux appareils et une fausse base.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const M = await import('data:text/javascript;base64,' + readFileSync(new URL('../docs/js/synchro.js', import.meta.url)).toString('base64'));
const code = M.nouveauCode(), copie = x => JSON.parse(JSON.stringify(x));
let ligne = null, ecrits = 0, avantEcrire = null;
const distant = { lire: async () => ligne && copie(ligne), ecrire: async (donnees, v) => { await avantEcrire?.(); if ((ligne?.version) !== v) return false; ligne = { version: (v || 0) + 1, donnees }; ecrits++; return true; } };
const appareil = () => { let S = { nid: 10, cur: 1, mem: [], chats: [], people: [{ id: 1, n: 'Moi', r: 'parent', sy: { code } }, { id: 2, n: 'Léo', r: 'enfant' }] }; const o = { get S() { return S; }, set S(x) { S = x; }, sync: (libre = () => true) => M.echanger({ S: () => S, p: () => S.people[0], id: 'u1', distant, libre, garder: () => true }),
  dire: (t, ...ms) => { const c = { id: S.nid++, who: 1, a: 'ask', t, ts: S.nid, ms: ms.map((m, i) => i % 2 ? { t: m, m: 'Qwen' } : { me: 1, t: m }) }; S.chats.push(c); return c; }, retenir: (t, p) => S.mem.push({ id: S.nid++, who: 1, p, t }), titres: () => S.chats.filter(c => c.who === 1).map(c => c.t).sort().join(), notes: () => S.mem.map(m => m.t).sort().join() }; return o; };
const T = {
  async 'code et chiffrement'() {
    assert.match(code, /^([2-9A-HJ-NP-Z]{5}-){3}[2-9A-HJ-NP-Z]{5}$/); assert.equal(M.lireCode(code.toLowerCase().replace(/-/g, ' ')), code); assert.equal(M.lireCode('abc'), '');
    const c = await M.chiffrer({ t: 'train de 7 h 42 é🙂' }, code, 'u1'); assert.ok(!atob(c).includes('train')); assert.deepEqual(await M.dechiffrer(c, code, 'u1'), { t: 'train de 7 h 42 é🙂' });
    await assert.rejects(M.dechiffrer(c, M.nouveauCode(), 'u1'), /code/); await assert.rejects(M.dechiffrer(c, code, 'u2'), /code/);
  },
  async 'le téléphone passe à l’ordinateur, et retour'() {
    const a = appareil(), b = appareil(); a.dire('Train', 'Bonjour', 'Salut'); a.retenir('Je prends le train'); b.dire('PC', 'Coucou', 'Oui'); a.S.people[0].ton = 'doux'; a.S.chats.push({ id: 99, who: 2, a: 'ask', t: 'Léo', ms: [{ me: 1, t: 'x' }] });
    await a.sync(); assert.equal(await b.sync(), true); await a.sync();
    for (const x of [a, b]) { assert.equal(x.titres(), 'PC,Train'); assert.equal(x.notes(), 'Je prends le train'); assert.equal(x.S.people[0].ton, 'doux'); assert.equal(new Set(x.S.chats.map(c => c.id)).size, x.S.chats.length); }
    assert.ok(!b.S.chats.some(c => c.t === 'Léo')); const n = ecrits; assert.equal(await a.sync(), false); assert.equal(await b.sync(), false); assert.equal(ecrits, n, 'rien à écrire');
  },
  async 'suite d’une discussion, effacement, correction'() {
    const a = appareil(), b = appareil(); a.dire('X', '1', '2'); a.dire('Y', '1', '2'); a.retenir('rouge'); await a.sync(); await b.sync();
    b.S.chats.find(c => c.t === 'X').ms.push({ me: 1, t: '3' }); b.S.chats = b.S.chats.filter(c => c.t !== 'Y'); b.S.mem[0].t = 'bleu'; const id = a.S.chats[0].id; await b.sync(); await a.sync();
    assert.equal(a.titres(), 'X'); assert.equal(a.S.chats[0].ms.length, 3); assert.equal(a.S.chats[0].id, id); assert.equal(a.notes(), 'bleu');
  },
  async 'effacé ici, continué là : gardé'() {
    const a = appareil(), b = appareil(); a.dire('X', '1', '2'); await a.sync(); await b.sync(); a.S.chats = []; b.S.chats[0].ms.push({ me: 1, t: '3' }); await b.sync(); await a.sync(); assert.equal(a.titres(), 'X');
  },
  async 'continué des deux côtés : les deux gardées'() {
    const a = appareil(), b = appareil(); a.dire('X', '1', '2'); await a.sync(); await b.sync(); a.S.chats[0].ms.push({ me: 1, t: 'a' }); b.S.chats[0].ms.push({ me: 1, t: 'b' }); await a.sync(); await b.sync(); await a.sync();
    for (const x of [a, b]) assert.equal(x.S.chats.map(c => c.ms.at(-1).t).sort().join(), 'a,b'); assert.equal(new Set(b.S.chats.map(c => c.id)).size, 2);
  },
  async 'mêmes données des deux côtés : pas de doublon'() {
    const a = appareil(), b = appareil(); a.retenir('rouge'); b.retenir('rouge'); await a.sync(); await b.sync(); await a.sync(); assert.equal(a.notes(), 'rouge'); assert.equal(b.notes(), 'rouge');
  },
  async 'souvenir d’un projet'() {
    const a = appareil(), b = appareil(); b.dire('décale', 'z'); const c = a.dire('Jeu', '1', '2'); c.a = 'code'; a.retenir('gros boutons', c.id); await a.sync(); await b.sync(); assert.equal(b.S.mem[0].p, b.S.chats.find(x => x.t === 'Jeu').id);
    const n = ecrits; await b.sync(); await a.sync(); await a.sync(); await b.sync(); assert.ok(ecrits - n <= 1);
  },
  async 'copie en ligne supprimée : rien n’est perdu'() { const a = appareil(); a.dire('X', '1'); a.retenir('r'); await a.sync(); ligne = null; await a.sync(); assert.equal(a.titres(), 'X'); assert.equal(a.notes(), 'r'); assert.ok(ligne); },
  async 'deux envois en même temps'() {
    const a = appareil(), b = appareil(); a.dire('A', '1'); b.dire('B', '1'); let une = 1; avantEcrire = async () => { if (une) { une = 0; await b.sync(); } }; await a.sync(); avantEcrire = null; await b.sync(); assert.equal(a.titres(), 'A,B'); assert.equal(b.titres(), 'A,B');
  },
  async 'onglet ancien : n’efface pas le nouveau'() { const a = appareil(); a.dire('X', '1'); await a.sync(); const vieux = copie(a.S); a.dire('Y', '1'); await a.sync(); a.S = vieux; await a.sync(); assert.equal(a.titres(), 'X,Y'); },
  async 'rien ne bouge pendant une réponse'() { const a = appareil(), b = appareil(); a.dire('X', '1'); await a.sync(); assert.equal(await b.sync(() => false), null); assert.equal(b.S.chats.length, 0); },
  async 'photo d’un message gardée ici'() { const a = appareil(); const c = a.dire('X', '1'); c.ms[0].im = 'i5'; await a.sync(); await a.sync(); assert.equal(a.S.chats[0].ms[0].im, 'i5'); assert.ok(!JSON.stringify(await M.dechiffrer(ligne.donnees, code, 'u1')).includes('i5')); },
  async 'classeurs : nom, instructions, souvenirs, dépôts en ligne et discussions voyagent'() {
    const a = appareil(), b = appareil(); a.S.cls = [{ id: 1, u: 'k1', who: 1, n: 'Boulangerie', i: 'globe', k: 'vert', gh: [{ d: 'local', local: 'd1' }, { d: 'moi/web', b: 'main' }], c: ['En euros'], ia: 'x', acces: 'direct', wt: 1, f: [{ id: 5, n: 'a.pdf', t: 3 }] }]; a.S.mem.push({ id: 7, who: 1, cl: 'k1', t: 'Ouvert le lundi' }); a.dire('Page', '1').cl = 'k1';
    await a.sync(); await b.sync(); const k = b.S.cls[0]; assert.deepEqual([k.n, k.c, k.gh, k.ia, k.acces, k.f], ['Boulangerie', ['En euros'], [{ d: 'moi/web', b: 'main' }], undefined, undefined, undefined]); assert.equal(b.S.chats[0].cl, 'k1'); assert.equal(b.S.mem.find(m => m.cl === 'k1').t, 'Ouvert le lundi');
    const n = ecrits; await a.sync(); await b.sync(); assert.equal(ecrits, n, 'rien à écrire'); assert.equal(a.S.cls[0].gh.length, 2); assert.equal(a.S.cls[0].wt, 1);
    a.S.cls[0].c.push('De A'); b.S.cls[0].c.push('De B'); await a.sync(); await b.sync(); await a.sync(); for (const x of [a, b]) assert.deepEqual([...x.S.cls[0].c].sort(), ['De A', 'De B', 'En euros']);
    b.S.cls = []; b.S.mem = []; delete b.S.chats[0].cl; await b.sync(); await a.sync(); assert.equal(a.S.cls.length, 0); assert.equal(a.titres(), 'Page', 'la discussion reste'); assert.equal(a.S.mem.length, 0);
  },
  async 'classeur refusé sur un appareil : il reste sur l’autre'() {
    const a = appareil(), b = appareil(); a.S.cls = [{ id: 1, u: 'k1', who: 1, n: 'Privé', gh: [], c: [] }]; a.dire('P', '1').cl = 'k1'; await a.sync(); await b.sync(); assert.equal(b.S.cls.length, 1);
    b.S.clnon = [{ u: 'k1', n: 'Privé', who: 1 }]; b.S.cls = []; b.S.chats = []; b.dire('B', '1'); await b.sync(); await a.sync(); assert.equal(a.titres(), 'B,P'); assert.equal(a.S.cls.length, 1); await b.sync(); assert.equal(b.titres(), 'B'); assert.equal(b.S.cls.length, 0);
    delete b.S.clnon; await b.sync(); assert.equal(b.titres(), 'B,P'); assert.equal(b.S.cls[0].n, 'Privé');
  },
  async 'version d’avant : elle ignore les classeurs, ceux d’ici restent'() {
    const a = appareil(); a.S.cls = [{ id: 1, u: 'k1', who: 1, n: 'K', gh: [], c: [] }]; await a.sync(); const { cls, ...d } = await M.dechiffrer(ligne.donnees, code, 'u1'); assert.equal(cls.length, 1); ligne = { version: ligne.version + 1, donnees: await M.chiffrer(d, code, 'u1') }; await a.sync(); assert.equal(a.S.cls.length, 1); assert.equal((await M.dechiffrer(ligne.donnees, code, 'u1')).cls.length, 1);
  },
};
let ko = 0; for (const [n, f] of Object.entries(T)) { ligne = null; ecrits = 0; try { await f(); console.log('ok ', n); } catch (e) { ko++; console.log('KO ', n, '\n   ', e.stack.split('\n').slice(0, 6).join('\n    ')); } }
console.log(ko ? ko + ' échec' : 'tout passe'); process.exit(ko ? 1 : 0);
