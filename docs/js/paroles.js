// Ce que Bob dit pendant qu'il travaille (demande du propriétaire) : ce qu'il fait quand on le sait, une petite phrase quand on ne le sait pas.
// Aucune ne parle d'attente, de lenteur ou de panne. La ligne ne change pas à chaque instant, et un lecteur d'écran n'entend pas les petites phrases.
import { L } from './langue.js';
import { lanceEssais } from './essais-lus.js';

/** Les petites phrases. Sans dépôt, celles qui parlent de code ne se disent pas : la personne demande peut-être une recette. */
export const petites = (code, ia) => [
  L`Bob aiguise son sabre…`, L`Bob noue son bandeau…`, L`Bob prépare un coup spécial…`, L`Bob enchaîne les katas…`, L`Bob dresse les virgules…`, L`Bob parle couramment l’octet…`,
  ...ia && !/^bob\b/i.test(ia) ? [L`Bob fait équipe avec ${ia}…`] : [],
  ...code ? [L`Bob combat le code…`, L`Bob négocie avec une parenthèse…`, L`Bob apprivoise une fonction…`, L`Bob fait briller les pixels…`, L`Bob range les accolades par paires…`] : [],
];
const nomDe = t => String(t ?? '').replace(/ \+\d+ −\d+$/, '').replace(/[\\/]+$/, '').split(/[\\/]/).at(-1), chemin = t => String(t ?? '').replace(/^@\S+ (?=\S)/, '').replace(/ \+\d+ −\d+$/, '');
const site = t => { try { return new URL(t).host; } catch { return nomDe(t); } };
/** Ce que Bob fait, en une ligne. `k`, `t` : une étape de la réponse ; `et` : celles qui sont déjà là, celle-ci comprise. */
export function faitQuoi(k, t, et = []) {
  const n = nomDe(t), suite = [], ecrits = et.filter(x => x[0] === 'ecrit').map(x => chemin(x[1]));
  if (k === 'lu') return !n ? L`Bob lit un fichier` : ecrits.includes(chemin(t)) ? L`Bob relit son travail` : L`Bob lit ${n}`;
  if (k === 'liste') return !n || t === L`Tous les fichiers` ? L`Bob regarde les fichiers` : L`Bob regarde ${n}`;
  if (k === 'cherche') return t ? L`Bob cherche « ${t} »` : L`Bob cherche dans les fichiers`;
  if (k === 'ecrit') { for (const x of et.filter(x => x[0] !== 'pense').reverse()) { if (x[0] !== 'ecrit') break; suite.push(chemin(x[1])); } const q = new Set(suite).size; return q > 1 ? L`Bob écrit dans ${q} fichiers` : n ? L`Bob écrit dans ${n}` : L`Bob écrit dans un fichier`; }
  if (k === 'retire') return L`Bob supprime ${n}`;
  if (k === 'lance') { const pr = /\bgh pr (?:view|diff|checkout|checks)\s+#?(\d+)\b/.exec(t)?.[1]; return pr ? L`Bob compare avec la pull request ${pr}` : lanceEssais(t) ? L`Bob lance les essais` : /^\s*git (?:--no-pager )?(?:diff|status)\b/.test(t) ? L`Bob relit son travail` : t ? L`Bob lance ${String(t).replace(/\s+/g, ' ').trim()}` : L`Bob lance une commande`; }
  if (k === 'cle') { const h = String(t ?? '').split(' ').at(-1); return h ? L`Bob se sert de votre clé pour ${h}` : L`Bob se sert d’une clé`; }
  if (k === 'page') return t === L`Navigateur` ? L`Bob essaie dans le navigateur` : t === L`Téléphone` ? L`Bob essaie sur le téléphone` : n ? L`Bob ouvre ${site(t)}` : L`Bob ouvre une page`;
  if (k === 'fil') return L`Bob ${t}`;
  if (k === 'confie') return t ? L`Bob confie « ${t} »` : L`Bob confie une partie du travail`;
  if (k === 'app') return L`Bob utilise ${t}`;
  return '';
}

// Combien de temps une chose reste vraie sans nouvelle : lire prend un instant, une commande dure jusqu'à sa fin.
const VRAI = { lu: 4000, liste: 4000, cherche: 4000, ecrit: 4000, retire: 4000, page: 10000, fil: 10000, app: 10000, cle: 10000 }, AU_MOINS = 700, AVANT = 2500, TOUR = 9000, ANNONCE = 8000;
/** On sait ce que fait Bob. `r` : la réponse en cours ; `k` : le genre de l'étape, s'il y en a un. */
export const sait = (r, t, k = '', h = Date.now()) => { r.su = { t, fin: h + (VRAI[k] || Infinity) }; return ligneBob(r, h); };
/** On ne sait plus : il pense, ou l'IA n'a rien dit encore. */
export const songe = (r, h = Date.now()) => { if (r.su) r.su.fin = Math.min(r.su.fin, h); return ligneBob(r, h); };
/** Met à jour `r.etat` (la ligne affichée) et `r.dit` (ce qu'entend un lecteur d'écran). À appeler à chaque nouvelle, et chaque seconde. */
export function ligneBob(r, h = Date.now(), hasard = Math.random) {
  const su = r.su && (h < r.su.fin || !r.su.vu) ? r.su.t : '', vu = h - (r.etatLe ?? -Infinity);
  const poser = (t, sure) => { if (t !== r.etat) { r.etat = t; r.etatLe = h; } r.sure = sure; };
  // Une chose connue passe devant une petite phrase tout de suite ; entre deux choses connues, le temps de lire la première ; une étape trop rapide se voit quand même.
  if (su) { if (su !== r.etat && (!r.sure || vu >= AU_MOINS)) poser(su, 1); if (r.etat === su) r.su.vu = 1; }
  else if (!r.etat || vu >= (r.sure ? AVANT : TOUR)) { const l = petites(!!r.c?.gh, r.ia).filter(x => x !== r.etat); poser(l[Math.floor(hasard() * l.length)], 0); }
  const dit = r.sure ? r.etat : L`Bob travaille`;
  if (dit !== r.dit && (!r.dit || h - r.ditLe >= ANNONCE)) { r.dit = dit; r.ditLe = h; }
  return r.etat;
}
