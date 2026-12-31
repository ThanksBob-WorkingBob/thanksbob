// Réponses reçues au fil de l'eau : un morceau abîmé est passé, une coupure ne fait pas perdre ce qui est déjà là.
import test from 'node:test';
import assert from 'node:assert/strict';
const coffre = {}; globalThis.localStorage = { getItem: k => coffre[k] ?? null, setItem: (k, v) => { coffre[k] = v; }, removeItem: k => { delete coffre[k]; } };
const { evenement, lireFlux } = await import('../docs/js/flux.js'), pro = await import('../docs/js/pro.js');
const d = e => 'data: ' + JSON.stringify(e) + '\n\n';
/** Un corps envoyé par morceaux ; `casse` : la connexion tombe après le dernier. */
const corps = (morceaux, casse) => { let i = 0; return new ReadableStream({ pull(c) { if (i < morceaux.length) c.enqueue(new TextEncoder().encode(morceaux[i++])); else if (casse) c.error(new TypeError('network error')); else c.close(); } }); };

test('un événement illisible rend null', () => {
  for (const l of ['data: null', 'data: 42', 'data: "x"', 'data: [1]', 'data: {"choices":[{"delta":{"content":"cass', 'data:', 'data: [DONE]']) assert.equal(evenement(l), null, l);
  assert.deepEqual(evenement('data: {"a":1}'), { a: 1 }); assert.deepEqual(evenement('data:{"a":1}'), { a: 1 });
});

test('le flux est lu ligne à ligne, même coupé au milieu d’une ligne ; les lignes abîmées sont passées', async () => {
  const vus = [], t = d({ n: 1 }) + ': ping\n\n' + 'data: {"n":2,"cass\n\n' + 'data: null\n\n' + d({ n: 3 }) + 'data: [DONE]\n\n';
  const r = await lireFlux(corps([t.slice(0, 7), t.slice(7, 40), t.slice(40)]), e => vus.push(e.n));
  assert.deepEqual(vus, [1, 3]); assert.deepEqual(r, { vus: 5, clos: true });
  assert.deepEqual(await lireFlux(corps(['<html><body>Portail</body></html>']), () => assert.fail()), { vus: 0, clos: false }, 'une page qui n’est pas une réponse d’IA');
  assert.deepEqual(await lireFlux(corps([d({ n: 1 }).trimEnd()]), e => vus.push(e.n)), { vus: 1, clos: false }, 'une dernière ligne sans retour est lue');
});

test('une coupure en route lève une erreur, après avoir donné ce qui était arrivé', async () => {
  const vus = [];
  await assert.rejects(lireFlux(corps([d({ n: 1 }), d({ n: 2 })], true), e => vus.push(e.n)), /network/);
  assert.deepEqual(vus, [1, 2]);
});

const demander = async (f, api, flux, casse) => {
  const avant = globalThis.fetch, recus = [], mes = []; pro.poser('flux', f, { cle: 'k', l: [] });
  globalThis.fetch = async () => new Response(corps(flux, casse), { status: 200 });
  try { return { t: await pro.repondre({ modele: { pro: f, api, qui: 'flux' }, messages: [{ role: 'system', content: 's' }, { role: 'user', content: 'Bonjour' }], max: 1000, signal: new AbortController().signal, texte: t => recus.push(t), mesure: (id, u) => mes.push(u) }), recus, mes }; }
  catch (e) { return { e, recus, mes }; } finally { globalThis.fetch = avant; pro.poser('flux', f, ''); }
};
const fini = t => d({ type: 'response.completed', response: { status: 'completed', model: 'gpt-6-luna', output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: t }] }], usage: { input_tokens: 5, output_tokens: 2 } } });

test('GPT : un événement abîmé est passé, la réponse arrive entière', async () => {
  const r = await demander('openai', 'gpt-6-luna', [d({ type: 'response.output_text.delta', delta: 'Avant. ' }), 'data: {"type":"response.output_text.delta","delta":"cass\n\n', 'data: null\n\n', d({ type: 'response.output_text.delta', delta: 7 }), d({ type: 'response.output_text.delta', delta: 'Après.' }), fini('Avant. Après.')]);
  assert.equal(r.e, undefined); assert.equal(r.t, 'Avant. Après.');
});
test('GPT : flux arrêté sans fin, ou coupé en route → le début a été donné, et l’erreur le dit', async () => {
  let r = await demander('openai', 'gpt-6-luna', [d({ type: 'response.output_text.delta', delta: 'Début utile' })]);
  assert.equal(r.e.coupee, true); assert.equal(r.recus.at(-1), 'Début utile'); assert.equal(r.mes.length, 1, 'les tokens du début sont comptés');
  assert.match(pro.panne(r.e, 'openai'), /La réponse de OpenAI s’est interrompue avant la fin\./);
  r = await demander('openai', 'gpt-6-luna', [d({ type: 'response.output_text.delta', delta: 'Début' })], true);
  assert.match(r.e.message, /network/); assert.equal(r.recus.at(-1), 'Début'); assert.match(pro.panne(r.e, 'openai'), /ne répond pas/);
  r = await demander('openai', 'gpt-6-luna', []);
  assert.equal(r.e.message, 'fetch'); assert.equal(r.e.coupee, false); assert.match(pro.panne(r.e, 'openai'), /ne répond pas/);
});
test('GPT : réponse trop longue → « coupe », avec le texte reçu', async () => {
  const r = await demander('openai', 'gpt-6-luna', [d({ type: 'response.output_text.delta', delta: 'Long début' }), d({ type: 'response.incomplete', response: { status: 'incomplete', output: [], usage: {} } })]);
  assert.equal(r.e.message, 'coupe'); assert.equal(r.e.deja, 'Long début'); assert.match(pro.panne(r.e, 'openai'), /trop longue/);
});

const chat = t => d({ choices: [{ delta: { content: t } }] });
test('DeepSeek et les autres : événements abîmés ou inattendus passés', async () => {
  const r = await demander('deepseek', 'deepseek~deepseek-v4-flash', [chat('Avant. '), 'data: {"choices":[{"delta":{"content":"cass\n\n', 'data: null\n\ndata: 42\n\n', d({ choices: [] }), d({ choices: [{ delta: { content: { x: 1 }, tool_calls: 'x', reasoning_details: 5 } }] }), chat('Après.'), d({ choices: [{ delta: {}, finish_reason: 'stop' }] }), 'data: [DONE]\n\n']);
  assert.equal(r.e, undefined); assert.equal(r.t, 'Avant. Après.');
});
test('DeepSeek et les autres : sans raison de fin, la réponse est dite interrompue, et son début a été donné', async () => {
  let r = await demander('deepseek', 'deepseek~deepseek-v4-flash', [chat('Début utile, puis plus rien.')]);
  assert.equal(r.e.coupee, true); assert.equal(r.recus.at(-1), 'Début utile, puis plus rien.'); assert.match(pro.panne(r.e, 'deepseek'), /La réponse de DeepSeek s’est interrompue avant la fin\./);
  r = await demander('deepseek', 'deepseek~deepseek-v4-flash', [chat('Avant. '), d({ error: { message: 'Server overloaded', code: 'overloaded' } })]);
  assert.equal(r.recus.at(-1), 'Avant. '); assert.match(pro.panne(r.e, 'deepseek'), /DeepSeek est surchargé/);
});
test('une surcharge dite au milieu d’une réponse n’est pas une panne de connexion', () => {
  assert.match(pro.panne(Object.assign(new Error('Overloaded'), { error: { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } } }), 'anthropic'), /Anthropic est surchargé/);
  assert.match(pro.panne(new TypeError('Failed to fetch'), 'anthropic'), /Anthropic ne répond pas\. Vérifiez votre connexion\./);
});
