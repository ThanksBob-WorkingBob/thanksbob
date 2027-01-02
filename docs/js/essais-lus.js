// Le résultat des essais d'un dépôt, lu dans ce que la commande a écrit : une ligne claire à la fin d'une réponse (demande du propriétaire).
const LANCE = /\b(test|tests|essais?|jest|vitest|pytest|mocha|rspec|phpunit|playwright|ava|tap|cargo|check)\b/i;
/** La commande lance bien des essais, et rien ne le laisse seulement croire. */
export const lanceEssais = cmd => /(^|[;&|"'\s])((npm|pnpm|yarn|bun)\s+(run\s+)?(test|essai)[\w:-]*|node\s+[^;&|]*--test|(npx\s+)?(jest|vitest|mocha|rspec|phpunit|pytest|playwright\s+test)|(cargo|go|make|dotnet|deno|mvn|gradle|\.\/gradlew)\s+test)(?![\w.\/-])/.test(String(cmd ?? ''));
const sansCouleur = t => String(t ?? '').replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '');
const secondes = (n, u) => Math.round(parseFloat(String(n).replace(',', '.')) * (u === 'ms' ? 1 : u === 'm' ? 60000 : 1000));
/** { n : combien d'essais, ko : combien ne passent pas, ms : leur durée si elle est écrite }, ou null si rien n'est sûr. */
export function essaisDe(cmd, sortie) {
  if (!LANCE.test(cmd)) return null; const t = sansCouleur(sortie), der = r => [...t.matchAll(r)].at(-1), nb = (l, r) => +(l.match(r)?.[1] || 0); let m;
  const rend = (ok, ko, ms) => ok + ko > 0 ? { n: ok + ko, ko, ...ms > 0 ? { ms } : {} } : null;
  // node --test
  if ((m = der(/^(?:#|ℹ) pass (\d+)$/gm))) { const ko = der(/^(?:#|ℹ) fail (\d+)$/gm); return ko ? rend(+m[1], +ko[1], Math.round(+(der(/^(?:#|ℹ) duration_ms ([\d.]+)$/gm)?.[1] || 0))) : null; }
  // Jest (« Tests: 2 failed, 40 passed, 42 total ») et Vitest (« Tests  2 failed | 40 passed (42) »)
  if ((m = der(/^\s*Tests:?\s+(.*\d+ (?:passed|failed).*)$/gm))) { const d = der(/^\s*(?:Time|Duration):?\s+([\d.]+)\s?(ms|s|m)\b/gm); return rend(nb(m[1], /(\d+) passed/), nb(m[1], /(\d+) failed/), d ? secondes(d[1], d[2]) : 0); }
  // pytest
  if ((m = der(/^=*\s*((?:\d+ \w+(?:, )?)+) in ([\d.]+)s\b.*$/gm)) && /passed|failed|error/.test(m[1])) return rend(nb(m[1], /(\d+) passed/), nb(m[1], /(\d+) failed/) + nb(m[1], /(\d+) errors?/), secondes(m[2], 's'));
  // cargo : une ligne par groupe d'essais
  if ((m = [...t.matchAll(/^test result: \w+\. (\d+) passed; (\d+) failed;/gm)]).length) return rend(m.reduce((n, x) => n + +x[1], 0), m.reduce((n, x) => n + +x[2], 0));
  // Mocha
  if ((m = der(/^\s*(\d+) passing(?: \((\d+)(ms|s|m)\))?\s*$/gm))) return rend(+m[1], +(der(/^\s*(\d+) failing\s*$/gm)?.[1] || 0), m[2] ? secondes(m[2], m[3]) : 0);
  // PHPUnit, RSpec
  if ((m = der(/^OK \((\d+) tests?,/gm))) return rend(+m[1], 0);
  if ((m = der(/^Tests: (\d+), Assertions: \d+(.*)$/gm))) { const ko = nb(m[2], /Failures: (\d+)/) + nb(m[2], /Errors: (\d+)/); return rend(+m[1] - ko, ko); }
  if ((m = der(/^(\d+) examples?, (\d+) failures?/gm))) return rend(+m[1] - +m[2], +m[2]);
  return null;
}
