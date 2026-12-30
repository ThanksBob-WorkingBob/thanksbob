// L'utilisation totale des IA et des abonnements, même hors de Working Bob, et ce que l'IA a en tête.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { compte, contexteCodex, cumuler, jourDe, lecteurCodex, ligneClaude, limitesClaude, limitesCodex, ranger, usage } = await import('../bureau/usage.js');
const { lireClaude, lireCodex } = await import('../bureau/cli.js'), dehors = await import('../docs/js/dehors.js'), { bilan, chezQui } = await import('../docs/js/conso.js');
const J = JSON.stringify, ici = new Date().toISOString(), jour = jourDe(Date.now());
const claude = (id, o, u, plus = {}) => J({ type: 'assistant', timestamp: ici, requestId: 'r' + id, message: { id: 'm' + id, model: 'claude-opus-5-6', content: [{ type: 'text', text: 'SECRET' }], usage: { input_tokens: 10, cache_read_input_tokens: 1000, cache_creation_input_tokens: 5, output_tokens: o, ...u } }, ...plus });
const codex = (tot, i, c, o) => J({ type: 'event_msg', timestamp: ici, payload: { type: 'token_count', info: { total_token_usage: { total_tokens: tot }, last_token_usage: { input_tokens: i, cached_input_tokens: c, output_tokens: o }, model_context_window: 400000 } } });

test('contexte : la dernière étape compte, pas la somme de toutes (917 % affichés)', () => {
  const pas = (n, x = {}) => J({ type: 'stream_event', event: { type: 'message_start', message: { model: 'claude-opus-5-6', usage: { input_tokens: 2, cache_read_input_tokens: n } } }, ...x });
  assert.deepEqual(lireClaude(pas(29990)), { neuf: 1, u: { i: 2, c: 29990, w: 0, o: 0 }, m: 'claude-opus-5-6' });
  assert.equal(lireClaude(pas(5, { parent_tool_use_id: 't' })).sous, 1, 'un agent à côté a sa propre mémoire');
  const fin = l => lireClaude(J({ type: 'result', result: 'x', usage: { input_tokens: 300000 }, modelUsage: l }), 'claude-opus-5-6').fen;
  assert.equal(fin({ 'claude-haiku-5-5': { contextWindow: 200000, outputTokens: 900 }, 'claude-opus-5-6[1m]': { contextWindow: 1000000, outputTokens: 5 } }), 1000000, 'la limite de l’IA de la discussion');
  assert.equal(fin({}), undefined, 'pas de limite connue : rien');
});
test('Codex : les tokens relus ne comptent pas deux fois', () => assert.deepEqual(lireCodex(J({ type: 'turn.completed', usage: { input_tokens: 1000, cached_input_tokens: 900, output_tokens: 5 } })).u, { i: 100, c: 900, w: 0, o: 5 }));
test('limites : lues telles que l’éditeur les donne', () => {
  assert.equal(limitesClaude({ rate_limits_available: false, rate_limits: null }), null);
  assert.deepEqual(limitesClaude({ subscription_type: 'max', rate_limits: { five_hour: { utilization: 13, resets_at: '2026-12-30T20:00:00Z' }, seven_day: { utilization: 66, resets_at: null }, model_scoped: [{ display_name: 'Fable', utilization: 71, resets_at: null }] } }), { plan: 'max', l: [{ k: '5h', n: '', pc: 13, fin: Date.UTC(2026, 11, 30, 20) }, { k: '7j', n: '', pc: 66, fin: 0 }, { k: '7j', n: 'Fable', pc: 71, fin: 0 }] });
  assert.deepEqual(limitesCodex({ rateLimits: { limitId: 'codex', planType: 'plus', primary: { usedPercent: 42, windowDurationMins: 10080, resetsAt: 1798704000 }, secondary: null } }), { plan: 'plus', l: [{ k: '7j', n: '', pc: 42, fin: 1798704000000 }] });
});
test('journaux : une réponse écrite sur plusieurs lignes compte une fois', () => {
  const l = [claude(1, 3), claude(1, 50), claude(2, 7), claude(3, 9, {}, { type: 'user' })].map(ligneClaude).filter(Boolean), r = ranger(l);
  assert.deepEqual(r.j, { [jour]: { 'claude-opus-5-6': [2, 20, 2000, 10, 57] } }); assert.equal(Object.keys(r.h).length, 1);
  const lit = lecteurCodex(), c = [J({ type: 'turn_context', payload: { model: 'gpt-6-sol' } }), codex(110, 100, 60, 10), codex(110, 100, 60, 10), codex(330, 200, 150, 20)].map(lit).filter(Boolean);
  assert.deepEqual(ranger(c).j, { [jour]: { 'gpt-6-sol': [2, 90, 210, 0, 30] } });
});
test('un jour déjà compté ne diminue pas quand l’outil efface ses journaux', () => { const a = { [jour]: { x: [1, 100, 0, 0, 0] }, '2020-01-01': { x: [1, 1, 0, 0, 0] } }; assert.deepEqual(cumuler(a, {}), { [jour]: a[jour] }); assert.deepEqual(cumuler(a, { [jour]: { x: [2, 300, 0, 0, 0] } })[jour].x[1], 300); });

test('total : ce que Bob a déjà noté n’est pas compté deux fois', () => {
  const v = dehors.etat(), p = { conso: { [jour]: { 'cli-claude': [1, 10, 90, 0, 0, 0, 1, 0], 'gpt-6-sol': [1, 5, 0, 0, 5, .1, 1, 0] } }, heures: {} };
  v.cli = { claude: { j: { [jour]: { 'claude-opus-5-6': [4, 100, 900, 0, 0] } }, h: {} } };
  let b = bilan(dehors.total(p, chezQui), '7'); assert.equal(b.chez['cli-claude'].tok, 1000); assert.equal(b.tok, 1010); assert.equal(b.chez['cli-claude'].cout, 0);
  assert.equal(p.conso[jour]['cli-claude'][1], 10, 'le journal de Bob ne change pas');
  v.cli.claude.j[jour]['claude-opus-5-6'] = [1, 3, 0, 0, 0]; assert.equal(bilan(dehors.total(p, chezQui), '7').chez['cli-claude'].tok, 100, 'le plus complet des deux');
  assert.equal(bilan(dehors.total(p, chezQui, f => f === 'cli-claude'), '7').chez['cli-claude'].tok, 100); v.cli = null;
  v.comptes.openai = { j: { [jour]: { 'gpt-6-sol': [9, 500, 0, 0, 500], 'o9-mini': [1, 1, 0, 0, 1] } }, h: {}, mois: 3 };
  b = bilan(dehors.total(p, chezQui), '7'); assert.equal(b.chez.openai.tok, 1002); assert.ok(!b.chez.autre); delete v.comptes.openai;
});
test('compte entier : pages suivies, cents changés en dollars, clé refusée dite', async () => {
  const vus = [], s = createServer((q, r) => {
    vus.push([q.url, q.headers['x-api-key'] || q.headers.authorization]); const u = new URL(q.url, 'http://x'), t = u.searchParams;
    if (/mauvaise/.test(q.headers['x-api-key'] || '')) { r.writeHead(401); return r.end('{}'); }
    const un = u.pathname.includes('cost') ? { starting_at: ici, start_time: Date.now() / 1000, results: [{ amount: u.pathname.includes('cost_report') ? '250.5' : { value: 7.25 } }] }
      : { starting_at: ici.slice(0, 10) + 'T00:00:00Z', start_time: Date.UTC(...ici.slice(0, 10).split('-').map((x, i) => x - (i === 1))) / 1000, results: [{ model: 'claude-opus-5-6', uncached_input_tokens: 5, cache_read_input_tokens: 6, cache_creation: { ephemeral_1h_input_tokens: 1, ephemeral_5m_input_tokens: 2 }, input_tokens: 11, input_cached_tokens: 6, output_tokens: 4, num_model_requests: 3 }] };
    const suite = !t.get('page') && t.get('bucket_width') === '1d' && !u.pathname.includes('cost'); r.end(J({ data: [un], has_more: suite, next_page: suite ? 'p2' : null }));
  }); await new Promise(ok => s.listen(0, '127.0.0.1', ok)); const base = 'http://127.0.0.1:' + s.address().port, u = ici.slice(0, 10);
  try {
    const a = await compte('anthropic', 'k', { base }), o = await compte('openai', 'k', { base });
    assert.deepEqual(a.j[u], { 'claude-opus-5-6': [0, 10, 12, 6, 8] }); assert.equal(a.mois, 2.505); assert.deepEqual(o.j[u], { 'claude-opus-5-6': [6, 10, 12, 0, 8] }); assert.equal(o.mois, 7.25);
    assert.ok(vus.some(x => /page=p2/.test(x[0])) && vus.some(x => x[1] === 'Bearer k'));
    await assert.rejects(compte('anthropic', 'mauvaise', { base }), /comptecle/);
    // La clé est gardée chiffrée, jamais rendue ; les journaux ne se lisent pas sans accord, et aucun message n'est gardé.
    const D = mkdtempSync(join(tmpdir(), 'usage-')); mkdirSync(join(D, 'projects/p/s/subagents'), { recursive: true }); writeFileSync(join(D, 'projects/p/a.jsonl'), claude(1, 3) + '\n'); writeFileSync(join(D, 'projects/p/s/subagents/b.jsonl'), claude(2, 3) + '\npas du JSON "usage"\n');
    let oui = false; const x = usage({ ou: () => D, essai: base, coffre: { sur: () => true, chiffrer: t => Buffer.from(t).toString('base64'), lire: t => Buffer.from(t, 'base64').toString() }, permis: () => oui, accord: async () => oui = true, dossierDe: () => D });
    assert.equal(await x.F.usagejournaux({ claude: '' }), null); assert.deepEqual((await x.F.usagejournaux({ claude: '' }, true)).claude.j[jour]['claude-opus-5-6'], [2, 20, 2000, 10, 6]); assert.ok(!readFileSync(join(D, 'utilisation.json'), 'utf8').includes('SECRET'));
    const cle = 'sk-ant-admin01-' + 'a'.repeat(30); await assert.rejects(x.F.usagecle('anthropic', 'sk-ant-api03-' + 'a'.repeat(30)), /compteforme/); await x.F.usagecle('anthropic', cle);
    assert.ok(!readFileSync(join(D, 'comptes.json'), 'utf8').includes(cle)); assert.deepEqual(await x.F.usagecomptes(), ['anthropic']); assert.equal((await x.F.usagecompte('anthropic')).mois, 2.505); await x.F.usagecle('anthropic', ''); assert.deepEqual(await x.F.usagecomptes(), []);
    mkdirSync(join(D, 'sessions/2026/12/30'), { recursive: true }); writeFileSync(join(D, 'sessions/2026/12/30/rollout-x-abcdef12-3456.jsonl'), codex(9e5, 7e4, 1, 100) + '\n' + J({ type: 'event_msg', payload: { type: 'token_count', info: null } }) + '\n');
    assert.deepEqual(await contexteCodex(D, 'abcdef12-3456'), { n: 70100, max: 400000 }); assert.equal(await contexteCodex(D, '../../x'), null);
  } finally { s.close(); }
});
