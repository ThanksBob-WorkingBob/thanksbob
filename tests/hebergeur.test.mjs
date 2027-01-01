// Louer un serveur : avec un faux Scaleway, jamais le vrai. L'essentiel : rien sans un oui, et rien qui continue d'être facturé après une suppression.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { hebergeur, preparation, trois } from '../bureau/hebergeur.js';
import { ACCES, CLE, PROJET, faux } from './faux-hebergeur.mjs';

// Louer fabrique une clé avec ssh-keygen : sans lui, ces essais se sautent au lieu d'échouer puis d'attendre sans fin.
const SANS_SSH = { skip: spawnSync('ssh-keygen', ['-?']).error?.code === 'ENOENT' && 'ssh-keygen absent de cette machine' };

const L = (t, ...v) => t.reduce((a, x, i) => a + v[i - 1] + x), attends = ms => new Promise(r => setTimeout(r, ms));
async function monde(o = {}) {
  const f = await faux(), d = mkdtempSync(join(tmpdir(), 'heb ')), q = [], m = { f, d, q, oui: true, sur: true };
  const creer = () => hebergeur({ ou: () => d, L, base: f.base, pas: 60, coffre: { sur: () => m.sur, chiffrer: t => Buffer.from(t).toString('base64'), lire: t => Buffer.from(t, 'base64').toString() }, demander: async (...x) => { q.push(x.join('\n')); return m.oui; } });
  return Object.assign(m, { h: creer(), creer, ...o });
}
const pret = async (h, e = 'running') => { for (let i = 0; i < 60; i++) { const s = (await h.etat()).l.find(s => s.moi); if (s?.e === e) return s; await attends(30); } throw new Error('trop long'); };

test('trois tailles, les moins chères', () => assert.deepEqual(trois([{ ram: 4.2e9, heure: 3 }, { ram: 4.2e9, heure: 2 }, { ram: 17e9, heure: 9 }, { ram: 2e9, heure: 1 }]).map(x => x.heure), [2, 9]));
test('le compte se relie avec une vraie clé, qui n’est écrite en clair nulle part', async () => {
  const { h, f, d, creer } = await monde();
  assert.deepEqual(await h.etat(), { relie: false, id: '' });
  await assert.rejects(h.relier('nimporte', CLE), /hebforme/); await assert.rejects(h.relier(ACCES, CLE.replace('1', '2')), /hebcle/); await assert.rejects(h.relier('SCWZZZZZZZZZZZZZZZZZ', CLE), /hebcle/);
  assert.ok(await h.relier(` ${ACCES} `, CLE + '\n')); const t = readFileSync(join(d, 'serveur-loue/compte.json'), 'utf8'); assert.ok(!t.includes(CLE) && t.includes(PROJET));
  assert.ok((await creer().etat()).relie, 'retenue après une fermeture'); h.oublier(); assert.ok(!(await creer().etat()).relie); f.fermer();
});
test('sans coffre sûr, la clé ne reste que le temps de l’application', async () => {
  const m = await monde({ sur: false }); await m.h.relier(ACCES, CLE); const e = await m.h.etat(); assert.ok(e.relie && !e.durable); assert.ok(!readFileSync(join(m.d, 'serveur-loue/compte.json'), 'utf8').includes(CLE)); assert.ok(!(await m.creer().etat()).relie); m.f.fermer();
});
test('les offres : au moins 4 Go, disponibles, ni vieilles ni à carte graphique', async () => {
  const { h, f } = await monde(); await h.relier(ACCES, CLE); const l = await h.offres();
  assert.deepEqual(l.map(x => [x.type, x.ram, x.disque, x.heure]), [['DEV1-M', 4, 40, .02], ['DEV1-L', 8, 80, .04], ['PRO2-S', 16, 40, .09]]); f.fermer();
});
test('un refus ne loue rien', async () => {
  const m = await monde({ oui: false }); await m.h.relier(ACCES, CLE); m.oui = false; assert.equal(await m.h.louer('DEV1-M'), false); assert.equal(m.f.serveurs.size, 0); assert.ok(!m.f.appels.some(x => x.startsWith('POST')));
  assert.match(m.q[0], /DEV1-M/); assert.match(m.q[0], /0[.,]02/); assert.match(m.q[0], /14[.,]60/); await assert.rejects(m.h.louer('GPU-8'), /hebstock/); m.f.fermer();
});
for (const type of ['DEV1-M', 'PRO2-S']) test(`loué, éteint, rallumé, supprimé : il ne reste rien à payer (${type})`, SANS_SSH, async () => {
  const m = await monde(), { h, f, d } = m; await h.relier(ACCES, CLE); assert.equal(await h.louer(type), true); await assert.rejects(h.louer(type), /hebdeja/);
  const s = await pret(h); assert.equal(s.ip, '203.0.113.7'); const c = h.conf('bob@203.0.113.7'); assert.ok(existsSync(c)); assert.equal(h.conf('bob@203.0.113.8'), '');
  if (process.platform !== 'win32') assert.equal(statSync(join(d, 'serveur-loue/cle')).mode & 0o77, 0);
  const pub = readFileSync(join(d, 'serveur-loue/cle.pub'), 'utf8').trim(); assert.ok(f.prepares[0].startsWith('#cloud-config\n') && f.prepares[0].includes(pub)); assert.ok(!f.prepares[0].includes('PRIVATE')); assert.ok(f.appels.findIndex(x => /user_data/.test(x)) < f.appels.findIndex(x => /action/.test(x)), 'préparé avant d’être allumé');
  await h.eteindre(); f.ip = '203.0.113.9'; await pret(h, 'stopped'); await h.allumer(); assert.equal((await pret(h)).ip, '203.0.113.9'); assert.ok(h.conf('bob@203.0.113.9'));
  m.oui = false; assert.equal(await h.supprimer(s.id, 2), false); assert.match(m.q.at(-1), /perdus/); assert.equal(f.serveurs.size, 1); m.oui = true;
  assert.equal(await h.supprimer(s.id, 0), true); assert.equal(f.serveurs.size, 0); assert.equal(f.volumes.size, 0, 'le disque part aussi'); const e = await h.etat(); assert.deepEqual([e.l, e.reste], [[], 0]); assert.ok(!existsSync(join(d, 'serveur-loue/cle'))); f.fermer();
});
test('éteint, il se supprime aussi, avec son disque', SANS_SSH, async () => {
  const { h, f } = await monde(); await h.relier(ACCES, CLE); await h.louer('DEV1-M'); const s = await pret(h); await h.eteindre(); await pret(h, 'stopped'); await h.supprimer(s.id, 0); assert.deepEqual([f.serveurs.size, f.volumes.size], [0, 0]); f.fermer();
});
test('une panne au milieu de la location : rien ne reste loué', SANS_SSH, async () => {
  const { h, f } = await monde(); await h.relier(ACCES, CLE); f.casse['PATCH .*user_data'] = [500, { message: 'boum' }]; await assert.rejects(h.louer('DEV1-M'), /heberreur/); assert.deepEqual([f.serveurs.size, f.volumes.size], [0, 0]); f.casse = {};
  f.casse['POST .*/servers$'] = [403, { type: 'quotas_exceeded', message: 'quota' }]; await assert.rejects(h.louer('DEV1-M'), /hebquota/); f.fermer();
});
test('un disque qui résiste est dit, et se retire plus tard', SANS_SSH, async () => {
  const { h, f, creer } = await monde(); await h.relier(ACCES, CLE); await h.louer('PRO2-S'); const s = await pret(h); f.casse['DELETE /block'] = [500, { message: 'non' }];
  await assert.rejects(h.supprimer(s.id, 0), /hebreste/); const b = creer(); assert.equal((await b.etat()).reste, 1, 'retenu après une fermeture'); f.casse = {}; await b.nettoyer(); assert.equal(f.volumes.size, 0); assert.equal((await b.etat()).reste, 0); f.fermer();
});
test('supprimé chez Scaleway, il est oublié ici ; un serveur sans notre étiquette n’est jamais touché', SANS_SSH, async () => {
  const { h, f } = await monde(); await h.relier(ACCES, CLE); await h.louer('DEV1-M'); const s = await pret(h); const autre = { ...f.serveurs.get(s.id), id: '00000000-0000-0000-0000-000000000001', tags: ['site'] }; f.serveurs.set(autre.id, autre);
  await assert.rejects(h.supprimer(autre.id, 0), /hebabsent/); f.serveurs.delete(s.id); assert.deepEqual((await h.etat()).l, []); assert.equal(h.conf('bob@203.0.113.7'), ''); assert.equal(f.serveurs.size, 1); f.fermer();
});
test('la préparation est lisible par le serveur', () => assert.match(preparation('ssh-ed25519 AAAA working-bob\n'), /^#cloud-config\nusers:\n {2}- name: bob\n[^]*- ssh-ed25519 AAAA working-bob\nssh_pwauth: false\n/));
