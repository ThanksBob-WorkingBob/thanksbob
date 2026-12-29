// La petite phrase de Bob, en haut de la page d'ouverture de Working Bob. Une autre à chaque ouverture, jamais deux fois la même de suite.
import { L } from './langue.js';

export const PHRASES_BOB = [
  L`Bob a compilé son café : 0 erreur, 2 sucres.`,
  L`« Ça marche sur ma machine », dit Bob. Bob est la machine.`,
  L`Bob a dit bonjour au bug. Le bug est parti.`,
  L`Bob compte jusqu’à trois : 0, 1, 2.`,
  L`Bob a voulu quitter Vim. Il est de retour.`,
  L`Bob n’a pas peur du noir : il code en thème sombre.`,
  L`Bob a lu toute la documentation. Oui, même celle-là.`,
  L`Il y a 10 sortes de gens. Bob parle aux deux.`,
  L`Bob a retrouvé le point-virgule. Il était sous le canapé.`,
  L`sudo Bob, au travail !`,
];

/** Le rang de la phrase du jour, différent du précédent. `hasard` : entre 0 et 1. */
export const autre = (avant, n, hasard) => { const i = Math.floor(hasard * (n - 1)); return avant >= 0 && avant < n && i >= avant ? i + 1 : i; };

let rang = -1;
export const phrase = () => {
  if (rang < 0) {
    const k = 'thanksbob-phrase', a = localStorage.getItem(k);
    rang = autre(a === null ? -1 : +a, PHRASES_BOB.length, Math.random());
    localStorage.setItem(k, rang);
  }
  return PHRASES_BOB[rang].replace(/« | (?=[»:!?])/g, x => x.trim() + '\u00a0');   // jamais un signe seul au début d'une ligne
};
