// La version vient de docs/js/config.js (VERSION). Elle s'écrit A.B.C, comme le demandent les installeurs.
//   node version.js         la version, recopiée dans package.json
//   node version.js marque  le nom de la publication : v3.1.5-wb7.2.1 (canal.js)
// Avant-première (AVANCE=12) : « 7.3.0-avance.12 » passe avant 7.3.0, et après toutes les versions d'avant.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { releve } from './langues.js';
import { publication } from './canal.js';
const t = readFileSync(new URL('../docs/js/config.js', import.meta.url), 'utf8'), v = /VERSION = '(\d+\.\d+\.\d+)'/.exec(t)[1];
const quoi = process.argv[2], n = /^\d+$/.exec(process.env.AVANCE || ''), fin = n ? '-avance.' + n[0] : '';
if (!quoi) {
  const f = new URL('package.json', import.meta.url), p = JSON.parse(readFileSync(f));
  p.version = v + fin;
  writeFileSync(f, JSON.stringify(p, null, 2) + '\n');
  // Les empreintes des langues, que l'application télécharge (langues.js).
  writeFileSync(new URL('langues.json', import.meta.url), JSON.stringify(releve(fileURLToPath(new URL('../docs', import.meta.url)))));
}
console.log(quoi === 'marque' ? publication(v + fin) : v + fin);
