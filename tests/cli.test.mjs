// Claude Code et Codex de la personne : la ligne de commande et la lecture de leurs réponses.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SECRET, imagesSures, args, commandeSecrete, connecte, demandeClaude, gitMontre, lieux, lireClaude, lireCodex, modelesCodex, mots, pageDe, reglagesClaude, reponseClaude, sansSecrets, secret } from '../bureau/cli.js';
import { recoller } from '../docs/js/ensemble.js';

test('commande de lancement : coupée en mots, guillemets compris', () => {
  assert.deepEqual(mots('claude'), ['claude']);
  assert.deepEqual(mots('  "C:\\Mes outils\\claude.exe"  --debug '), ['C:\\Mes outils\\claude.exe', '--debug']);
  assert.deepEqual(mots("npx -y 'un outil'"), ['npx', '-y', 'un outil']);
  assert.deepEqual(mots(''), []);
});

test('le message ne passe jamais par la ligne de commande', () => {
  const a = args('claude', { session: 'abc-123', modele: 'sonnet', ecrit: true });
  assert.deepEqual(a.slice(0, 2), ['-p', '--output-format']);
  assert.ok(a.join(' ').includes('--resume abc-123') && a.join(' ').includes('--model sonnet'));
  // Aucun mode de l'outil n'écrit seul : chaque écriture et chaque commande revient à Working Bob, qui suit le réglage « Accès ».
  for (const x of [a, args('claude')]) assert.ok(!x.includes('acceptEdits') && !x.includes('bypassPermissions') && x.join(' ').includes('--input-format stream-json --permission-prompt-tool stdio --permission-mode default'), x.join(' '));
  assert.ok(a.join(' ').includes('--disallowedTools Read(**/.env) ') && a.includes('Read(**/*.pem)') && a.includes('Read(**/id_rsa*)'), 'les fichiers secrets sont interdits dès le lancement');
  assert.equal(args('codex', { ecrit: true, tout: true })[2], 'danger-full-access', 'accès complet'); assert.equal(args('codex', { ecrit: true })[2], 'workspace-write', 'accès auto');
  assert.deepEqual(args('codex', { session: 't1' }), ['exec', '--sandbox', 'read-only', 'resume', 't1', '--json', '--skip-git-repo-check', '-'], 'avec « Demander », Codex ne peut rien écrire');
  assert.deepEqual(args('codex', { session: 't1', ecrit: true }), ['exec', '--sandbox', 'workspace-write', 'resume', 't1', '--json', '--skip-git-repo-check', '-']);
  assert.throws(() => args('claude', { session: 'x; rm -rf /' }));
  assert.throws(() => args('claude', { modele: '$(id)' }));
  assert.throws(() => args('autre'));
});

test('réflexion, Ultracode et autres projets', () => {
  const a = args('claude', { modele: 'claude-opus-5-6', effort: 'xhigh', reglages: '/d/ultracode.json', ultra: true, plus: ['/p/un', '/p/deux'], session: 's1' }).join(' ');
  assert.ok(a.includes('--model claude-opus-5-6 --effort xhigh --settings /d/ultracode.json --allowedTools Workflow --disallowedTools ') && a.endsWith(' --add-dir /p/un /p/deux --resume s1'), a);
  assert.ok(!args('claude', { reglages: '/d/regles.json' }).includes('--allowedTools'));
  assert.deepEqual(args('codex', { effort: 'high', plus: ['/p/un'], session: 't1' }), ['exec', '--sandbox', 'read-only', '--add-dir', '/p/un', 'resume', 't1', '--json', '--skip-git-repo-check', '-c', 'model_reasoning_effort=high', '-']);
  assert.throws(() => args('claude', { effort: 'max --x' }));
});

test('Codex : les IA de l’abonnement viennent de sa liste', () => {
  assert.deepEqual(modelesCodex(JSON.stringify({ models: [{ slug: 'gpt-9', display_name: 'GPT-9', supported_reasoning_levels: [{ effort: 'low' }, { effort: 'high' }] }, { slug: 'cache', visibility: 'hide' }, { slug: '$(id)' }] })), [{ id: 'gpt-9', n: 'GPT-9', eff: ['low', 'high'] }]);
  assert.deepEqual(modelesCodex('abîmé'), []);
});

test('Claude Code : texte, étapes, fin', () => {
  assert.deepEqual(lireClaude('{"type":"system","subtype":"init","session_id":"s1"}'), { s: 's1' });
  assert.deepEqual(lireClaude('{"type":"system","subtype":"init","session_id":"s1","model":"claude-haiku-5-5"}'), { s: 's1', m: 'claude-haiku-5-5' });
  assert.deepEqual(lireClaude('{"type":"stream_event","event":{"type":"content_block_delta","delta":{"type":"text_delta","text":"Bon"}}}'), { t: 'Bon' });
  assert.deepEqual(lireClaude('{"type":"assistant","message":{"content":[{"type":"tool_use","id":"t1","name":"Edit","input":{"file_path":"a.js"}}]}}'), { o: [['ecrit', '', 'a.js']], ids: [['t1', 'Edit', 'a.js']] });
  assert.deepEqual(lireClaude('{"type":"assistant","message":{"content":[{"type":"tool_use","id":"t2","name":"Bash","input":{"command":"npm test"}}]}}').o, [['lance', 'npm test']]);
  assert.deepEqual(lireClaude('{"type":"assistant","message":{"content":[{"type":"tool_use","id":"t3","name":"Read","input":{"file_path":"/d/a.js"}}]}}').o, [['lu', '', '/d/a.js']]);
  const f = lireClaude('{"type":"result","subtype":"success","is_error":false,"result":"Fini","session_id":"s1","usage":{"input_tokens":3,"cache_read_input_tokens":2,"output_tokens":4}}');
  assert.equal(f.fin, 1); assert.equal(f.r, 'Fini'); assert.deepEqual(f.u, { i: 3, c: 2, w: 0, o: 4 });
  assert.equal(lireClaude('{"type":"result","is_error":true,"result":"Invalid API key · Please run /login"}').e, 'Invalid API key · Please run /login');
  assert.equal(lireClaude('pas du JSON'), null);
});

test('Codex : texte, étapes, fin', () => {
  assert.deepEqual(lireCodex('{"type":"thread.started","thread_id":"t1"}'), { s: 't1' });
  assert.equal(lireCodex('{"type":"item.completed","item":{"type":"agent_message","text":"Voilà"}}').dernier, 'Voilà');
  assert.deepEqual(lireCodex('{"type":"item.started","item":{"type":"command_execution","command":"npm test"}}'), { o: [['lance', 'npm test']] });
  assert.deepEqual(lireCodex('{"type":"turn.completed","usage":{"input_tokens":9,"cached_input_tokens":1,"output_tokens":2}}'), { fin: 1, u: { i: 8, c: 1, w: 0, o: 2 } });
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

test('Claude Code : permissions, tokens et IA, tels que l’outil les dit', () => {
  const j = x => lireClaude(JSON.stringify(x));
  assert.deepEqual(j({ type: 'control_request', request_id: 'r1', request: { subtype: 'can_use_tool', tool_name: 'Bash', input: { command: 'node -v' }, tool_use_id: 't1' } }), { perm: { id: 'r1', outil: 'Bash', e: { command: 'node -v' }, tu: 't1' } });
  assert.deepEqual(j({ type: 'control_request', request_id: 'r2', request: { subtype: 'autre' } }), { ctl: 'r2' });
  assert.deepEqual(JSON.parse(demandeClaude('Bonjour')).message, { role: 'user', content: 'Bonjour' });
  assert.deepEqual(JSON.parse(reponseClaude('r1', { behavior: 'deny', message: 'non' })).response, { subtype: 'success', request_id: 'r1', response: { behavior: 'deny', message: 'non' } });
  assert.equal(JSON.parse(reponseClaude('r2')).response.subtype, 'error');
  const d = j({ type: 'stream_event', event: { type: 'message_start', message: { model: 'claude-haiku-5-5', usage: { input_tokens: 2, cache_creation_input_tokens: 8, cache_read_input_tokens: 13, output_tokens: 6 } } }, parent_tool_use_id: null });
  assert.deepEqual(d, { neuf: 1, u: { i: 2, c: 13, w: 8, o: 6 }, m: 'claude-haiku-5-5' });
  assert.deepEqual(j({ type: 'stream_event', event: { type: 'message_delta', usage: { input_tokens: 2, cache_creation_input_tokens: 8, cache_read_input_tokens: 13, output_tokens: 290 } }, parent_tool_use_id: null }), { ud: { i: 2, c: 13, w: 8, o: 290 } });
  assert.deepEqual(j({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't1', content: 'ok' }, { type: 'tool_result', tool_use_id: 't2', content: 'non', is_error: true }] } }), { res: ['t1'] });
  const f = j({ type: 'result', subtype: 'success', is_error: false, result: 'Fini', session_id: 's1', usage: { input_tokens: 3, output_tokens: 4 }, modelUsage: { 'claude-haiku-5-5': { contextWindow: 1000000 } } });
  assert.equal(f.m, 'claude-haiku-5-5'); assert.equal(f.fen, 1000000);
});

test('fichiers secrets : la même liste que pour les IA à clé', () => {
  assert.ok(readFileSync(new URL('../docs/js/dossier.js', import.meta.url), 'utf8').includes(`export const secret = p => ${SECRET}.test(p);`), 'bureau/cli.js et docs/js/dossier.js ont la même liste');
  for (const f of ['.env', 'a/.env.local', 'cle.pem', '/d/id_rsa', 'config/secrets.yml']) assert.ok(secret(f), f);
  for (const f of ['.env.example', 'src/a.js', 'README.md']) assert.ok(!secret(f), f);
  const r = reglagesClaude({});
  for (const o of ['Bash', 'PowerShell', 'Edit', 'Write', 'NotebookEdit', 'Read']) assert.ok(r.permissions.ask.includes(o), o);
  assert.ok(r.permissions.deny.includes('Read(**/.env)') && r.permissions.deny.includes('Edit(**/.env)') && !r.ultracode && reglagesClaude({ ultra: true }).ultracode);
});

test('commandes : celles qui montreraient un secret sont refusées', () => {
  for (const c of ['cat .env', 'cat .e*', 'cat .e""nv', 'cat {.env,a}', 'head .[e]nv', 'env', 'printenv', 'printenv HOME', 'ls && cat config/secrets.yml', 'cat *', `python3 -c "print(open('.env').read())"`, 'find . -type f -exec cat {} +', 'Get-ChildItem Env:', 'cat /proc/self/environ', 'export -p']) assert.ok(commandeSecrete(c), c);
  for (const c of ['node -v', 'npm test', 'set -e', 'export FOO=1', 'env FOO=1 npm test', 'cat src/*.js', 'cat .env.example', 'git diff', 'ls -la']) assert.equal(commandeSecrete(c), '', c);
  assert.match(sansSecrets('grep -rn MOT . | head'), /^grep --exclude='\.env' .*--exclude='\*\.pem'.* -rn MOT \. \| head$/);
  assert.match(sansSecrets('rg MOT'), /^rg -g '!\.env' /);
  // « tout sauf un point » : la forme du terminal, lue comme lui
  for (const c of ['cat .[!.]*', 'cat .[^.]*', 'sort .[!.]*']) assert.ok(commandeSecrete(c), c);
  assert.equal(commandeSecrete('cat src/[ab].js'), '');
  for (const c of ['grep -d recurse MOT .', 'grep --directories=recurse MOT .']) assert.match(sansSecrets(c), /^grep --exclude='\.env' /, c);
  assert.equal(sansSecrets('grep MOT a.js'), 'grep MOT a.js'); assert.equal(sansSecrets('npm test'), 'npm test');
  for (const c of ['git diff --cached', 'git show HEAD', 'git log -p', 'git grep MOT', 'git stash show -p']) assert.ok(gitMontre(c), c);
  for (const c of ['git status', 'git log --oneline', 'git add a.js', 'npm test']) assert.ok(!gitMontre(c), c);
});

test('réponse arrêtée : la suite se recolle sans rien répéter', () => {
  assert.equal(recoller('Un deux trois quatre cinq six', 'trois quatre cinq six sept huit.'), 'Un deux trois quatre cinq six sept huit.');
  assert.equal(recoller('Le début de la phrase ', 'et sa fin.'), 'Le début de la phrase et sa fin.');
  assert.equal(recoller('Une liste :', '- un\n- deux'), 'Une liste :\n\n- un\n- deux');
});

test('images jointes : dans la demande pour Claude Code, en fichiers pour Codex', () => {
  const im = { type: 'image/png', data: 'iVBORw0KGgo=' };
  assert.deepEqual(JSON.parse(demandeClaude('Que montre-t-elle ?', [im])).message.content, [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'iVBORw0KGgo=' } }, { type: 'text', text: 'Que montre-t-elle ?' }]);
  assert.equal(JSON.parse(demandeClaude('Bonjour', [])).message.content, 'Bonjour');
  assert.deepEqual(imagesSures([im, { type: 'text/html', data: 'QUJD' }, { type: 'image/png', data: '<script>' }, null, { type: 'image/jpeg' }]), [im]);
  assert.deepEqual(imagesSures('non'), []);
  assert.deepEqual(args('codex', { images: ['/d/1.png', '/d/2.jpg'] }).slice(0, 7), ['exec', '--sandbox', 'read-only', '--image', '/d/1.png', '--image', '/d/2.jpg']);
  assert.ok(!args('claude', { images: ['/d/1.png'] }).includes('/d/1.png'), 'Claude Code ne reçoit aucun chemin');
  // `--image` avale les mots qui le suivent : jamais devant « resume » ni devant le « - » final ; et une virgule séparerait deux fichiers.
  assert.deepEqual(args('codex', { session: 't1', plus: ['/p/un'], images: ['C:\\Users\\José Martin\\im 1.png'], effort: 'high' }), ['exec', '--sandbox', 'read-only', '--add-dir', '/p/un', 'resume', 't1', '--image', 'C:\\Users\\José Martin\\im 1.png', '--json', '--skip-git-repo-check', '-c', 'model_reasoning_effort=high', '-']);
  assert.throws(() => args('codex', { images: ['/d/a,b.png'] })); assert.throws(() => args('codex', { images: ['-x.png'] }));
  assert.deepEqual(modelesCodex(JSON.stringify({ models: [{ slug: 'gpt-9', input_modalities: ['text', 'image'] }, { slug: 'gpt-8-texte', input_modalities: ['text'] }] })).map(m => [m.id, !m.texte]), [['gpt-9', true], ['gpt-8-texte', false]]);
});
