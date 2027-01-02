// Working Bob et l'ordinateur : ce que disent adb, simctl, git et les tunnels ; un vrai serveur MCP lancé par une commande ; de vraies copies de travail.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { commandeTunnel, lireAdb, lireEcran, lireSimctl, lireTunnel, machine } from '../bureau/machine.js';
import { coffre } from '../bureau/coffre.js';
import { copies, dossierCopie, lireCopies } from '../bureau/copies.js';
import { compare, plusHaute, publication } from '../bureau/canal.js';

const L = (t, ...v) => t.reduce((a, x, i) => a + v[i - 1] + x);
test('appareils : téléphones, émulateurs et simulateurs lus', () => {
  assert.deepEqual(lireAdb('List of devices attached\nR5CT12  device usb:1-1 product:a model:Galaxy_S24 device:x\nemulator-5554\tdevice\nZZ unauthorized usb:1\n\n').map(x => [x.id, x.e, x.n, x.sim]), [['R5CT12', 'pret', 'Galaxy S24', false], ['emulator-5554', 'pret', 'emulator-5554', true], ['ZZ', 'accord', 'ZZ', false]]);
  assert.deepEqual(lireSimctl(JSON.stringify({ devices: { 'com.apple.CoreSimulator.SimRuntime.iOS-19-2': [{ udid: 'A', name: 'iPhone 17', state: 'Booted' }, { udid: 'B', name: 'iPad', state: 'Shutdown' }] } })), [{ id: 'A', n: 'iPhone 17', os: 'iOS 19.2', e: 'pret' }, { id: 'B', n: 'iPad', os: 'iOS 19.2', e: 'arrete' }]);
});
test('tunnels : l’adresse publique, et rien d’autre', () => {
  assert.equal(lireTunnel('see https://admin.localhost.run/ and https://localhost.run/docs\nabc123.lhr.life tunneled with tls termination, https://abc123.lhr.life'), 'https://abc123.lhr.life');
  assert.equal(lireTunnel('INF |  https://vert-chat-bleu.trycloudflare.com  |'), 'https://vert-chat-bleu.trycloudflare.com'); assert.equal(lireTunnel('https://exemple.com'), '');
  assert.ok(commandeTunnel(3000, '').includes('80:localhost:3000')); assert.equal(commandeTunnel(3000, 'cloudflared').at(-1), 'http://localhost:3000');
});
test('canal : l’avant-première passe avant la version finale, et après celle d’avant', () => {
  assert.ok(compare('v2.5.0-avance.12', 'v2.5.0-avance.9') > 0 && compare('v2.5.0', 'v2.5.0-avance.12') > 0 && compare('v2.5.0-avance.1', 'v2.4.9') > 0);
  const v = (t, ...a) => ({ tag_name: t, assets: a.map(name => ({ name })) }), f = 'workingbob.yml';
  const l = [v('v2.4.9-wb3.0.0', f), v('v2.4.9-wb3.1.0-avance.2', f), v('v2.6.0-wb3.6.0'), { ...v('v3.0.0-wb4.0.0', f), draft: true }, v('v9.0.0', f)];
  assert.equal(plusHaute(l, f), 'v2.4.9-wb3.1.0-avance.2'); assert.equal(plusHaute(l, 'workingbob-linux.yml'), '', 'sans fiche, pas de version'); assert.equal(plusHaute([], f), '');
});
const faux = `let r='';process.stdin.on('data',d=>{const l=(r+d).split('\\n');r=l.pop();for(const x of l){const m=JSON.parse(x);if(!m.id)continue;const o=m.method==='initialize'?{protocolVersion:'2025-06-18',capabilities:{},serverInfo:{name:'f',version:'1'}}:m.method==='tools/list'?{tools:[{name:'dire',inputSchema:{type:'object'}}]}:{content:[{type:'text',text:process.env.MOT+' '+m.params.arguments.q}]};console.log('du bruit');console.log(JSON.stringify({jsonrpc:'2.0',id:m.id,result:o}))}})`;
test('serveur MCP local : l’accord d’abord, puis ses outils, et il se retire', { skip: process.platform === 'win32' }, async () => {
  const ou = mkdtempSync(join(tmpdir(), 'mcp-')), f = join(ou, 'serveur.cjs'); writeFileSync(f, faux); let oui = false; const vus = [];
  const co = () => coffre({ ou: () => ou, chiffre: { sur: () => true, chiffrer: t => Buffer.from(t).reverse().toString('hex'), lire: t => Buffer.from(t, 'hex').reverse().toString() } }), faire = () => machine({ L, ou: () => ou, coffre: co(), dire() {}, demander: async x => { vus.push(x.detail); return oui; } }), m = faire(), cmd = `"${process.execPath}" "${f}"`;
  assert.equal(await m.F.mcpajoute(cmd, { MOT: 'bonjour' }), null); assert.ok(vus[0].startsWith(cmd)); assert.ok(!existsSync(join(ou, 'mcp.json')));
  oui = true; const id = await m.F.mcpajoute(cmd, { MOT: 'bonjour' });
  assert.equal((await m.F.mcpdit(id, 'tools/list')).tools[0].name, 'dire'); assert.equal((await m.F.mcpdit(id, 'tools/call', { name: 'dire', arguments: { q: 'Bob' } })).content[0].text, 'bonjour Bob');
  m.toutArreter(); assert.equal((await m.F.mcpdit(id, 'tools/list')).tools.length, 1, 'il se relance quand il sert');
  // Les clés du serveur sont au coffre, et il les reçoit encore après une fermeture. Un fichier d'avant, en clair, déménage.
  assert.ok(!readFileSync(join(ou, 'mcp.json'), 'utf8').includes('bonjour')); const b = faire(); assert.equal((await b.F.mcpdit(id, 'tools/call', { name: 'dire', arguments: { q: 'Bob' } })).content[0].text, 'bonjour Bob'); b.toutArreter();
  const vieux = JSON.parse(readFileSync(join(ou, 'mcp.json'), 'utf8')); vieux.lv = { cmd, env: { A_TOKEN: 'jeton-en-clair-1' } }; writeFileSync(join(ou, 'mcp.json'), JSON.stringify(vieux));
  const v = faire(); assert.ok(!(await v.F.mcpdit('lv', 'tools/call', { name: 'dire', arguments: { q: 'jeton-en-clair-1' } })).content[0].text.includes('jeton-en-clair-1'), 'une clé répétée par le serveur est cachée'); assert.ok(!readFileSync(join(ou, 'mcp.json'), 'utf8').includes('jeton-en-clair')); v.toutArreter();
  for (const x of [['', {}], ['a\nb', {}], ['a', { PATH: '/x' }], ['a', { LD_PRELOAD: 'x' }]]) await assert.rejects(m.F.mcpajoute(...x), /commande/);
  await assert.rejects(m.F.mcpdit(id, 'autre')); await assert.rejects(m.F.mcpajoute('false'), /mcp/);
  await m.F.mcpretire(id); await assert.rejects(m.F.mcpdit(id, 'tools/list'), /absent/);
  for (const u of ['file:///etc/passwd', "http://x/'", 'http://x/$(id)']) await assert.rejects(m.F.appareilva('android', 'x', u), /chemin/);
  await assert.rejects(m.F.jira('exemple.com', 'a@b.c', 'k', 'moi'), /commande/); await assert.rejects(m.F.tunnel('3000; id'), /nom/); await assert.rejects(m.F.appareilouvre('avd', '-x y'), /nom/);
});
test('copies de travail : créer, rouvrir, refuser de perdre des modifications, retirer', async () => {
  const D = join(realpathSync.native(mkdtempSync(join(tmpdir(), 'copies-'))), 'site'), g = (r, a) => execFileSync('git', ['-C', r, '-c', 'user.name=E', '-c', 'user.email=e@e.fr', ...a], { encoding: 'utf8' });
  execFileSync('git', ['init', '-q', '-b', 'main', D]); writeFileSync(join(D, 'a'), '1'); g(D, ['add', '.']); g(D, ['commit', '-qm', 'x']);
  const n = new Map(), c = copies({ git: async (r, a) => g(r, a), aGit: async () => D, inscrire: d => { n.set(d, 'i' + n.size); return n.get(d); }, numero: d => n.get(d) || '', oublier() {}, auCoffre: async () => ['STRIPE_KEY'] });
  writeFileSync(join(D, '.env'), 'PORT=3000\nSTRIPE_KEY=sk_live_abcdef\nAUTRE_KEY=reste123\n'); const w = await c.copieneuve('p', 'bob/cles', true, { vite: true }).catch(() => null); if (w) { const t = readFileSync(join(dossierCopie(D, 'bob/cles'), '.env'), 'utf8'); assert.equal(t, 'PORT=3000\nSTRIPE_KEY=\nAUTRE_KEY=reste123\n'); g(D, ['worktree', 'remove', '--force', dossierCopie(D, 'bob/cles')]); } else assert.fail('worktree');
  const r = await c.copieneuve('p', 'bob/essai', true); assert.equal(r.nom, 'site-bob-essai'); const d = dossierCopie(D, 'bob/essai'); assert.ok(existsSync(join(d, 'a')));
  assert.deepEqual((await c.copies('p')).map(x => [x.b, x.principal, x.ici]), [['main', true, true], ['bob/essai', false, false]]); await assert.rejects(c.copieneuve('p', 'bob/essai', false), /existe/); await assert.rejects(c.copieneuve('p', '-x', true), /nom/);
  assert.equal((await c.copieouvre('p', d)).nom, 'site-bob-essai'); await assert.rejects(c.copieouvre('p', '/etc'), /absent/);
  writeFileSync(join(d, 'b'), '2'); await assert.rejects(c.copieretire('p', d)); assert.ok(existsSync(join(d, 'b')));
  g(d, ['add', '.']); g(d, ['commit', '-qm', 'y']); await c.copieretire('p', d); assert.ok(!existsSync(d)); await assert.rejects(c.copieretire('p', D), /absent/);
  assert.deepEqual(lireCopies('worktree /a b\0HEAD x\0detached\0\0'), [{ c: resolve('/a b') }]);
});

test('écran d’un appareil Android : ce qui se lit et où toucher, jamais un mot de passe', () => {
  const t = lireEcran(`<hierarchy><node text="Payer &amp; finir" class="android.widget.Button" content-desc="" clickable="true" password="false" bounds="[10,20][110,60]" /><node text="secret123" class="android.widget.EditText" content-desc="" clickable="true" password="true" bounds="[0,100][200,140]" /></hierarchy>`), v = JSON.stringify(t);
  assert.match(v, /Payer & finir/); assert.match(v, /60\D+40/); assert.doesNotMatch(v, /secret123/); assert.doesNotThrow(() => lireEcran('ERROR: null root node'));
});
