// Ce que le dépôt dit à plusieurs endroits doit rester d'accord : node --test "tests/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { empreintes, releve } from '../outils/empreintes.mjs';

const DOCS = fileURLToPath(new URL('../docs/', import.meta.url)), lire = f => readFile(DOCS + f, 'utf8');
test('moteur : le relevé des fichiers est à jour', async () => {
  const r = await releve();
  assert.deepEqual(await empreintes(), r.fichiers, 'un fichier de docs/moteur a changé : lancez npm run empreintes');
});

test('aucun script ni gestionnaire écrit dans les pages', async () => {
  for (const f of ['index.html', 'admin/index.html']) {
    const h = await lire(f);
    assert.match(h, /http-equiv="Content-Security-Policy"/, f + ' n’a pas de politique de sécurité');
    assert.doesNotMatch(h, /<script(?![^>]*\bsrc=)[^>]*>|\son[a-z]+="/i, f);
  }
});

test('polices : chaque police servie a sa licence à côté', async () => {
  await access(DOCS + 'polices/OFL-atkinson.txt');
});

test('mentions légales : pas de lien vers la page du site, encore à compléter', async () => {
  for (const f of ['index.html', 'js/reglages.js'])
    assert.ok(!(await lire(f)).includes('mentions-legales'), f + ' renvoie vers une page encore à compléter');
});

test('chaque essai de l’application de bureau tourne sur GitHub et figure dans les règles', async () => {
  const { readdir, readFile } = await import('node:fs/promises'), racine = new URL('..', import.meta.url);
  const l = (await readdir(new URL('bureau', racine))).filter(f => /^essai.*\.js$/.test(f)), ci = await readFile(new URL('.github/workflows/bureau.yml', racine), 'utf8'), regles = await readFile(new URL('CLAUDE.md', racine), 'utf8');
  assert.ok(l.length > 20);
  for (const f of l) { assert.ok(ci.includes('node ' + f), f + ' ne tourne pas dans .github/workflows/bureau.yml'); assert.ok(regles.includes('node ' + f), f + ' n’est pas dans CLAUDE.md, « Avant d’envoyer »'); }
});

test('pas de lien vers le dépôt dans l’application', async () => {
  for (const f of ['index.html', 'js/app.js', 'js/reglages.js'])
    assert.doesNotMatch(await lire(f), /github\.com\/ThanksBob-WorkingBob\//i, f + ' renvoie vers le dépôt');
});

test('WorkingBob pour Mac : chaque texte est traduit dans les six langues', async () => {
  const { manquants } = await import('../outils/langues-mac.mjs'), { l, manque } = manquants();
  assert.ok(l.size > 200); assert.deepEqual(manque, []);
});

test('installeur : ses conditions d’utilisation sont celles de l’application', async () => {
  const { EDITION, installeur } = await import('../bureau/conditions.js');
  assert.equal(await readFile(new URL('../bureau/conditions.txt', import.meta.url), 'utf8'), installeur(), 'lancez : node bureau/conditions.js');
  assert.ok((await readFile(new URL('../bureau/installeur.nsh', import.meta.url), 'utf8')).includes(`conditions-${EDITION}"`));
});
test('traductions : des dictionnaires que l’application peut relire comme du JSON', async () => {
  for (const f of await readdir(DOCS + 'js/langues')) { const t = await lire('js/langues/' + f); assert.doesNotThrow(() => JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)), f); }
});

test('les mots du mode Auto de l’application Mac sont ceux du PC', async () => {
  const { execFileSync } = await import('node:child_process');
  assert.match(execFileSync(process.execPath, ['outils/auto-mac.mjs', 'verifie'], { encoding: 'utf8' }), /à jour/);
});

test('les dessins des réglages de l’application Mac sont ceux du PC', async () => {
  const { execFileSync } = await import('node:child_process');
  assert.match(execFileSync(process.execPath, ['outils/dessins-mac.mjs', 'verifie'], { encoding: 'utf8' }), /dessins/);
});
test('les applications à relier et les services à clé de l’application Mac sont ceux du PC', async () => {
  const { execFileSync } = await import('node:child_process');
  assert.match(execFileSync(process.execPath, ['outils/applications-mac.mjs', 'verifie'], { encoding: 'utf8' }), /applications/);
});

test('mises à jour : partout la même adresse, celle du dépôt où les versions sont publiées', async () => {
  const D = 'ThanksBob-WorkingBob/workingbob-appPC', lu = f => readFile(new URL('../' + f, import.meta.url), 'utf8'), pub = JSON.parse(await lu('bureau/package.json')).build.publish;
  assert.equal(pub.url, `https://github.com/${D}/releases/latest/download/`); assert.equal(pub.channel, 'workingbob', 'les applications installées cherchent workingbob.yml');
  for (const [f, n] of [['bureau/principal.js', 2], ['apple/Mac-Info.plist', 1], ['apple/ThanksBob/MiseAJour.swift', 1]]) {
    const t = await lu(f); assert.equal(t.split(D + '/releases').length - 1, n, f);
  }
});

test('paquet : chaque fichier que l’application de bureau charge est dans l’installeur', async () => {
  const { readFile } = await import('node:fs/promises'), racine = new URL('../bureau/', import.meta.url), { main, build } = JSON.parse(await readFile(new URL('package.json', racine), 'utf8'));
  const vus = new Set(), suivre = async f => { if (vus.has(f)) return; vus.add(f); for (const m of (await readFile(new URL(f, racine), 'utf8')).matchAll(/(?:from|import)\s*\(?\s*'\.\/([\w.-]+\.c?js)'/g)) await suivre(m[1]); };
  await suivre(main); assert.ok(vus.size > 15);
  for (const f of vus) assert.ok(build.files.includes(f), f + ' manque dans « files », bureau/package.json');
});
