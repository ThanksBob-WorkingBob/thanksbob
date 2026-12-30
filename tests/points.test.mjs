import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { points } from '../bureau/points.js';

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
