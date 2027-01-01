import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { MAX, points } from '../bureau/points.js';

const neuf = () => mkdtempSync(join(tmpdir(), 'point-'));
const fichiers = (d, r = d) => readdirSync(d, { withFileTypes: true }).flatMap(x => x.isDirectory() ? ['node_modules', '.git'].includes(x.name) ? [] : fichiers(join(d, x.name), r) : [{ p: relative(r, join(d, x.name)).replaceAll('\\', '/'), t: statSync(join(d, x.name)).size }]);

test('points de retour : les fichiers reviennent, le dépôt et les secrets ne bougent pas', async () => {
  const d = neuf(), o = neuf(), P = points({ ou: () => o, racine: async () => d, liste: async () => ({ l: fichiers(d) }), caches: new Set(['.git', 'node_modules']) }), e = (p, t) => writeFileSync(join(d, p), t), l = p => readFileSync(join(d, p), 'utf8');
  mkdirSync(join(d, 'src')); e('src/a.js', 'un\r\ndeux\n'); e('b c [1].txt', 'b'); e('.env', 'CLE=1'); e('.gitattributes', '* text=auto eol=lf\n*.js filter=mal\n');
  const a = await P.point('id1'); assert.match(a, /^[0-9a-f]{40}$/); assert.equal(await P.point('id1'), a, 'rien n’a changé : le même point');
  e('src/a.js', 'autre'); rmSync(join(d, 'b c [1].txt')); e('neuf.js', 'x'); e('.env', 'CLE=2');
  assert.deepEqual((await P.pointvoir('id1', a)).map(x => x.e + ' ' + x.p).sort(), ['A b c [1].txt', 'D neuf.js', 'M src/a.js']);
  const r = await P.pointva('id1', a); assert.equal(l('src/a.js'), 'un\r\ndeux\n'); assert.equal(l('b c [1].txt'), 'b'); assert.ok(!existsSync(join(d, 'neuf.js'))); assert.equal(l('.env'), 'CLE=2', 'les secrets restent');
  await P.pointva('id1', r.avant); assert.equal(l('src/a.js'), 'autre'); assert.equal(l('neuf.js'), 'x'); assert.ok(!existsSync(join(d, 'b c [1].txt')));
  assert.ok(!existsSync(join(d, '.git')), 'rien n’est ajouté dans le dossier');
  await assert.rejects(P.pointva('id1', 'HEAD'), /point/); await assert.rejects(P.pointva('id1', 'a'.repeat(40)), /point/);
});

test('point en cours : ce qui écrit attend qu’il soit pris, un autre dossier n’attend pas', async () => {
  const d = neuf(), o = neuf(); let lacher; const porte = new Promise(r => { lacher = r; }), P = points({ ou: () => o, racine: async () => d, liste: async () => { await porte; return { l: fichiers(d) }; }, caches: new Set(['.git']) });
  writeFileSync(join(d, 'a.js'), 'avant'); const p = P.point('id1'); let ecrit = 0; const e = P.pointfini('id1').then(() => { ecrit = 1; writeFileSync(join(d, 'a.js'), 'après'); });
  await P.pointfini('id2'); await new Promise(r => setTimeout(r, 60)); assert.equal(ecrit, 0); lacher(); const n = await p; await e; assert.equal(readFileSync(join(d, 'a.js'), 'utf8'), 'après');
  assert.equal(await P.pointlire('id1', n, 'a.js'), 'avant');
});

// Un point qui n'est pas pris, ou qui ne garde pas tout, se dit : la personne ne le découvre pas en voulant revenir en arrière.
const sortie = async f => { const avant = console.error, l = []; console.error = (...a) => l.push(a.join(' ')); try { await f(); } finally { console.error = avant; } return l.join('\n'); };
const git = (d, ...a) => execFileSync('git', ['-c', 'user.name=a', '-c', 'user.email=a@a', '-c', 'commit.gpgsign=false', ...a], { cwd: d, stdio: 'pipe' });

test('point non pris : trop de fichiers, la raison est rendue et écrite au journal', async () => {
  const d = neuf(), o = neuf(), P = points({ ou: () => o, racine: async () => d, liste: async () => ({ l: fichiers(d) }), caches: new Set(['.git']), max: 3 });
  for (const n of 'abc') writeFileSync(join(d, n + '.js'), n); assert.match(await P.point('id1'), /^[0-9a-f]{40}$/); assert.equal(await P.pointdit('id1'), null);
  writeFileSync(join(d, 'd.js'), 'd'); let c; const j = await sortie(async () => { c = await P.point('id1'); });
  assert.equal(c, ''); assert.deepEqual(await P.pointdit('id1'), { c: 'gros', n: 3 }); assert.match(j, /point non pris \(plus de 3 fichiers\)/);
  rmSync(join(d, 'd.js')); assert.match(await P.point('id1'), /^[0-9a-f]{40}$/); assert.equal(await P.pointdit('id1'), null, 'le dossier redevenu petit : plus de raison');
  const Q = points({ ou: () => o, racine: async () => d, liste: async () => ({ l: [], plein: true }), caches: new Set(['.git']) }); await sortie(async () => assert.equal(await Q.point('id2'), '')); assert.equal((await Q.pointdit('id2')).c, 'gros');
  assert.ok(MAX >= 15000, 'la limite ne baisse pas');
});

test('point partiel : les dépôts dans le dépôt et les fichiers ignorés ne sont pas gardés, et c’est dit', async () => {
  const d = neuf(), o = neuf(), P = points({ ou: () => o, racine: async () => d, liste: async () => ({ l: fichiers(d) }), caches: new Set(['.git']) });
  writeFileSync(join(d, 'a.js'), 'a'); const simple = await P.point('id1'); assert.deepEqual(await P.pointlimites('id1', simple), { sous: [], n: 0, ignores: false });
  mkdirSync(join(d, 'lib/dedans'), { recursive: true }); writeFileSync(join(d, 'lib/dedans/x.js'), 'un'); git(join(d, 'lib/dedans'), 'init', '-q'); git(join(d, 'lib/dedans'), 'add', '.'); git(join(d, 'lib/dedans'), 'commit', '-qm', 'x');
  mkdirSync(join(d, 'vide')); git(join(d, 'vide'), 'init', '-q'); writeFileSync(join(d, 'vide/y.js'), 'un');
  writeFileSync(join(d, '.gitignore'), 'base.sqlite\n'); writeFileSync(join(d, 'base.sqlite'), 'un');
  let c; const j = await sortie(async () => { c = await P.point('id1'); }); assert.match(c, /^[0-9a-f]{40}$/, 'le point se prend quand même'); assert.match(j, /point partiel : .*vide/);
  assert.equal(await sortie(() => P.point('id1')), '', 'le journal ne le répète pas à chaque message');
  const lim = await P.pointlimites('id1', c); assert.deepEqual(lim.sous.sort(), ['lib/dedans', 'vide']); assert.equal(lim.n, 2); assert.equal(lim.ignores, true);
  for (const p of ['lib/dedans/x.js', 'vide/y.js', 'base.sqlite']) writeFileSync(join(d, p), 'deux'); writeFileSync(join(d, 'a.js'), 'b');
  await sortie(() => P.pointva('id1', c)); assert.equal(readFileSync(join(d, 'a.js'), 'utf8'), 'a');
  for (const p of ['lib/dedans/x.js', 'vide/y.js', 'base.sqlite']) assert.equal(readFileSync(join(d, p), 'utf8'), 'deux', p + ' : non gardé, donc non touché');
  assert.ok(existsSync(join(d, 'lib/dedans/.git/HEAD')), 'le dépôt du dedans reste entier');
});

test('verrou resté après un arrêt brutal : retiré s’il est vieux, dit s’il est récent, et le message de Git est lu', async () => {
  const d = neuf(), o = neuf(), P = points({ ou: () => o, racine: async () => d, liste: async () => ({ l: fichiers(d) }), caches: new Set(['.git']) }), G = join(o, 'points', 'id1'), v = join(G, 'index.lock');
  writeFileSync(join(d, 'a.js'), 'a'); const a = await P.point('id1'); writeFileSync(join(d, 'a.js'), 'b');
  writeFileSync(v, ''); let c; let j = await sortie(async () => { c = await P.point('id1'); });
  assert.equal(c, '', 'un verrou récent peut être celui d’une commande en cours : il reste'); assert.ok(existsSync(v));
  const dit = await P.pointdit('id1'); assert.equal(dit.c, 'verrou'); assert.match(dit.dit, /index\.lock/, 'le message de Git, pas la ligne de commande'); assert.doesNotMatch(dit.dit, /core\.quotepath|hint:/); assert.match(j, /point non pris \(verrou récent\) : .*index\.lock/);
  utimesSync(v, new Date(Date.now() - 6e5), new Date(Date.now() - 6e5)); j = await sortie(async () => { c = await P.point('id1'); });
  assert.match(c, /^[0-9a-f]{40}$/); assert.notEqual(c, a); assert.ok(!existsSync(v)); assert.equal(await P.pointdit('id1'), null); assert.match(j, /verrou resté, retiré/);
  // Un verrou dans le dossier de la personne n'est jamais touché, et n'empêche rien.
  mkdirSync(join(d, '.git')); writeFileSync(join(d, '.git', 'index.lock'), ''); utimesSync(join(d, '.git', 'index.lock'), new Date(Date.now() - 6e5), new Date(Date.now() - 6e5));
  writeFileSync(join(d, 'a.js'), 'c'); assert.match(await P.point('id1'), /^[0-9a-f]{40}$/); assert.ok(existsSync(join(d, '.git', 'index.lock')));
  // Vieux verrou sur une référence, pendant « Revenir en arrière » : même soin.
  mkdirSync(join(G, 'refs', 'points'), { recursive: true }); writeFileSync(v, ''); utimesSync(v, new Date(Date.now() - 6e5), new Date(Date.now() - 6e5));
  await sortie(async () => { await P.pointva('id1', a); }); assert.equal(readFileSync(join(d, 'a.js'), 'utf8'), 'a');
});

test('Git refuse pour une autre raison : le point n’est pas pris, sa raison est gardée', async () => {
  const d = neuf(), o = neuf(), P = points({ ou: () => o, racine: async () => d, liste: async () => ({ l: fichiers(d) }), caches: new Set(['.git']) });
  writeFileSync(join(d, 'a.js'), 'a'); await P.point('id1'); writeFileSync(join(o, 'points', 'id1', 'index'), 'cassé'); writeFileSync(join(d, 'a.js'), 'b');
  let c; const j = await sortie(async () => { c = await P.point('id1'); }); assert.equal(c, ''); const dit = await P.pointdit('id1'); assert.equal(dit.c, 'git'); assert.match(dit.dit, /index/); assert.match(j, /point non pris \(Git a refusé\)/);
});
