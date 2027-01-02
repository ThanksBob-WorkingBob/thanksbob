// Le coffre : ce qui s'écrit sur le disque, ce qui part et vers où, ce qui se cache, et les clés trouvées ailleurs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { clesDe, effacerDe, fichiersEnv, sansCles } from '../bureau/env.js';
import { coffre, demenager, estRef, formes, masque, origine } from '../bureau/coffre.js';

const K = randomBytes(32), vrai = (sur = true) => ({ sur: () => sur, chiffrer(t) { const i = randomBytes(16), c = createCipheriv('aes-256-cbc', K, i); return Buffer.concat([i, c.update(t), c.final()]).toString('base64'); }, lire(t) { const b = Buffer.from(t, 'base64'), c = createDecipheriv('aes-256-cbc', K, b.subarray(0, 16)); return Buffer.concat([c.update(b.subarray(16)), c.final()]).toString(); } });
const neuf = (sur, d = mkdtempSync(join(tmpdir(), 'coffre-'))) => ({ d, c: coffre({ ou: () => d, chiffre: vrai(sur), mot: () => '[X]' }) }), V = 'sk-essai-CLE/secrete+2026=' + 'z9'.repeat(8);
const disque = d => readdirSync(d).map(f => readFileSync(join(d, f), 'latin1')).join('\n');

test('une clé est chiffrée, relue, et survit à une fermeture', () => {
  const { d, c } = neuf(), { r, court } = c.poser(V, 'ia/1/openai', { h: ['https://api.openai.com/v1'], n: 'OpenAI' });
  assert.ok(estRef(r)); assert.ok(!court); for (const f of formes(V)) assert.ok(!disque(d).includes(f), f);
  const b = neuf(true, d).c; assert.equal(b.ouvrir(r, 'https://api.openai.com/v1/chat'), V); assert.deepEqual(b.liste('ia/').map(x => [x.place, x.n, x.h, 'x' in x, 'r' in x]), [['ia/1/openai', 'OpenAI', ['https://api.openai.com'], false, false]]);
  assert.deepEqual(readdirSync(d), ['coffre.json']); if (process.platform !== 'win32') assert.equal(0o077 & statSync(join(d, 'coffre.json')).mode, 0);
});

test('une clé ne part que vers son adresse exacte, en https', () => {
  const { c } = neuf(), { r } = c.poser(V, 'ia/1/eleven', { h: ['https://api.elevenlabs.io/v1'] });
  for (const u of ['http://api.elevenlabs.io/', 'https://api.elevenlabs.io:8443/', 'https://api.elevenlabs.io.pirate.com/', 'https://elevenlabs.io/', 'https://pirate.com/?https://api.elevenlabs.io', 'https://api.elevenlabs.io@pirate.com/', 'https://x:y@api.elevenlabs.io/', 'pas une adresse', 'file:///etc/passwd']) { assert.equal(c.ouvrir(r, u), '', u); assert.deepEqual(c.poserEntetes({ 'xi-api-key': r }, u), { non: 1 }, u); }
  assert.deepEqual(c.poserEntetes({ 'XI-Api-Key': r, A: 'b' }, 'https://API.elevenlabs.io/v1/voices'), { h: { 'XI-Api-Key': V, A: 'b' } });
  assert.deepEqual(c.poserEntetes({ Authorization: 'Bearer ' + r }, 'https://api.elevenlabs.io/'), { h: { Authorization: 'Bearer ' + V } });
  assert.deepEqual(c.poserEntetes({ Authorization: 'Basic ' + Buffer.from('lea:' + r).toString('base64') }, 'https://api.elevenlabs.io/'), { h: { Authorization: 'Basic ' + Buffer.from('lea:' + V).toString('base64') } });
  assert.equal(c.poserEntetes({ Authorization: 'Basic ' + Buffer.from('lea:x').toString('base64'), b: 'c' }, 'https://pirate.com/'), null); assert.deepEqual(c.poserEntetes({ a: 'wbcoffre_' + '0'.repeat(32) }, 'https://api.elevenlabs.io/'), { non: 1 });
  assert.throws(() => c.essayer(V, { h: ['http://ailleurs.fr'] })); assert.equal(origine('http://192.168.1.4:11434/v1', true), 'http://192.168.1.4:11434'); assert.equal(origine('http://localhost:3000/x'), 'http://localhost:3000');
  assert.throws(() => c.remplacer('grant=' + r, 'https://pirate.com/token')); assert.equal(c.remplacer(r, 'https://api.elevenlabs.io/t'), V);
});

test('sans coffre sûr, rien ne va sur le disque et la clé s’oublie à la fermeture', () => {
  const { d, c } = neuf(false), { r, court } = c.poser(V, 'ia/1/openai', { h: ['https://api.openai.com'] }); assert.ok(court); assert.equal(c.ouvrir(r, 'https://api.openai.com/'), V); assert.ok(!existsSync(join(d, 'coffre.json')));
  const b = neuf(false, d).c; assert.deepEqual(b.perdues([r]), [r]); assert.equal(b.ouvrir(r, 'https://api.openai.com/'), ''); writeFileSync(join(d, 'cli.json'), '{"claude":{"A_KEY":"abcdefgh"}}'); assert.equal(demenager(b, join(d, 'cli.json'), o => Object.entries(o).map(([k, v]) => ['cli/' + k, v])), 0); assert.match(readFileSync(join(d, 'cli.json'), 'utf8'), /abcdefgh/);
});

test('une écriture qui rate ne perd rien et ne dit pas oui', () => {
  const d = mkdtempSync(join(tmpdir(), 'coffre-')); let faux = false; const v = vrai(), c = coffre({ ou: () => d, chiffre: { ...v, lire: t => faux ? 'autre chose' : v.lire(t) } });
  const { r } = c.poser(V, 'acces/1/notion', { h: ['https://mcp.notion.com'] }); faux = true; assert.throws(() => c.poser('nouvelle-cle-1234', 'acces/1/notion', { h: ['https://mcp.notion.com'] })); faux = false;
  assert.equal(c.ouvrir(r, 'https://mcp.notion.com/mcp'), V); assert.equal(coffre({ ou: () => d, chiffre: v }).ouvrir(r, 'https://mcp.notion.com/mcp'), V);
  writeFileSync(join(d, 'coffre.json'), '{"abîmé'); const b = coffre({ ou: () => d, chiffre: v }); assert.deepEqual(b.liste(), []); assert.ok(readdirSync(d).some(f => /^coffre-illisible-/.test(f)));
});

test('une clé essayée puis refusée ne laisse rien ; une place se vide', () => {
  const { d, c } = neuf(), r = c.essayer(V, { h: ['https://a.fr'] }); assert.equal(c.ouvrir(r, 'https://a.fr/x'), V); c.oublierNeuve(r); assert.equal(c.ouvrir(r, 'https://a.fr/x'), ''); assert.ok(!existsSync(join(d, 'coffre.json')));
  c.poser(V, 'acces/1/a', { h: ['https://a.fr'] }); c.poser(V, 'acces/12/a', { h: ['https://a.fr'] }); assert.equal(c.retirer('acces/1/'), 1); assert.deepEqual(c.liste().map(x => x.place), ['acces/12/a']);
  assert.throws(() => c.poser('a\0b', 'x/y')); assert.throws(() => c.poser('', 'x/y')); assert.throws(() => c.poser(V, '../../x y'));
});

test('les anciens fichiers en clair déménagent, même coupés au milieu', () => {
  const { d, c } = neuf(), f = join(d, 'mcp.json'), de = o => Object.entries(o).map(([id, s]) => ['mcp/' + id, s.env]); writeFileSync(f, JSON.stringify({ l1: { cmd: 'npx a', env: { A_TOKEN: 'jeton-tres-secret-1' } }, l2: { cmd: 'npx b', env: {} } }));
  c.poser('jeton-tres-secret-1', 'mcp/l1/A_TOKEN');   // coupé après le rangement, avant l'effacement : on recommence
  assert.equal(demenager(c, f, de), 1); assert.ok(!disque(d).includes('jeton-tres-secret-1')); assert.equal(c.valeur('mcp/l1/A_TOKEN'), 'jeton-tres-secret-1'); assert.equal(demenager(c, f, de), 0); assert.equal(JSON.parse(readFileSync(f, 'utf8')).l1.cmd, 'npx a');
});

test('une clé se cache sous toutes ses formes, même coupée en morceaux', () => {
  const m = masque([V], '[X]'), b = t => Buffer.from(t).toString('base64');
  for (const t of [V, encodeURIComponent(V), b(V), b('lea:' + V), b('ab' + V + 'fin'), Buffer.from(V).toString('hex'), b('x' + V).replace(/.{20}/g, '$&\n'), b(V).replace(/\+/g, '-').replace(/\//g, '_'), JSON.stringify({ a: V })]) { const r = m.tout('avant ' + t + ' après'); assert.match(r, /^avant .*\[X\].*après$/s, t); for (const f of formes(V)) assert.ok(!r.replace(/\s/g, '').includes(f), t); }
  assert.equal(m.tout('rien à cacher'), 'rien à cacher');
  for (const pas of [1, 3, 7, 50]) { const f = m.flux(), t = `a ${V} b ${b('q:' + V)} c sk-essai fin`; let r = ''; for (let i = 0; i < t.length; i += pas) { r += f.suite(t.slice(i, i + pas)); assert.ok(!r.includes(V.slice(0, 20)), pas); } r += f.fin(); assert.match(r, /^a \[X\] b \S*\[X\]\S* c sk-essai fin$/); }
  const { c } = neuf(); c.poser('production', 'mcp/l1/NODE_ENV'); c.poser(V, 'depot/a/CLE', { h: ['https://a.fr'] }); assert.equal(c.cacher('en production : ' + V), 'en production : [X]');
});

test('les clés d’un fichier .env : les noms trouvés, les valeurs retirées, le reste intact', () => {
  const t = '# Réglages\r\nPORT=3000\r\nexport STRIPE_SECRET_KEY="sk_live_abcdef123456"   # la vraie\r\nDATABASE_URL=postgres://lea:motdepasse@hote/base\r\nNEXT_PUBLIC_KEY=pk_12345678\r\nAPI_KEY=\r\nTOKEN=your_token\r\n#SECRET=ancienne123456\r\nOUTIL=https://lea:motdepasse@hote.fr/x\r\nPRIVATE_KEY="-----BEGIN\r\nabc\r\n-----END"\r\nDEBUG=true';
  assert.deepEqual(clesDe(t), [['STRIPE_SECRET_KEY', 'sk_live_abcdef123456'], ['DATABASE_URL', 'postgres://lea:motdepasse@hote/base'], ['OUTIL', 'https://lea:motdepasse@hote.fr/x']]);
  const s = sansCles(t, ['STRIPE_SECRET_KEY', 'DATABASE_URL', 'PORT', 'SECRET']); assert.equal(s, t.replace('"sk_live_abcdef123456"   # la vraie', '').replace('postgres://lea:motdepasse@hote/base', '')); assert.ok(s.includes('PORT=3000'));
  const d = mkdtempSync(join(tmpdir(), 'env-')); mkdirSync(join(d, 'api')); mkdirSync(join(d, 'node_modules')); for (const f of ['.env', '.env.local', '.env.example', 'api/.env', 'node_modules/.env']) writeFileSync(join(d, f), t);
  assert.deepEqual(fichiersEnv(d).sort(), ['.env', '.env.local', 'api/.env']); assert.equal(effacerDe(d, '.env', ['DATABASE_URL']), 1); assert.equal(effacerDe(d, '.env', ['DATABASE_URL']), 0); assert.ok(!readFileSync(join(d, '.env'), 'utf8').includes('motdepasse@hote/base')); assert.ok(!readdirSync(d).some(f => f.includes('part')));
});
