// L'accès de Bob dans un dépôt (demande du propriétaire) : « Demander », « Accès auto » (au départ) ou « Accès complet ».
// La page ne garde que le choix. L'ordinateur juge chaque commande et pose les questions (bureau/risque.js, bureau/atelier.js).
import { L } from './langue.js';

/** Le réglage gardé, tel qu'il compte. « direct » date d'avant la 7.0.0 : l'IA écrivait déjà sans demander. */
export const lu = x => x === 'demande' || x === 'complet' ? x : 'auto';
export const IC = { demande: 'cadenas', auto: 'droit', complet: 'alerte' };
export const COURT = x => ({ demande: L`Demander`, auto: L`Accès auto`, complet: L`Accès complet` })[x];
/** Ce que dit le bouton sous la saisie. */
export const NOM = x => x === 'demande' ? L`Demande à chaque fois` : COURT(x);
export const CHOIX = () => [
  ['demande', COURT('demande'), L`Vous relisez chaque modification, et chaque commande qui ne fait pas que lire vous est demandée`],
  ['auto', COURT('auto'), L`Bob écrit dans les fichiers et lance les commandes courantes. Il demande avant d’effacer en masse, de publier, d’installer depuis Internet ou d’agir hors du dépôt`],
  ['complet', COURT('complet'), L`Bob fait tout sans demander, même hors du dépôt. Une erreur peut coûter cher`],
];
