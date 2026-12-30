// Écrit dans la petite mémoire du navigateur sans jamais faire tomber l'application : un appareil plein refuse d'écrire.
let dit = 0, alerte = null;
/** `f()` est appelée une seule fois, quand l'appareil refuse d'écrire (même si le refus est arrivé avant). */
export const siPlein = f => { alerte = f; if (dit === 1) { dit = 2; f(); } };
/** Comme `setItem`, sans erreur : rend faux si rien n'a pu être écrit. */
export function ranger(k, v, s = globalThis.localStorage) {
  try { s.setItem(k, v); return true; }
  catch (e) { console.warn('rangement', k, e?.name); if (!dit) { dit = alerte ? 2 : 1; alerte?.(); } return false; }
}
