// Le numéro de version d'une branche doit dépasser celui de main : deux contenus différents ne portent jamais le même numéro.
//   git show origin/main:docs/js/config.js | node outils/version.mjs
import { readFileSync } from 'node:fs';
const lue = t => /VERSION = '(\d+)\.(\d+)'/.exec(t)?.slice(1).map(Number);
export const depasse = (ici, la) => ici[0] > la[0] || ici[0] === la[0] && ici[1] > la[1];

if (process.argv[1]?.endsWith('version.mjs')) {
  const ici = lue(readFileSync(new URL('../docs/js/config.js', import.meta.url), 'utf8')), la = lue(readFileSync(0, 'utf8'));
  if (!ici || !la) { console.error('Numéro de version introuvable.'); process.exit(2); }
  if (depasse(ici, la)) console.log(`Version ${ici.join('.')}, main est à ${la.join('.')} : bon.`);
  else { console.error(`Version ${ici.join('.')}, alors que main est déjà à ${la.join('.')}. Réunissez la branche avec main, puis passez VERSION (docs/js/config.js) et V (docs/sw.js) au numéro suivant.`); process.exit(1); }
}
