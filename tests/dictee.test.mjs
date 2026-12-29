// Dictée : le lecteur de Parakeet et les services en ligne, sans navigateur ni réseau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { couper, decoder, ecrire, vocabulaire } from '../docs/js/tdt.js';
import { ENLIGNE, transcrireEnLigne, wav } from '../docs/js/dictee.js';
import { demandes, lue, trier } from '../docs/js/tri.js';

test('un long son est coupé dans un silence, sans rien perdre', () => {
  const son = new Float32Array(50 * 16000).map((_, i) => Math.sin(i / 10) * .5); son.fill(0, 21 * 16000, 21.4 * 16000);
  const l = couper(son); assert.equal(l.reduce((n, x) => n + x.length, 0), son.length);
  assert.ok(l[0].length >= 21 * 16000 && l[0].length <= 21.4 * 16000, 'coupé dans le silence'); assert.ok(l.every(x => x.length <= 24 * 16000));
  assert.equal(couper(new Float32Array(100)).length, 1); assert.equal(couper(new Float32Array(0)).length, 0);
});
test('Parakeet : les morceaux, les silences et les avances', async () => {
  const voc = vocabulaire('▁bon 0\njour 1\n▁Bob 2\n<|fr|> 3\n<blk> 4\n'), vus = [];
  // pas → [mot, avance] ; le vide (4) avance d'un pas quand le modèle ne dit rien.
  const jeu = { 0: [[3, 0], [0, 1]], 1: [[1, 2]], 3: [[4, 0]], 4: [[2, 0], [4, 1]] }, n = {};
  const r = await decoder(5, 4, async (t, mot, etat) => { vus.push([t, mot, etat]); const [m, a] = jeu[t][n[t] = (n[t] ?? -1) + 1], s = new Float32Array(10); s[m] = 1; s[5 + a] = 1; return { sortie: s, etat: m }; });
  assert.deepEqual(r, [3, 0, 1, 2]); assert.equal(ecrire(r, voc), 'bonjour Bob');
  assert.deepEqual(vus[0], [0, 4, null], 'le premier mot part du vide'); assert.deepEqual(vus.at(-1), [4, 2, 2], 'un silence ne change pas l’état');
  // Un modèle qui n'avance jamais ne bloque pas la dictée.
  assert.equal((await decoder(3, 4, async () => ({ sortie: Float32Array.of(1, 0, 0, 0, 0, 1, 0), etat: 0 }))).length, 30);
});
test('WAV : 16 kHz, un canal, sans dépasser', async () => {
  const v = new DataView(await wav(Float32Array.of(0, 1, -1, 3)).arrayBuffer());
  assert.equal(v.byteLength, 52); assert.equal(v.getUint32(24, true), 16000); assert.deepEqual([44, 46, 48, 50].map(i => v.getInt16(i, true)), [0, 32767, -32768, 32767]);
});
test('services en ligne : la bonne adresse, la bonne clé, le modèle suivant si le premier a disparu', async () => {
  const son = new Float32Array(1600), va = (l, ...rep) => async (u, o) => { l.push([u, o]); const [s, t] = rep.length > 1 ? rep.shift() : rep[0]; return new Response(t, { status: s }); };
  for (const k of Object.keys(ENLIGNE)) {
    const l = []; assert.equal(await transcrireEnLigne(k, 'cle', son, 'french', va(l, [200, '{"text":" Bonjour "}'])), 'Bonjour');
    const [u, o] = l[0]; assert.equal(new URL(u).protocol, 'https:');
    assert.equal(k === 'elevenlabs' ? o.headers['xi-api-key'] : o.headers.Authorization, k === 'elevenlabs' ? 'cle' : 'Bearer cle');
    if (typeof o.body === 'string') assert.equal(JSON.parse(o.body).language, 'fr'); else { assert.equal([...o.body.keys()].at(-1), 'file', 'le fichier en dernier'); assert.ok([...o.body.values()].includes('fr')); }
  }
  const l = []; assert.equal(await transcrireEnLigne('elevenlabs', 'c', son, '', va(l, [400, 'invalid model'], [200, '{"text":"oui"}'])), 'oui'); assert.deepEqual(l.map(x => x[1].body.get('model_id')), ['scribe_v3', 'scribe_v2']);
  const e = []; await assert.rejects(transcrireEnLigne('openai', 'c', son, '', va(e, [401, '{}'])), x => /refusé votre clé/.test(x.dit)); assert.equal(e.length, 1, 'une clé refusée ne se réessaie pas');
  await assert.rejects(transcrireEnLigne('openai', 'c', son, '', async () => { throw new TypeError('x'); }), x => /ne répond pas/.test(x.dit));
});
test('pull requests et tickets : recherche, filtres et tris', () => {
  const x = (n, t, plus) => lue({ number: n, title: t, repository_url: 'https://api.github.com/repos/lea/site', html_url: 'u', user: { login: 'lea' }, labels: [{ name: 'bug' }], comments: n, updated_at: `2026-12-0${n}T00:00:00Z`, created_at: `2026-11-0${9 - n}T00:00:00Z`, ...plus });
  const l = [x(1, 'Été'), { ...x(2, 'Hiver'), conflit: true, plus: 5, moins: 1 }, { ...x(3, 'Printemps', { draft: true }), plus: 90, moins: 9 }], n = o => trier(l, o, 'lea').map(y => y.n);
  assert.deepEqual(n({}), [3, 2, 1]); assert.deepEqual(n({ tri: 'neuf' }), [1, 2, 3]); assert.deepEqual(n({ tri: 'gros' }), [3, 2, 1]);
  assert.deepEqual(n({ q: 'ete' }), [1], 'sans les accents'); assert.deepEqual(n({ q: 'label:bug auteur:LEA #2' }), [2]); assert.deepEqual(n({ genre: 'conflit' }), [2]); assert.deepEqual(n({ genre: 'brouillon' }), [3]); assert.deepEqual(n({ projet: 'lea/autre' }), []);
  assert.deepEqual(demandes([{ d: 'lea/a' }, { d: 'lea/b' }, { d: 'paul/c' }], 'is:pr'), ['is:pr user:lea', 'is:pr user:paul']);
});
