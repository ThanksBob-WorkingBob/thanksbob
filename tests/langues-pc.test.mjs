// Les langues de l'application PC : téléchargées à la demande, vérifiées, gardées. Et les phrases de Bob.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CODES, dictionnaire, empreinte, langues, releve } from '../bureau/langues.js';
import { PHRASES_BOB } from '../docs/js/phrases.js';

const DOCS = fileURLToPath(new URL('../docs/', import.meta.url)), lire = l => readFileSync(DOCS + `js/langues/${l}.js`, 'utf8'), bonnes = releve(DOCS);
const faire = (lieu, empreintes, repond) => { const vus = []; return { vus, ...langues({ docs: '', lieu, empreintes, sources: l => ['a/' + l, 'b/' + l], fetch: async u => { vus.push(u); return repond(u); } }) }; };
const dossier = () => mkdtempSync(join(tmpdir(), 'lg-')), ok = t => ({ ok: true, text: async () => t }), non = { ok: false, status: 404 };
test('une langue se télécharge une seule fois, même demandée deux fois ensemble', async () => {
  const d = dossier(), g = faire(d, bonnes, () => ok(lire('en')));
  assert.equal(g.lire('en'), ''); assert.deepEqual(await Promise.all([g.pret('en'), g.pret('en')]), [true, true]); await g.pret('en');
  assert.deepEqual(g.vus, ['a/en']); assert.deepEqual(g.presentes(), ['fr', 'en']); assert.equal(dictionnaire(g.lire('en')).Commencer, dictionnaire(lire('en')).Commencer);
});
test('un fichier modifié est refusé, la deuxième adresse prend le relais', async () => {
  const g = faire(dossier(), bonnes, u => ok(u[0] === 'a' ? lire('de') + '//' : lire('de').replace(/\n/g, '\r\n'))); assert.equal(await g.pret('de'), true); assert.deepEqual(g.vus, ['a/de', 'b/de']);
  const x = dossier(), h = faire(x, bonnes, () => ok('DICO = {"Commencer":"<img>"}')); assert.equal(await h.pret('de'), false); assert.equal(h.lire('de'), ''); assert.deepEqual(readdirSync(x), []);
});
test('sans Internet après une mise à jour, la langue d’avant sert encore', async () => {
  const d = dossier(), vieux = 'DICO = {"Commencer":"Start"}\n'; await faire(d, { ...bonnes, en: empreinte(vieux) }, () => ok(vieux)).pret('en');
  const g = faire(d, bonnes, () => non); assert.equal(await g.pret('en'), false); assert.equal(dictionnaire(g.lire('en')).Commencer, 'Start'); assert.deepEqual(g.presentes(), ['fr']);
});
test('le français est toujours là, une langue inconnue jamais demandée', async () => {
  const g = faire(dossier(), bonnes, () => non); assert.equal(await g.pret('fr'), true); assert.equal(await g.pret('../x'), false); assert.equal(g.lire('../x'), ''); assert.deepEqual(g.vus, []); assert.equal(CODES.length, 5);
});
test('les phrases de Bob : plus de cent, toutes différentes, assez courtes', () => {
  assert.ok(PHRASES_BOB.length > 100); assert.equal(new Set(PHRASES_BOB).size, PHRASES_BOB.length); for (const x of PHRASES_BOB) assert.ok(x.length <= 90, x);
});
