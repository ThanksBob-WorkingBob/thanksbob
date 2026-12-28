// Bascule en haut des paramètres et logo du menu : Thanks Bob devient Working Bob, et l'inverse.
// Un seul dessin pour les deux logos : seul data-duo change, et le CSS (style.css, « Bascule ») fait bouger les pièces.
// L'écran est mis à jour sans être reconstruit (raccorder, dans app.js), donc l'animation part toute seule, dans les deux sens.
import { L } from './langue.js';
import { BOB, CARRE, THANKS, WORKING } from './enseigne.js';

const mot = (c, d, x, y = 0) => `<svg class="${c}" viewBox="0 0 5760 1040"><path transform="translate(${x} ${y})" d="${d}"/></svg>`;
const visage = on => `<svg class="tete-b" viewBox="0 0 256 256"><path class="fond" d="${CARRE}"/><g class="yeux"><ellipse cx="74" cy="116" rx="20" ry="27"/><ellipse cx="182" cy="116" rx="20" ry="27"/></g><path class="joues" d="M19 168A25 16 0 1 0 69 168A25 16 0 1 0 19 168ZM187 168A25 16 0 1 0 237 168A25 16 0 1 0 187 168Z"/><path class="paupieres" d="M44 88H104V130L44 118ZM212 88H152V130L212 118Z"/><path class="bouche" d="${on ? 'M104 190Q128 190 152 190' : 'M94 152Q128 196 162 152'}"/><g class="barre-b"><path d="M8 59H248V66H8Z"/><circle cx="58" cy="40" r="8"/><circle cx="82" cy="40" r="8"/><circle cx="106" cy="40" r="8"/></g><path class="cerne" d="${CARRE}"/></svg>`;

export const bascule = on => `<button class="bascule" role="switch" aria-checked="${on}" data-duo="${+on}" aria-label="${L`Mode Working Bob`}" data-a="bascule">${visage(on)}<span class="nom-b" aria-hidden="true"><span class="mots">${mot('m-thanks', THANKS, -1041)}${mot('m-working', WORKING, 0, 810)}${mot('m-bob', BOB, -1041)}</span><small>${on ? L`Thème sombre, pensé pour coder` : L`Passer à Working Bob, pour coder`}</small></span><span class="sw"></span></button>`;

/** Change l'écran en fondu. La bascule et le logo du menu restent nets par-dessus et jouent leur animation. */
export const fondu = f => {
  if (!document.startViewTransition || document.documentElement.classList.contains('calme') || matchMedia('(prefers-reduced-motion:reduce)').matches) return f();
  // Un second appui interrompt le premier fondu : l'écran, lui, est bien à jour.
  document.startViewTransition(f).ready.catch(() => {});
};
