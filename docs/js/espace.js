// Les fichiers qu'une IA d'abonnement crée dans une discussion sans dépôt : vus sous sa réponse, ouverts dans Working Bob, enregistrés où la personne le veut (demande du propriétaire).
import { L } from './langue.js';
import { ic } from './images.js';
import { esc } from './texte.js';
import { REGION } from './langue.js';

/** Ce que Working Bob sait montrer lui-même, à côté de la discussion. Le reste s'ouvre avec l'application de l'ordinateur. */
export const visible = p => /\.(html?|svg|png|jpe?g|gif|webp|avif|pdf|txt|md|csv|json|mp3|wav|mp4|webm)$/i.test(p);
/** La page à montrer d'office après une réponse : la seule, ou celle d'accueil. */
export const vedette = l => { const h = l.filter(x => /\.html?$/i.test(x.p)); return (h.length === 1 ? h[0] : h.find(x => /^index\.html?$/i.test(x.p)) || (!h.length && l.length === 1 && visible(l[0].p) ? l[0] : null))?.p || ''; };
export const poids = n => n >= 1e6 ? L`${(n / 1e6).toLocaleString(REGION, { maximumFractionDigits: 1 })} Mo` : n >= 1000 ? L`${Math.round(n / 1000).toLocaleString(REGION)} ko` : L`${n} octets`;
const icone = p => /\.html?$/i.test(p) ? 'globe' : /\.(png|jpe?g|gif|webp|svg|avif)$/i.test(p) ? 'image' : 'doc';
/** `f` : { e : le dossier de la discussion, l : [{ p, t }] } ; `i` : la place de la réponse. */
export const fichiersVus = (f, i) => !f?.l?.length ? '' : `<div class="fis" role="group" aria-label="${L`Fichiers créés`}">${f.l.slice(0, 12).map((x, j) => `<div class="fi"><button data-a="fiouvre:${i}:${j}" title="${L`Ouvrir`}">${ic(icone(x.p))}<span><b>${esc(x.p)}</b><small>${poids(x.t)}</small></span></button><button class="mini" data-a="fisous:${i}:${j}">${L`Enregistrer sous`}</button></div>`).join('')}${f.l.length > 1 ? `<div class="enreg"><button class="btn alt" data-a="fitout:${i}">${L`Tout enregistrer`}</button></div>` : ''}</div>`;
