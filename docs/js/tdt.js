// Le lecteur de Parakeet, sans rien du navigateur : il s'essaie tout seul (tests/dictee.test.mjs).
// Parakeet avance dans le son par pas de 80 ms. À chaque pas il propose un morceau de mot, ou rien, et dit de combien de pas avancer.

/** Coupe un son à 16 kHz en tranches de `max` secondes au plus, au moment le plus calme des dernières secondes : aucun mot n'est tranché. */
export function couper(son, max = 24, marge = 6) {
  const l = [], M = max * 16000, pas = 1600; let i = 0;
  while (son.length - i > M) {
    let mieux = i + M, calme = Infinity;
    for (let j = i + M - marge * 16000; j + pas <= i + M; j += pas) { let e = 0; for (let k = j; k < j + pas; k += 4) e += son[k] * son[k]; if (e <= calme) { calme = e; mieux = j + pas / 2; } }
    l.push(son.subarray(i, mieux)); i = mieux;
  }
  if (i < son.length) l.push(son.subarray(i));
  return l;
}
const plusGrand = (t, a, b) => { let m = a; for (let i = a + 1; i < b; i++) if (t[i] > t[m]) m = i; return m - a; };
/** Lit une tranche. `pas` : le nombre de pas de son. `suivant(t, mot, etat)` rend { sortie, etat } : les notes des mots, puis celles des avances. Rend les numéros des morceaux. */
export async function decoder(pas, vide, suivant, parPas = 10) {
  const mots = []; let etat = null, t = 0, ici = 0;
  while (t < pas) {
    const r = await suivant(t, mots.at(-1) ?? vide, etat), m = plusGrand(r.sortie, 0, vide + 1), avance = plusGrand(r.sortie, vide + 1, r.sortie.length);
    if (m !== vide) { mots.push(m); etat = r.etat; ici++; }
    if (avance > 0) { t += avance; ici = 0; } else if (m === vide || ici >= parPas) { t++; ici = 0; }
  }
  return mots;
}
/** Le vocabulaire : une ligne par morceau, « ▁mot numéro ». */
export const vocabulaire = t => { const l = []; for (const x of t.split('\n')) { const i = x.lastIndexOf(' '); if (i > 0) l[+x.slice(i + 1)] = x.slice(0, i); } return l; };
export const ecrire = (mots, voc) => mots.map(m => voc[m] || '').filter(m => !/^<.*>$/.test(m)).join('').replace(/▁/g, ' ').trim();
