// Les applications à relier, les services dont une clé se reconnaît, et leurs logos, pour l'application Mac : les mêmes que sur PC, d'une seule source (docs/js/connexions.js, catalogue-apps.js, cles-connues.js).
// node outils/applications-mac.mjs : refait apple/ThanksBob/Code/applications.json. Avec « verifie » : dit seulement s'il est à jour.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
globalThis.window ??= globalThis; globalThis.location ??= new URL('https://app.thanksbob.app/'); globalThis.document ??= { documentElement: {}, addEventListener() {} }; const garde = new Map(); globalThis.localStorage ||= { getItem: k => garde.get(k) ?? null, setItem: (k, v) => garde.set(k, v), removeItem: k => garde.delete(k) };
Object.defineProperty(globalThis, 'navigator', { value: { platform: 'MacIntel', language: 'fr', languages: ['fr'] }, configurable: true });
globalThis.fetch = async () => new Response('{}'); // rien ne part sur Internet d'ici
const { SERVICES } = await import('../docs/js/connexions.js'), { SUJET, SUJETS } = await import('../docs/js/catalogue-apps.js'), { AGIT, CONNUS, PAIE } = await import('../docs/js/cles-connues.js');
const ici = new URL('../apple/ThanksBob/Code/applications.json', import.meta.url);

// Le Mac relie Google et les serveurs MCP. Le compte Microsoft n'y est pas encore : il ne se montre pas.
const apps = SERVICES.filter(x => !x.non && x.type !== 'microsoft').map(x => ({ id: x.id, n: x.n, d: x.d, u: x.type === 'google' ? 'google:' + x.id : x.url, s: x.s || SUJET[x.id] || '', ...x.argent || x.id === 'paypal' ? { a: true } : {}, ...x.portee ? { p: x.portee } : {} }));
const cles = CONNUS.map(({ i, n, v, nom, h, f, ou }) => ({ i, n, v, nom: n ? nom.source : '', h, f: f?.source || '', ou }));
// Le dessin d'un service : celui de son application, de sa clé ou de son IA.
const AUTRE = { anthropic: 'ia/claude', openai: 'ia/openai', openrouter: 'ia/openrouter', deepseek: 'ia/deepseek', groq: 'ia/groq', grok: 'ia/grok', gemini: 'ia/gemini', google: 'apps/google', mistral: 'ia/mistral' };
const logos = {}; for (const id of [...new Set([...apps.map(x => x.id), ...cles.map(x => x.i), 'microsoft'])].filter(Boolean).sort()) for (const f of [AUTRE[id], 'cles/' + id, 'apps/' + id, 'ia/' + id]) {
  const u = f && new URL(`../docs/img/${f}.svg`, import.meta.url); if (u && existsSync(u)) { logos[id] = readFileSync(u, 'utf8').trim(); break; }
}
// Leurs noms et leurs phrases dans les autres langues, depuis les traductions du PC. Ce qui n'y est pas encore se lit en français.
const mots = {}; for (const c of ['en', 'es', 'de', 'ja', 'ko']) {
  const s = readFileSync(new URL(`../docs/js/langues/${c}.js`, import.meta.url), 'utf8'), d = JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1).replace(/,\s*\}$/, '}'));
  mots[c] = Object.fromEntries([...new Set([...SUJETS().map(x => x[1]), ...apps.flatMap(x => [x.n, x.d]), ...cles.map(x => x.n)])].filter(x => x && d[x] && d[x] !== x).map(x => [x, d[x]]));
}
const t = JSON.stringify({ sujets: SUJETS(), apps, cles, paie: PAIE.source, agit: AGIT.source, mots, logos }, null, 1) + '\n';
if (process.argv[2] === 'verifie') { if (readFileSync(ici, 'utf8') !== t) { console.error('apple/ThanksBob/Code/applications.json n’est plus à jour : node outils/applications-mac.mjs'); process.exit(1); } } else writeFileSync(ici, t);
console.log(`${apps.length} applications, ${cles.length} services à clé, ${Object.keys(logos).length} logos`);
