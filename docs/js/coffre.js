// Les clés, du côté de la page : elle ne garde que des numéros. Les clés sont au coffre de l'ordinateur, chiffrées (bureau/coffre.js), et il les ajoute à une demande au moment où elle part, seulement vers l'adresse liée à chacune.
// Dans un navigateur, sans l'ordinateur derrière, une clé reste là où elle est écrite : tout marche comme avant.
import { PONT, pont } from './dossier.js';

export const estRef = v => /^wbcoffre_[0-9a-f]{32}$/.test(v);
const TOUTES = /wbcoffre_[0-9a-f]{32}/g;
/** null : pas d'ordinateur ; false : il n'a pas de coffre sûr, une clé n'y vit que jusqu'à la fermeture. */
export let sur = null;
let courte = () => {};
/** Noté avant d'effacer une ancienne copie : ses restes sont encore sur le disque (`menage`). */
const RESTE = 'thanksbob-reste';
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
  if (sur) for (const x of l) if (x.v && !estRef(x.v)) try { const r = await garder(await donner(x.v, x.h, x.n, x.http), x.place, x.i); localStorage.setItem(RESTE, '1'); x.mettre(r); n++; } catch (e) { console.error('coffre : une clé reste où elle était', x.place, e.message); }
  return n;
}

/**
 * Effacer une valeur ne l'ôte pas du disque : le navigateur la garde dans ses fichiers jusqu'à ce qu'il les réécrive. On l'y pousse, en écrivant puis en effaçant du vide, avant et après les vraies données. Une seule fois après un déménagement, derrière le reste ; coupé au milieu, il reprend à l'ouverture suivante.
 * Ce que le disque lui-même garde d'un fichier effacé n'est pas de notre ressort.
 */
const VIDES = ['!vide', '~vide'];
export async function menage() {
  if (!PONT || !localStorage.getItem(RESTE)) return; const souffle = () => new Promise(r => setTimeout(r, 250)), BD = 'vide';
  try {
    for (let k = 0; k < 7; k++) { for (const v of VIDES) localStorage.setItem(v, String.fromCharCode(97 + k).repeat(1.1e6)); await pont('coffrevider'); await souffle(); }
  } catch (e) { console.error('coffre : ménage', e.message); } finally { for (const v of VIDES) localStorage.removeItem(v); }
  try {
    const d = await new Promise((ok, non) => { const r = indexedDB.open(BD, 1); r.onupgradeneeded = () => r.result.createObjectStore('v'); r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error); });
    for (let k = 0; k < 7; k++) { await new Promise((ok, non) => { const t = d.transaction('v', 'readwrite'); for (let i = 0; i < 90; i++) t.objectStore('v').put(String.fromCharCode(97 + k).repeat(5e4), i); t.oncomplete = ok; t.onerror = t.onabort = () => non(t.error); }); await souffle(); }
    d.close(); await new Promise(ok => { const r = indexedDB.deleteDatabase(BD); r.onsuccess = r.onerror = r.onblocked = ok; });
  } catch (e) { console.error('coffre : ménage', e.message); }
  localStorage.removeItem(RESTE); await pont('coffrevider');
}
