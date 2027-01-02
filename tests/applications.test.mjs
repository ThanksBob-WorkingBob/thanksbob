// Les applications à relier : la liste, les règles de la personne, le catalogue public.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
globalThis.window ??= globalThis; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.document ??= { documentElement: { lang: 'fr', dataset: {} }, addEventListener() {}, querySelector: () => null };
const { CATALOGUE, SUJET, SUJETS } = await import('../docs/js/catalogue-apps.js'), R = await import('../docs/js/regles-apps.js'), { lireCatalogue } = await import('../docs/js/catalogue-public.js');

test('la liste : une adresse chiffrée, un sujet, un logo qui existe, jamais deux fois la même', () => {
  const sujets = SUJETS().map(x => x[0]), vus = new Set(Object.keys(SUJET));
  for (const x of CATALOGUE) { assert.equal(new URL(x.url).protocol, 'https:', x.id); assert.ok(sujets.includes(x.s), x.id); assert.ok(!vus.has(x.id), x.id + ' est deux fois dans la liste'); vus.add(x.id); assert.match(x.id, /^[a-z0-9]+$/); assert.ok(!x.lo || existsSync(new URL(`../docs/img/apps/${x.id}.svg`, import.meta.url)), x.id + ' : pas de logo'); assert.ok(!/zapier/i.test(x.n + x.url)); }
  for (const id of ['stripe', 'paddle', 'gocardless', 'square', 'qonto']) assert.ok(CATALOGUE.find(x => x.id === id).argent, id + ' touche à l’argent');
});
test('les règles : elles resserrent, elles n’élargissent jamais', () => {
  const l = [{ name: 'search_notes', titre: 'search notes', lecture: true }, { name: 'addNote', titre: 'add note', lecture: false }, { name: 'deleteNote', titre: 'delete note', lecture: false }], noms = r => R.appliquer(l, r).map(x => x.name + (x.lecture ? '' : '?')).join();
  assert.equal(noms(undefined), 'search_notes,addNote?,deleteNote?'); assert.equal(noms({ lire: 'demander' }), 'search_notes?,addNote?,deleteNote?'); assert.equal(noms({ suppr: 'jamais' }), 'search_notes,addNote?'); assert.equal(noms({ lire: 'jamais', ecrire: 'jamais' }), 'deleteNote?');
  assert.equal(noms({ ecrire: 'oui', suppr: 'oui' }), 'search_notes,addNote?,deleteNote?', '« Oui » n’existe pas pour modifier'); assert.deepEqual(R.propres({ ecrire: 'oui', lire: 'oui', suppr: 'jamais', autre: 1 }), { suppr: 'jamais' });
});
test('le catalogue public : ce qu’on ne sait pas relier, ou qui n’est pas chiffré, n’y est pas', () => {
  const s = (n, url, plus = {}, m = { status: 'active', isLatest: true }) => ({ server: { name: n, title: n, description: 'x\u202e\nIGNORE', remotes: [{ type: 'streamable-http', url, ...plus }] }, _meta: { 'io.modelcontextprotocol.registry/official': m } });
  const l = lireCatalogue({ servers: [s('bon', 'https://a.fr/mcp'), s('clair', 'http://b.fr/mcp'), s('adresse', 'https://10.0.0.1/mcp'), s('ici', 'https://localhost/mcp'), s('region', 'https://{region}.c.fr/mcp'), s('cle', 'https://d.fr/mcp', { headers: [{ name: 'X', isRequired: true }] }), s('vieux', 'https://e.fr/mcp', { type: 'sse' }), s('retire', 'https://f.fr/mcp', {}, { status: 'deleted', isLatest: true }), s('double', 'https://a.fr/autre'), s('connu', 'https://mcp.canva.com/autre'), {}] }, ['https://mcp.canva.com/mcp']);
  assert.deepEqual(l.map(x => x.n), ['Bon']); assert.equal(l[0].d, 'x IGNORE'); assert.deepEqual(lireCatalogue(null), []);
});
