// Page Utilisation : les chiffres montrés sont ceux du journal.
import test from 'node:test';
import assert from 'node:assert/strict';
const garde = {}; globalThis.localStorage = { getItem: k => garde[k] ?? null, setItem(k, v) { garde[k] = String(v); }, removeItem(k) { delete garde[k]; } };
const pro = await import('../docs/js/pro.js'), { bilan, cases, courbe, echelle } = await import('../docs/js/conso.js');
const pres = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + ' ≠ ' + b);

test('le journal se note par jour et par heure, avec les mêmes totaux', () => {
  const p = {}; pro.noter(p, 'claude-opus-5-6', { i: 1000, c: 9000, w: 500, o: 200 }); pro.noter(p, 'gpt-6.2-sol', { i: 300, c: 0, w: 0, o: 50 }); pro.noter(p, 'gemma-local', { i: 10, c: 0, w: 0, o: 5 }, 0, 1);
  for (const v of ['1', '7', '30', '90']) {
    const b = bilan(p, v); assert.equal(b.tok, 10700 + 350 + 15); assert.equal(b.n, 3); assert.deepEqual(Object.keys(b.chez).sort(), ['anthropic', 'autre', 'openai']);
    pres(b.cout, pro.total(p, '').t[5]); pres(b.type.cout.reduce((a, x) => a + x, 0), b.cout); pres(b.c.reduce((a, x) => a + x.cout, 0), b.cout);
    pres(b.eco, (9000 * 3.8 - 500 * 1) / 1e6); assert.ok(b.ia['gemma-local'].estime);
  }
  const b = bilan(p, '30', 'openai'); assert.equal(b.tok, 350); assert.deepEqual(Object.keys(b.ia), ['gpt-6.2-sol']);
});
test('une IA au prix inconnu est signalée', () => { const p = {}; pro.noter(p, 'claude-inconnue-9', { i: 10, c: 0, w: 0, o: 1 }); const b = bilan(p, '7'); assert.ok(b.inconnu); assert.equal(b.ia['claude-inconnue-9'].connu, false); assert.equal(b.cout, 0); });
test('les jours se suivent sans trou', () => { for (const t of ['2026-03-30T00:30', '2026-10-26T23:30']) { const l = cases('90', new Date(t)).map(x => x[0]); assert.equal(new Set(l).size, 90); assert.equal(l.at(-1), t.slice(0, 10)); } assert.equal(new Set(cases('1').map(x => x[0])).size, 24); });
test('l’échelle est ronde et contient le sommet', () => { assert.deepEqual(echelle(0), [1, 1]); assert.deepEqual(echelle(10.6), [15, 3]); for (const m of [.0003, .06, 1, 3.4, 99, 26500, 1.2e7]) { const [h, n] = echelle(m); assert.ok(h >= m * .999 && h < m * 3 && n <= 4, m + ' : ' + h); } });
test('la courbe ne dépasse jamais les valeurs', () => { const y = courbe([1, 1, 0, 1, .4, .2, 1]).match(/-?[\d.]+ -?[\d.]+/g).map(x => +x.split(' ')[1]); assert.ok(y.every(v => v >= 0 && v <= 1), y.join()); });

test('prix inconnu : dit, jamais compté comme zéro', () => {
  const k = new Date().toLocaleDateString('sv'), b = bilan({ conso: { [k]: { 'groq~x': [1, 10, 0, 0, 5, 0, 0, 0], 'claude-opus-5-6': [1, 10, 0, 0, 5, .1, 1, 0] } } }, '7');
  assert.equal(b.chez.groq.connu, false); assert.equal(b.chez.anthropic.connu, true); assert.equal(b.inconnu, true);
});

test('un son part tel quel, à la façon de chaque fournisseur, et seulement chez ceux qui l’écoutent', async () => {
  const { entend, poser, repondre } = await import('../docs/js/pro.js'), avant = globalThis.fetch, vus = [];
  assert.deepEqual([entend({ pro: 'openai', api: 'gpt-6.3-astra' }), entend({ pro: 'openai', api: 'gpt-6-sol' }), entend({ pro: 'anthropic', api: 'claude-opus-5-6' }), entend({ pro: 'google', api: 'gemini-4-hydrogen' })], [true, false, false, true]);
  poser('son', 'openai', { cle: 'k', l: [] }); globalThis.fetch = async (u, o) => { vus.push([String(u), JSON.parse(o.body)]); return new Response('{"error":{"message":"non"}}', { status: 400 }); };
  try { await assert.rejects(repondre({ modele: { pro: 'openai', api: 'gpt-6.3-astra', qui: 'son' }, messages: [{ role: 'system', content: 's' }, { role: 'user', content: 'Écoute' }], audio: 'QUJD', max: 1000, signal: new AbortController().signal, texte() {}, mesure() {} }), { status: 400 }); } finally { globalThis.fetch = avant; poser('son', 'openai', ''); }
  assert.match(vus[0][0], /\/responses$/); assert.deepEqual(vus[0][1].input.at(-1).content, [{ type: 'input_text', text: 'Écoute' }, { type: 'input_audio', audio_url: 'data:audio/wav;base64,QUJD' }]);
});

test('chaque fournisseur relié a son nom, abonnement compris', async () => {
  const { chezQui } = await import('../docs/js/conso.js'), { CATALOGUE } = await import('../docs/js/modeles.js'), n = pro.nomJournal;
  const l = [[{ cli: 'claude', mo: 'claude-opus-5-6', chez: 'Anthropic', serveur: {} }, 'cli-claude', 'cli-claude~claude-opus-5-6'], [{ cli: 'codex', serveur: {} }, 'cli-codex', 'cli-codex'], [{ pro: 'anthropic', serveur: {} }, 'anthropic', 'claude-opus-5-6'], [{ serveur: {} }, 'srv', 'srv~x'], [{}, 'ici', 'ici~x'], [{ nuage: 1, chez: 'Mistral', serveur: {} }, 'bob', 'bob~x'], [{ chez: 'Mistral', serveur: {} }, 'mistral', 'mistral~x']];
  for (const [x, f, id] of l) { assert.equal(n(x, x.pro ? id : 'x'), id); assert.equal(chezQui(id), f); }
  assert.equal(chezQui(CATALOGUE[0].n), 'ici', 'une ancienne ligne'); assert.equal(chezQui('inconnue'), 'autre');
});
test('un compte relié se voit même sans avoir servi, clé, abonnement ou serveur', async () => {
  const doc = globalThis.document; globalThis.document = { addEventListener() {}, querySelector: () => null };
  try {
    const { consoVues } = await import('../docs/js/conso.js'); pro.poser('moi', 'groq', { cle: 'k', l: [{ id: 'groq~x', n: 'X' }] });
    const S = { cur: 'moi', people: [{ id: 'moi' }], chats: [], at: { clicodex: 1 }, srv: { l: ['a'] } }, v = consoVues({ S: () => S, wb: () => true, pic: () => '', X: () => ({}) }, { ligne: () => '', seg: () => '' });
    const lignes = () => [...v.page().matchAll(/<div class="uq">.*?<\/div>/gs)].map(x => x[0].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
    let l = lignes(); assert.equal(l.length, 3); assert.match(l.join('|'), /Groq.*pas utilisé.*ChatGPT, abonnement.*pas utilisé.*Votre serveur.*pas utilisé/); assert.doesNotMatch(l.join(), /NaN|undefined/);
    assert.match(v.outils(), /ChatGPT, abonnement/); S.at.sansusagecodex = 1; assert.match(lignes().join('|'), /ChatGPT, abonnement[^|]*pas compté ici/);
    S.cv = { m: 'limites' }; S.at.lims = { 'cli-codex': Date.now() + 36e5 }; assert.match(v.page(), /Abonnement ChatGPT.*Limite atteinte jusqu/s);
  } finally { globalThis.document = doc; }
});
