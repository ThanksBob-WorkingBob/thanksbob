// Textes de Working Bob pour Mac : chaque L("…") de apple/ThanksBob doit être dans Localizable.xcstrings, en six langues.
// node outils/langues-mac.mjs           dit ce qui manque
// node outils/langues-mac.mjs ajoute    ajoute ce que les dictionnaires du web (docs/js/langues) ou outils/mac.json savent déjà
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const R = fileURLToPath(new URL('..', import.meta.url)), F = R + 'apple/ThanksBob/Localizable.xcstrings', LG = ['en', 'es', 'de', 'ja', 'ko'];

/** Les textes d'un fichier Swift, avec %@ à la place de chaque valeur. */
export function textesSwift(s) {
  const r = [];
  for (const m of s.matchAll(/(?<![\w.])L\("/g)) {
    let i = m.index + 3, t = '';
    while (s[i] !== '"') {
      if (s[i] === '\\' && s[i + 1] === '(') { let p = 1, q = false; i += 2; while (p) { if (s[i] === '"') q = !q; else if (!q && s[i] === '(') p++; else if (!q && s[i] === ')') p--; i++; } t += '%@'; }
      else if (s[i] === '\\') { t += { n: '\n', t: '\t' }[s[i + 1]] || s[i + 1]; i += 2; }
      else t += s[i++];
    }
    r.push(t);
  }
  return r;
}
export const manquants = () => {
  const d = JSON.parse(readFileSync(F, 'utf8')).strings, l = new Set(['Code', 'Donnees', 'Ecrans'].flatMap(k => readdirSync(R + 'apple/ThanksBob/' + k).filter(f => f.endsWith('.swift')).flatMap(f => textesSwift(readFileSync(R + `apple/ThanksBob/${k}/` + f, 'utf8')))));
  const n = t => (t.match(/%(\d\$)?(@|lld)/g) || []).length;
  return { l, manque: [...l].filter(t => ['fr', ...LG].some(g => !d[t]?.localizations?.[g] || n(d[t].localizations[g].stringUnit.value) !== n(t))) };
};
if (process.argv[1]?.endsWith('langues-mac.mjs')) {
  if (process.argv[2] === 'ajoute') {
    const c = JSON.parse(readFileSync(F, 'utf8')), propre = existsSync(R + 'outils/mac.json') ? JSON.parse(readFileSync(R + 'outils/mac.json', 'utf8')) : {}, web = {};
    for (const g of LG) { const x = {}; runInNewContext(readFileSync(R + `docs/js/langues/${g}.js`, 'utf8'), x); web[g] = new Map(Object.entries(x.DICO).map(([k, v]) => [k.replace(/\{\d\}/g, '%@'), v.replace(/\{(\d)\}/g, (_, n) => `%${+n + 1}$@`)])); }
    const ajouter = (t, f) => { c.strings[t] = { extractionState: 'manual', localizations: Object.fromEntries(['de', 'en', 'es', 'fr', 'ja', 'ko'].map(g => [g, { stringUnit: { state: 'translated', value: g === 'fr' ? t : f(g) } }])) }; };
    for (const t of manquants().manque) { if (propre[t]) ajouter(t, g => propre[t][LG.indexOf(g)]); else if (LG.every(g => web[g].has(t))) ajouter(t, g => web[g].get(t)); }
    for (const t in propre) if (!c.strings[t]) ajouter(t, g => propre[t][LG.indexOf(g)]);
    writeFileSync(F, JSON.stringify(c, null, 2) + '\n');
  }
  const { l, manque } = manquants(); for (const t of manque) console.log(JSON.stringify(t)); console.log(l.size, 'textes,', manque.length, 'erreurs'); process.exit(manque.length ? 1 : 0);
}
