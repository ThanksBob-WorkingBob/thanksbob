// La reprise des données de l'ancien dossier (bureau/ancien.js) : par copie, une seule fois, jamais à moitié.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { hostname, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { ENCOURS, GROS, TEMOIN, habite, noter, occupe, prevoir, reprendre } from '../bureau/ancien.js';

const lieu = () => mkdtempSync(join(tmpdir(), 'bob-ancien-'));
const e = (d, f, t = f) => { mkdirSync(dirname(join(d, f)), { recursive: true }); writeFileSync(join(d, f), t); };
/** Tout ce qu'un dossier contient, octet pour octet. */
const photo = d => readdirSync(d, { recursive: true, withFileTypes: true }).filter(x => x.isFile()).map(x => { const f = join(x.parentPath, x.name); return f.slice(d.length) + ' ' + createHash('sha256').update(readFileSync(f)).digest('hex') + ' ' + statSync(f).mode; }).sort().join('\n');
const ancien = () => {
  const d = join(lieu(), 'Thanks Bob');
  e(d, 'IndexedDB/bob_thanksbob_0.indexeddb.leveldb/000003.log', 'discussion'); e(d, 'IndexedDB/bob_thanksbob_0.indexeddb.leveldb/LOCK', '');
  e(d, 'Local Storage/leveldb/000005.ldb', 'réglage'); e(d, 'accords.json', '{"v":2,"micro":true}'); e(d, 'dossiers.json', '{"a":{"c":"/chez/moi/depot"}}');
  e(d, 'Local State', '{"os_crypt":{}}'); e(d, 'langues/choisie', 'ja'); e(d, 'points/a/objects/pack/pack-1.pack', Buffer.alloc(GROS + 5, 3)); e(d, 'points/a/HEAD', 'ref');
  e(d, 'File System/000/t/00/00000001', Buffer.alloc(2 * GROS, 7)); e(d, 'File System/Origins/000004.log', Buffer.alloc(GROS + 1, 1));
  e(d, 'Service Worker/CacheStorage/x/y/ab_0', Buffer.alloc(GROS, 5)); e(d, 'Service Worker/CacheStorage/x/y/index', 'i'); e(d, 'Service Worker/ScriptCache/s', 's');
  e(d, 'serveur-loue/ssh.conf', `Host *\n  IdentityFile "${d.replace(/\\/g, '/')}/serveur-loue/cle"\n`); e(d, 'serveur-loue/cle', 'secret'); e(d, 'mcp.json', JSON.stringify({ c: join(d, 'skills', 'x') }));
  for (const n of ['Cache/c', 'Code Cache/js/c', 'GPUCache/g', 'Crashpad/r', 'journaux/j.log', 'Session Storage/s', 'Partitions/navigateur/Cache/c', 'cli-images/i.png', 'fenetre.json', 'dossiers.json.part']) e(d, n);
  e(d, 'Partitions/navigateur/Cookies', 'biscuit'); e(d, 'fenetre-working.json', '{"x":1}');
  e(d, 'sans-projet/logs/a.txt', 'à la personne'); e(d, 'points/a/logs/HEAD', 'journal de Git'); e(d, 'sans-projet/Cache/index', 'aussi');
  return d;
};

test('reprise : tout ce qui compte est copié, rien n’est pris aux caches, et l’ancien dossier reste tel quel', () => {
  const a = ancien(), n = join(dirname(a), 'Working Bob'), avant = photo(a);
  assert.equal(prevoir(n, a), 'copier');
  const r = reprendre(a, n);
  assert.equal(photo(a), avant, 'l’ancien dossier, octet pour octet'); assert.deepEqual(readdirSync(dirname(a)).sort(), ['Thanks Bob', 'Working Bob'], 'rien ne traîne à côté');
  for (const f of ['IndexedDB/bob_thanksbob_0.indexeddb.leveldb/000003.log', 'Local Storage/leveldb/000005.ldb', 'accords.json', 'dossiers.json', 'Local State', 'langues/choisie', 'points/a/HEAD', 'Partitions/navigateur/Cookies', 'fenetre-working.json', 'serveur-loue/cle'])
    assert.deepEqual(readFileSync(join(n, f)), readFileSync(join(a, f)), f);
  for (const f of ['sans-projet/logs/a.txt', 'points/a/logs/HEAD', 'sans-projet/Cache/index']) assert.deepEqual(readFileSync(join(n, f)), readFileSync(join(a, f)), f + ' : plus bas, un nom de cache est un fichier comme un autre');
  for (const f of ['Cache', 'Code Cache', 'GPUCache', 'Crashpad', 'journaux', 'Session Storage', 'Partitions/navigateur/Cache', 'cli-images', 'fenetre.json', 'dossiers.json.part', 'Service Worker/ScriptCache', ENCOURS]) assert.ok(!existsSync(join(n, f)), f);
  // Les très gros fichiers ne sont pas doublés : le disque les partage. Ce qu'une application réécrit sur place est toujours une vraie copie.
  const meme = f => statSync(join(n, f)).ino === statSync(join(a, f)).ino;
  assert.ok(meme('File System/000/t/00/00000001') && meme('Service Worker/CacheStorage/x/y/ab_0') && meme('points/a/objects/pack/pack-1.pack')); assert.ok(!meme('File System/Origins/000004.log') && !meme('IndexedDB/bob_thanksbob_0.indexeddb.leveldb/000003.log'));
  assert.equal(r.lies, 3); assert.deepEqual(r.sans, []);
  // Les chemins écrits dans nos fichiers suivent le dossier.
  assert.ok(readFileSync(join(n, 'serveur-loue/ssh.conf'), 'utf8').includes(n.replace(/\\/g, '/') + '/serveur-loue/cle')); assert.equal(JSON.parse(readFileSync(join(n, 'mcp.json'), 'utf8')).c, join(n, 'skills', 'x'));
  assert.equal(JSON.parse(readFileSync(join(n, 'dossiers.json'), 'utf8')).a.c, '/chez/moi/depot', 'un dépôt de la personne ne bouge pas');
  // Une seule fois.
  const t = JSON.parse(readFileSync(join(n, TEMOIN), 'utf8')); assert.ok(t.fait && t.de === a); assert.equal(prevoir(n, a), 'rien');
});

test('reprise : quand il n’y a rien à reprendre, ou quand le nouveau dossier a déjà servi, rien ne se fait', () => {
  const a = ancien(), n = join(dirname(a), 'Working Bob');
  assert.equal(prevoir(n, ''), 'rien'); assert.equal(prevoir(n, join(dirname(a), 'absent')), 'rien');
  const vide = join(lieu(), 'Thanks Bob'); e(vide, 'Cache/c'); assert.equal(habite(vide), false); assert.equal(prevoir(n, vide), 'rien');
  e(n, 'Crashpad/r'); assert.equal(prevoir(n, a), 'copier', 'un dossier où l’application n’a rien écrit est encore neuf');
  e(n, 'IndexedDB/x/1.log'); assert.equal(prevoir(n, a), 'rien', 'des discussions sans témoin : elles restent');
  noter(n, { attend: 'hier' }); assert.equal(prevoir(n, a), 'proposer'); noter(n, { jamais: 'hier' }); assert.equal(prevoir(n, a), 'rien'); noter(n, { demande: 'hier' }); assert.equal(prevoir(n, a), 'copier');
});

test('reprise demandée après avoir continué sans : ce qui a été fait depuis est mis de côté, jamais effacé', () => {
  const a = ancien(), n = join(dirname(a), 'Working Bob'), avant = photo(a);
  e(n, 'IndexedDB/bob_thanksbob_0.indexeddb.leveldb/000003.log', 'faite depuis'); e(n, 'accords.json', '{"v":2}'); e(n, 'Cache/c'); noter(n, { demande: 'hier' });
  const r = reprendre(a, n, { date: new Date('2027-01-02T03:04:05.678Z') }), cote = join(n, 'avant-reprise-2027-01-02T03-04-05-678Z');
  assert.equal(readFileSync(join(n, 'IndexedDB/bob_thanksbob_0.indexeddb.leveldb/000003.log'), 'utf8'), 'discussion'); assert.equal(readFileSync(join(cote, 'IndexedDB/bob_thanksbob_0.indexeddb.leveldb/000003.log'), 'utf8'), 'faite depuis'); assert.equal(readFileSync(join(cote, 'accords.json'), 'utf8'), '{"v":2}');
  assert.equal(JSON.parse(readFileSync(join(n, TEMOIN), 'utf8')).cote, cote); assert.equal(r.fichiers > 5, true); assert.equal(photo(a), avant); assert.equal(prevoir(n, a), 'rien');
});

test('reprise coupée ou ratée : jamais un dossier à moitié rempli pris pour bon', () => {
  const a = ancien(), n = join(dirname(a), 'Working Bob'), avant = photo(a);
  e(n, 'accords.json', 'à moi'); noter(n, { demande: 'hier' });
  // Mise en place ratée : un fichier du nouveau dossier ne se laisse pas mettre de côté (un dossier du même nom occupe déjà la place).
  mkdirSync(join(n, 'avant-reprise-2027-01-02T03-04-05-678Z', 'accords.json', 'x'), { recursive: true });
  assert.throws(() => reprendre(a, n, { date: new Date('2027-01-02T03:04:05.678Z') }));
  assert.equal(readFileSync(join(n, 'accords.json'), 'utf8'), 'à moi', 'le nouveau dossier est comme avant'); assert.ok(!existsSync(join(n, 'IndexedDB')) && !existsSync(join(n, ENCOURS)) && !existsSync(n + '.reprise'));
  assert.equal(JSON.parse(readFileSync(join(n, TEMOIN), 'utf8')).fait, undefined); assert.equal(prevoir(n, a), 'copier', 'à refaire'); assert.equal(photo(a), avant);
  // Coupure pendant la mise en place (le courant saute) : la marque est restée, des choses sont posées, d'autres non. Le lancement suivant refait tout.
  rmSync(n, { recursive: true }); e(n, ENCOURS, ''); e(n, 'IndexedDB/bob_thanksbob_0.indexeddb.leveldb/000003.log', 'disc'); mkdirSync(n + '.reprise'); writeFileSync(join(n + '.reprise', '.qui'), '999999999'); e(n + '.reprise', 'accords.json', 'reste');
  assert.equal(prevoir(n, a), 'copier'); reprendre(a, n);
  assert.equal(readFileSync(join(n, 'IndexedDB/bob_thanksbob_0.indexeddb.leveldb/000003.log'), 'utf8'), 'discussion'); assert.equal(readFileSync(join(n, 'accords.json'), 'utf8'), '{"v":2,"micro":true}'); assert.ok(!existsSync(join(n, ENCOURS)) && !existsSync(n + '.reprise')); assert.equal(prevoir(n, a), 'rien');
  // Deux lancements en même temps : le second attend que le premier ait fini, il ne copie pas par-dessus.
  const n2 = join(dirname(a), 'Autre'); mkdirSync(n2 + '.reprise'); writeFileSync(join(n2 + '.reprise', '.qui'), String(process.ppid));
  assert.throws(() => reprendre(a, n2), x => x.code === 'ENCOURS'); assert.ok(!existsSync(n2)); assert.equal(photo(a), avant);
});

test('reprise : un disque qui ne sait pas partager un fichier ne double pas des gigaoctets', () => {
  const a = ancien(), n = join(dirname(a), 'Working Bob');
  // Au-delà de ce qu'on accepte de doubler, le rangement entier (IA, voix, points de retour) est laissé, et c'est dit. En dessous, il est copié pour de bon.
  const r = reprendre(a, n, { budget: -1, lier: false });
  assert.deepEqual(r.sans.sort(), ['File System', 'Service Worker', 'points']); for (const f of r.sans) assert.ok(!existsSync(join(n, f)), f);
  assert.equal(readFileSync(join(n, 'accords.json'), 'utf8'), '{"v":2,"micro":true}'); assert.deepEqual(JSON.parse(readFileSync(join(n, TEMOIN), 'utf8')).sans.sort(), r.sans);
  const n3 = join(dirname(a), 'Troisième'), r3 = reprendre(a, n3, { lier: false }); assert.deepEqual(r3.sans, []); assert.equal(r3.lies, 0);
  assert.notEqual(statSync(join(n3, 'File System/000/t/00/00000001')).ino, statSync(join(a, 'File System/000/t/00/00000001')).ino); assert.equal(statSync(join(n3, 'File System/000/t/00/00000001')).size, 2 * GROS);
});

test('dossier occupé : le verrou d’une application qui tourne se voit, celui d’une application partie ne compte plus', { skip: process.platform === 'win32' }, () => {
  const d = lieu(); assert.equal(occupe(d), false); assert.equal(occupe(join(d, 'absent')), false);
  symlinkSync(hostname() + '-' + process.pid, join(d, 'SingletonLock')); assert.equal(occupe(d), true);
  rmSync(join(d, 'SingletonLock')); symlinkSync(hostname() + '-999999999', join(d, 'SingletonLock')); assert.equal(occupe(d), false, 'restée après un arrêt brutal');
  rmSync(join(d, 'SingletonLock')); symlinkSync('autre-machine-' + process.pid, join(d, 'SingletonLock')); assert.equal(occupe(d), true, 'dans le doute, on n’y touche pas');
});
