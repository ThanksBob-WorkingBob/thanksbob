// Vérifie les dictionnaires de docs/js/langues/ : chaque texte L`…` de l'application y est, avec les mêmes {0}, {1}…
// node outils/langues.mjs           dit ce qui manque ou ne sert plus
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const R = fileURLToPath(new URL('..', import.meta.url));

/** Textes L`…` d'un fichier, y compris ceux placés dans un autre. */
export function textes(s) {
  const r = [];
  const lire = i => { // après l'accent grave : rend [texte, fin]
    let t = '', n = 0;
    while (i < s.length && s[i] !== '`') {
      if (s[i] === '\\') { t += { n: '\n', t: '\t' }[s[i + 1]] || s[i + 1]; i += 2; }
      else if (s[i] === '$' && s[i + 1] === '{') { t += `{${n++}}`; i = code(i + 2); }
      else t += s[i++];
    }
    return [t, i + 1];
  };
  const code = (i, fin = '}') => { // jusqu'à l'accolade fermante
    for (let p = 0; i < s.length;) {
      const c = s[i];
      if (c === '/' && s[i + 1] === '/' && s[i - 1] !== ':' && !fin) { i = s.indexOf('\n', i); if (i < 0) break; continue; }
      if (c === "'" || c === '"') { i++; while (s[i] !== c && s[i] !== '\n') i += s[i] === '\\' ? 2 : 1; i++; }
      else if (c === '/' && /[=(,:!&|?{};\n]\s*$|return\s*$/.test(s.slice(Math.max(0, i - 12), i)) && s[i + 1] !== '/' && s[i + 1] !== '*') { let k = 0; i++; while (i < s.length && (s[i] !== '/' || k)) { if (s[i] === '\\') i++; else if (s[i] === '[') k = 1; else if (s[i] === ']') k = 0; i++; } i++; }
      else if (c === '/' && s[i + 1] === '*') i = s.indexOf('*/', i) + 2;
      else if (c === '`') { const l = s[i - 1] === 'L' && !/[\w$.]/.test(s[i - 2]), [t, f] = lire(i + 1); if (l) r.push(t); i = f; }
      else if (c === '{') { p++; i++; }
      else if (c === '}') { if (!p && fin) return i + 1; p--; i++; }
      else i++;
    }
    return i;
  };
  code(0, '');
  return r;
}
export const application = () => new Set([...readdirSync(R + 'docs/js').filter(f => f.endsWith('.js') && f !== 'admin.js').map(f => 'docs/js/' + f), ...readdirSync(R + 'bureau').filter(f => f.endsWith('.js') && !f.startsWith('essai')).map(f => 'bureau/' + f)].flatMap(f => textes(readFileSync(R + f, 'utf8'))));
export const trous = t => (t.match(/\{\d\}/g) || []).sort().join();

if (process.argv[1]?.endsWith('langues.mjs')) {
  const cles = application(); let rate = 0;
  // Textes envoyés par le serveur, traduits à l'arrivée.
  for (const m of readFileSync(R + 'supabase/functions/ia/index.ts', 'utf8').matchAll(/\bt: '([^']+)'/g)) cles.add(m[1]);
  for (const l of ['en', 'es', 'de', 'ja', 'ko']) {
    const f = R + `docs/js/langues/${l}.js`; if (!existsSync(f)) { console.log(l, 'absent'); rate++; continue; }
    const x = {}; runInNewContext(readFileSync(f, 'utf8'), x);
    for (const k of cles) if (!(k in x.DICO)) { rate++; console.log(l, 'manque :', k); } else if (trous(k) !== trous(x.DICO[k])) { rate++; console.log(l, 'trous :', k, '→', x.DICO[k]); }
    for (const k in x.DICO) if (!cles.has(k)) console.log(l, 'ne sert plus :', k);
  }
  console.log(cles.size, 'textes,', rate, 'erreurs'); process.exit(rate ? 1 : 0);
}
