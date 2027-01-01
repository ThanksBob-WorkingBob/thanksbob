// Ce que le dépôt dit à plusieurs endroits doit rester d'accord : node --test "tests/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { empreintes, releve, cacheDuSw } from '../outils/empreintes.mjs';

const DOCS = fileURLToPath(new URL('../docs/', import.meta.url)), lire = f => readFile(DOCS + f, 'utf8');
const sw = await lire('sw.js');
// La liste des fichiers gardés hors ligne, telle que le service worker la calcule.
const COQUILLE = new Function(/const COQUILLE = (\[[\s\S]*?\]);\n/.exec(sw)[1].replace(/^/, 'return '))();

test('hors ligne : chaque fichier de la liste existe', async () => {
  for (const f of COQUILLE) await assert.doesNotReject(access(DOCS + (f === './' ? 'index.html' : f)), f + ' est dans COQUILLE (docs/sw.js) mais pas dans docs/');
});

test('hors ligne : chaque script de l’application est dans la liste', async () => {
  const hors = ['admin.js', 'ecoute.js'];            // back office ; écoute, chargée seulement à la demande
  for (const f of (await readdir(DOCS + 'js')).filter(f => f.endsWith('.js') && !hors.includes(f)))
    assert.ok(COQUILLE.includes('js/' + f), `js/${f} manque dans COQUILLE (docs/sw.js) : l’application ne s’ouvrirait plus sans Internet`);
  for (const f of ['apercu.html', 'style.css']) assert.ok(COQUILLE.includes(f), f);
});

test('hors ligne : chaque image, chaque police et chaque icône de l’application est dans la liste', async () => {
  // Hors de la liste : ce que seule l'application de l'ordinateur lit, et les textes de licence.
  const hors = ['img/working-bob-mini.png', 'polices/OFL-atkinson.txt'], tout = async d => (await Promise.all((await readdir(DOCS + d, { withFileTypes: true })).map(e => e.isDirectory() ? tout(d + e.name + '/') : [d + e.name]))).flat();
  for (const f of [...await tout('img/'), ...await tout('polices/'), ...(await readdir(DOCS)).filter(f => /\.(png|ico|svg|css|webmanifest)$/.test(f))])
    if (!hors.includes(f)) assert.ok(COQUILLE.includes(f), `${f} manque dans COQUILLE (docs/sw.js) : sans Internet, l’application le montrerait vide`);
});

test('hors ligne : tout ce que les scripts importent est dans la liste', async () => {
  for (const f of COQUILLE.filter(f => f.startsWith('js/')))
    for (const [, cible] of (await lire(f)).matchAll(/^import [^'"]*['"](\.\/[^'"]+)['"]/gm))
      assert.ok(COQUILLE.includes('js/' + cible.slice(2)), `${f} importe ${cible}, absent de COQUILLE`);
});

test('la version est la même dans config.js et dans le service worker', async () => {
  const c = await lire('js/config.js'), n = x => new RegExp(x + " = '(\\d+\\.\\d+\\.\\d+)'").exec(c)[1];
  assert.equal(/const V = 'thanksbob-([^']+)'/.exec(sw)[1], `${n('VERSION')}-wb${n('VERSION_WB')}`, 'changez VERSION ou VERSION_WB (docs/js/config.js) et V (docs/sw.js) ensemble');
});

test('moteur : le relevé des fichiers est à jour, et le cache porte le nom noté', async () => {
  const r = await releve();
  assert.deepEqual(await empreintes(), r.fichiers, 'un fichier de docs/moteur a changé : lancez npm run empreintes');
  assert.equal(await cacheDuSw(), r.cache);
});

test('aperçu de code : les mêmes règles dans la page et dans le service worker', async () => {
  const dans = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(await lire('apercu.html'))[1];
  assert.equal(/const FERME = "sandbox allow-scripts; ([^"]+)"/.exec(sw)[1], dans);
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
    assert.doesNotMatch((await lire(f)).replace(/github\.com\/mcofirty\/thanksbob\/(releases\/|blob\/main\/CONNEXIONS\.md)[^"]*/g, '')   // téléchargements, et l'aide pour relier Google ou Microsoft
     , /github\.com\/mcofirty\/thanksbob/, f + ' renvoie vers le dépôt');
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

test('mises à jour : partout la même adresse, celle du dépôt où les versions sont publiées', async () => {
  const D = 'ThanksBob-WorkingBob/workingbob-appPC', lu = f => readFile(new URL('../' + f, import.meta.url), 'utf8'), pub = JSON.parse(await lu('bureau/package.json')).build.publish;
  assert.equal(pub.owner + '/' + pub.repo, D);
  for (const [f, n] of [['bureau/principal.js', 2], ['bureau/workingbob.cjs', 1], ['apple/Mac-Info.plist', 1], ['apple/ThanksBob/MiseAJour.swift', 1]]) {
    const t = await lu(f); assert.equal(t.split(D + '/releases').length - 1, n, f); assert.doesNotMatch(t, /mcofirty\/thanksbob/, f + ' garde l’ancienne adresse');
  }
});
