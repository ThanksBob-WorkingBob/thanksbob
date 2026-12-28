// Relevé des fichiers du moteur (docs/moteur) : node outils/empreintes.mjs
// Écrit docs/moteur/empreintes.json. Si un fichier a changé, le cache du moteur change de nom dans docs/sw.js,
// pour que les appareils déjà installés reprennent les nouveaux fichiers. Un essai vérifie que le relevé est à jour.
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const MOTEUR = fileURLToPath(new URL('../docs/moteur/', import.meta.url)), RELEVE = MOTEUR + 'empreintes.json', SW = fileURLToPath(new URL('../docs/sw.js', import.meta.url));

export async function empreintes() {
  const o = {};
  for (const f of (await readdir(MOTEUR, { recursive: true, withFileTypes: true })).filter(f => f.isFile()).map(f => (f.parentPath + '/' + f.name).slice(MOTEUR.length).replace(/^\//, '')).sort())
    if (!/^LICENCE|\/LICENCE|\.md$|^empreintes\.json$/.test(f)) o[f] = createHash('sha256').update(await readFile(MOTEUR + f)).digest('hex');
  return o;
}
export const releve = async () => JSON.parse(await readFile(RELEVE, 'utf8').catch(() => '{"cache":"","fichiers":{}}'));
export const cacheDuSw = async () => /const M = '([^']+)'/.exec(await readFile(SW, 'utf8'))[1];

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const avant = await releve(), fichiers = await empreintes(), actuel = await cacheDuSw();
  const change = !!avant.cache && JSON.stringify(avant.fichiers) !== JSON.stringify(fichiers);
  const cache = change ? actuel.replace(/\d+$/, n => +n + 1) : actuel;
  if (change) { await writeFile(SW, (await readFile(SW, 'utf8')).replace(`const M = '${actuel}'`, `const M = '${cache}'`)); console.log(`Le moteur a changé : son cache s'appelle maintenant ${cache}. Mettez aussi à jour docs/moteur/VERSIONS.md.`); }
  await writeFile(RELEVE, JSON.stringify({ cache, fichiers }, null, 2) + '\n');
  console.log(change ? 'Relevé mis à jour.' : 'Relevé écrit : aucun fichier du moteur n’a changé.');
}
