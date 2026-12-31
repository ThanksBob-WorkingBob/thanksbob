// La voix de Bob : langues, services en ligne, téléchargement par morceaux. Sans navigateur ni réseau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { MODELES, VOIX, langueDite } from '../docs/js/voix-liste.js';
import { SERVICES, direEnLigne, voixDuService, voixOR } from '../docs/js/voix-service.js';
import { decoupeur, demi, propre } from '../docs/js/voix-moteur.js';
import { telecharger } from '../docs/js/morceaux.js';

test('chaque phrase est lue par une voix de sa langue', () => {
  assert.equal(langueDite('The build is broken and you have to fix it.', 'fr'), 'en'); assert.equal(langueDite('Voilà, le menu est réparé dans la page.', 'en'), 'fr');
  assert.equal(langueDite('git push origin main', 'fr'), 'fr', 'dans le doute, la langue de l’application'); assert.equal(langueDite('Que la casa es de las hermanas', 'es'), 'es', 'l’espagnol n’est pas pris pour du français');
  for (const v of Object.values(VOIX)) assert.ok(MODELES[v.l]); assert.deepEqual([...new Set(Object.values(VOIX).map(v => v.l))].sort(), ['en', 'fr']);
  for (const m of Object.values(MODELES)) { assert.match(m.racine, /resolve\/[0-9a-f]{40}\/$/, 'version figée'); const v = Object.values(VOIX).filter(v => MODELES[v.l] === m).map(v => v.f); assert.equal(Math.round([...Object.values(m.f), ...v].reduce((n, f) => n + f[1], 0) / 1e6), m.mo, 'la taille annoncée est la vraie'); }
});
test('le texte se nettoie avant d’être dit', () => {
  assert.equal(propre('🎉 « 50 % » : c’est fait', 'fr'), "50 pour cent, c'est fait."); assert.equal(propre('🎉 ---', 'fr'), ''); assert.equal(propre('it works!', 'en'), 'It works!');
  const d = decoupeur({ model: { unk_id: 0, vocab: [['<unk>', 0], ['▁bon', -1], ['jour', -1], ['▁', -3], ['b', -4], ['on', -4]] } }); assert.deepEqual(d('▁bonjour'), [1, 2]);
  assert.deepEqual([...demi(new Uint8Array([0, 0x3c, 0, 0xc0, 0, 0x38]))], [1, -2, .5]);
});
const rep = (corps, status = 200, type = 'application/json') => async (u, o) => { rep.vu = [u, o]; return new Response(typeof corps === 'string' ? corps : JSON.stringify(corps), { status, headers: { 'content-type': type } }); };
test('services : les voix natives d’abord, chacune avec sa langue', async () => {
  let l = await voixDuService('elevenlabs', 'cle', 'fr', rep({ voices: [{ voice_id: 'a', name: 'Adam', labels: { accent: 'american' }, verified_languages: [{ language: 'fr' }] }, { voice_id: 'b', name: 'Chloé', labels: { language: 'fr', accent: 'parisian' } }] }));
  assert.deepEqual(l.map(v => [v.n, v.ici]), [['Chloé', true], ['Adam', false]], 'une voix américaine qui sait lire le français garde son accent : elle passe après'); assert.equal(rep.vu[1].headers['xi-api-key'], 'cle');
  l = voixOR([{ id: 'm/v', name: 'M: V', supported_voices: ['fr-FR-Marc:V', 'en-GB-Emily:V', 'ja_x'] }, { id: 'd/a', supported_voices: ['aura-2-agathe-fr'] }, { id: 'mi/x', supported_voices: ['fr_marie_neutral', 'fr_marie_sad', 'gb_jane_neutral'] }]);
  assert.deepEqual(l.map(v => [v.id, v.n, v.l]), [['m/v|fr-FR-Marc:V', 'Marc', 'fr'], ['m/v|en-GB-Emily:V', 'Emily', 'en'], ['d/a|aura-2-agathe-fr', 'Agathe', 'fr'], ['mi/x|fr_marie_neutral', 'Marie', 'fr'], ['mi/x|gb_jane_neutral', 'Jane', 'en']]);
});
test('services : le son arrive, et une panne s’explique', async () => {
  const son = Buffer.from('son').toString('base64');
  const R = { mistral: { audio_data: son }, google: { steps: [{ type: 'model_output', content: [{ type: 'audio', data: son }] }] } };
  for (const k of Object.keys(SERVICES)) { const b = await direEnLigne(k, 'cle', 'Bonjour', 'm|v', 'fr', null, rep(R[k] || 'son')); assert.equal(await b.text(), 'son', k); assert.match(rep.vu[0], /^https:/); assert.ok(!rep.vu[0].includes('cle'), 'la clé ne va pas dans l’adresse'); assert.match(rep.vu[1].body, /Bonjour/); }
  const dit = async (t, s) => { try { await direEnLigne('elevenlabs', 'c', 'x', 'v', 'fr', null, rep(t, s)); } catch (e) { return e.dit; } };
  const err = console.error; console.error = () => {}; try {
    assert.match(await dit('{"detail":{"status":"missing_permissions"}}', 401), /Text to Speech/); assert.match(await dit('', 401), /refusé/); assert.match(await dit('{"detail":{"status":"quota_exceeded"}}', 401), /crédit/); assert.match(await dit('', 500), /pas pu lire/);
    await assert.rejects(direEnLigne('google', 'c', 'x', 'v', 'fr', null, rep({ steps: [] })), e => /pas pu lire/.test(e.dit));
  } finally { console.error = err; }
});
test('téléchargement : il reprend, il vérifie, il refuse un fichier changé', async () => {
  const M = 32 * 1024 * 1024, o = new Uint8Array(M + 10).fill(7), h = createHash('sha256').update(o).digest('hex'), garde = new Map(), avant = [globalThis.caches, globalThis.fetch]; let coupe = true, n = 0;
  globalThis.caches = { open: async () => ({ match: async k => garde.get(k)?.clone(), put: async (k, r) => garde.set(k, r), delete: async k => garde.delete(k) }) };
  globalThis.fetch = async (u, q) => { n++; const [, a, b] = /(\d+)-(\d+)/.exec(q.headers.Range).map(Number); if (a && coupe) throw new TypeError('network'); return new Response(o.slice(a, b + 1), { status: 206 }); };
  try {
    await assert.rejects(telecharger('c', 'u', o.length, h)); coupe = false; n = 0; let vu = 0; const r = await telecharger('c', 'u', o.length, h, x => { vu += x; }); assert.equal(n, 1, 'seul le morceau manquant est redemandé'); assert.equal(vu, o.length); assert.ok(Buffer.from(r).equals(Buffer.from(o)));
    await assert.rejects(telecharger('c', 'autre', o.length, '00'), /empreinte/); assert.ok(![...garde.keys()].some(k => k.startsWith('autre')), 'rien n’est gardé');
  } finally { [globalThis.caches, globalThis.fetch] = avant; }
});
