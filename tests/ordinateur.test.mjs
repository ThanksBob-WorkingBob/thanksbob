// Working Bob sur l'ordinateur : ce qu'il reprend de Claude Code et de Codex, le portail de partage, l'entretien et le ménage des copies de travail.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { ATTENTE, aRetirer, copies, dependances, fin } from '../bureau/copies.js';
import { entretien, plusNeuve, sansSecret, script, vieux } from '../bureau/entretien.js';
import { machine } from '../bureau/machine.js';
import { portail } from '../bureau/portail.js';
import { ligneSession, mcpClaude, mcpCodex, reprises } from '../bureau/reprises.js';

const L = (t, ...v) => t.reduce((a, x, i) => a + v[i - 1] + x), ici = n => mkdtempSync(join(realpathSync.native(tmpdir()), n));

test('serveurs MCP de Claude Code et de Codex', () => {
  assert.deepEqual(mcpClaude(JSON.stringify({ mcpServers: { a: { command: 'uvx', args: ['mon outil'], env: { CLE: 's' } }, b: { type: 'http', url: 'https://x.fr/mcp' } }, projects: { '/p': { mcpServers: { a: { command: 'autre' }, c: { command: 'c' } } } } })),
    [{ n: 'a', src: 'claude', cmd: 'uvx "mon outil"', env: { CLE: 's' } }, { n: 'b', src: 'claude', u: 'https://x.fr/mcp' }, { n: 'c', src: 'claude', cmd: 'c', env: {} }]);
  assert.deepEqual(mcpClaude('pas du json'), []);
  assert.deepEqual(mcpCodex(`model = "x"\n[mcp_servers.node_repl]\ncommand = 'C:\\Program Files\\node.exe'\nargs = [\n  "-y", # note\n  "a,b"\n]\n[mcp_servers.node_repl.env]\nCLE = "v\\"w"\n[mcp_servers."mon serveur"]\nurl = "https://y.fr"\n[mcp_servers.d]\ncommand = "d"\nenv = { A = "1", B = "2" }\n[projects."/x"]\ncommand = "non"`),
    [{ n: 'node_repl', src: 'codex', cmd: '"C:\\Program Files\\node.exe" -y a,b', env: { CLE: 'v"w' } }, { n: 'mon serveur', src: 'codex', u: 'https://y.fr' }, { n: 'd', src: 'codex', cmd: 'd', env: { A: '1', B: '2' } }]);
});

test('discussions de Claude Code et de Codex : retrouvées, relues, jamais sans accord', async () => {
  const D = ici('reprise-'), P = join(D, 'site'), C = join(D, 'c'), X = join(D, 'x'); for (const d of [P, join(C, 'projects/-site'), join(X, 'sessions/2026/12/01')]) mkdirSync(d, { recursive: true });
  const l = (...x) => x.map(y => JSON.stringify(y)).join('\n');
  writeFileSync(join(C, 'projects/-site/aa.jsonl'), l({ type: 'summary' }, { type: 'user', cwd: P, sessionId: 'aa', isMeta: true, message: { content: 'non' } }, { type: 'user', cwd: P, sessionId: 'aa', message: { content: '<command-name>/x' } }, { type: 'user', cwd: P, sessionId: 'aa', timestamp: '2026-12-01T10:00:00Z', message: { content: 'Corrige le menu' } }, { type: 'assistant', cwd: P, sessionId: 'aa', message: { content: [{ type: 'text', text: 'Je regarde.' }, { type: 'tool_use', name: 'Read' }] } }, { type: 'user', cwd: P, sessionId: 'aa', message: { content: [{ type: 'tool_result', content: 'x' }] } }, { type: 'assistant', cwd: P, sessionId: 'aa', message: { content: [{ type: 'text', text: 'Fait.' }] } }));
  writeFileSync(join(X, 'sessions/2026/12/01/rollout-1.jsonl'), l({ type: 'session_meta', payload: { id: 'bb', cwd: P } }, { type: 'response_item', payload: { type: 'message', role: 'user', content: [{ type: 'input_text', text: '<environment_context>x' }] } }, { type: 'response_item', payload: { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'Ajoute un test' }] } }, { type: 'response_item', payload: { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'Voilà' }] } }));
  writeFileSync(join(C, '.claude.json'), JSON.stringify({ mcpServers: { a: { command: 'uvx', env: { CLE: 'secret' } } } }));
  let ok = false; const pris = [], r = reprises({ accord: async () => ok, accepter: async c => ({ id: 'n', nom: c }), mcpajoute: async (c, e) => { pris.push([c, e]); return 'l1'; } }), q = { claude: C, codex: X };
  assert.equal(await r.autresprojets(q), null); assert.equal(await r.mcptrouves(q), null); ok = true;
  const t = await r.mcptrouves(q); assert.deepEqual(t[0].vars, ['CLE']); assert.ok(!JSON.stringify(t).includes('secret')); assert.equal(await r.mcpreprend(q, 'claude', 'a'), 'l1'); assert.deepEqual(pris, [['uvx', { CLE: 'secret' }]]);
  const p = await r.autresprojets(q); assert.equal(p.length, 1); assert.equal(p[0].n, 2); assert.deepEqual(p[0].src.sort(), ['claude', 'codex']);
  assert.deepEqual((await r.autressessions(q, P)).map(x => x.titre).sort(), ['Ajoute un test', 'Corrige le menu']);
  assert.deepEqual((await r.autresession(q, 'claude', 'aa')).l.map(m => [m.r, m.t]), [['user', 'Corrige le menu'], ['bob', 'Je regarde.\n\nFait.']]);
  assert.equal((await r.autreouvre(q, P)).id, 'n'); await assert.rejects(r.autreouvre(q, '/etc'), /absent/); await assert.rejects(r.autresession(q, 'claude', 'zz'), /absent/);
  assert.equal(ligneSession('claude', 'cassé'), null);
});

test('portail : invité accepté, message, MCP, webhook, lien retiré', async () => {
  const D = ici('portail-'), recus = []; let oui = false, P;
  P = portail({ L, ou: () => D, demander: async () => oui, tunnel: async () => null, dire: d => { const x = d.portail; recus.push(x); if (x.genre === 'etat') P.F.portailrepond(x.q, { titre: 'Mon <site>', ecrit: true, repondre: true, l: [{ r: 'user', t: 'Salut' }] }); if (x.genre === 'mcp') P.F.portailrepond(x.q, { t: x.outil }); } });
  try {
    assert.equal(await P.F.portaillien('invite', { c: '12' }), null); assert.equal((await P.F.portail()).ouvert, false); oui = true;
    const e = await P.F.portaillien('invite', { c: '12', repondre: true }), u = e.adresses[0] + e.liens[0].p; assert.deepEqual(e.adresses.length, 1); assert.ok(e.adresses[0].startsWith('http://127.0.0.1:'));
    const r = await fetch(u), h = await r.text(), ck = r.headers.get('set-cookie').split(';')[0]; assert.equal(r.status, 200); assert.match(r.headers.get('content-security-policy'), /default-src 'none'/); assert.ok(!/<script>/.test(h));
    const voir = (c = ck) => fetch(u + '/etat', { headers: { cookie: c } }), poste = (t, c = ck, type = 'application/json') => fetch(u + '/message', { method: 'POST', headers: { cookie: c, 'Content-Type': type }, body: JSON.stringify({ t }) }).then(r => r.status);
    assert.deepEqual(await (await voir()).json(), { attente: 1 }); assert.equal(await poste('x'), 403); assert.equal((await voir('')).status, 403);
    const cl = (await P.F.portail()).clients[0]; assert.equal(cl.ok, false); await P.F.portailclient(cl.id, true);
    assert.equal((await (await voir()).json()).titre, 'Mon <site>'); assert.equal(await poste('Bonjour'), 202); assert.equal(await poste('x', ck, 'text/plain'), 405); assert.equal(recus.at(-1).t, 'Bonjour'); assert.equal(recus.at(-1).c, '12');
    const m = await P.F.portaillien('mcp', {}), mu = m.adresses[0] + m.liens.find(x => x.id === m.id).p, rpc = async (method, params) => (await (await fetch(mu, { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json());
    assert.equal((await rpc('initialize', {})).result.serverInfo.name, 'Working Bob'); assert.equal((await rpc('tools/list')).result.tools.length, 3); assert.equal((await rpc('tools/call', { name: 'list_conversations' })).result.content[0].text, 'list_conversations'); assert.ok((await rpc('tools/call', { name: 'autre' })).error);
    const w = await P.F.portaillien('web', { c: '3' }), wu = w.adresses[0] + w.liens.find(x => x.id === w.id).p; assert.equal((await fetch(wu, { method: 'POST', body: 'neuf' })).status, 202); assert.equal(recus.at(-1).corps, 'neuf'); assert.equal((await fetch(wu)).status, 405);
    assert.equal((await fetch(wu, { method: 'POST', body: 'x'.repeat(200000) }).then(r => r.status, () => 413)), 413);
    assert.equal((await fetch(e.adresses[0] + '/i/' + 'a'.repeat(32))).status, 404); assert.equal((await fetch(mu.replace('/mcp/', '/w/'), { method: 'POST' })).status, 404);
    await P.F.portailretire(e.liens[0].id); assert.equal((await voir()).status, 404); assert.equal((await P.F.portail()).clients.length, 0); assert.equal((await P.F.portailretire('*')).ouvert, false);
  } finally { P.toutArreter(); }
});

test('entretien : versions, journaux, commande de terminal, travaux à étapes', async () => {
  assert.ok(plusNeuve('2.1.9 (Claude Code)', '2.1.10')); assert.ok(!plusNeuve('codex-cli 0.180.0', '0.180.0')); assert.ok(!plusNeuve('?', '1.0.0'));
  assert.deepEqual(vieux(['2026-12-01.log', '2026-12-28.log', 'autre.log'], 7, Date.parse('2026-12-29T12:00:00Z')), ['2026-12-01.log']);
  const s = sansSecret('échec pour ana@exemple.fr avec sk-abcdefghijklmnop1234 et ?token=zzz&a=1'); assert.ok(!/ana@|abcdefgh|zzz/.test(s), s);
  assert.match(script("/opt/L'app", false), /'\/opt\/L'\\''app'/); assert.match(script('C:\\a b\\W.exe', true), /start "" "C:\\a b\\W\.exe" "--dossier=%D%\\\."/);
  const D = ici('soin-'), e = entretien({ L, app: { isPackaged: false, getVersion: () => '1', getAppMetrics: () => [{ type: 'Browser', pid: 1, cpu: { percentCPUUsage: 1.234 }, memory: { workingSetSize: 10 } }] }, shell: { openPath: async () => '' }, ou: () => D, demander: async () => true, marches: () => ({}), permis: () => false });
  assert.deepEqual(await e.workflows(), []); await e.workflowsdossier(); const w = await e.workflows(); assert.equal(w[0].n, 'Relire avant de publier'); assert.match(w[0].t, /^## Vérifier/m);
  assert.equal((await e.diagnostics()).proc[0].mem, 10240); await assert.rejects(e.textefenetre('window:1:0'), /chemin/);
  const srv = createServer((q, r) => r.end(q.url.includes('codex') ? '{"version":"9.0.0"}' : '{')); await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); process.env.WORKINGBOB_REGISTRE = 'http://127.0.0.1:' + srv.address().port;
  try { assert.deepEqual(await e.clineuve('codex', '0.1.0'), { v: '9.0.0', neuve: true }); await assert.rejects(e.clineuve('claude', '1.0.0'), /reseau/); await assert.rejects(e.clineuve('__proto__', ''), /commande/); } finally { srv.close(); delete process.env.WORKINGBOB_REGISTRE; }
});

test('worktree rapide : la main est rendue avant les dépendances, qui arrivent entières ; pas d’environnement Python', async () => {
  const D = join(ici('vite-'), 'site'), g = (r, ...a) => execFileSync('git', ['-C', r, '-c', 'user.name=E', '-c', 'user.email=e@e.fr', ...a], { encoding: 'utf8', stdio: 'pipe' }), N = 1500;
  mkdirSync(D); g(D, 'init', '-qb', 'main'); writeFileSync(join(D, 'a'), '1'); writeFileSync(join(D, '.gitignore'), 'node_modules\n.venv\n.env\n'); g(D, 'add', '.'); g(D, 'commit', '-qm', 'x');
  for (let i = 0; i < 30; i++) { mkdirSync(join(D, 'node_modules/p' + i), { recursive: true }); for (let j = 0; j < N / 30; j++) writeFileSync(join(D, 'node_modules/p' + i, j + '.js'), 'x'.repeat(2000)); }
  mkdirSync(join(D, '.venv/bin'), { recursive: true }); writeFileSync(join(D, '.venv/bin/pip'), '#!' + join(D, '.venv/bin/python')); mkdirSync(join(D, 'venv')); writeFileSync(join(D, 'venv/pyvenv.cfg'), 'home = ' + D); writeFileSync(join(D, '.env'), 'A=1');
  const d = {}; let n = 0; const num = c => Object.keys(d).find(k => d[k].c === c) || '', c = copies({ git: async (r, a) => g(r, ...a), aGit: async () => D, dossiers: () => d, inscrire: (c, de) => { const k = num(c) || 'i' + n++; d[k] = { c, de, git: true, le: 1 }; return k; }, numero: num, oublier: k => { delete d[k]; } });
  const compte = x => readdirSync(x, { recursive: true, withFileTypes: true }).filter(y => y.isFile()).length, lieu = b => join(D, '..', 'site-' + b);
  // La main revient pendant que les dépendances se copient : les réglages sont là, pas l'environnement Python, et aucun node_modules à moitié copié.
  const r = await c.copieneuve('p', 'un', true, { vite: true }), x = lieu('un');
  assert.equal(dependances(x), 'cours'); assert.equal(await c.copiesuite(r.id), 'cours'); assert.ok(!existsSync(join(x, 'node_modules'))); assert.equal(readFileSync(join(x, '.env'), 'utf8'), 'A=1'); assert.ok(!existsSync(join(x, '.venv')) && !existsSync(join(x, 'venv')));
  let vus = 0; while (dependances(x) === 'cours') { if (existsSync(join(x, 'node_modules'))) { assert.equal(compte(join(x, 'node_modules')), N); vus++; } await new Promise(f => setTimeout(f, 2)); }
  assert.equal(await fin(x), 'fini'); assert.equal(await c.copiesuite(r.id), 'fini'); assert.equal(compte(join(x, 'node_modules')), N); assert.ok(!existsSync(join(x, ATTENTE)) && !existsSync(join(x, '.venv'))); assert.equal(g(x, 'status', '--porcelain'), '');
  // Plusieurs worktrees demandés en même temps sur le même dépôt : tous créés, chacun avec ses dépendances.
  const l = await Promise.all(['a', 'b', 'c', 'd'].map(b => c.copieneuve('p', 'lot/' + b, true, { vite: true }))); assert.deepEqual(l.map(y => y.nom), ['a', 'b', 'c', 'd'].map(b => 'site-lot-' + b)); assert.equal(new Set(l.map(y => y.id)).size, 4);
  assert.deepEqual((await c.copies('p')).map(y => y.b).sort(), ['lot/a', 'lot/b', 'lot/c', 'lot/d', 'main', 'un']);
  for (const b of ['a', 'b', 'c', 'd']) { assert.equal(await fin(lieu('lot-' + b)), 'fini'); assert.equal(compte(join(lieu('lot-' + b), 'node_modules')), N); assert.equal(g(lieu('lot-' + b), 'status', '--porcelain'), ''); }
  await assert.rejects(Promise.all([c.copieneuve('p', 'meme', true), c.copieneuve('p', 'meme', true)]), /existe/); assert.ok(existsSync(join(lieu('meme'), 'a')));
  // Des dépendances installées pendant la copie restent : la copie s'efface.
  await c.copieneuve('p', 'installe', true, { vite: true }); const y = lieu('installe'); mkdirSync(join(y, 'node_modules')); writeFileSync(join(y, 'node_modules/mien'), 'm');
  assert.equal(await fin(y), 'fini'); assert.deepEqual(readdirSync(join(y, 'node_modules')), ['mien']); assert.ok(!existsSync(join(y, ATTENTE)));
  // Un worktree retiré pendant la copie : c'est dit (« rate »), et rien ne traîne.
  await c.copieneuve('p', 'parti', true, { vite: true }); const z = lieu('parti'); rmSync(join(z, '.git'));
  assert.equal(await fin(z), 'rate'); assert.equal(dependances(z), 'rate'); assert.ok(!existsSync(join(z, 'node_modules')) && !existsSync(join(z, ATTENTE)));
  // Sans « préparation rapide », rien n'est copié.
  await c.copieneuve('p', 'lent', true); assert.equal(dependances(lieu('lent')), ''); assert.equal(await fin(lieu('lent')), ''); assert.ok(!existsSync(join(lieu('lent'), 'node_modules')) && !existsSync(join(lieu('lent'), '.env')));
});

test('copies de travail : lieu choisi, départ du distant, ménage prudent', async () => {
  const D = join(ici('menage-'), 'site'), H = join(D, '..', 'h.git'), A = join(D, '..', 'ailleurs'), g = (r, ...a) => execFileSync('git', ['-C', r, '-c', 'user.name=E', '-c', 'user.email=e@e.fr', ...a], { encoding: 'utf8', stdio: 'pipe' });
  mkdirSync(D); g(D, 'init', '-qb', 'main'); writeFileSync(join(D, 'a'), '1'); g(D, 'add', '.'); g(D, 'commit', '-qm', 'x'); execFileSync('git', ['clone', '-q', '--bare', D, H]); g(D, 'remote', 'add', 'origin', H); g(D, 'fetch', '-q'); g(D, 'branch', '-qu', 'origin/main'); g(D, 'remote', 'set-head', 'origin', 'main');
  const autre = join(D, '..', 'autre'); execFileSync('git', ['clone', '-q', H, autre]); writeFileSync(join(autre, 'b'), '2'); g(autre, 'add', '.'); g(autre, 'commit', '-qm', 'y'); g(autre, 'push', '-q');
  mkdirSync(join(D, 'node_modules')); writeFileSync(join(D, 'node_modules/m'), 'm');
  const d = {}; let n = 0; const num = c => Object.keys(d).find(k => d[k].c === c) || '', c = copies({ git: async (r, a) => g(r, ...a), aGit: async () => D, dossiers: () => d, inscrire: (c, de) => { const k = num(c) || 'i' + n++; d[k] = { c, de, git: true, le: 1 }; return k; }, numero: num, oublier: k => { delete d[k]; } });
  await assert.rejects(c.copieneuve('p', 'x', true, { ou: 'relatif/../..' }).then(() => { throw new Error('accepté'); }), /chemin/);
  const r = await c.copieneuve('p', 'bob/neuf', true, { ou: A, distant: true, vite: true }), x = join(A, 'site-bob-neuf'); assert.equal(r.nom, 'site-bob-neuf'); assert.ok(existsSync(join(x, 'b'))); assert.equal(await fin(x), 'fini'); assert.equal(readFileSync(join(x, 'node_modules/m'), 'utf8'), 'm');
  const s = await c.copieneuve('p', 'bob/sale', true, { ou: A }); writeFileSync(join(A, 'site-bob-sale/z'), 'z');
  await assert.rejects(c.copiesmenage({ vides: true }), /nom/);
  assert.deepEqual(await c.copiesmenage({ fils: [], vides: true }), { retires: [], gardes: 2 });   // créées à l'instant
  const T = Date.now(), l = [{ id: 'a', le: T - 9 * 864e5 }, { id: 'b', le: T - 9 * 864e5, sale: true }, { id: 'c', le: T - 2 * 864e5, fusion: true }, { id: 'd', le: T - 9 * 864e5, ici: true }], ids = o => aRetirer(l, { fils: ['a'], ...o }, T).map(x => x.id);
  assert.deepEqual([ids({}), ids({ vides: true }), ids({ fusion: true }), ids({ jours: 7 }), ids({ jours: 30 })], [[], ['c'], ['c'], ['a'], []]); assert.ok(s.id);
});

test('appareils et serveurs de la personne : ce qui est refusé', async () => {
  const m = machine({ L, ou: () => ici('m-'), dire() {}, demander: async () => false });
  await assert.rejects(m.F.appareilgeste('emulator-1', { k: 'ecrit', t: 'a; reboot' }), /commande/); await assert.rejects(m.F.appareilgeste('emulator-1', { k: 'tape', x: -1, y: 2 }), /commande/); await assert.rejects(m.F.appareilgeste('a b', { k: 'touche', t: 'retour' }), /nom/);
  assert.equal(await m.F.appareilgeste('emulator-1', { k: 'touche', t: 'retour' }), null);
  const srv = createServer((q, r) => { r.setHeader('Content-Type', 'application/json'); r.end(JSON.stringify({ u: q.url, a: q.headers.authorization, m: q.method })); }); await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); const b = 'http://127.0.0.1:' + srv.address().port;
  try {
    assert.deepEqual((await m.F.forge(b, 'k', '/api/v1/user')).d, { u: '/api/v1/user', a: 'token k', m: 'GET' }); assert.equal((await m.F.forge(b, 'k', '/api/v1/repos/a/b/pulls/3/merge', { Do: 'squash' })).d.m, 'POST');
    await assert.rejects(m.F.forge(b, 'k', '/api/v1/admin/users', {}), /commande/); await assert.rejects(m.F.forge('http://exemple.fr', 'k', '/api/v1/user'), /adresse/); await assert.rejects(m.F.forge(b, 'k', '/autre'), /adresse/); await assert.rejects(m.F.forge(b, 'k', '/api/v1/../../x'), /adresse/);
  } finally { srv.close(); }
});

test('Cursor Origin : seulement les trois demandes prévues, après accord, par l’outil de la personne', { skip: process.platform === 'win32' }, async () => {
  const d = ici('o-'), f = join(d, 'origin'); writeFileSync(f, `#!${process.execPath}\nconst a=process.argv.slice(2);if(a[3].startsWith('/search')){console.error('HTTP 401: run origin auth login');process.exit(1)}console.log(JSON.stringify({a}))`, { mode: 0o755 });
  let oui = false, n = 0; const m = machine({ L, ou: () => d, dire() {}, demander: async () => { n++; return oui; } }); process.env.WORKINGBOB_ORIGIN = f;
  try {
    assert.equal(await m.F.origin('/namespaces?pageSize=50'), null, 'refusé : rien ne part'); oui = true;
    assert.deepEqual((await m.F.origin('/namespaces?pageSize=50')).d.a, ['api', '-X', 'GET', '/namespaces?pageSize=50']); assert.equal((await m.F.origin('/search/pulls?pageSize=100&q=org%3Aeq%20is%3Aopen')).s, 401);
    assert.deepEqual((await m.F.origin('/repos/eq/site/pulls/3/merge', { mergeMethod: 'squash', expectedHeadSha: 'a'.repeat(40) })).d.a.slice(4), ['-f', 'mergeMethod=squash', '-f', 'expectedHeadSha=' + 'a'.repeat(40)]); assert.equal(n, 2, 'accord demandé une fois');
    for (const [c, x] of [['/repos/eq/site'], ['/repos/eq/site/pulls/3/merge'], ['/namespaces?pageSize=50', {}], ['/repos/../x/pulls/3/merge', { mergeMethod: 'squash' }], ['/repos/eq/site/pulls/3/merge', { mergeMethod: 'x' }], ['--help']]) await assert.rejects(m.F.origin(c, x), /commande/, c);
  } finally { delete process.env.WORKINGBOB_ORIGIN; }
});
