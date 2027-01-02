// Les clés, du côté de la page : elle ne garde que des numéros. Les clés sont au coffre de l'ordinateur, chiffrées (bureau/coffre.js), et il les ajoute à une demande au moment où elle part, seulement vers l'adresse liée à chacune.
// Dans un navigateur, sans l'ordinateur derrière, une clé reste là où elle est écrite : tout marche comme avant.
import { PONT, pont } from './dossier.js';

export const estRef = v => /^wbcoffre_[0-9a-f]{32}$/.test(v);
const TOUTES = /wbcoffre_[0-9a-f]{32}/g;
/** null : pas d'ordinateur ; false : il n'a pas de coffre sûr, une clé n'y vit que jusqu'à la fermeture. */
export let sur = null;
let courte = () => {};
/** Ce qui se passe quand une clé n'est gardée que jusqu'à la fermeture : le dire (app.js). */
export const siCourte = f => { courte = f; };

/** Confie une clé à l'ordinateur et rend son numéro. `h` : les adresses où elle peut partir. Elle n'est rangée qu'ensuite (`garder`), une fois acceptée par le service. */
export const donner = async (v, h, n = '', http = false) => !PONT || !v || estRef(v) ? v : pont('coffreessai', v, { h, n, http });
/** Range une clé donnée. Lève une erreur si l'ordinateur n'a pas pu la relire : rien ne doit alors être effacé. */
export const garder = async (r, place, i = '') => { if (PONT && estRef(r)) { const x = await pont('coffreranger', r, place, { i }); if (x.court) courte(); } return r; };
export const jeter = r => { if (PONT && estRef(r)) pont('coffrejeter', r).catch(e => console.error(e)); };
/** Confie une clé, l'essaie, puis la range. Refusée par le service, elle est oubliée. */
export async function poserApres(v, h, n, place, essai, { http, i } = {}) { const r = await donner(v, h, n, http); try { const x = await essai(r); await garder(r, place, i); return [r, x]; } catch (e) { jeter(r); throw e; } }
/** Oublie les clés dont le numéro n'est plus écrit nulle part. `avant`, `apres` : les mêmes données, avant et après un changement. */
export const lacher = (avant, apres = '') => { if (!PONT) return; const r = new Set(String(apres).match(TOUTES)), l = [...new Set(String(avant).match(TOUTES))].filter(x => !r.has(x)); if (l.length) pont('coffrelacher', l).catch(e => console.error(e)); };
export const origine = u => { try { return new URL(u).origin; } catch { return ''; } };

/**
 * À l'ouverture : les clés encore en clair vont au coffre, puis l'ancienne copie s'efface. `l` : [{ v, h, n, place, http, i, mettre(numéro ou '') }]. Rend combien ont déménagé.
 * Une clé qui n'a pas pu être rangée et relue reste où elle était. Un numéro dont la clé n'existe plus est retiré, ou remplacé par celui de la clé rangée à la même place.
 */
export async function ouvrir(l) {
  if (!PONT) return 0; sur = await pont('coffresur'); let n = 0;
  const refs = l.filter(x => estRef(x.v)), perdus = new Map(refs.length ? await pont('coffreperdues', refs.map(x => [x.v, x.place])) : []);
  for (const x of refs) if (perdus.has(x.v)) x.mettre(perdus.get(x.v));
  if (sur) for (const x of l) if (x.v && !estRef(x.v)) try { x.mettre(await garder(await donner(x.v, x.h, x.n, x.http), x.place, x.i)); n++; } catch (e) { console.error('coffre : une clé reste où elle était', x.place, e.message); }
  return n;
}
