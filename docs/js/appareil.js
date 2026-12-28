// Ce que cet appareil peut faire tourner. Un navigateur ne dit pas tout : un iPhone ne donne pas sa mémoire.
// On part donc de ce que l'appareil déclare, puis on retient ce qui s'y passe vraiment : une IA qui ne s'ouvre pas,
// la vitesse de celles qui répondent. Gardé sur cet appareil seulement, jamais synchronisé.
const LIEU = 'thanksbob-appareil';
// { trop : taille en Mo de la plus petite IA qui ne s'est pas ouverte ici, v : { id : caractères par seconde }, dit : [id déjà proposées] }
let vu = {};
try { vu = JSON.parse(globalThis.localStorage?.getItem(LIEU)) || {}; } catch {}
const garder = () => { try { globalThis.localStorage?.setItem(LIEU, JSON.stringify(vu)); } catch {} };

/** Caractères par seconde : en dessous, on lit plus vite que l'IA n'écrit. */
export const LECTURE = 20;

/** Cette IA ne s'ouvrira sans doute pas ici : une IA de cette taille a échoué, ou c'est une IA d'ordinateur sur un téléphone. */
export const tropGrande = (x, mobile) => !!x?.mo && !x.serveur && (vu.trop <= x.mo || !!mobile && x.ram > 8);
/** L'IA ne s'est pas ouverte, faute de mémoire ou de temps. */
export const echec = x => { if (x.mo && !(vu.trop <= x.mo)) { vu.trop = x.mo; garder(); } };
/** L'IA a répondu : elle n'est donc pas trop grande. `vitesse`, en caractères par seconde, quand la réponse permet de la mesurer. */
export const reussite = (x, vitesse) => {
  if (!x.mo || x.serveur) return;
  if (vu.trop <= x.mo) delete vu.trop;
  if (vitesse > 0) (vu.v ||= {})[x.id] = Math.round(vitesse);
  garder();
};
/**
 * L'IA du niveau au-dessus, si celle-ci va assez vite pour que la suivante reste agréable à lire.
 * `niveaux` : de la plus légère à la plus grande. `memoire` : en Go, quand l'appareil la donne.
 * Jamais une IA qui demande plus de mémoire que l'appareil n'en déclare (8 Go s'il ne dit rien) : un essai raté coûte plusieurs Go.
 * `redire` : même si elle a déjà été proposée.
 */
export const plusMaligne = (x, niveaux, { mobile, memoire, redire } = {}) => {
  const i = niveaux.findIndex(y => y.id === x.id), y = niveaux[i + 1], v = vu.v?.[x.id];
  if (i < 0 || !y || !v || tropGrande(y, mobile) || y.ram > (memoire || 8) || !redire && vu.dit?.includes(y.id) || vu.v[y.id] < LECTURE) return null;
  return v * x.mo / y.mo >= LECTURE ? y : null;
};
/** Proposée une fois, pas deux. */
export const proposee = y => { if (!vu.dit?.includes(y.id)) { (vu.dit ||= []).push(y.id); garder(); } };
