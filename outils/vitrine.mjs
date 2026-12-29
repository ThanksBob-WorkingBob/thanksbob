// Prépare le site pour https://thanksbob.app/ : node outils/vitrine.mjs <dossier de sortie>
// Le site vit dans docs/site/ et prend quelques fichiers de l'application un cran au-dessus. En ligne, il est à la racine : « ../img/ » y mène à « /img/ ».
// Le dépôt thanksbob-app lance ce script et publie le résultat.
import { cpSync, existsSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
const DOCS = new URL('../docs/', import.meta.url).pathname;
const COMMUNS = ['img', 'polices', 'js/enseigne.js', 'js/images.js', 'js/bob.js', 'enseigne.css', 'favicon.ico', 'apple-touch-180.png'];
const tous = d => readdirSync(d, { recursive: true }).map(f => join(d, f)).filter(f => statSync(f).isFile());

// Pages rangées autrefois dans /site/, back office, et adresses inconnues.
const AILLEURS = `const p = location.pathname, s = location.search + location.hash;
location.replace(/^\\/admin(\\/|$)/.test(p) ? 'https://app.thanksbob.app/admin/' + s : /^\\/site(\\/|$)/.test(p) ? (p.replace(/^\\/site\\/?/, '/')) + s : '/');
`;
// L'application a vécu à cette adresse : ce qu'elle avait laissé pour marcher sans Internet se retire tout seul.
const ADIEU = `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const c of await caches.keys()) if (c.startsWith('thanksbob-')) await caches.delete(c);
  await self.registration.unregister();
  for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
})()));
`;

export function publier(sortie) {
  cpSync(DOCS + 'site', sortie, { recursive: true });
  for (const c of COMMUNS) for (const f of statSync(DOCS + c).isDirectory() ? tous(DOCS + c) : [DOCS + c]) {
    const la = join(sortie, relative(DOCS, f));
    if (existsSync(la)) throw new Error(`Deux fichiers portent le même nom dans docs/ et docs/site/ : ${relative(DOCS, f)}`);
    cpSync(f, la);
  }
  writeFileSync(join(sortie, 'ailleurs.js'), AILLEURS); writeFileSync(join(sortie, 'sw.js'), ADIEU);
  writeFileSync(join(sortie, '404.html'), '<!DOCTYPE html><html lang="fr"><meta charset="utf-8"><title>Thanks Bob</title><script src="/ailleurs.js"></script><a href="/">Thanks Bob</a></html>\n');
}
if (process.argv[1]?.endsWith('vitrine.mjs')) publier(process.argv[2]);
