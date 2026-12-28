// Couleurs de Working Bob choisies dans Paramètres, Apparence : un thème (une teinte), clair ou sombre, plus ou moins contrasté.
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
/** Ce qu'il faut poser pour ces réglages : { clair, v }. Thème du début, sombre, contraste du début : rien. */
export function couleurs(a = {}, systemeClair = false) {
  const clair = a.jeu === 'clair' || a.jeu === 'sys' && systemeClair, c = borne(+a.contraste || 100, 60, 160);
  const t = a.theme === 'perso' ? teinte(a.couleur) : THEMES().find(x => x[0] === (a.theme || ''))?.[2] ?? 232;
  if (!a.theme && !clair) { if (c === 100) return { clair, v: {} }; const p = palette(232, false, c); return { clair, v: { '--ink': p['--ink'], '--soft': p['--soft'], '--rule': p['--rule'], '--line': p['--line'] } }; }
  return { clair, v: palette(t, clair, c) };
}
let poses = [];
const media = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: light)') : null;
/** Pose les couleurs sur la page (ou les retire, hors de Working Bob). Rend vrai si le jeu est clair. */
export function appliquer(a, on) {
  const r = document.documentElement, { clair, v } = on ? couleurs(a || {}, !!media?.matches) : { clair: false, v: {} };
  for (const k of poses) if (!(k in v)) r.style.removeProperty(k);
  for (const [k, x] of Object.entries(v)) r.style.setProperty(k, x);
  poses = Object.keys(v); r.classList.toggle('clair', clair); r.classList.toggle('teint', poses.length > 4);
  return clair;
}
/** Prévient quand l'ordinateur passe du clair au sombre. */
export const suivre = f => media?.addEventListener('change', f);
