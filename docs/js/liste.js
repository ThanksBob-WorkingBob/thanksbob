// Les menus déroulants, dessinés comme le reste de l'application.
// Le <select> reste dans la page : il garde la valeur, le nom lu à voix haute et l'événement « change ».
// Seule la liste que le système afficherait est remplacée. Sans `popover`, on garde celle du système.
import { ic } from './images.js';

let ouverte = null, avale = false, frappe = '', quand = 0;
const lignes = () => [...ouverte.l.querySelectorAll('[role=option]')];

const fermer = rendre => {
  if (!ouverte) return;
  const { l, s } = ouverte; ouverte = null;
  l.remove(); s.removeAttribute('aria-expanded');
  if (rendre && s.isConnected) s.focus();
};

const choisir = i => {
  const { s } = ouverte, change = s.selectedIndex !== i;
  fermer(true);
  if (!change || !s.isConnected) return;
  s.selectedIndex = i;
  for (const n of ['input', 'change']) s.dispatchEvent(new Event(n, { bubbles: true }));
};

const viser = i => { const l = lignes(); const n = Math.max(0, Math.min(l.length - 1, i)); l[n]?.focus({ preventScroll: true }); l[n]?.scrollIntoView({ block: 'nearest' }); };

const ouvrir = s => {
  fermer();
  if (s.disabled || !s.options.length) return;
  const l = document.createElement('div'), r = s.getBoundingClientRect();
  l.className = 'liste'; l.popover = 'manual'; l.setAttribute('role', 'listbox'); l.setAttribute('aria-label', s.getAttribute('aria-label') || s.labels?.[0]?.firstChild?.textContent?.trim() || '');
  [...s.options].forEach((o, i) => {
    const b = document.createElement('div'), t = document.createElement('span'), g = o.parentElement;
    if (g.label && g.firstElementChild === o) { const p = document.createElement('p'); p.textContent = g.label; p.setAttribute('role', 'presentation'); l.append(p); }
    b.setAttribute('role', 'option'); b.setAttribute('aria-selected', i === s.selectedIndex); b.tabIndex = -1;
    t.textContent = o.textContent; b.append(t);
    if (i === s.selectedIndex) b.insertAdjacentHTML('beforeend', ic('ok'));
    b.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && document.activeElement !== b) b.focus({ preventScroll: true }); });
    l.append(b);
  });
  // Dans la fenêtre ouverte s'il y en a une : ce qui est en dehors ne répond pas.
  (s.closest('dialog') || document.body).append(l);
  l.showPopover();
  const bas = innerHeight - r.bottom - 14, haut = r.top - 14, dessous = l.scrollHeight <= bas || bas >= haut;
  l.style.minWidth = Math.min(r.width, innerWidth - 16) + 'px'; l.style.maxWidth = Math.min(420, innerWidth - 16) + 'px';
  l.style.maxHeight = Math.min(400, dessous ? bas : haut) + 'px';
  l.style.left = Math.max(8, Math.min(r.left, innerWidth - l.offsetWidth - 8)) + 'px';
  l.style.top = (dessous ? r.bottom + 6 : r.top - l.offsetHeight - 6) + 'px';
  ouverte = { l, s, y: r.top }; s.setAttribute('aria-expanded', 'true');
  viser(s.selectedIndex);
};

const clavier = e => {
  if (ouverte && !ouverte.l.isConnected) ouverte = null;
  if (!ouverte) {
    if (e.target.matches?.('select') && !e.ctrlKey && !e.metaKey && ['Enter', ' ', 'ArrowDown', 'ArrowUp', 'F4'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); ouvrir(e.target); }
    return;
  }
  const i = lignes().indexOf(document.activeElement), k = e.key;
  if (k === 'Tab') { e.preventDefault(); e.stopPropagation(); return fermer(true); }
  if (e.ctrlKey || e.metaKey) return fermer(true);
  e.preventDefault(); e.stopPropagation();
  if (k === 'Escape') fermer(true);
  else if (k === 'Enter' || k === ' ') { if (i >= 0) choisir(i); }
  else if (k === 'ArrowDown') viser(i + 1);
  else if (k === 'ArrowUp') viser(i - 1);
  else if (k === 'Home') viser(0);
  else if (k === 'End') viser(1e4);
  else if (k.length === 1) {
    // Les premières lettres d'un choix y mènent.
    if (Date.now() - quand > 800) frappe = '';
    quand = Date.now(); frappe += k.toLowerCase();
    const n = lignes().findIndex(x => x.textContent.trim().toLowerCase().startsWith(frappe)); if (n >= 0) viser(n);
  }
};

if (HTMLElement.prototype.showPopover) {
  document.documentElement.classList.add('listes');
  addEventListener('keydown', clavier, true);
  addEventListener('pointerdown', e => {
    // Toucher à côté ferme la liste, et rien d'autre.
    avale = false;
    if (ouverte && !ouverte.l.contains(e.target)) { avale = ouverte.l.isConnected; fermer(); }
  }, true);
  addEventListener('click', e => {
    if (avale) { avale = false; e.preventDefault(); e.stopPropagation(); return; }
    if (ouverte?.l.contains(e.target)) { e.preventDefault(); e.stopPropagation(); const i = lignes().indexOf(e.target.closest('[role=option]')); if (i >= 0) choisir(i); return; }
    // Le <select> laisse passer le toucher (style.css) : on le retrouve à sa place, sous le doigt.
    const { clientX: x, clientY: y } = e, s = e.detail && [...e.target.querySelectorAll?.(':scope>select') || []].find(s => { const r = s.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; });
    if (s) { e.preventDefault(); e.stopPropagation(); ouvrir(s); }
  }, true);
  // Un défilement fini juste avant le clic s'annonce après : la liste ne se ferme que si son menu a bougé.
  addEventListener('scroll', e => { if (ouverte && !ouverte.l.contains(e.target) && Math.abs(ouverte.s.getBoundingClientRect().top - ouverte.y) > 1) fermer(); }, true);
  addEventListener('resize', () => fermer());
}
