// Ce qui décide si un son contient une voix, et si un texte entendu mérite d'être gardé. Sans rien de la page ni du navigateur :
// le fil de l'écoute (ecoute.js) et l'application s'en servent, et tout s'essaie seul (tests/parole.test.mjs).
const TAUX = 16000, PAS = 320;   // des trames de 20 ms

/** La force de chaque trame, en décibels, sans les graves (un ventilateur, un moteur). */
export function trames(s) {
  const e = []; let p = 0, y = 0;
  for (let i = 0; i + PAS <= s.length; i += PAS) { let t = 0; for (let k = i; k < i + PAS; k++) { y = .92 * (y + s[k] - p); p = s[k]; t += y * y; } e.push(10 * Math.log10(t / PAS + 1e-12)); }
  return e;
}
/** Y a-t-il une voix ? Une voix monte et retombe sans cesse ; un souffle, un ventilateur ou le silence restent au même niveau.
 *  Rend { voix : secondes de voix, sol : le bruit de fond, parle : oui ou non, sur : sans hésiter }. */
export function parole(s) {
  const e = trames(s); if (e.length < 5) return { voix: 0, sol: -120, parle: false, sur: false };
  const tri = [...e].sort((a, b) => a - b), sol = tri[Math.floor(tri.length * .1)];
  let n = 0, suite = 0; const fin = () => { if (suite >= 3) n += suite; suite = 0; };
  for (const x of e) if (x > sol + 8 && x > -62) suite++; else fin(); fin();
  const voix = n * PAS / TAUX; return { voix, sol, parle: voix >= .15, sur: voix >= .3 };
}
/** Un texte entendu, sans ce que les moteurs inventent dans un silence ; '' s'il ne reste que des signes. */
export const vraie = t => { t = String(t || '').replace(/[[(♪][^\])♪]{0,60}[\])♪]/g, ' ').replace(/\s+/g, ' ').trim(); return !/[\p{L}\p{N}]/u.test(t) || t.length < 90 && /amara\.org|sous-titr(es|age)\b.*(par|fr|soci)|^merci d.avoir regard|^thanks? (you )?for watching/i.test(t) ? '' : t; };

const mots = t => String(t || '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
/** Le moteur tourne en rond : la même suite de un à huit mots, redite d'affilée. Rend null, ou { debut, long, fois } en mots. */
export function radote(t, min = 5) {
  const m = mots(t);
  for (let k = 1; k <= 8; k++) for (let i = 0; i + k * min <= m.length; i++) {
    let f = 1; while (i + (f + 1) * k <= m.length && m.slice(i + f * k, i + (f + 1) * k).every((x, j) => x === m[i + j])) f++;
    if (f >= min && f * k >= 8) return { debut: i, long: k, fois: f };
  }
  return null;
}
/** Le même texte, où ce qui tournait en rond n'est dit qu'une fois. */
export function sansRadotage(t) {
  for (let n = 0; n < 5; n++) {
    const r = radote(t); if (!r) break;
    const l = [...String(t).matchAll(/[\p{L}\p{N}]+/gu)], a = l[r.debut + r.long - 1], b = l[r.debut + r.long * r.fois - 1];
    t = t.slice(0, a.index + a[0].length) + t.slice(b.index + b[0].length);
  }
  return t.trim();
}
/** Les mêmes jetons qui reviennent pendant que le moteur écrit : il faut l'arrêter. `ids` : les jetons écrits jusqu'ici. */
export function boucle(ids, min = 6) {
  const n = ids.length;
  for (let k = 1; k <= 12 && k * min <= n; k++) { let f = 1; while ((f + 1) * k <= n && ids.slice(n - (f + 1) * k, n - f * k).every((x, j) => x == ids[n - k + j])) f++; if (f >= min && f * k >= 12) return true; }
  return false;
}
/** Où couper un long son : aux silences, par tranches de `max` secondes au plus. Sans silence près de la limite, les tranches
 *  se recouvrent de `double` secondes, et les mots dits deux fois se recollent (recoudre). Rend [{ a, b, double }] en échantillons. */
export function tranches(s, max = 28, double = 2, taux = TAUX) {
  const N = max * taux, l = []; if (s.length <= N) return [{ a: 0, b: s.length, double: 0 }];
  const e = trames(s), tri = [...e].sort((a, b) => a - b), sol = tri[Math.floor(tri.length * .1)], haut = tri[Math.floor(tri.length * .95)]; let a = 0;
  while (s.length - a > N) {
    // Le dernier vrai silence (un quart de seconde) des dix dernières secondes.
    const i0 = Math.max(0, Math.floor((a + N - 10 * taux) / PAS)), i1 = Math.floor((a + N) / PAS) - 13, calme = haut - sol < 12 ? -62 : Math.max(sol + 6, haut - 20, -62); let mi = -1;
    for (let i = i1; i >= i0 && mi < 0; i--) { let v = -Infinity; for (let j = i; j < i + 13; j++) if (e[j] > v) v = e[j]; if (v < calme) mi = i; }
    if (mi >= 0) { const c = (mi + 6) * PAS; l.push({ a, b: c }); a = c; }
    else { l.push({ a, b: a + N }); a += N - double * taux; }
  }
  l.push({ a, b: s.length });
  l.forEach((x, i) => { x.double = i && x.a < l[i - 1].b ? (l[i - 1].b - x.a) / taux : 0; });
  return l;
}
/** Recolle deux textes dont la fin du premier et le début du second disent les mêmes mots (un son coupé avec recouvrement). */
export function recoudre(a, b) {
  a = String(a || '').trim(); b = String(b || '').trim(); if (!a || !b) return a || b;
  const la = [...a.matchAll(/[\p{L}\p{N}]+/gu)], lb = [...b.matchAll(/[\p{L}\p{N}]+/gu)], m = x => x[0].toLowerCase();
  // La plus longue suite commune, en laissant de côté deux mots au bord : un mot coupé en deux s'entend de travers.
  let mieux = null;
  for (let fa = 0; fa <= 2; fa++) for (let db = 0; db <= 2; db++) for (let k = Math.min(14, la.length - fa, lb.length - db); k >= 2; k--) {
    let ok = true; for (let j = 0; j < k && ok; j++) ok = m(la[la.length - fa - k + j]) === m(lb[db + j]);
    if (ok) { if (!mieux || k > mieux.k) mieux = { k, fa, db }; break; }
  }
  if (!mieux) return a + ' ' + b;
  const fin = la[la.length - mieux.fa - 1], suite = lb[mieux.db + mieux.k - 1];
  return (a.slice(0, fin.index + fin[0].length) + b.slice(suite.index + suite[0].length)).trim();
}
/** Ce que le moteur dit de sa propre écoute : `muet`, la chance qu'il n'y ait pas de voix ; `sur`, la confiance moyenne par mot (logarithme).
 *  Rend 'rien' (ne rien écrire), 'doute' (à relire avant d'envoyer) ou ''. */
export const jugement = ({ muet = 0, sur = 0, n = 1 }) => muet > .6 || muet > .35 && sur < -1 || !n ? 'rien' : sur < -.7 || muet > .35 ? 'doute' : '';
/** Pourquoi l'écoute ne s'est pas installée ou n'a pas marché : 'reseau', 'occupe', 'refus', 'empreinte', 'abime', 'memoire' ou ''. */
export const cause = (e, enLigne = true) => { e = String(e?.message || e || ''); const c = /\b(reseau|occupe|refus|empreinte|abime)\b/.exec(e)?.[1]; return c === 'reseau' && !enLigne ? 'reseau' : c || (!enLigne ? 'reseau' : /out of memory|allocat|std::bad_alloc|RangeError/i.test(e) ? 'memoire' : /protobuf|parse|corrupt|deserialize|invalid model/i.test(e) ? 'abime' : ''); };
/** Pourquoi le micro ne s'ouvre pas : 'absent', 'refuse', 'pris', 'page' (adresse non sûre) ou ''. */
export const microRate = (e, sur = true) => !sur ? 'page' : { NotFoundError: 'absent', DevicesNotFoundError: 'absent', OverconstrainedError: 'absent', NotAllowedError: 'refuse', PermissionDeniedError: 'refuse', SecurityError: 'refuse', NotReadableError: 'pris', TrackStartError: 'pris', AbortError: 'pris' }[e?.name] || '';
/** La langue qu'on parle, d'après ce que le moteur entend : la sienne s'il en est sûr, sinon celle de l'application. `l` : [[code, chance]], la plus probable d'abord. */
export const langueDite = (l, repli) => l?.[0]?.[1] >= .5 ? l[0][0] : repli;
