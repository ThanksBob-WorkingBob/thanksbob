// Réunit CodeMirror en un fichier et le kit d'Anthropic en un autre, et note les licences de ce qu'ils contiennent.
import { build } from 'esbuild';
import { readFile, writeFile, readdir } from 'node:fs/promises';
const ici = new URL('./', import.meta.url), sortie = new URL('../../docs/atelier/', import.meta.url);
const l = new Set();
for (const [de, vers] of [['entree.js', 'editeur.js'], ['claude.js', 'claude.js'], ['terminal.js', 'terminal.js']]) {
  const r = await build({ entryPoints: [new URL(de, ici).pathname], bundle: true, minify: true, format: 'esm', platform: 'browser', target: 'es2022', legalComments: 'none', loader: { '.css': 'text' }, outfile: new URL(vers, sortie).pathname, metafile: true });
  for (const x of Object.keys(r.metafile.inputs)) { const n = /node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(x)?.[1]; if (n) l.add(n); }
}
let t = 'Le mode code (editeur.js, terminal.js, claude.js) contient ces projets open source.\n';
for (const n of [...l].sort()) { const d = new URL(`node_modules/${n}/`, ici), f = (await readdir(d)).find(x => /^licen[cs]e/i.test(x)); t += `\n---------- ${n} ${JSON.parse(await readFile(new URL('package.json', d))).version}\n${f ? await readFile(new URL(f, d), 'utf8') : ''}`; }
await writeFile(new URL('LICENCES.txt', sortie), t);
console.log(l.size + ' projets');
