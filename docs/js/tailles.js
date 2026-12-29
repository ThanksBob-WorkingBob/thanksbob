// La taille des sections : la personne tire leur bord. Gardé sur cet appareil seulement, un écran n'a pas la taille d'un autre.
// Chaque bord est un « separator » : la souris, le doigt, ou les flèches du clavier. Deux clics, ou la touche Début, remettent la taille d'origine.
import { L } from './langue.js';

const LIEU = 'thanksbob-tailles', D = document.documentElement, $ = s => document.querySelector(s);
const largeur = s => $(s)?.getBoundingClientRect().width || 0, hauteur = s => $(s)?.getBoundingClientRect().height || 0;
const menu = () => $('#app.pc:not(.r) nav.side') ? largeur('nav.side') : 0, droite = () => D.matches('.at.atd') ? largeur('#atd') : 0;
/** nom : [variable de style, sens (1 : grandit vers la droite ou le bas), debout, taille à l'écran, minimum, maximum].
 *  Le maximum laisse toujours de quoi lire et écrire au milieu. */
const BORDS = {
  menu: ['--nav', 1, true, () => largeur('nav.side'), () => D.matches('.unie') ? 244 : 190, () => Math.min(520, innerWidth - droite() - 380)],
  details: ['--pan', -1, true, () => largeur('.pan'), () => 220, () => Math.min(620, innerWidth - menu() - droite() - 420)],
  projet: ['--atd', -1, true, () => largeur('#atd'), () => 320, () => innerWidth - menu() - 360],
  arbre: ['--arb', 1, true, () => largeur('#atarbre'), () => 120, () => largeur('.atc') - 220],
  terminal: ['--atb', -1, false, () => hauteur('#atb'), () => 110, () => innerHeight - 260],
  message: ['--say', -1, false, () => hauteur('#say'), () => 44, () => Math.min(600, innerHeight * .5)],
  rubriques: ['--rwn', 1, true, () => largeur('.rwn'), () => 170, () => Math.min(480, largeur('.rwf') - 420)],
};
const NOMS = () => ({ menu: L`Largeur du menu`, details: L`Largeur des détails`, projet: L`Largeur du panneau de droite`, arbre: L`Largeur de la liste des fichiers`, terminal: L`Hauteur du terminal`, message: L`Hauteur de la zone d’écriture`, rubriques: L`Largeur des rubriques` });

let t = {};
try { const x = JSON.parse(localStorage.getItem(LIEU)) || {}; for (const k in BORDS) if (x[k] > 0 && x[k] < 5000) t[k] = Math.round(x[k]); } catch {}
const garder = () => { noterFil(); try { if (Object.keys(t).length) localStorage.setItem(LIEU, JSON.stringify(t)); else localStorage.removeItem(LIEU); } catch {} };
const borner = (k, v) => { const [, , , , min, max] = BORDS[k]; return Math.round(Math.max(min(), Math.min(max(), v))); };
/** Applique les tailles gardées. Une fenêtre devenue plus petite les réduit à l'écran, sans oublier celles que la personne a choisies. */
export const appliquer = () => {
  for (const k in BORDS) {
    const [v, , , vue] = BORDS[k];
    if (!t[k]) D.style.removeProperty(v); else D.style.setProperty(v, (vue() ? borner(k, t[k]) : t[k]) + 'px');
  }
};
/** Le bord à tirer, à poser à côté de la section. */
export const bord = k => `<div class="bord ${BORDS[k][2] ? 'debout' : 'couche'}" data-bord="${k}" role="separator" tabindex="0" aria-orientation="${BORDS[k][2] ? 'vertical' : 'horizontal'}" aria-label="${NOMS()[k]}" title="${L`Tirez pour changer la taille. Deux clics : taille d’origine.`}"></div>`;
export const oublier = (...l) => { for (const k of l.length ? l : Object.keys(BORDS)) delete t[k]; garder(); appliquer(); };
/** Le panneau de droite garde une largeur par discussion : celle de `fil` prend la place de l'actuelle ('' : la largeur commune). */
const parFil = (() => { try { return JSON.parse(localStorage.getItem(LIEU + '-fils')) || {}; } catch { return {}; } })(); let filIci = '';
const noterFil = () => { if (!filIci) return; if (t.projet) { delete parFil[filIci]; parFil[filIci] = t.projet; } else delete parFil[filIci]; for (const k of Object.keys(parFil).slice(0, -200)) delete parFil[k]; try { localStorage.setItem(LIEU + '-fils', JSON.stringify(parFil)); } catch {} };
let commune; export const pourFil = fil => { if (fil === filIci) return; if (!filIci) commune = t.projet; filIci = fil; const v = fil ? +parFil[fil] || commune : commune; if (v > 0) t.projet = v; else delete t.projet; appliquer(); };
export const changees = () => Object.keys(t).length > 0;

let attend = 0;
// Le terminal et la page se remettent en place comme quand la fenêtre change de taille.
const place = () => { attend ||= requestAnimationFrame(() => { attend = 0; dispatchEvent(new Event('resize')); }); };
const mettre = (k, v) => { t[k] = borner(k, v); if (k === 'message') $('#say').style.height = ''; appliquer(); place(); };
const remettre = k => { if (k === 'message') $('#say').style.height = ''; oublier(k); place(); };
const dire = (e, k) => { const [, , , vue, min, max] = BORDS[k]; for (const [n, v] of [['now', vue()], ['min', min()], ['max', max()]]) e.setAttribute('aria-value' + n, Math.round(v)); };

const de = e => e.target.closest?.('[data-bord]');
document.addEventListener('pointerdown', e => {
  const b = de(e); if (!b || e.button) return; e.preventDefault(); b.focus({ preventScroll: true });
  const k = b.dataset.bord, [, sens, debout, vue] = BORDS[k], depart = debout ? e.clientX : e.clientY, taille = vue(); let bouge = false;
  // Le doigt reste suivi même au-dessus du terminal ou d'une page web ouverte à droite.
  D.classList.add('tire', debout ? 'tire-l' : 'tire-h');
  const suivre = x => { if (x.pointerId !== e.pointerId) return; const n = ((debout ? x.clientX : x.clientY) - depart) * sens; if (!bouge && Math.abs(n) < 3) return; bouge = true; mettre(k, taille + n); };
  const fin = x => {
    if (x.pointerId !== undefined && x.pointerId !== e.pointerId) return;
    for (const [n, f] of [['pointermove', suivre], ['pointerup', fin], ['pointercancel', fin], ['blur', fin]]) removeEventListener(n, f);
    D.classList.remove('tire', 'tire-l', 'tire-h'); if (bouge) garder(); if (b.isConnected) dire(b, k);
  };
  for (const [n, f] of [['pointermove', suivre], ['pointerup', fin], ['pointercancel', fin], ['blur', fin]]) addEventListener(n, f);
});
document.addEventListener('dblclick', e => { const b = de(e); if (b) { remettre(b.dataset.bord); dire(b, b.dataset.bord); } });
document.addEventListener('focusin', e => { const b = de(e); if (b) dire(b, b.dataset.bord); });
document.addEventListener('keydown', e => {
  const b = de(e); if (!b || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = b.dataset.bord, [, sens, debout, vue] = BORDS[k], pas = { [debout ? 'ArrowRight' : 'ArrowDown']: 1, [debout ? 'ArrowLeft' : 'ArrowUp']: -1 }[e.key];
  if (!pas && e.key !== 'Home') return; e.preventDefault(); e.stopPropagation();
  if (pas) { mettre(k, vue() + pas * sens * (e.shiftKey ? 64 : 16)); garder(); } else remettre(k);
  dire(b, k);
}, true);
addEventListener('resize', appliquer);
