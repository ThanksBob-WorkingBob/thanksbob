// Les versions viennent de docs/js/config.js : VERSION pour Thanks Bob, VERSION_WB pour Working Bob. Elles s'écrivent A.B.C, comme le demandent les installeurs.
//   node version.js         celle de Thanks Bob, recopiée dans package.json
//   node version.js wb      celle de Working Bob (workingbob.cjs la donne à son installeur)
//   node version.js marque  le nom de la publication, qui porte les deux : v2.4.4-wb3.0.0
// Avant-première (AVANCE=12) : « 2.5.0-avance.12 » passe avant 2.5.0, et après toutes les versions d'avant.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { releve } from './langues.js';
const t = readFileSync(new URL('../docs/js/config.js', import.meta.url), 'utf8'), lire = n => new RegExp(n + " = '(\\d+\\.\\d+\\.\\d+)'").exec(t)[1];
const v = lire('VERSION'), wb = lire('VERSION_WB'), quoi = process.argv[2], n = /^\d+$/.exec(process.env.AVANCE || ''), fin = n ? '-avance.' + n[0] : '';
if (!quoi) {
  const f = new URL('package.json', import.meta.url), p = JSON.parse(readFileSync(f));
  p.version = v + fin;
  writeFileSync(f, JSON.stringify(p, null, 2) + '\n');
  // Les empreintes des langues, que l'application télécharge (langues.js).
  writeFileSync(new URL('langues.json', import.meta.url), JSON.stringify(releve(fileURLToPath(new URL('../docs', import.meta.url)))));
}
console.log(({ wb, marque: `v${v}-wb${wb}` }[quoi] || v) + fin);
