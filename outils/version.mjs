// Thanks Bob, Working Bob et le site ont chacun leur numéro A.B.C, qui avance de son côté :
//   Thanks Bob : VERSION, Working Bob : VERSION_WB (docs/js/config.js) ; le site : « version » (docs/site/version.json).
// Les deux applications partagent leur code : un changement commun fait avancer celle qu'il change, ou les deux. La session en juge ; ici, on vérifie qu'au moins une a bougé.
// Ce qui change dans une branche fait avancer son numéro, et lui seul : un seul chiffre augmenté de 1, ceux de droite à 0.
// A : grand changement, jugé par la session (voir CLAUDE.md). B : nouvelle fonction. C : corrections seulement.
//   git fetch origin main && node outils/version.mjs origin/main
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
/** Rend [A, B, C]. Avant décembre 2026, les versions n'avaient que deux chiffres : 0.70 se lit 0.70.0. */
export const lue = t => { const m = /(?:VERSION = '|"version": ")(\d+)\.(\d+)(?:\.(\d+))?['"]/.exec(t || ''); return m && m.slice(1).map(x => +(x || 0)); };
export const lueWB = t => { const m = /VERSION_WB = '(\d+)\.(\d+)\.(\d+)'/.exec(t || ''); return m && m.slice(1).map(Number); };
export const suivantes = ([a, b, c]) => [[a, b, c + 1], [a, b + 1, 0], [a + 1, 0, 0]].map(x => x.join('.'));

const DUSITE = f => /^(docs\/site|outils\/site)\//.test(f), NUMEROS = ['docs/js/config.js', 'docs/sw.js', 'docs/site/version.json'];
// Ce qui ne sert qu'à Working Bob.
const DEWB = f => /^docs\/(js\/(fenetre|nuit|loue|suivi|taches|raccourcis|phrases)\.js|terminal\.css)$|^bureau\/(serveur|hebergeur|cli)\.js$|^bureau\/workingbob\.cjs$/.test(f);
/** Ce que touchent des fichiers changés : le site, les applications (`app` : leur code commun ; `wb` : Working Bob seule). Les essais, les outils et les notes ne touchent rien ; un fichier de numéro ne compte pas à lui seul. */
export const touche = l => { const f = l.filter(x => !NUMEROS.includes(x) && !x.endsWith('.md')); return { site: f.some(DUSITE), app: f.some(x => /^(docs|bureau|apple)\//.test(x) && !DUSITE(x) && !DEWB(x)), wb: f.some(DEWB) }; };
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
  const la = f => { try { return git('show', `${visee}:${f}`); } catch { return ''; } }, C = 'docs/js/config.js', J = 'docs/site/version.json', c = readFileSync(RACINE + C, 'utf8'), cla = la(C);
  const t = touche(git('diff', '--name-only', '--no-renames', visee).split('\n').filter(Boolean)), bouge = f => String(f(c)) !== String(f(cla)), ou = n => `${n} (${C}) et V (docs/sw.js)`;
  let rate = 0;
  for (const [nom, v, m, o, change] of [['Thanks Bob', lue(c), lue(cla), ou('VERSION'), t.app && !bouge(lueWB)], ['Working Bob', lueWB(c), lueWB(cla), ou('VERSION_WB'), t.wb || t.app && !bouge(lue)], ['Le site', lue(readFileSync(RACINE + J, 'utf8')), lue(la(J)), `« version » (${J})`, t.site]]) {
    if (!v) { console.error(`${nom} : numéro de version introuvable.`); process.exit(2); }
    const p = juger(nom, o, change, v, m); if (p) { rate = 1; console.error(p); } else console.log(`${nom} : ${v.join('.')}${m ? `, main est à ${m.join('.')}` : ', premier numéro'} : bon.`);
  }
  process.exit(rate);
}
