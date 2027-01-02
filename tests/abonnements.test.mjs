// Ce qui relie les abonnements Claude et ChatGPT à Working Bob : le protocole de Codex, la passerelle des outils, l'espace de travail, la réponse proposée, la part d'une limite.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { appliquerDiff, causeCodex, deballer, nette as netteOrdi, recente, terminalNu } from '../bureau/codex-serveur.js';
import { espaces, nomDossier } from '../bureau/espace.js';
import { passerelle } from '../bureau/passerelle.js';
import { nette } from '../docs/js/suite.js';
import { causeCli } from '../docs/js/regles-wb.js';
import { etat, noterLims, part, parts } from '../docs/js/dehors.js';

const mcp = createRequire(import.meta.url)('./faux-mcp.cjs'), neuf = n => mkdtempSync(join(tmpdir(), n));

test('Codex : la commande est jugée sans l’enveloppe du terminal', () => {
  assert.equal(deballer('/bin/bash -lc "cat .env"').cmd, 'cat .env'); assert.equal(deballer("/bin/zsh -lc 'ls -la'").cmd, 'ls -la'); assert.equal(deballer('npm test').cmd, 'npm test');
  for (const c of ['bash', '/bin/bash', 'python3', '/usr/bin/python3 -i', 'node', 'sqlite3']) assert.ok(terminalNu(c), c); for (const c of ['npm test', 'node -p 1', 'bash essai.sh', 'python3 essai.py', 'node essai.js', 'ruby -v x.rb']) assert.ok(!terminalNu(c), c);
});
test('Codex : un changement se relit d’après le fichier du disque, ou se refuse', () => {
  assert.equal(appliquerDiff('a\nb\nc\n', '@@ -1,3 +1,3 @@\n a\n-b\n+B\n c\n'), 'a\nB\nc\n');
  let r; try { r = appliquerDiff('x\ny\n', '@@ -1,3 +1,3 @@\n a\n-b\n+B\n c\n'); } catch { r = null; } assert.ok(r === null || r === undefined, 'un diff qui ne colle pas ne s’applique jamais');
});
test('Codex : version minimale et causes d’une panne', () => {
  assert.ok(recente('x/0.180.0')); assert.ok(recente('x/0.150.0')); assert.ok(!recente('x/0.149.9')); assert.ok(recente('x/1.0.0'));
  assert.notEqual(causeCodex('usageLimitExceeded'), causeCodex('serverOverloaded')); assert.equal(causeCodex('unauthorized'), 'connexion'); assert.equal(causeCodex('nouveau'), '');
});
test('une panne d’abonnement dit d’où elle vient', () => {
  const l = ["You've hit your limit · resets in 2 hours", 'API Error: 529 Overloaded', 'getaddrinfo ENOTFOUND api.anthropic.com'].map(causeCli); assert.equal(new Set(l).size, 3); assert.ok(l.every(Boolean)); assert.equal(causeCli('xyz'), '');
});
test('la passerelle : ses outils, avec son jeton seulement, et jamais depuis une page web', async () => {
  const P = await passerelle().ouvre([{ nom: 'dire', dit: 'Says.', schema: { type: 'object', properties: { t: { type: 'string' } } } }], async (n, e) => ({ t: n + ':' + e.t }));
  try {
    assert.match(P.url, /^http:\/\/127\.0\.0\.1:/); assert.deepEqual((await mcp(P)).noms, ['dire']); assert.equal((await mcp(P, 'dire', { t: 'é' })).s, 'dire:é');
    const q = h => fetch(P.url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' }).then(r => r.status);
    assert.ok(await q({}) >= 400); assert.ok(await q({ Authorization: 'Bearer faux' }) >= 400); assert.ok(await q({ Authorization: 'Bearer ' + P.jeton, Origin: 'https://exemple.fr' }) >= 400);
  } finally { P.fin(); }
});
test('l’espace d’une discussion : enregistrer ne remplace rien, ranger ne touche qu’aux discussions supprimées', async () => {
  const d = neuf('esp-'), sortie = neuf('sortie-'), jetes = [], r = {}, e = espaces({ ou: () => d, inscrire: (x, f) => { r[f] = x; return f; }, racine: async f => r[f], place: async (x, p) => join(x, p), choisirFichier: async () => join(sortie, 'copie.txt'), choisirDossier: async () => sortie, jeter: async x => { jetes.push(x); }, telechargements: () => sortie });
  await e.espace('12'); await e.espace('34'); await assert.rejects(e.espace('../x')); writeFileSync(join(r['12'], 'a.txt'), 'un');
  assert.equal(await e.enregistrersous('12', 'a.txt'), 'copie.txt'); assert.equal(readFileSync(join(sortie, 'copie.txt'), 'utf8'), 'un');
  const u = await e.enregistrertout('12', 'Mon café'), v = await e.enregistrertout('12', 'Mon café'); assert.notEqual(u, v); assert.ok(existsSync(join(u, 'a.txt')) && existsSync(join(v, 'a.txt')));
  await e.espacesranges(['12']); assert.deepEqual(jetes, [], 'un dossier du jour reste'); const hier = new Date(Date.now() - 2 * 864e5); for (const x of ['12', '34']) utimesSync(r[x], hier, hier);
  await e.espacesranges(['12']); assert.deepEqual(jetes, [r['34']]); await assert.rejects(e.espacesranges(null));
  assert.ok(!/[\\/:*?"<>|]/.test(nomDossier('a/b:c*?"<>|'))); assert.ok(nomDossier('')); mkdirSync(sortie, { recursive: true });
});
test('la réponse proposée : une ligne courte, ou rien ; la même règle sur la page et sur l’ordinateur', () => {
  for (const n of [nette, netteOrdi]) { assert.equal(n('« Lance les essais »'), 'Lance les essais'); assert.equal(n('NONE'), ''); assert.equal(n('a\nb'), ''); assert.equal(n('x'.repeat(200)), ''); assert.equal(n(null), ''); }
});
test('la part d’une discussion dans une limite', () => {
  const t = Date.now(), g = (o, ts = t - 6e4) => ({ me: false, ts, u: { id: 'cli-claude~x', i: 0, c: 0, w: 0, o } }), a = { ms: [g(100)] }, b = { ms: [g(300), g(9999, t - 9 * 36e5)] }, l = { k: '5h', pc: 40, fin: t + 36e5 };
  assert.equal(Math.round(part(a, [a, b], 'claude', l, t)), 10); assert.equal(part(a, [a, b], 'codex', l, t), null); assert.equal(part(a, [a], 'claude', { ...l, fin: t - 1 }, t), null); assert.equal(part(a, [a], 'claude', { k: '', pc: 9, fin: t + 1 }, t), null);
  noterLims('claude', { plan: 'max', l: [l, { k: '7j', n: 'Opus', pc: 5, fin: t + 864e5 }] }); noterLims('claude', { l: [{ ...l, pc: 50 }] }); assert.equal(etat().lims.claude.plan, 'max'); assert.equal(etat().lims.claude.l.length, 2); assert.equal(parts(a, [a, b], 'claude').length, 1);
});
