// L'application et le site ont chacun leur numéro A.B.C, qui avance de son côté :
//   l'application : VERSION (docs/js/config.js) ; le site : « version » (docs/site/version.json).
// Ce qui change dans une branche fait avancer son numéro, et lui seul : un seul chiffre augmenté de 1, ceux de droite à 0.
// A : grand changement, jugé par la session (voir CLAUDE.md). B : nouvelle fonction. C : corrections seulement.
//   git fetch origin main && node outils/version.mjs origin/main
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
/** Rend [A, B, C]. Avant décembre 2026, les versions n'avaient que deux chiffres : 0.70 se lit 0.70.0. */
export const lue = t => { const m = /(?:VERSION = '|"version": ")(\d+)\.(\d+)(?:\.(\d+))?['"]/.exec(t || ''); return m && m.slice(1).map(x => +(x || 0)); };
export const suivantes = ([a, b, c]) => [[a, b, c + 1], [a, b + 1, 0], [a + 1, 0, 0]].map(x => x.join('.'));

const DUSITE = f => /^(docs\/site|outils\/site)\//.test(f), NUMEROS = ['docs/js/config.js', 'docs/sw.js', 'docs/site/version.json'];
/** Ce que touchent des fichiers changés. Les essais, les outils et les notes ne touchent ni l'un ni l'autre ; un fichier de numéro ne compte pas à lui seul. */
export const touche = l => { const f = l.filter(x => !NUMEROS.includes(x) && !x.endsWith('.md')); return { site: f.some(DUSITE), app: f.some(x => /^(docs|bureau|apple)\//.test(x) && !DUSITE(x)) }; };
/** Compare un numéro à celui de la branche visée. Rend le problème, ou '' si tout va bien. */
export function juger(nom, ou, change, ici, la) {
  const v = ici.join('.'); if (!la) return '';   // premier numéro
  const m = la.join('.'), s = suivantes(la);
  if (v === m) return change ? `${nom} change, mais son numéro est encore ${m}. Passez ${ou} à ${s[0]} (corrections seulement), ${s[1]} (nouvelle fonction) ou ${s[2]} (grand changement).` : '';
  return s.includes(v) ? '' : `${nom} : ${v}, alors que main est à ${m}. Réunissez la branche avec main, puis passez ${ou} à ${s[0]}, ${s[1]} ou ${s[2]}${change ? '' : `, ou laissez ${m}`}.`;
}

if (process.argv[1]?.endsWith('version.mjs')) {
  const visee = process.argv[2] || 'origin/main', RACINE = new URL('../', import.meta.url).pathname;
  const git = (...a) => execFileSync('git', ['-C', RACINE, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const la = f => { try { return lue(git('show', `${visee}:${f}`)); } catch { return null; } }, ici = f => lue(readFileSync(RACINE + f, 'utf8'));
  const t = touche(git('diff', '--name-only', '--no-renames', visee).split('\n').filter(Boolean));
  let rate = 0;
  for (const [nom, f, ou, change] of [['L’application', 'docs/js/config.js', 'VERSION (docs/js/config.js) et V (docs/sw.js)', t.app], ['Le site', 'docs/site/version.json', '« version » (docs/site/version.json)', t.site]]) {
    const v = ici(f), m = la(f); if (!v || !m && f.endsWith('.js')) { console.error(`${nom} : numéro de version introuvable.`); process.exit(2); }
    const p = juger(nom, ou, change, v, m); if (p) { rate = 1; console.error(p); } else console.log(`${nom} : ${v.join('.')}${m ? `, main est à ${m.join('.')}` : ', premier numéro'} : bon.`);
  }
  process.exit(rate);
}
