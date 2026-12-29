// Claude Code et Codex de la personne : la ligne de commande et la lecture de leurs réponses.
import test from 'node:test';
import assert from 'node:assert/strict';
import { args, connecte, lieux, lireClaude, lireCodex, modelesCodex, mots, pageDe } from '../bureau/cli.js';

test('commande de lancement : coupée en mots, guillemets compris', () => {
  assert.deepEqual(mots('claude'), ['claude']);
  assert.deepEqual(mots('  "C:\\Mes outils\\claude.exe"  --debug '), ['C:\\Mes outils\\claude.exe', '--debug']);
  assert.deepEqual(mots("npx -y 'un outil'"), ['npx', '-y', 'un outil']);
  assert.deepEqual(mots(''), []);
});

test('le message ne passe jamais par la ligne de commande', () => {
  const a = args('claude', { session: 'abc-123', modele: 'sonnet', ecrit: true });
  assert.deepEqual(a.slice(0, 2), ['-p', '--output-format']);
  assert.ok(a.includes('acceptEdits') && a.join(' ').includes('--resume abc-123') && a.join(' ').includes('--model sonnet'));
  assert.ok(args('claude').includes('default'), 'sans projet : rien ne s’écrit');
  assert.deepEqual(args('codex', { session: 't1', ecrit: true }), ['exec', '--sandbox', 'workspace-write', 'resume', 't1', '--json', '--skip-git-repo-check', '-']);
  assert.throws(() => args('claude', { session: 'x; rm -rf /' }));
  assert.throws(() => args('claude', { modele: '$(id)' }));
  assert.throws(() => args('autre'));
});

test('réflexion, Ultracode et autres projets', () => {
  const a = args('claude', { modele: 'claude-opus-5-6', effort: 'xhigh', reglages: '/d/ultracode.json', plus: ['/p/un', '/p/deux'], session: 's1' }).join(' ');
  assert.ok(a.includes('--model claude-opus-5-6 --effort xhigh --settings /d/ultracode.json --allowedTools Workflow --add-dir /p/un /p/deux --resume s1'), a);
  assert.deepEqual(args('codex', { effort: 'high', plus: ['/p/un'], session: 't1' }), ['exec', '--add-dir', '/p/un', 'resume', 't1', '--json', '--skip-git-repo-check', '-c', 'model_reasoning_effort=high', '-']);
  assert.throws(() => args('claude', { effort: 'max --x' }));
});

test('Codex : les IA de l’abonnement viennent de sa liste', () => {
  assert.deepEqual(modelesCodex(JSON.stringify({ models: [{ slug: 'gpt-9', display_name: 'GPT-9', supported_reasoning_levels: [{ effort: 'low' }, { effort: 'high' }] }, { slug: 'cache', visibility: 'hide' }, { slug: '$(id)' }] })), [{ id: 'gpt-9', n: 'GPT-9', eff: ['low', 'high'] }]);
  assert.deepEqual(modelesCodex('abîmé'), []);
});

test('Claude Code : texte, étapes, fin', () => {
  assert.deepEqual(lireClaude('{"type":"system","subtype":"init","session_id":"s1"}'), { s: 's1' });
  assert.deepEqual(lireClaude('{"type":"stream_event","event":{"type":"content_block_delta","delta":{"type":"text_delta","text":"Bon"}}}'), { t: 'Bon' });
  assert.deepEqual(lireClaude('{"type":"assistant","message":{"content":[{"type":"tool_use","name":"Edit","input":{"file_path":"a.js"}}]}}'), { o: ['Edit a.js'] });
  const f = lireClaude('{"type":"result","subtype":"success","is_error":false,"result":"Fini","session_id":"s1","usage":{"input_tokens":3,"cache_read_input_tokens":2,"output_tokens":4}}');
  assert.equal(f.fin, 1); assert.equal(f.r, 'Fini'); assert.deepEqual(f.u, { i: 3, c: 2, w: 0, o: 4 });
  assert.equal(lireClaude('{"type":"result","is_error":true,"result":"Invalid API key · Please run /login"}').e, 'Invalid API key · Please run /login');
  assert.equal(lireClaude('pas du JSON'), null);
});

test('Codex : texte, étapes, fin', () => {
  assert.deepEqual(lireCodex('{"type":"thread.started","thread_id":"t1"}'), { s: 't1' });
  assert.equal(lireCodex('{"type":"item.completed","item":{"type":"agent_message","text":"Voilà"}}').dernier, 'Voilà');
  assert.deepEqual(lireCodex('{"type":"item.started","item":{"type":"command_execution","command":"npm test"}}'), { o: ['npm test'] });
  assert.deepEqual(lireCodex('{"type":"turn.completed","usage":{"input_tokens":9,"cached_input_tokens":1,"output_tokens":2}}'), { fin: 1, u: { i: 9, c: 1, w: 0, o: 2 } });
  assert.equal(lireCodex('{"type":"turn.failed","error":{"message":"usage limit reached"}}').e, 'usage limit reached');
});

test('connexion : connecté, pas connecté, ou inconnu', () => {
  assert.equal(connecte(0, '{ "loggedIn": true }'), true); assert.equal(connecte(1, '{ "loggedIn": false }'), false);
  assert.equal(connecte(0, 'Logged in using ChatGPT'), true); assert.equal(connecte(1, 'Not logged in'), false);
  assert.equal(connecte(1, "error: unknown command 'auth'"), null, 'une version ancienne ne bloque pas');
});
test('la page de connexion n’est ouverte que chez l’éditeur', () => {
  assert.equal(pageDe('If the browser didn\'t open, visit:\nhttps://claude.ai/oauth/authorize?a=1&b=2\n'), 'https://claude.ai/oauth/authorize?a=1&b=2');
  assert.equal(pageDe('go https://auth.openai.com/oauth/authorize?x=1 now'), 'https://auth.openai.com/oauth/authorize?x=1');
  assert.equal(pageDe('https://claude.ai.pirate.com/oauth/authorize https://github.com/openai/login'), '');
});
test('l’outil est cherché là où son éditeur l’installe', () => {
  assert.ok(lieux('/home/a').includes('/home/a/.local/bin'));
  assert.deepEqual(lieux('C:\\Users\\a', { LOCALAPPDATA: 'C:\\L', APPDATA: 'C:\\R' }, true), ['C:\\Users\\a\\.local\\bin', 'C:\\L\\Programs\\OpenAI\\Codex\\bin', 'C:\\R\\npm']);
});

test('Claude Code : la fin de la limite, en secondes ou en millisecondes', () => {
  const l = x => lireClaude(JSON.stringify({ type: 'rate_limit_event', rate_limit_info: x }));
  assert.deepEqual(l({ status: 'rejected', resetsAt: 1798560000, rateLimitType: 'seven_day' }), { lim: 1798560000000 }); assert.deepEqual(l({ status: 'allowed', resetsAt: 1798560000000, rateLimitType: 'five_hour' }), { lim: 1798560000000 }); assert.equal(l({ status: 'allowed', resetsAt: 1798560000, rateLimitType: 'seven_day' }), null); assert.equal(l({}), null);
});
