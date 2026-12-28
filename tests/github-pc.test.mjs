// Connexion GitHub de l'ordinateur (bureau/github.js), avec de faux programmes « gh » et « git ».
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { githubPC, PAGE_CODE } from '../bureau/github.js';

const CLE = 'gho_' + 'a'.repeat(36), saute = process.platform === 'win32' && 'faux programmes en sh';
async function jouer(progs, { oui = true, pendant } = {}) {
  const d = mkdtempSync(join(tmpdir(), 'gh-')), avant = process.env.PATH, vu = { dire: [], ouvert: [], demandes: 0 };
  for (const [n, s] of Object.entries(progs)) writeFileSync(join(d, n), `#!/bin/sh\ncd "${d}"\n${s}\n`, { mode: 0o755 });
  process.env.PATH = d;
  try {
    const g = githubPC({ ou: () => d, ouvrir: u => vu.ouvert.push(u), demander: async () => { vu.demandes++; return oui; }, dire: x => { vu.dire.push(x); if (x.code) pendant?.(d, g); }, temps: 5000 });
    vu.cle = await g.connecter().catch(e => 'erreur ' + e.message); return vu;
  } finally { process.env.PATH = avant; }
}
const GH = `case "$2" in token) [ -f ok ] && echo ${CLE} || exit 1;; login) echo '! First copy your one-time code: AB12-CD34' >&2; i=0; while [ ! -f ok ] && [ $i -lt 60 ]; do /bin/sleep 0.05; i=$((i+1)); done; [ -f ok ];; esac`;

test('GitHub sur PC : la connexion de gh est reprise après accord', { skip: saute }, async () => {
  const p = { gh: `echo ${CLE}` }, a = await jouer(p), b = await jouer(p, { oui: false });
  assert.equal(a.cle, CLE); assert.equal(a.demandes, 1); assert.equal(b.cle, null);
});
test('GitHub sur PC : celle de Git aussi', { skip: saute }, async () => {
  const v = await jouer({ git: `case "$*" in *fill*) printf 'username=x\\npassword=${CLE}\\n';; esac` });
  assert.equal(v.cle, CLE); assert.equal(v.demandes, 1);
});
test('GitHub sur PC : Git pour Windows ouvre le navigateur, puis retient la connexion', { skip: saute }, async () => {
  const v = await jouer({ git: `case "$*" in *config*) echo manager;; *approve*) /bin/cat > garde;; *fill*) [ "$GCM_INTERACTIVE $GCM_GITHUB_AUTHMODES" = "auto browser" ] && printf 'username=x\\npassword=${CLE}\\n' || exit 1;; esac` });
  assert.equal(v.cle, CLE); assert.deepEqual(v.dire, [{ attend: 1 }]); assert.equal(v.demandes, 0);
});
test('GitHub sur PC : sinon gh donne un code à recopier', { skip: saute }, async () => {
  const v = await jouer({ gh: GH }, { pendant: d => writeFileSync(join(d, 'ok'), '') });
  assert.equal(v.cle, CLE); assert.deepEqual(v.dire, [{ code: 'AB12-CD34' }]); assert.deepEqual(v.ouvert, [PAGE_CODE]);
});
test('GitHub sur PC : annuler arrête l’attente', { skip: saute }, async () => {
  const t = Date.now(), v = await jouer({ gh: GH.replace('-lt 60', '-lt 2000') }, { pendant: (d, g) => g.arreter() });
  assert.equal(v.cle, null); assert.ok(Date.now() - t < 3000);
});
test('GitHub sur PC : sans gh ni Git, l’application le dit', { skip: saute }, async () => { assert.equal((await jouer({})).cle, 'erreur sansgithub'); });
