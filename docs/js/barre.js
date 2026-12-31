// La barre du haut sur Windows et Linux : une seule, avec les boutons de la fenêtre dedans (bureau/principal.js, titleBarOverlay).
// À gauche : le menu de l'application, le menu des discussions, l'écran d'avant et celui d'après. Dans un navigateur, rien ne change.
import { L } from './langue.js';
import { ic } from './images.js';

const B = globalThis.thanksbobBureau?.barre, H = document.documentElement;
export const unie = () => !!B;
if (B) H.classList.add('unie');

// ---------- L'écran d'avant, l'écran d'après ----------
const pile = []; let ici = -1;
const SANS = ['wel', 'who', 'cnx', 'pers', 'par', 'rg'], de = S => ({ v: S.v, c: S.v === 'chat' ? S.conv : null, k: S.v === 'cls' ? S.clo : null, q: S.cur }), meme = (a, b) => a && a.v === b.v && a.c === b.c && a.k === b.k && a.q === b.q;
// Les pages vues depuis que les paramètres sont ouverts. « Paramètres » et « Général » sont la même page, sauf sur un petit écran, où « Paramètres » est la liste des rubriques et le point de départ.
const pages = [], nomP = x => x.v === 'par' && innerWidth < 900 ? 'par' : x.v === 'par' || x.v === 'rg' && x.rg === 'general' ? 'general' : x.v === 'rg' ? 'rg:' + x.rg : x.v, pareil = (a, b) => !!a && nomP(a) === nomP(b);
/** La page d'avant dans les paramètres, ou rien s'il n'y en a pas. */
export const pageAvant = () => { if (pages.length < 2) return null; pages.pop(); return pages.at(-1); };
/** Retient l'écran montré. Appelée à chaque dessin : le même écran ne compte qu'une fois. */
export const noter = (S, dans) => {
  if (!dans || S.v === 'par' && innerWidth < 900) pages.length = 0;
  if (dans && !pareil(pages.at(-1), S)) pages.push({ v: S.v, rg: S.rg });
  if (dans || SANS.includes(S.v)) return;
  const e = de(S); if (meme(pile[ici], e)) return;
  pile.splice(ici + 1); pile.push(e); if (pile.length > 60) pile.shift(); ici = pile.length - 1;
};
// Une discussion supprimée, celle d'une autre personne ou d'un dossier que cet affichage ne lit pas : on passe à la suivante.
const cherche = (S, sens, local) => {
  for (let i = !meme(pile[ici], de(S)) && sens < 0 ? ici : ici + sens; pile[i]; i += sens) {
    const e = pile[i]; if (e.q !== S.cur || meme(e, de(S))) continue; if (e.k) { if ((S.cls || []).some(k => k.u === e.k)) return i; continue; } if (!e.c) return i;
    const c = S.chats.find(c => c.id === e.c); if (c && !c.ar && (local || !c.gh?.local)) return i;
  }
  return -1;
};
export const aller = (S, sens, local) => { const i = cherche(S, sens, local); if (i < 0) return false; ici = i; S.v = pile[i].v; if (pile[i].c) S.conv = pile[i].c; if (pile[i].k) S.clo = pile[i].k; return true; };

// ---------- Dessin ----------
const b = (a, i, t, plus = '') => `<button class="sq0" data-a="${a}" aria-label="${t}" title="${t}"${plus}>${ic(i)}</button>`;
export const gauche = (S, { local, ferme }) => b('menuapp', 'menu', L`Menu de l’application`, ' aria-haspopup="menu"') + b('replier', 'pan', ferme ? L`Afficher le menu` : L`Masquer le menu`)
  + b('ecran:-1', 'back', L`Écran d’avant`, cherche(S, -1, local) < 0 ? ' disabled' : '') + b('ecran:1', 'next', L`Écran d’après`, cherche(S, 1, local) < 0 ? ' disabled' : '');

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

// ---------- Le menu de l'application ----------
// Dessiné ici, dans la police de l'application : celui de Windows garde la sienne. Une version installée plus ancienne montre encore celui du système.
let ouvert = null, avant = null;
const boutonM = () => document.querySelector('[data-a="menuapp"]');
// Ouvrir le menu à la souris ne fait pas perdre la place du curseur : « Coller » va là où la personne écrivait.
if (B) document.addEventListener('pointerdown', e => { if (e.target.closest?.('[data-a="menuapp"]')) { if (!ouvert) avant = document.activeElement; } else if (ouvert && !e.target.closest?.('.mapp')) fermerM(); }, true);
const touches = k => k.split(/\+(?!$)/).map(x => x === 'CommandOrControl' ? 'Ctrl' : x === 'Shift' ? L`Maj` : x === 'Plus' ? '+' : x).sort((a, b) => (b === 'Ctrl') - (a === 'Ctrl')).join(' + ');
const fermerM = (rendre = false) => {
  if (!ouvert) return; const { l, s } = ouvert; ouvert = null; s?.remove(); l.remove(); removeEventListener('keydown', auClavier, true); removeEventListener('blur', fermerM); removeEventListener('resize', fermerM);
  const b = boutonM(); b?.setAttribute('aria-expanded', 'false'); if (rendre === true) (avant?.isConnected && avant !== document.body ? avant : b)?.focus({ preventScroll: true });
};
const boite = (nom, x, y, l) => {
  const e = document.createElement('div'); e.className = 'liste mapp'; e.popover = 'manual'; e.setAttribute('role', 'menu'); e.setAttribute('aria-label', nom); e.append(...l);
  e.addEventListener('pointerdown', e => e.preventDefault()); document.body.append(e); e.showPopover();
  e.style.left = Math.max(8, Math.min(x, innerWidth - e.offsetWidth - 8)) + 'px'; e.style.top = Math.max(8, Math.min(y, innerHeight - e.offsetHeight - 8)) + 'px'; return e;
};
const rangM = (t, bout, non) => { const e = document.createElement('div'), n = document.createElement('span'); e.setAttribute('role', 'menuitem'); e.tabIndex = -1; if (non) e.setAttribute('aria-disabled', 'true'); n.textContent = t; e.append(n); e.insertAdjacentHTML('beforeend', bout); return e; };
const visee = e => e?.focus({ preventScroll: true });
const choisir = (i, j) => { fermerM(true); B.choisir(i, j); };
const deplier = (i, entrer) => {
  const { l, m } = ouvert, r = l.children[i];
  if (ouvert.i !== i) {
    ouvert.s?.remove(); [...l.children].forEach((x, n) => x.setAttribute('aria-expanded', n === i)); const q = r.getBoundingClientRect();
    ouvert.i = i; ouvert.s = boite(m[i].t, l.getBoundingClientRect().right + 4, q.top - 6, m[i].l.map((x, j) => {
      if (!x) { const h = document.createElement('div'); h.setAttribute('role', 'separator'); return h; }
      const e = rangM(x.t, x.k ? '<kbd></kbd>' : '', x.non); if (x.k) e.lastChild.textContent = touches(x.k);
      e.addEventListener('pointermove', () => visee(e)); if (!x.non) e.addEventListener('click', () => choisir(i, j)); return e;
    }));
  }
  visee(entrer ? ouvert.s.querySelector('[role=menuitem]') : r);
};
const auClavier = e => {
  if (!ouvert) return; const { l, s, i } = ouvert, a = document.activeElement, dans = s?.contains(a), c = [...(dans ? s : l).querySelectorAll('[role=menuitem]')], n = c.indexOf(a), k = e.key;
  if (e.ctrlKey || e.altKey || e.metaKey) return fermerM(true);
  e.preventDefault(); e.stopImmediatePropagation();
  if (k === 'Escape' || k === 'Tab') fermerM(true);
  else if (k === 'ArrowDown') visee(c[(n + 1) % c.length]); else if (k === 'ArrowUp') visee(c[(n - 1 + c.length) % c.length]);
  else if (k === 'Home') visee(c[0]); else if (k === 'End') visee(c.at(-1));
  else if (k === 'ArrowLeft') { if (dans) visee(l.children[i]); }
  else if (dans ? k === 'Enter' || k === ' ' : ['Enter', ' ', 'ArrowRight'].includes(k)) dans ? a.click() : n >= 0 && deplier(n, true);
};
export const menu = async () => {
  if (ouvert) return fermerM(true);
  const b = boutonM(), r = b?.getBoundingClientRect(), x = r ? r.left : 8, y = r ? r.bottom + 4 : 40;
  if (!B?.menus) return B?.menu(x, y);
  if (avant === b) avant = null;
  const m = await B.menus(); if (ouvert || !m.length) return;
  const l = boite(L`Menu de l’application`, x, y, m.map((g, i) => { const e = rangM(g.t, ic('next')); e.setAttribute('aria-haspopup', 'menu'); e.addEventListener('pointermove', () => { if (ouvert?.i !== i) deplier(i); }); e.addEventListener('click', () => deplier(i, true)); return e; }));
  ouvert = { l, m, s: null, i: -1 }; b?.setAttribute('aria-expanded', 'true'); visee(l.firstChild);
  addEventListener('keydown', auClavier, true); addEventListener('blur', fermerM); addEventListener('resize', fermerM);
};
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
