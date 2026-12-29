// Ce que le dépôt dit à plusieurs endroits doit rester d'accord : node --test "tests/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { empreintes, releve, cacheDuSw } from '../outils/empreintes.mjs';
import { aJour } from '../outils/catalogue-site.mjs';
import { fabriquer } from '../outils/site.mjs';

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

test('site : la liste des IA vient du catalogue', async () => {
  const page = await lire('site/index.html');
  assert.equal(aJour(page), page, 'le catalogue a changé : lancez npm run site');
});

test('aperçu de code : les mêmes règles dans la page et dans le service worker', async () => {
  const dans = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(await lire('apercu.html'))[1];
  assert.equal(/const FERME = "sandbox allow-scripts; ([^"]+)"/.exec(sw)[1], dans);
});

test('aucun script ni gestionnaire écrit dans les pages', async () => {
  for (const f of ['index.html', 'admin/index.html', 'site/index.html', 'site/abonnements.html', 'site/workingbob.html', 'site/a-propos.html', 'site/confidentialite.html', 'site/mentions-legales.html', ...['en', 'es', 'de', 'ja', 'ko'].flatMap(l => [`site/${l}/index.html`, `site/${l}/abonnements.html`, `site/${l}/workingbob.html`, `site/${l}/a-propos.html`])]) {
    const h = await lire(f);
    assert.match(h, /http-equiv="Content-Security-Policy"/, f + ' n’a pas de politique de sécurité');
    assert.doesNotMatch(h, /<script(?![^>]*\bsrc=)[^>]*>|\son[a-z]+="/i, f);
  }
});

test('polices : chaque police servie a sa licence à côté', async () => {
  await access(DOCS + 'polices/OFL-atkinson.txt'); await access(DOCS + 'site/OFL-outfit.txt');
});

test('mentions légales : pas de lien vers la page tant qu’elle est à compléter', async () => {
  if (!(await lire('site/mentions-legales.html')).includes('À COMPLÉTER')) return;
  for (const f of ['index.html', 'site/index.html', 'site/confidentialite.html', 'js/reglages.js'])
    assert.ok(!(await lire(f)).includes('mentions-legales'), f + ' renvoie vers une page encore à compléter');
});

test('site : les pages des autres langues sont à jour et entièrement traduites', async () => {
  const { pages, oublis } = fabriquer();
  assert.deepEqual(oublis, [], 'ajoutez ces textes à outils/site/<langue>.json');
  for (const [f, h] of Object.entries(pages)) assert.equal(await lire('site/' + f), h, 'site/' + f + ' n’est pas à jour : lancez node outils/site.mjs');
});

test('abonnement : tant qu’il est fermé, le site l’annonce et ne vend rien', async () => {
  if (!/export const ABONNEMENT = false;/.test(await lire('js/config.js'))) return;
  const h = await lire('site/abonnements.html');
  assert.match(h, /Bientôt disponible/);
  assert.doesNotMatch(h, /href="[^"]*(stripe|checkout)|S’abonner<\/a>|data-a="abo/i, 'la page propose un achat alors que l’abonnement est fermé');
});

test('pas de lien vers le dépôt dans le site ni dans l’application', async () => {
  for (const f of ['index.html', 'js/app.js', 'js/reglages.js', 'site/index.html', 'site/abonnements.html', 'site/workingbob.html', 'site/a-propos.html', 'site/confidentialite.html', 'site/mentions-legales.html'])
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
