// Une seule version à tenir : celle de docs/js/config.js. Elle s'écrit A.B.C, comme le demandent les installeurs.
import { readFileSync, writeFileSync } from 'node:fs';
const v = /VERSION = '(\d+\.\d+\.\d+)'/.exec(readFileSync(new URL('../docs/js/config.js', import.meta.url), 'utf8'))[1];
const f = new URL('package.json', import.meta.url), p = JSON.parse(readFileSync(f));
// Avant-première : « 2.5.0-avance.12 » passe avant 2.5.0, et après toutes les versions d'avant.
const n = /^\d+$/.exec(process.env.AVANCE || '')?.[0];
p.version = n ? `${v}-avance.${n}` : v;
writeFileSync(f, JSON.stringify(p, null, 2) + '\n');
console.log(p.version);
