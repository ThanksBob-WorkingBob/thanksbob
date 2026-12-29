// Couleurs de Working Bob choisies dans Paramètres, Apparence : un thème (une teinte, ou vos propres couleurs), clair ou sombre, plus ou moins contrasté.
// Sans choix, rien n'est posé : les couleurs sont celles de terminal.css.
import { L } from './langue.js';

/** [clé, nom, teinte de 0 à 360] */
export const THEMES = () => [['', 'Working Bob', 232], ['ocean', L`Océan`, 200], ['foret', L`Forêt`, 150], ['braise', L`Braise`, 18], ['iris', L`Iris`, 275], ['perso', L`Le vôtre`, null]];
const rvb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
/** Teinte d'une couleur #rrggbb. */
export function teinte(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex || '')) return 232;
  const [r, g, b] = rvb(hex), M = Math.max(r, g, b), d = M - Math.min(r, g, b);
  if (!d) return 232;
  return Math.round(60 * (M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4)) % 360;
}
export function hex(t, s, l) {
  s /= 100; l /= 100;
  const a = s * Math.min(l, 1 - l), f = n => { const k = (n + t / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
  return '#' + f(0) + f(8) + f(4);
}
const lum = h => { const [r, g, b] = rvb(h).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
/** Écart de lisibilité entre deux couleurs, de 1 à 21. */
export const ecart = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const borne = (v, a, b) => Math.max(a, Math.min(b, v));
const alpha = (h, a) => h + Math.round(a * 255).toString(16).padStart(2, '0');

/** Les couleurs d'un thème : { '--bg': '#…', … }. c : contraste, de 60 à 160 (100 au début). */
export function palette(t, clair, c = 100) {
  const k = (c - 100) / 100;
  if (clair) {
    const bg = hex(t, 45, 97); let l = 44, main = hex(t, 85, l);
    while (ecart(main, '#ffffff') < 4.6 && l > 20) main = hex(t, 85, --l);
    const ink = hex(t, 60, borne(13 - k * 13, 0, 30)), mot = hex(t, 80, Math.max(18, l - 9));
    return { '--nuit': hex(t, 60, 99), '--bleu': main, '--bg': bg, '--card': hex(t, 60, 99), '--fill': hex(t, 45, 93), '--cote': hex(t, 45, 94), '--plat': hex(t, 45, 93), '--sel': hex(t, 60, 89), '--hit': hex(t, 60, 85), '--pill': alpha(main, .12),
      '--ink': ink, '--soft': hex(t, 25, borne(36 - k * 22, 14, 46)), '--rule': alpha(main, borne(.25 + k * .3, .1, .6)), '--line': hex(t, 40, borne(48 - k * 20, 25, 60)), '--dark': main, '--main': main, '--on': '#ffffff', '--br': main, '--doux': hex(t, 70, 90), '--mot': mot, '--net': hex(t, 70, 90), '--netk': mot, '--bad': '#b3261e',
      '--c-mot': hex(t, 85, 38), '--c-texte': hex((t + 150) % 360, 70, 30), '--c-note': hex(t, 15, 42), '--c-nombre': hex((t + 40) % 360, 70, 38), '--c-action': mot, '--c-type': hex((t + 330) % 360, 70, 36), '--c-nom': ink, '--sw': hex(t, 25, 70) };
  }
  const main = hex(t, 100, 65), mot = hex(t, 100, 83), ink = hex(t, 100, borne(93 + k * 14, 70, 100));
  return { '--nuit': hex(t, 55, 10), '--bleu': main, '--bg': hex(t, 55, 6), '--card': hex(t, 55, 10), '--fill': hex(t, 52, 14), '--cote': hex(t, 57, 5), '--plat': hex(t, 52, 14), '--sel': hex(t, 52, 19), '--hit': hex(t, 52, 22), '--pill': alpha(hex(t, 100, 75), .12),
    '--ink': ink, '--soft': hex(t, 35, borne(68 + k * 30, 50, 90)), '--rule': alpha(main, borne(.24 + k * .3, .1, .6)), '--line': hex(t, 50, borne(56 + k * 20, 40, 75)), '--dark': main, '--main': main, '--on': hex(t, 64, 4), '--br': main, '--doux': hex(t, 54, 18), '--mot': mot, '--net': hex(t, 54, 18), '--netk': mot, '--bad': '#ff938c',
    '--c-mot': hex(t, 100, 75), '--c-texte': hex((t + 330) % 360, 100, 86), '--c-note': hex(t, 30, 58), '--c-nombre': hex((t + 28) % 360, 100, 86), '--c-action': mot, '--c-type': hex((t + 335) % 360, 100, 78), '--c-nom': ink, '--sw': hex(t, 43, 29) };
}
const estCouleur = h => /^#[0-9a-f]{6}$/i.test(h || ''), versHex = l => '#' + l.map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
/** De a vers b : x de 0 à 1. */
const mele = (a, b, x) => { const v = rvb(b); return versHex(rvb(a).map((k, i) => k + (v[i] - k) * x)); };
/** La couleur demandée, éloignée du fond juste assez pour s'y voir (min : écart de lisibilité). */
export function visible(h, fond, min) {
  const vers = ecart('#000000', fond) > ecart('#ffffff', fond) ? '#000000' : '#ffffff'; let r = h;
  for (let x = .05; ecart(r, fond) < min && x <= 1.001; x += .05) r = mele(h, vers, Math.min(1, x));
  return r;
}
/** Ce qui se lit sur un fond donné : texte, texte discret, surfaces, traits. */
function surfaces(fond, encre, main, c) {
  const k = (c - 100) / 100, ink = visible(encre, fond, 3), soft = visible(mele(ink, fond, borne(.36 - k * .3, .1, .5)), fond, Math.min(4.5, ecart(ink, fond))), trait = visible(main, fond, 3);
  // Sur un fond moyen, les surfaces s'éloignent du texte au lieu de s'en rapprocher.
  const vers = ecart(ink, fond) < 9 ? lum(ink) > lum(fond) ? '#000000' : '#ffffff' : ink, teinte = mele(fond, trait, .16), doux = ecart(ink, teinte) < Math.min(7, ecart(ink, fond)) ? mele(fond, vers, .16) : teinte;
  const carte = lum(fond) > .8 ? mele(fond, '#ffffff', .6) : mele(fond, vers, .04);
  return { '--card': carte, '--nuit': carte, '--fill': mele(fond, vers, .07), '--plat': mele(fond, vers, .07), '--sel': mele(fond, vers, .13), '--hit': mele(fond, vers, .18), '--doux': doux, '--net': doux, '--pill': alpha(trait, .12),
    '--ink': ink, '--soft': soft, '--mot': visible(trait, doux, 4.5), '--netk': visible(trait, doux, 4.5), '--rule': alpha(trait, borne(.24 + k * .3, .1, .6)), '--line': visible(mele(ink, fond, .5), fond, 3), '--sw': mele(fond, ink, .28), '--trait': trait, '--bad': visible(lum(fond) > .18 ? '#b3261e' : '#ff938c', fond, 4.5) };
}
/** « Le vôtre » : les couleurs choisies sont posées telles quelles, blanc, gris et noir compris. Seul un texte illisible est corrigé. */
export function votre(a = {}, clair = false, c = 100) {
  const main = estCouleur(a.couleur) ? a.couleur.toLowerCase() : '#4d68ff', [r, g, b] = rvb(main), vif = Math.min(1, (Math.max(r, g, b) - Math.min(r, g, b)) / .5), t = teinte(main);
  // Le fond calculé s'écarte de la couleur principale : un bouton blanc se voit en clair, un bouton noir en sombre.
  let l = clair ? 97 : 6; const pas = clair ? -1 : 1; let fond = hex(t, 50 * vif, l);
  if (estCouleur(a.fond)) fond = a.fond.toLowerCase(); else while (ecart(fond, main) < 1.35 && l > 5 && l < 98) fond = hex(t, 50 * vif, l += pas);
  const jour = lum(fond) > .18, base = f => estCouleur(a.encre) ? a.encre.toLowerCase() : visible(hex(t, 60 * vif, lum(f) > .18 ? borne(11 - (c - 100) * .13, 2, 20) : borne(94 + (c - 100) * .14, 85, 100)), f, 7.2);
  const v = surfaces(fond, base(fond), main, c), menu = estCouleur(a.menu) ? a.menu.toLowerCase() : mele(fond, '#000000', jour ? .04 : .2), m = surfaces(menu, base(menu), main, c), p = palette(t, jour, c), on = visible(hex(t, 60 * vif, ecart(main, '#ffffff') >= 4.5 ? 100 : 5), main, 4.5);
  for (const k of Object.keys(p)) if (k.startsWith('--c-')) v[k] = visible(p[k], v['--card'], 3.5);
  for (const k of ['--card', '--fill', '--plat', '--sel', '--hit', '--doux', '--pill', '--ink', '--soft', '--mot', '--rule', '--line', '--sw', '--trait']) v['--m' + k.slice(1)] = m[k];
  return { clair: jour, v: { ...v, '--bg': fond, '--cote': menu, '--bleu': main, '--main': main, '--dark': main, '--br': main, '--on': on, '--c-nom': v['--ink'], '--pouce': ecart(main, '#ffffff') < 1.8 ? on : '#ffffff', '--vire': t - 36 + 'deg', '--vif': String(+(3.2 * vif).toFixed(2)) } };
}
/** Ce qu'il faut poser pour ces réglages : { clair, v }. Thème du début, sombre, contraste du début : rien. */
export function couleurs(a = {}, systemeClair = false) {
  const clair = a.jeu === 'clair' || a.jeu === 'sys' && systemeClair, c = borne(+a.contraste || 100, 60, 160);
  if (a.theme === 'perso') return votre(a, clair, c);
  const t = THEMES().find(x => x[0] === (a.theme || ''))?.[2] ?? 232;
  if (!a.theme && !clair) { if (c === 100) return { clair, v: {} }; const p = palette(232, false, c); return { clair, v: { '--ink': p['--ink'], '--soft': p['--soft'], '--rule': p['--rule'], '--line': p['--line'] } }; }
  return { clair, v: { ...palette(t, clair, c), '--vire': t - 36 + 'deg' } };
}
let poses = [];
const media = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: light)') : null;
/** Pose les couleurs sur la page (ou les retire, hors de Working Bob). Rend vrai si le jeu est clair. */
export function appliquer(a, on) {
  const r = document.documentElement, { clair, v } = on ? couleurs(a || {}, !!media?.matches) : { clair: false, v: {} };
  for (const k of poses) if (!(k in v)) r.style.removeProperty(k);
  for (const [k, x] of Object.entries(v)) r.style.setProperty(k, x);
  poses = Object.keys(v); r.classList.toggle('clair', clair); r.classList.toggle('teint', poses.length > 4); r.classList.toggle('votre', '--m-ink' in v);
  return clair;
}
/** Prévient quand l'ordinateur passe du clair au sombre. */
export const suivre = f => media?.addEventListener('change', f);
