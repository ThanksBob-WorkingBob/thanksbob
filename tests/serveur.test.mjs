// Travail de nuit : un vrai serveur ssh sur cet ordinateur, de vraies copies de projet, une fausse IA. Rien ne sort d'ici.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync, spawn } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir, userInfo } from 'node:os';
import { join } from 'node:path';
import { reglages } from '../bureau/hebergeur.js';
import { adresse, lireEtat, panne, programme, serveur } from '../bureau/serveur.js';

const attends = ms => new Promise(r => setTimeout(r, ms));
const git = (r, a, o = {}) => new Promise((ok, non) => execFile('git', ['-C', r, '-c', 'core.quotepath=off', ...a], { maxBuffer: 2e7, env: { ...process.env, ...o.env } }, (e, out, err) => e ? non(Object.assign(new Error('git'), { dit: err })) : ok(out)));

test('adresse : rien qui ressemble à une option de ssh', () => {
  assert.deepEqual(adresse('bob@serveur.exemple.fr', 2222), ['-p', '2222', 'bob@serveur.exemple.fr']);
  assert.deepEqual(adresse('bob@[2001:db8::1]'), ['bob@2001:db8::1']);
  for (const h of ['-oProxyCommand=x', 'a b', 'bob@-x', 'x;id', 'x$(id)', '', null, 'a@b@c', 'x/y']) assert.throws(() => adresse(h), /adresse/, String(h));
  for (const p of [70000, -1, '22; id', 1.5]) assert.throws(() => adresse('x', p), /adresse/);
});
test('pannes de ssh, en un mot', () => {
  assert.equal(panne('bob@x: Permission denied (publickey).'), 'cle'); assert.equal(panne('ssh: connect to host x port 22: Connection refused'), 'injoignable');
  assert.equal(panne('Host key verification failed.'), 'empreinte'); assert.equal(panne('autre'), 'serveur');
});
test('lecture de l’état', () => {
  const b = t => Buffer.from(t).toString('base64'), i = 'abcdef012345';
  assert.deepEqual(lireEtat(`${i} fini 0 1 ${b('{"type":"result","is_error":false,"result":"C’est fait"}\n')} . `, 'claude'), { id: i, e: 'fini', change: true, r: 'C’est fait', o: '', m: '' });
  assert.equal(lireEtat(`${i} fini 1 0  . ${b('claude: not found')}`, 'claude').m, 'claude: not found');
  assert.equal(lireEtat(`${i} fini 0 0 ${b('{"type":"result","is_error":true,"result":"usage limit reached"}')} . `, 'claude').e, 'rate');
  assert.equal(lireEtat(`${i} marche - 0  . `, 'codex').e, 'marche'); assert.equal(lireEtat('bruit du serveur', 'claude'), null);
});
test('le modèle ne peut pas porter de commande', () => assert.throws(() => programme('abcdef012345', 'claude', '$(id)', 'x')));

// ---------- De bout en bout ----------
const SSHD = ['/usr/sbin/sshd', '/usr/local/sbin/sshd'].find(existsSync), possible = process.platform !== 'win32' && !!SSHD;
const D = mkdtempSync(join(tmpdir(), 'nuit-')), PORT = 20000 + Math.floor(Math.random() * 20000), MOI = userInfo().username, ici = realpathSync(D);
let demon, avant, S, r;
if (possible) {
  before(async () => {
    avant = process.env.PATH; const bin = join(D, 'bin'), chez = join(D, 'chez'); for (const x of [bin, chez, join(chez, '.local/bin')]) mkdirSync(x, { recursive: true });
    for (const k of ['hote', 'cle']) execFileSync('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-f', join(D, k)]);
    writeFileSync(join(D, 'permises'), readFileSync(join(D, 'cle.pub'))); if (process.getuid() === 0) mkdirSync('/run/sshd', { recursive: true });
    // Le serveur a son propre dossier personnel, pour ne rien écrire dans celui d'ici.
    writeFileSync(join(D, 'sshd.conf'), `Port ${PORT}\nListenAddress 127.0.0.1\nHostKey ${D}/hote\nAuthorizedKeysFile ${D}/permises\nPidFile none\nStrictModes no\nPasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin yes\nSetEnv HOME=${chez}\n`);
    demon = spawn(SSHD, ['-D', '-e', '-f', join(D, 'sshd.conf')], { stdio: 'ignore' });
    const vrai = execFileSync('sh', ['-c', 'command -v ssh'], { encoding: 'utf8' }).trim();
    writeFileSync(join(bin, 'ssh'), `#!/bin/sh\nexec ${vrai} -F /dev/null -i ${D}/cle -o IdentitiesOnly=yes -o UserKnownHostsFile=${D}/connus "$@"\n`); chmodSync(join(bin, 'ssh'), 0o755);
    process.env.PATH = bin + ':' + avant;
    // La fausse IA : elle écrit ce que le message demande.
    writeFileSync(join(chez, '.local/bin/claude'), `#!/bin/sh
[ "$1" = --version ] && { echo '9.9.9 (Faux)'; exit; }
[ "$1" = auth ] && exit 0
M=$(cat)
case "$M" in *lent*) echo $$ > "$HOME/lent"; exec sleep 60;; *panne*) echo "boum" >&2; exit 3;; esac
case "$M" in *rien*) ;; *) echo "$M" > nuit.txt; sed 's/un/UN/' a.txt > a.neuf && mv a.neuf a.txt; rm -f vieux.txt; ls -A > vu.txt; mkdir -p node_modules && echo x > node_modules/x;; esac
echo '{"type":"result","is_error":false,"result":"Fait cette nuit","session_id":"s"}'
`); chmodSync(join(chez, '.local/bin/claude'), 0o755);
    r = join(ici, 'projet'); mkdirSync(r); await git(r, ['init', '-q', '-b', 'main']); await git(r, ['config', 'user.name', 'Essai']); await git(r, ['config', 'user.email', 'essai@exemple.fr']);
    writeFileSync(join(r, 'a.txt'), 'un\ndeux\ntrois\n'); writeFileSync(join(r, 'vieux.txt'), 'x\n'); await git(r, ['add', '-A']); await git(r, ['commit', '-qm', 'Début']);
    writeFileSync(join(r, 'a.txt'), 'un\ndeux\ntrois\nquatre\n'); writeFileSync(join(r, 'pas-enregistre.txt'), 'neuf\n'); writeFileSync(join(r, '.env'), 'CLE=secret\n');
    S = serveur({ git }); for (let i = 0; i < 50; i++) { try { await S.voir(H, PORT); break; } catch { await attends(100); } }
  });
  after(() => { demon?.kill(); process.env.PATH = avant; rmSync(D, { recursive: true, force: true }); });
}
const H = MOI + '@127.0.0.1', fini = async id => { for (let i = 0; i < 100; i++) { const [x] = await S.etat(H, PORT, [[id, 'claude']]); if (x.e !== 'marche') return x; await attends(100); } throw new Error('trop long'); };
const refs = async () => (await git(r, ['for-each-ref', '--format=%(refname)'])).trim().split('\n');
const o = { skip: !possible && 'pas de serveur ssh sur cet ordinateur' };

test('le serveur dit ce qu’il a', o, async () => { const v = await S.voir(H, PORT); assert.ok(v.nom && v.git === '1' && v.claude === '9.9.9 (Faux)' && v.claudeok === '1'); });
test('un serveur loué : sa clé et son empreinte à part, même dans un dossier avec une espace', o, async () => {
  const d = join(D, 'Jean Luc'), f = join(d, 'ssh.conf'), bin = process.env.PATH; mkdirSync(d); writeFileSync(join(d, 'cle'), readFileSync(join(D, 'cle')), { mode: 0o600 }); writeFileSync(f, reglages(d));
  process.env.PATH = avant; try { const v = await serveur({ git, conf: h => h === H ? f : '' }).voir(H, PORT); assert.ok(v.nom); assert.ok(existsSync(join(d, 'connus'))); } finally { process.env.PATH = bin; }
});
test('un travail part, continue seul et revient dans les fichiers', o, async () => {
  const id = 'aaaaaaaaaaa1', etat = await git(r, ['status', '--porcelain']);
  await S.confier(H, PORT, id, 'claude', r, 'Écris "ça" ; $(touch pirate) `id`');
  assert.equal(await git(r, ['status', '--porcelain']), etat, 'les fichiers d’ici ne bougent pas pendant l’envoi');
  const x = await fini(id); assert.deepEqual([x.e, x.change, x.r], ['fini', true, 'Fait cette nuit']);
  writeFileSync(join(r, 'pas-enregistre.txt'), 'neuf, changé entre-temps\n');
  const y = await S.rapporter(H, PORT, id, r); assert.equal(y.branche, '');
  assert.deepEqual(y.l.sort(), ['a.txt', 'nuit.txt', 'vieux.txt', 'vu.txt']);
  assert.equal(readFileSync(join(r, 'nuit.txt'), 'utf8'), 'Écris "ça" ; $(touch pirate) `id`\n', 'le message arrive mot pour mot');
  assert.equal(readFileSync(join(r, 'a.txt'), 'utf8'), 'UN\ndeux\ntrois\nquatre\n'); assert.ok(!existsSync(join(r, 'vieux.txt')) && !existsSync(join(r, 'node_modules')));
  assert.equal(readFileSync(join(r, 'pas-enregistre.txt'), 'utf8'), 'neuf, changé entre-temps\n');
  const vu = readFileSync(join(r, 'vu.txt'), 'utf8'); assert.ok(/pas-enregistre\.txt/.test(vu) && !/\.env/.test(vu), 'les fichiers nouveaux partent, pas les clés');
  assert.deepEqual(await refs(), ['refs/heads/main']); assert.equal((await S.etat(H, PORT, [[id, 'claude']]))[0].e, 'absent', 'la copie du serveur est effacée');
});
test('des fichiers changés ici entre-temps : le travail reste dans une branche', o, async () => {
  const id = 'aaaaaaaaaaa2'; writeFileSync(join(r, 'a.txt'), 'un\ndeux\ntrois\n'); await S.confier(H, PORT, id, 'claude', r, 'Encore'); await fini(id);
  writeFileSync(join(r, 'a.txt'), 'autre chose\n'); const y = await S.rapporter(H, PORT, id, r);
  assert.equal(y.branche, 'bob/' + id); assert.equal(readFileSync(join(r, 'a.txt'), 'utf8'), 'autre chose\n');
  assert.equal(await git(r, ['show', `bob/${id}:a.txt`]), 'UN\ndeux\ntrois\n');
});
test('rien de changé, une panne, un arrêt', o, async () => {
  await Promise.all([['aaaaaaaaaaa3', 'rien'], ['aaaaaaaaaaa4', 'panne']].map(([id, m]) => S.confier(H, PORT, id, 'claude', r, m)));
  const a = await fini('aaaaaaaaaaa3'); assert.deepEqual([a.e, a.change], ['fini', false]);
  const b = await fini('aaaaaaaaaaa4'); assert.deepEqual([b.e, b.m], ['rate', 'boum']);
  await S.confier(H, PORT, 'aaaaaaaaaaa5', 'claude', r, 'lent'); await attends(500); assert.equal((await S.etat(H, PORT, [['aaaaaaaaaaa5', 'claude']]))[0].e, 'marche');
  for (const i of [3, 4, 5]) await S.effacer(H, PORT, 'aaaaaaaaaaa' + i, r);
  assert.equal((await S.etat(H, PORT, [['aaaaaaaaaaa5', 'claude']]))[0].e, 'absent'); assert.ok(!(await refs()).some(x => x.startsWith('refs/bob/')));
  const n = +readFileSync(join(D, 'chez/lent'), 'utf8'); assert.ok(n > 1); assert.throws(() => process.kill(n, 0), /ESRCH/, 'plus rien ne tourne');
});
test('mauvaise clé, serveur éteint', o, async () => {
  writeFileSync(join(D, 'permises'), ''); await assert.rejects(S.voir(H, PORT), /cle/);
  await assert.rejects(S.voir(H, 1), /injoignable/);
});
