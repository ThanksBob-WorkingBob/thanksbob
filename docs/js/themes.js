// Couleurs de Working Bob choisies dans Paramètres, Apparence : un thème, clair ou sombre, plus ou moins contrasté.
// Un thème est un jeu de gris (GRIS) ou une teinte. Texte blanc sur fond sombre, noir sur fond clair (demande du propriétaire).
// Sans choix, rien n'est posé : les couleurs sont celles de terminal.css (Graphite).
import { L } from './langue.js';

/** [clé, nom, teinte de 0 à 360 ou nom d'un jeu de gris] */
export const THEMES = () => [['', L`Graphite`, 'graphite'], ['encre', L`Encre`, 'encre'], ['ardoise', L`Ardoise`, 'ardoise'], ['sable', L`Sable`, 'sable'], ['clair', L`Clair`, 'graphite'], ['bleu', L`Bleu nuit`, 232], ['ocean', L`Océan`, 200], ['foret', L`Forêt`, 150], ['braise', L`Braise`, 18], ['iris', L`Iris`, 275], ['perso', L`Le vôtre`, null]];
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

// Fond, menu de gauche, boutons et champs, choix en cours, survol, texte second, action, texte de l'action ; puis le code : mot-clé, chaîne, nombre.
const GRIS = {
  graphite: ['#212121 #171717 #303030 #3a3a3a #474747 #d2d2d2 #ffffff #000000 #8ab8ff #9fd8a8 #f0b98a', '#ffffff #f4f4f2 #ececea #dededb #d2d2ce #3b3b39 #1f1f1e #ffffff #2438c4 #0b5c40 #8a4000'],
  encre: ['#111111 #1e1e1e #262626 #313131 #3d3d3d #cfcfcf #ffffff #000000 #8ab8ff #9fd8a8 #f0b98a', '#ffffff #ebebe8 #efefed #dcdcd9 #d0d0cc #3b3b39 #1f1f1e #ffffff #2438c4 #0b5c40 #8a4000'],   // lecture presque noire, menu plus clair (demande du propriétaire)
  ardoise: ['#161b22 #0d1117 #262e39 #323d4c #3b4757 #d0d8e1 #2f60bd #ffffff #79b8ff #a5d6ff #ffab70', '#ffffff #eef3f9 #e4ebf4 #d3deec #c5d3e5 #333e4b #2553a8 #ffffff #1a4cb0 #0b5563 #8a4000'],
  sable: ['#262624 #1b1a19 #383734 #45433e #4a4741 #dad7cd #4c5fb4 #ffffff #b3bfff #b7d49a #eec08a', '#fdfcf9 #f3f0e8 #ebe7dc #ddd8ca #d0cabb #3e3a32 #43529f #ffffff #3342b4 #3f5a16 #8a4000'],
};
const melange = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
/** Le texte : blanc ou noir. Il ne s'adoucit que si la personne baisse le contraste. */
const encre = (clair, k) => hex(0, 0, clair ? borne(-k * 40, 0, 40) : borne(100 + k * 40, 60, 100));
function gris(nom, clair, k) {
  const [bg, cote, fill, sel, hit, doux, main, on, mot, texte, nombre] = GRIS[nom][+clair].split(' '), ink = encre(clair, k), soft = k > 0 ? melange(doux, ink, Math.min(1, k * 1.6)) : melange(doux, bg, -k * .6);
  return { '--nuit': bg, '--bleu': main, '--bg': bg, '--card': bg, '--fill': fill, '--cote': cote, '--plat': fill, '--sel': sel, '--hit': hit, '--pill': sel, '--ink': ink, '--soft': soft, '--rule': alpha(ink, borne(.1 + k * .3, .06, .4)), '--line': melange(bg, ink, borne(.5 + k * .3, .4, .8)),
    '--dark': main, '--main': main, '--on': on, '--br': main, '--doux': sel, '--mot': mot, '--net': sel, '--netk': ink, ...etats(clair),
    '--c-mot': mot, '--c-texte': texte, '--c-note': soft, '--c-nombre': nombre, '--c-action': mot, '--c-type': texte, '--c-nom': ink, '--eteint': melange(bg, ink, .35) };
}
const etats = clair => clair ? { '--bad': '#a3160f', '--ok': '#0b5c33', '--plus': '#d3f1dc', '--moins': '#fbd9d5' } : { '--bad': '#ffa8a0', '--ok': '#8be8b3', '--plus': '#1b4a30', '--moins': '#5a2024' };

/** Les couleurs d'un thème : { '--bg': '#…', … }. c : contraste, de 60 à 160 (100 au début). */
export function palette(t, clair, c = 100) {
  const k = (c - 100) / 100, ink = encre(clair, k);
  if (typeof t === 'string') return gris(t, clair, k);
  if (clair) {
    const bg = hex(t, 45, 97); let l = 44, main = hex(t, 85, l);
    while (ecart(main, '#ffffff') < 4.6 && l > 20) main = hex(t, 85, --l);
    const mot = hex(t, 80, Math.max(18, l - 9));
    return { '--nuit': hex(t, 60, 99), '--bleu': main, '--bg': bg, '--card': hex(t, 60, 99), '--fill': hex(t, 45, 93), '--cote': hex(t, 45, 94), '--plat': hex(t, 45, 93), '--sel': hex(t, 60, 89), '--hit': hex(t, 60, 85), '--pill': alpha(main, .12),
      '--ink': ink, '--soft': hex(t, 25, borne(26 - k * 22, 8, 40)), '--rule': alpha(main, borne(.25 + k * .3, .1, .6)), '--line': hex(t, 40, borne(48 - k * 20, 25, 60)), '--dark': main, '--main': main, '--on': '#ffffff', '--agit': main, '--agit2': main, '--suragit': '#ffffff', '--br': main, '--doux': hex(t, 70, 90), '--mot': mot, '--net': hex(t, 70, 90), '--netk': mot, ...etats(true),
      '--c-mot': hex(t, 85, 38), '--c-texte': hex((t + 150) % 360, 70, 30), '--c-note': hex(t, 15, 32), '--c-nombre': hex((t + 40) % 360, 70, 38), '--c-action': mot, '--c-type': hex((t + 330) % 360, 70, 36), '--c-nom': ink, '--eteint': hex(t, 25, 70) };
  }
  // Le bouton est assez foncé pour porter un texte blanc ; la teinte vive reste pour les petits signes.
  let l = 65; while (ecart(hex(t, 48, l), '#ffffff') < 4.6 && l > 20) l--;
  let h = 22; while (ecart(hex(t, 52, h), '#ffffff') < 9.2 && h > 12) h--;                          // le survol reste assez sombre, même en vert
  const vif = hex(t, 100, 65), main = hex(t, 48, l), mot = hex(t, 100, 83);
  return { '--nuit': hex(t, 55, 10), '--bleu': vif, '--bg': hex(t, 55, 6), '--card': hex(t, 55, 10), '--fill': hex(t, 52, 14), '--cote': hex(t, 57, 5), '--plat': hex(t, 52, 14), '--sel': hex(t, 52, h - 3), '--hit': hex(t, 52, h), '--pill': alpha(hex(t, 100, 75), .12),
    '--ink': ink, '--soft': hex(t, 35, borne(83 + k * 24, 60, 96)), '--rule': alpha(main, borne(.24 + k * .3, .1, .6)), '--line': hex(t, 50, borne(56 + k * 20, 40, 75)), '--dark': main, '--main': main, '--on': '#ffffff', '--agit': main, '--agit2': main, '--suragit': '#ffffff', '--br': main, '--doux': hex(t, 54, 18), '--mot': mot, '--net': hex(t, 54, 18), '--netk': mot, ...etats(false),
    '--c-mot': hex(t, 100, 75), '--c-texte': hex((t + 330) % 360, 100, 86), '--c-note': hex(t, 30, 74), '--c-nombre': hex((t + 28) % 360, 100, 86), '--c-action': mot, '--c-type': hex((t + 335) % 360, 100, 78), '--c-nom': ink, '--eteint': hex(t, 43, 29) };
}
/** Ce qu'il faut poser pour ces réglages : { clair, v }. Thème du début, sombre, contraste du début : rien. */
export function couleurs(a = {}, systemeClair = false) {
  const clair = a.theme === 'clair' || a.jeu === 'clair' || a.jeu === 'sys' && systemeClair, c = borne(+a.contraste || 100, 60, 160);
  const t = a.theme === 'perso' ? teinte(a.couleur) : THEMES().find(x => x[0] === (a.theme || ''))?.[2] ?? 'graphite';
  if (t === 'graphite' && !clair) { if (c === 100) return { clair, v: {} }; const p = palette(t, false, c); return { clair, v: { '--ink': p['--ink'], '--soft': p['--soft'], '--rule': p['--rule'], '--line': p['--line'] } }; }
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
