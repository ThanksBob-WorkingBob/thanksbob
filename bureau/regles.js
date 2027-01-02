// Les règles d'un agent, appliquées par l'ordinateur à chaque commande : Demander pose la question même si l'accès de la personne ne la posait plus, Jamais refuse sans la poser.
// Une règle ne fait que resserrer : rien ici ne dispense d'un accord que risque.js demande, ni d'un refus des fichiers de clés.
import { morceaux } from './risque.js';

const MOTS = ['ecrire', 'lancer', 'pr', 'publier'];
/** Ce qui vient de la page ne garde que les mots connus. Une valeur inconnue devient la plus stricte. */
export const reglesSures = r => { const s = {}; if (r && typeof r === 'object') for (const k of MOTS) if (r[k] !== undefined && r[k] !== 'oui') s[k] = r[k] === 'demander' ? 'demander' : 'jamais'; return Object.keys(s).length ? s : null; };

const ESSAI = [/^(npm|pnpm|yarn|bun)( run)? (test|t)([: ]|$)/, /^(npx|pnpm exec|bunx|yarn) (--no-install )?(vitest|jest|mocha|ava|playwright test|tsc --noEmit)( |$)/, /^(vitest|jest|mocha|pytest|phpunit|rspec)( |$)/, /^node --test( |$)/, /^python3? -m (pytest|unittest)( |$)/, /^(cargo|go|dotnet|deno|swift|flutter) test( |$)/, /^(make|\.?\/?gradlew|mvn) (test|check)( |$)/];
const PR = /^(gh pr (create|new)|glab mr (create|new)|hub pull-request|gh api\b.*\/pulls\b)/;
/** De quoi parle une commande : { pr, publie, sait } et, pour chaque morceau, s'il lit, essaie, ou autre chose. */
export function genre(cmd, j, dial = 'sh') {
  const l = morceaux(cmd, dial), t = (l || []).map(x => x.mots.map(m => m.t).join(' '));
  const pr = l ? t.some(x => PR.test(x)) : /\b(gh\s+pr\s+(create|new)|glab\s+mr|hub\s+pull-request)\b/.test(cmd);
  return { pr, publie: /^(publie|internet)$/.test(j.r || '') && !(pr && t.every(x => PR.test(x))), sait: !!l && j.r !== 'inconnue', essai: !!l && l.length > 0 && l.every((x, i) => !x.redir.some(y => y.e && y.t !== '/dev/null') && ESSAI.some(r => r.test(t[i]))) };
}
/** Rend { non : la raison, pour l'IA }, { demander : 1 }, ou rien. `j` : ce que risque.js en pense. */
export function trancher(r, cmd, j, dial = 'sh') {
  r = reglesSures(r); if (!r) return {};
  const g = genre(cmd, j, dial), dit = x => ({ non: `A rule of this discussion, applied by the app: never ${x}. Refused. Do not try another way.` });
  if (r.lancer === 'jamais') return dit('run commands');
  if (g.pr && r.pr === 'jamais') return dit('open a pull request');
  if (g.publie && r.publier === 'jamais') return dit('publish or send anything online');
  // Sans relecture ni écriture permises : seuls une lecture et les essais du dépôt partent.
  if (r.ecrire === 'jamais' && j.n > 0 && !(g.essai && j.n < 2)) return dit('change files, and this command may change some');
  if (r.lancer === 'demander' || g.pr && r.pr || g.publie && r.publier || r.ecrire === 'demander' && j.n > 0 && !g.essai) return { demander: 1 };
  // Une commande qu'on ne sait pas lire peut cacher ce qu'une règle surveille : elle se demande.
  return g.sait || j.n === 0 ? {} : { demander: 1 };
}
