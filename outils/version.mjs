// Le numéro de version A.B.C de Working Bob : VERSION, dans docs/js/config.js. L'application Mac porte le même.
// Ce qui change dans une branche le fait avancer, d'un seul pas : un seul chiffre augmenté de 1, ceux de droite à 0.
// A : grand changement, jugé par la session (voir CLAUDE.md). B : nouvelle fonction. C : corrections seulement.
//   git fetch origin main && node outils/version.mjs origin/main
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
/** Rend [A, B, C]. Sur une branche d'avant la séparation des deux applications, le numéro de Working Bob s'appelait VERSION_WB : c'est lui qu'on lit. */
export const lue = t => { const m = /VERSION_WB = '(\d+)\.(\d+)\.(\d+)'/.exec(t || '') || /VERSION = '(\d+)\.(\d+)\.(\d+)'/.exec(t || ''); return m && m.slice(1).map(Number); };
export const suivantes = ([a, b, c]) => [[a, b, c + 1], [a, b + 1, 0], [a + 1, 0, 0]].map(x => x.join('.'));

const C = 'docs/js/config.js';
/** Des fichiers changés touchent-ils l'application ? Les essais, les outils, les notes et `apple/` ne font avancer aucun numéro ; le fichier du numéro ne compte pas à lui seul. */
export const touche = l => l.some(x => x !== C && !x.endsWith('.md') && !/^bureau\/essai[\w-]*\.js$/.test(x) && /^(docs|bureau)\//.test(x));
/** Compare le numéro à celui de la branche visée. Rend le problème, ou '' si tout va bien. */
export function juger(change, ici, la) {
  const v = ici.join('.'); if (!la) return '';   // premier numéro
  const m = la.join('.'), s = suivantes(la);
  if (v === m) return change ? `L'application change, mais son numéro est encore ${m}. Passez VERSION (${C}) à ${s[0]} (corrections seulement), ${s[1]} (nouvelle fonction) ou ${s[2]} (grand changement).` : '';
  return s.includes(v) ? '' : `Numéro ${v}, alors que main est à ${m}. Réunissez la branche avec main, puis passez VERSION (${C}) à ${s[0]}, ${s[1]} ou ${s[2]}${change ? '' : `, ou laissez ${m}`}.`;
}

if (process.argv[1]?.endsWith('version.mjs')) {
  const visee = process.argv[2] || 'origin/main', RACINE = fileURLToPath(new URL('../', import.meta.url));
  const git = (...a) => execFileSync('git', ['-C', RACINE, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const la = f => { try { return git('show', `${visee}:${f}`); } catch { return ''; } }, v = lue(readFileSync(RACINE + C, 'utf8')), m = lue(la(C));
  if (!v) { console.error('Numéro de version introuvable.'); process.exit(2); }
  const p = juger(touche(git('diff', '--name-only', '--no-renames', visee).split('\n').filter(Boolean)), v, m);
  if (p) { console.error(p); process.exit(1); }
  console.log(`Working Bob : ${v.join('.')}${m ? `, main est à ${m.join('.')}` : ', premier numéro'} : bon.`);
}
