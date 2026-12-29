// Le numéro de version d'une branche suit celui de main : A.B.C, avec un seul chiffre augmenté de 1 et ceux de droite à 0.
// A : grand changement, jugé par la session (voir CLAUDE.md). B : nouvelle fonction. C : corrections seulement.
//   git show origin/main:docs/js/config.js | node outils/version.mjs
import { readFileSync } from 'node:fs';
/** Rend [A, B, C]. Avant décembre 2026, les versions n'avaient que deux chiffres : 0.70 se lit 0.70.0. */
export const lue = t => { const m = /VERSION = '(\d+)\.(\d+)(?:\.(\d+))?'/.exec(t); return m && m.slice(1).map(x => +(x || 0)); };
export const suivantes = ([a, b, c]) => [[a, b, c + 1], [a, b + 1, 0], [a + 1, 0, 0]].map(x => x.join('.'));

if (process.argv[1]?.endsWith('version.mjs')) {
  const ici = lue(readFileSync(new URL('../docs/js/config.js', import.meta.url), 'utf8')), la = lue(readFileSync(0, 'utf8'));
  if (!ici || !la) { console.error('Numéro de version introuvable.'); process.exit(2); }
  const [c, b, a] = suivantes(la), v = ici.join('.');
  if ([a, b, c].includes(v)) console.log(`Version ${v}, main est à ${la.join('.')} : bon.`);
  else { console.error(`Version ${v}, alors que main est à ${la.join('.')}. Réunissez la branche avec main, puis passez VERSION (docs/js/config.js) et V (docs/sw.js) à ${c} (corrections seulement), ${b} (nouvelle fonction) ou ${a} (grand changement).`); process.exit(1); }
}
