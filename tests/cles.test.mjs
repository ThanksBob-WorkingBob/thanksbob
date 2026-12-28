// Clés API des autres fournisseurs : liste, réponse, outils, tokens. Aucun envoi : les services sont joués ici.
import test from 'node:test';
import assert from 'node:assert/strict';
const coffre = {}; globalThis.localStorage = { getItem: k => coffre[k] ?? null, setItem: (k, v) => { coffre[k] = v; }, removeItem: k => { delete coffre[k]; } };
const pro = await import('../docs/js/pro.js'), auto = await import('../docs/js/auto.js');
const flux = l => new Response(new Blob([l.map(x => `data: ${JSON.stringify(x)}\n\n`).join('') + 'data: [DONE]\n\n']).stream(), { status: 200 });
const jouer = async (f, tours, outils = []) => {
  const vus = [], mes = []; pro.poser('moi', f, { cle: 'k', l: [{ id: f + '~test', n: 'Test', c: 1000 }] });
  globalThis.fetch = async (u, o) => { vus.push({ u: String(u), b: JSON.parse(o.body), h: o.headers }); return flux(tours.shift()); };
  const faits = [], t = await pro.repondre({ modele: pro.modeles('moi').find(x => x.pro === f), messages: [{ role: 'system', content: 'S' }, { role: 'user', content: 'Q' }], max: 100, outils, executer: async (n, a) => { faits.push([n, a]); return 'fait ' + a.p; }, signal: new AbortController().signal, texte() {}, mesure: (...x) => mes.push(x) });
  return { t, vus, mes, faits };
};
const outil = { nom: 'lire', dit: 'Lit', schema: { type: 'object', properties: { p: { type: 'string' } }, required: ['p'] } };

test('réponse simple : tokens relus, réflexion comptée', async () => {
  const r = await jouer('xai', [[{ choices: [{ delta: { content: 'Bon' } }] }, { choices: [{ delta: { content: 'jour' }, finish_reason: 'stop' }] }, { choices: [], usage: { prompt_tokens: 100, completion_tokens: 5, total_tokens: 135, prompt_tokens_details: { cached_tokens: 40 } } }]]);
  assert.equal(r.t, 'Bonjour'); assert.deepEqual(r.mes, [['xai~test', { i: 60, c: 40, w: 0, o: 35 }, undefined]]); assert.equal(r.vus[0].u, 'https://api.x.ai/v1/chat/completions'); assert.equal(r.vus[0].b.model, 'test'); assert.equal(r.vus[0].h.Authorization, 'Bearer k');
});
test('outils : deux appels, signature et réflexion rendues telles quelles', async () => {
  const signe = { google: { thought_signature: 'SIG' } };
  const r = await jouer('google', [[{ choices: [{ delta: { reasoning_content: 'hum', tool_calls: [{ index: 0, id: 'a', type: 'function', extra_content: signe, function: { name: 'lire', arguments: '{"p":' } }] } }] }, { choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: '"x"}' } }] } }] }, { choices: [{ delta: { tool_calls: [{ index: 0, id: 'b', type: 'function', function: { name: 'lire', arguments: '{"p":"y"}' } }] }, finish_reason: 'tool_calls' }] }], [{ choices: [{ delta: { content: '<think>non</think>Fini' }, finish_reason: 'stop' }] }]], [outil]);
  assert.equal(r.t, 'Fini'); assert.deepEqual(r.faits, [['lire', { p: 'x' }], ['lire', { p: 'y' }]]);
  const m = r.vus[1].b.messages; assert.deepEqual(m[2].tool_calls[0].extra_content, signe); assert.equal(m[2].tool_calls.length, 2); assert.equal(m[2].reasoning_content, 'hum'); assert.deepEqual(m.slice(3), [{ role: 'tool', tool_call_id: 'a', content: 'fait x' }, { role: 'tool', tool_call_id: 'b', content: 'fait y' }]);
  assert.equal(r.mes[0][2], 1, 'sans chiffres du service, les tokens sont dits estimés');
});
test('OpenRouter : son prix est gardé, et ses IA ne sont pas prises d’office', async () => {
  const r = await jouer('openrouter', [[{ choices: [{ delta: { content: 'ok' }, finish_reason: 'stop' }] }, { choices: [], usage: { prompt_tokens: 10, completion_tokens: 1, total_tokens: 11, cost: .002 } }]]);
  assert.equal(pro.cout('openrouter~test', r.mes[0][1]), .002);
  const l = [{ id: 'p-a', pro: 'openrouter', api: 'openrouter~x/a' }, { id: 'p-b', pro: 'anthropic', api: 'claude-haiku-5-5' }]; assert.equal(auto.choisir(0, l).id, 'p-b'); assert.equal(auto.choisir(0, l.slice(0, 1)).id, 'p-a');
});
test('réponse coupée ou interrompue : dite, et comptée', async () => {
  await assert.rejects(jouer('groq', [[{ choices: [{ delta: { content: 'a' }, finish_reason: 'length' }] }]]), /coupe/); await assert.rejects(jouer('mistral', [[{ choices: [{ delta: { content: 'a' } }] }]]), /fetch/);
});
test('listes : seules les IA qui discutent restent', async () => {
  const rend = j => { globalThis.fetch = async () => new Response(JSON.stringify(j)); };
  rend({ models: ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-embedding-2', 'gemini-nano-banana-3', 'gemma-4-31b'].map(n => ({ name: 'models/' + n, displayName: n, inputTokenLimit: 9, supportedGenerationMethods: ['generateContent'] })) });
  let l = await pro.verifier('google', 'k'); assert.deepEqual(l.map(x => x.id), ['google~gemini-4-hydrogen', 'google~gemini-3.8-flash']); assert.equal(pro.conseillee(l).id, 'google~gemini-4-hydrogen'); assert.ok(l.every(x => pro.prix(x.id)));
  const c = { completion_chat: true, function_calling: true }; rend({ data: [{ id: 'mistral-large-2512', aliases: ['mistral-large-latest'], capabilities: c }, { id: 'mistral-large-latest', aliases: ['mistral-large-2512'], capabilities: c }, { id: 'mistral-ocr', capabilities: {} }] });
  assert.deepEqual((await pro.verifier('mistral', 'k')).map(x => [x.id, x.n]), [['mistral~mistral-large-latest', 'Mistral Large']]);
  rend({ data: [{ id: 'z/m:free', name: 'Z: M (free)', supported_parameters: ['tools'], pricing: { prompt: '0', completion: '0' }, context_length: 5 }, { id: 'z/n', supported_parameters: [] }, { id: 'z/r', supported_parameters: ['tools'], pricing: { prompt: '-1', completion: '-1' } }] });
  l = await pro.verifier('openrouter', 'k'); assert.deepEqual(l.map(x => x.id), ['openrouter~z/m:free', 'openrouter~z/r']); assert.deepEqual(l[0].p, [0, 0, 0, 0]); assert.equal(l[1].p, undefined);
  pro.poser('moi', 'openrouter', { cle: 'k', l }); assert.ok(pro.modeles('moi').filter(x => x.pro === 'openrouter').every(x => !x.id.includes(':')));
});
test('clé refusée : message clair, clé jamais montrée', async () => { globalThis.fetch = async () => new Response('[{"error":{"message":"API key not valid"}}]', { status: 400 }); await assert.rejects(pro.verifier('google', 'SECRET'), e => e.status === 400 || e.status === 401 && !/SECRET/.test(e.message)); });
test('clé reconnue à sa forme, sans l’essayer ailleurs', () => {
  const x = n => 'a'.repeat(n);
  for (const [c, f] of [['sk-ant-api03-' + x(30), 'anthropic'], ['sk-or-v1-' + x(40), 'openrouter'], ['sk-proj-' + x(30), 'openai'], ['sk-' + x(32), 'deepseek'], ['gsk_' + x(40), 'groq'], ['xai-' + x(40), 'xai'], ['AIza' + x(35), 'google'], ['github_pat_' + x(40), 'github'], [x(32), 'mistral'], ['bonjour', ''], ['', '']]) { assert.equal(pro.deviner(c), f, c); if (pro.PRO[f]) assert.ok(pro.PRO[f].forme.test(c), c); }
});
