// Une seule version à tenir : celle de docs/js/config.js. « 0.41 » devient « 0.41.0 ».
import { readFileSync, writeFileSync } from 'node:fs';
const v = /VERSION = '(\d+\.\d+)'/.exec(readFileSync(new URL('../docs/js/config.js', import.meta.url), 'utf8'))[1];
const f = new URL('package.json', import.meta.url), p = JSON.parse(readFileSync(f));
p.version = v + '.0';
writeFileSync(f, JSON.stringify(p, null, 2) + '\n');
console.log(v);
