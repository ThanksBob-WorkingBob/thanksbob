// Relevé des fichiers du moteur (docs/moteur) : node outils/empreintes.mjs
// Écrit docs/moteur/empreintes.json. Un essai vérifie que le relevé est à jour : un fichier du moteur ne change pas sans qu'on le sache.
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const MOTEUR = fileURLToPath(new URL('../docs/moteur/', import.meta.url)), RELEVE = MOTEUR + 'empreintes.json';

export async function empreintes() {
  const o = {};
  for (const f of (await readdir(MOTEUR, { recursive: true, withFileTypes: true })).filter(f => f.isFile()).map(f => (f.parentPath + '/' + f.name).slice(MOTEUR.length).replace(/^\//, '')).sort())
    if (!/^LICENCE|\/LICENCE|\.md$|^empreintes\.json$/.test(f)) o[f] = createHash('sha256').update(await readFile(MOTEUR + f)).digest('hex');
  return o;
}
export const releve = async () => JSON.parse(await readFile(RELEVE, 'utf8').catch(() => '{"fichiers":{}}'));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const avant = await releve(), fichiers = await empreintes(), change = JSON.stringify(avant.fichiers) !== JSON.stringify(fichiers);
  await writeFile(RELEVE, JSON.stringify({ fichiers }, null, 2) + '\n');
  console.log(change ? 'Relevé mis à jour. Mettez aussi à jour docs/moteur/VERSIONS.md.' : 'Relevé écrit : aucun fichier du moteur n’a changé.');
}
