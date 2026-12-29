// La barre du haut sur Windows et Linux : une seule, avec les boutons de la fenêtre dedans (bureau/principal.js, titleBarOverlay).
// À gauche : le menu de l'application, le menu des discussions, l'écran d'avant et celui d'après, puis Thanks Bob ou Working Bob. Dans un navigateur, rien ne change.
import { L } from './langue.js';
import { ic } from './images.js';
import { visage } from './bascule.js';

const B = globalThis.thanksbobBureau?.barre, H = document.documentElement;
export const unie = () => !!B;
if (B) H.classList.add('unie');

// ---------- L'écran d'avant, l'écran d'après ----------
const pile = []; let ici = -1;
const SANS = ['wel', 'who', 'cnx', 'pers', 'par', 'rg'], de = S => ({ v: S.v, c: S.v === 'chat' ? S.conv : null, q: S.cur }), meme = (a, b) => a && a.v === b.v && a.c === b.c && a.q === b.q;
// Les pages vues depuis que les paramètres sont ouverts. « Paramètres » et « Général » sont la même page.
const pages = [], nomP = x => x.v === 'par' || x.v === 'rg' && x.rg === 'general' ? 'general' : x.v === 'rg' ? 'rg:' + x.rg : x.v, pareil = (a, b) => !!a && nomP(a) === nomP(b);
/** La page d'avant dans les paramètres, ou rien s'il n'y en a pas. */
export const pageAvant = () => { if (pages.length < 2) return null; pages.pop(); return pages.at(-1); };
/** Retient l'écran montré. Appelée à chaque dessin : le même écran ne compte qu'une fois. */
export const noter = (S, dans) => {
  if (!dans) pages.length = 0; else if (!pareil(pages.at(-1), S)) pages.push({ v: S.v, rg: S.rg });
  if (dans || SANS.includes(S.v)) return;
  const e = de(S); if (meme(pile[ici], e)) return;
  pile.splice(ici + 1); pile.push(e); if (pile.length > 60) pile.shift(); ici = pile.length - 1;
};
// Une discussion supprimée, celle d'une autre personne ou d'un dossier que cet affichage ne lit pas : on passe à la suivante.
const cherche = (S, sens, local) => {
  for (let i = !meme(pile[ici], de(S)) && sens < 0 ? ici : ici + sens; pile[i]; i += sens) {
    const e = pile[i]; if (e.q !== S.cur || meme(e, de(S))) continue; if (!e.c) return i;
    const c = S.chats.find(c => c.id === e.c); if (c && !c.ar && (local || !c.gh?.local)) return i;
  }
  return -1;
};
export const aller = (S, sens, local) => { const i = cherche(S, sens, local); if (i < 0) return false; ici = i; S.v = pile[i].v; if (pile[i].c) S.conv = pile[i].c; return true; };

// ---------- Dessin ----------
const b = (a, i, t, plus = '') => `<button class="sq0" data-a="${a}" aria-label="${t}" title="${t}"${plus}>${ic(i)}</button>`;
export const gauche = (S, { local, ferme }) => b('menuapp', 'menu', L`Menu de l’application`, ' aria-haspopup="menu"') + b('replier', 'pan', ferme ? L`Afficher le menu` : L`Masquer le menu`)
  + b('ecran:-1', 'back', L`Écran d’avant`, cherche(S, -1, local) < 0 ? ' disabled' : '') + b('ecran:1', 'next', L`Écran d’après`, cherche(S, 1, local) < 0 ? ' disabled' : '');
/** Thanks Bob ou Working Bob. Le visage du logo glisse d'une place à l'autre et change en route. */
export const duo = on => `<button class="duob" role="switch" aria-checked="${on}" data-duo="${+on}" data-a="bascule" aria-label="${L`Mode Working Bob`}" title="${on ? L`Passer à Thanks Bob` : L`Passer à Working Bob`}">${ic('chat')}${ic('code')}${visage(on)}</button>`;

/** La couleur des boutons de la fenêtre suit la page, même quand une fenêtre de l'application l'assombrit. */
let vu = '';
export function peindre() {
  if (!B) return;
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); c.canvas.width = c.canvas.height = 1;
  const poser = x => { c.fillStyle = x; c.fillRect(0, 0, 1, 1); }, lu = () => '#' + [...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map(n => n.toString(16).padStart(2, '0')).join('');
  const s = getComputedStyle(document.body); poser('#000'); poser(s.backgroundColor);
  const voile = document.querySelector('main.rw .rwv'), d = document.querySelector('dialog[open]');
  if (voile) poser(getComputedStyle(voile).backgroundColor); if (d) poser(getComputedStyle(d, '::backdrop').backgroundColor);
  const fond = lu(); poser(s.color); const encre = lu(), k = fond + encre + devicePixelRatio;
  if (k !== vu) { vu = k; B.couleurs(fond, encre); }
}
export const menu = () => { const r = document.querySelector('[data-a="menuapp"]')?.getBoundingClientRect(); B?.menu(r ? r.left : 8, r ? r.bottom + 4 : 52); };
// Linux : les trois boutons de la fenêtre, plats comme ceux de Windows. L'appui est lu à sa place, pour marcher aussi devant une fenêtre de l'application.
if (B?.fenetre) {
  H.classList.add('siens');
  const f = document.createElement('div'); f.id = 'fen';
  f.innerHTML = [['min', L`Réduire la fenêtre`, 'M7 12h10'], ['max', L`Agrandir la fenêtre`, 'M7.5 7.500h9v9h-9z'], ['fin', L`Fermer la fenêtre`, 'M7.500 7.500l9 9M16.500 7.500l-9 9']].map(([k, t, d]) => `<button data-f="${k}" aria-label="${t}" title="${t}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg></button>`).join('');
  document.body.append(f);
  document.addEventListener('click', e => {
    const b = e.detail ? [...f.children].find(b => { const r = b.getBoundingClientRect(); return r.width && e.clientX >= r.left && e.clientX < r.right && e.clientY < r.bottom; }) : e.target.closest?.('#fen button');
    if (b) { e.preventDefault(); e.stopImmediatePropagation(); B.fenetre(b.dataset.f); }
  }, true);
}
if (B) {
  addEventListener('resize', peindre);
  new MutationObserver(peindre).observe(document.querySelector('#dlg'), { attributes: true, attributeFilter: ['open'] });
}
