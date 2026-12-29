import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
globalThis.localStorage ||= { getItem: () => null, setItem() {} };
const { chercher, competencesDe, docsDe, entete, extraits, neuf, poser, relations, resoudre, retirer, symboles, termes } = await import('../docs/js/indexe.js');
const { reglesDuDepot } = await import('../docs/js/ensemble.js');
const { documentation, lirePage, prive } = await import('../bureau/documentation.js');

test('index : un passage se trouve par ce qu’il fait, en français ou en anglais', () => {
  const x = neuf(), F = {
    'src/cart.js': 'import { tax } from "./tax.js";\nexport function computeCartTotal(items) {\n  return items.reduce((n, i) => n + i.price * i.qty, 0) + tax(items);\n}\n',
    'src/tax.js': 'export const tax = items => items.length;\n', 'src/login.js': 'export async function signIn(email, password) {\n  return post("/session", { email, password });\n}\n',
    'src/ui/menu.js': 'export const openMenu = () => document.body.classList.add("open");\n', 'tests/cart.test.js': 'import { computeCartTotal } from "../src/cart";\ntest("cart total", () => computeCartTotal([]));\n',
  }; for (const [p, t] of Object.entries(F)) poser(x, p, t);
  assert.equal(chercher(x, 'où se calcule le total du panier')[0].p, 'src/cart.js'); assert.equal(chercher(x, 'connexion avec un mot de passe')[0].p, 'src/login.js'); assert.equal(chercher(x, 'ouvrir le menu')[0].p, 'src/ui/menu.js'); assert.deepEqual(chercher(x, 'zzz introuvable'), []);
  assert.deepEqual(relations(x, 'src/cart.js'), { utilise: ['src/tax.js'], parQui: ['tests/cart.test.js'], sym: ['computeCartTotal'] });
  retirer(x, 'src/cart.js'); assert.ok(!chercher(x, 'panier total').some(y => y.p === 'src/cart.js')); for (const p of Object.keys(F)) retirer(x, p); assert.equal(x.l.size, 0); assert.equal(x.n, 0); assert.equal(x.long, 0);
});
test('index : noms découpés, définitions, imports', () => {
  assert.deepEqual(termes('chargerPanier'), termes('charger_panier')); assert.deepEqual(symboles('class Panier {}\ndef total():\nconst voir = async x => 1;\nlet n = 2;'), ['Panier', 'total', 'voir']);
  const t = new Set(['a/b.ts', 'src/x/index.tsx', 'pkg/mod.py', 'pkg/__init__.py', 'com/ex/A.java']);
  assert.equal(resoudre('a/c.ts', './b.js', t), 'a/b.ts'); assert.equal(resoudre('a/c.ts', '@/x', t), 'src/x/index.tsx'); assert.equal(resoudre('pkg/z.py', '.mod', t), 'pkg/mod.py'); assert.equal(resoudre('m.py', 'pkg.mod', t), 'pkg/mod.py'); assert.equal(resoudre('com/ex/B.java', 'com.ex.A', t), 'com/ex/A.java'); assert.equal(resoudre('a/c.ts', 'react', t), '');
});
test('compétences et règles : en-tête, place, règles de Cursor', async () => {
  assert.deepEqual(entete('---\nname: x\ndescription: "Fait ça"\nglobs:\n  - a\n  - b\n---\nCorps').tete, { name: 'x', description: 'Fait ça', globs: 'a b' }); assert.equal(entete('Sans tête').reste, 'Sans tête');
  assert.deepEqual(competencesDe(['.claude/skills/Mise en page/SKILL.md', '.cursor/commands/revue.md', 'skills/x/SKILL.md', '.claude/skills/x/autre.md']).map(x => x.nom), ['mise-en-page', 'revue']);
  assert.deepEqual(docsDe('React https://react.dev/learn\nhttps://a.fr/x\nmauvais http://b.fr'), [{ n: 'React', u: 'https://react.dev/learn' }, { n: 'a.fr', u: 'https://a.fr/x' }]);
  const f = { '.cursor/rules/a.mdc': '---\nalwaysApply: true\n---\nToujours des tabulations ici.', '.cursor/rules/b.mdc': '---\ndescription: Pour les pages\nglobs: *.html\n---\nDeux espaces dans les pages.' }, r = await reglesDuDepot(new Map(Object.keys(f).map(k => [k, {}])), async p => f[p], 9000); assert.match(r, /tabulations/); assert.match(r, /\*\.html[\s\S]*Deux espaces/); assert.ok(!r.includes('alwaysApply'));
});
test('documentation : liens sans guillemets, « /guide » et ses pages, et sans Internet ce qui a été lu', async () => {
  const o = mkdtempSync(join(tmpdir(), 'doc-')); let coupe = 0;
  const P = { 'https://d.fr/guide': '<title>Guide</title><p>Le guide de départ<a href=/guide/un>1</a><a href="/guide/deux">2</a><a href=\'/guide/trois\'>3</a><a href=/blog>b</a>', 'https://d.fr/guide/un': '<title>Un</title><p>La première page du guide', 'https://d.fr/guide/deux': '<title>Deux</title><p>La deuxième page du guide', 'https://d.fr/guide/trois': '<title>Trois</title><p>La troisième page du guide', 'https://d.fr/blog': '<title>Blog</title><p>Des nouvelles sans rapport' };
  const aller = async u => { if (coupe) throw new Error('reseau'); return { ok: u in P, url: u, headers: new Headers({ 'content-type': 'text/html' }), arrayBuffer: async () => new TextEncoder().encode(P[u] || '').buffer }; }, D = documentation({ aller, ou: () => o, adresses: async () => ['93.184.216.34'] });
  assert.deepEqual((await D.documentation('https://d.fr/guide')).map(x => x.t).sort(), ['Deux', 'Guide', 'Trois', 'Un']);
  const d = join(o, 'documentation'), f = join(d, readdirSync(d)[0]); writeFileSync(f, JSON.stringify({ ...JSON.parse(readFileSync(f, 'utf8')), le: 1 })); coupe = 1; assert.equal((await D.documentation('https://d.fr/guide')).length, 4, 'trop vieille, mais lisible sans Internet');
});
test('documentation : pages du même dossier, jamais le réseau de la maison', async () => {
  const P = { 'https://d.fr/doc/': '<title>Doc</title><nav>menu</nav><main><h1>Départ</h1><p>Voir &amp; lire</p><pre>npm  i\n  x</pre><a href="deux">2</a><a href="/hors">h</a></main><script>mal()</script>', 'https://d.fr/doc/deux': '<title>Deux</title><body><h2>Panier</h2><p>Le panier se vide avec clearCart, puis la page se recharge.</p></body>' }, vus = [];
  const aller = async u => { vus.push(u); return { ok: u in P, url: u, headers: new Headers({ 'content-type': 'text/html' }), arrayBuffer: async () => new TextEncoder().encode(P[u] || '').buffer }; }, D = documentation({ aller, ou: () => o, adresses: async h => h === 'piege.fr' ? ['192.168.1.4'] : ['93.184.216.34'] }), o = mkdtempSync(join(tmpdir(), 'doc-'));
  const l = await D.documentation('https://d.fr/doc/'); assert.deepEqual(l.map(x => x.t), ['Doc', 'Deux']); assert.ok(!vus.includes('https://d.fr/hors')); assert.match(l[0].x, /# Départ/); assert.match(l[0].x, /npm {2}i\n {2}x/); assert.ok(!/mal|menu/.test(l[0].x)); assert.match(l[0].x, /Voir & lire/);
  vus.length = 0; await D.documentation('https://d.fr/doc/'); assert.equal(vus.length, 0, 'gardée'); assert.match(extraits(l, 'comment vider le panier'), /clearCart/);
  for (const u of ['http://d.fr/', 'https://127.0.0.1/', 'https://localhost/', 'https://piege.fr/', 'https://[::1]/', 'https://a:b@d.fr/']) await assert.rejects(D.documentation(u), /adresse/); assert.ok(prive('10.0.0.1') && prive('172.20.0.1') && !prive('8.8.8.8')); assert.equal(lirePage('<p>a</p>', 'https://a.fr/').x, 'a');
});
