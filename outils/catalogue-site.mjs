// La liste des IA du site vient du catalogue de l'application : node outils/catalogue-site.mjs
// Un essai (tests/coherence.test.mjs) vérifie que la page est à jour.
import { readFile, writeFile } from 'node:fs/promises';
import { CATALOGUE } from '../docs/js/modeles.js';

const PAGE = new URL('../docs/site/index.html', import.meta.url);
const LOGOS = { Alibaba: 'qwen', Google: 'gemma', 'Hugging Face': 'hf', 'Mistral AI': 'mistral' };
const NOMBRES = ['Zéro', 'Une', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit', 'Neuf', 'Dix', 'Onze', 'Douze'];
const go = mo => (mo / 1000).toFixed(1).replace('.', ',') + '\u00a0Go';

/** Rend la page avec la liste, le nombre d'IA et les tailles tirés du catalogue. */
export function aJour(html) {
  const l = [...CATALOGUE].sort((a, b) => a.mo - b.mo), max = l.at(-1).mo;
  const liste = l.map(m => `      <li><img src="../img/ia/${LOGOS[m.e]}.svg" alt=""><b>${m.n}</b><span>${m.e}${/^Photos/.test(m.t) ? ', photos' : ''}</span><i style="--t:${(m.mo / max * 100).toFixed(1).replace(/\.0$/, '')}%"></i><em>${go(m.mo)}</em></li>`).join('\n');
  const editeurs = [...new Set(l.map(m => m.e))].sort((a, b) => a.localeCompare(b, 'fr'));
  return html
    .replace(/(<ul class="ia">\n)[\s\S]*?(\n    <\/ul>)/, (_, a, b) => a + liste + b)
    .replace(/<h2>[^<]* IA ouvertes, prêtes à installer<\/h2>/, `<h2>${NOMBRES[l.length] || l.length} IA ouvertes, prêtes à installer</h2>`)
    .replace(/<p>[^<]*(?= les publient sous licence)/, '<p>' + editeurs.slice(0, -1).join(', ') + ' et ' + editeurs.at(-1))
    .replace(/Le téléchargement va de [\d,]+ à [\d,]+ Go\./, `Le téléchargement va de ${go(l[0].mo).replace('\u00a0Go', '')} à ${go(max)}.`);
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const avant = await readFile(PAGE, 'utf8'), apres = aJour(avant);
  if (avant === apres) console.log('La page du site est déjà à jour.');
  else { await writeFile(PAGE, apres); console.log('Liste des IA du site mise à jour.'); }
}
