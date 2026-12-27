// Navigation en glissant le doigt. La page suit le doigt, puis change ou revient en place.
const D = document.querySelector('#dlg');
const doux = () => !document.documentElement.classList.contains('calme') && !matchMedia('(prefers-reduced-motion:reduce)').matches;
const TEMPS = 180;

/** Un carrousel, un tableau, un champ, une rangée d'options ou la mascotte qu'on chatouille garde son propre geste. */
const occupe = e => {
  if (e.closest('textarea,input,select,video,audio')) return true;
  if (e.closest('.seg')) return true;
  if (e.matches('canvas.bob') && !e.closest('button')) return true;
  for (; e && e !== document.body; e = e.parentElement) if (e.scrollWidth > e.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(e).overflowX)) return true;
  return false;
};

/** `cible(sens)` renvoie l'action pour un geste vers la droite (1) ou la gauche (-1), ou rien. */
export function gestes({ actif, cible, fermer }) {
  let g = null;
  const corps = () => g.menu ? [D] : [...document.querySelectorAll('main>.sc,main>.ft')];
  const poser = (x, ms = 0) => { for (const e of corps()) { e.style.transition = ms ? `transform ${ms}ms ease-out` : 'none'; e.style.transform = x ? `translateX(${x}px)` : ''; } };
  const bouge = e => {
    if (!g) return;
    if (e.touches.length > 1) return fin(e);
    const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
    if (!g.sens) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.5 || !e.cancelable) return lacher();
      g.sens = Math.sign(dx);
    }
    e.preventDefault();
    const s = Math.sign(dx) || g.sens;
    if (s !== g.vu) { g.vu = s; g.act = g.menu ? s < 0 && { f: fermer } : cible(s); }
    g.dx = dx; g.v = (t.clientX - g.px) / Math.max(1, e.timeStamp - g.pt); g.px = t.clientX; g.pt = e.timeStamp;
    if (doux()) poser(g.act ? g.act.menu ? dx * .25 : dx : g.menu ? 0 : dx * .15);
  };
  const lacher = () => { const c = g?.el; g = null; if (c) for (const [n, f] of [['touchmove', bouge], ['touchend', fin], ['touchcancel', fin]]) c.removeEventListener(n, f); };
  function fin(e) {
    if (!g) return;
    const { sens, dx, act, v, menu } = g;
    if (!sens) return lacher();
    const oui = e.type === 'touchend' && act && (Math.abs(dx) > innerWidth * .28 || Math.abs(dx) > 30 && Math.abs(v) > .4 && Math.sign(v) === Math.sign(dx));
    if (!oui) { poser(0, doux() ? TEMPS : 0); return lacher(); }
    if (!doux()) { lacher(); return act.f(); }
    if (menu) { poser(-D.offsetWidth, TEMPS); lacher(); return void setTimeout(() => { if (D.className === 'tiroir') act.f(); D.style.transition = D.style.transform = ''; }, TEMPS); }
    poser(0); lacher();
    act.f();
    if (act.menu) return void D.animate([{ transform: 'translateX(-100%)' }, { transform: 'none' }], { duration: TEMPS, easing: 'ease-out' });
    if (D.open) return;
    for (const x of document.querySelectorAll('main>.sc,main>.ft')) x.animate([{ transform: `translateX(${-Math.sign(dx) * 45}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: TEMPS, easing: 'ease-out' });
  }
  // Annoncée d'avance : sinon le navigateur garde le geste pour lui et ne permet plus de le reprendre.
  document.addEventListener('touchmove', () => {}, { passive: false });
  document.addEventListener('touchstart', e => {
    if (g) { if (g.sens) fin(e); else lacher(); return; }
    const menu = D.open && D.className === 'tiroir';
    if (e.touches.length > 1 || !actif() || D.open && !menu || !e.target.closest?.(menu ? '#dlg' : 'main') || occupe(e.target) || String(getSelection())) return;
    const t = e.touches[0];
    // Les suites du geste sont écoutées sur l'élément touché : il peut être redessiné pendant une réponse.
    g = { el: e.target, menu, x: t.clientX, y: t.clientY, px: t.clientX, pt: e.timeStamp, dx: 0, v: 0, sens: 0, vu: 0, act: null };
    g.el.addEventListener('touchmove', bouge, { passive: false }); g.el.addEventListener('touchend', fin); g.el.addEventListener('touchcancel', fin);
  }, { passive: true });
}

/** Rangées d'options, barre du bas et menu latéral : le choix suit le doigt, et se valide quand on le lève. */
export function choix() {
  let g = null;
  const viser = (x, y) => {
    const l = [...g.r.querySelectorAll('button')], loin = b => { const r = b.getBoundingClientRect(); return g.haut ? Math.max(r.top - y, y - r.bottom, 0) : Math.max(r.left - x, x - r.right, 0); };
    const b = l.reduce((a, c) => loin(c) < loin(a) ? c : a);
    if (b === g.b) return;
    g.b?.classList.remove('vise'); b.classList.add('vise'); g.b = b;
    // Une option coupée par le bord vient se montrer en entier.
    const z = g.r.getBoundingClientRect(), r = b.getBoundingClientRect();
    g.r.scrollLeft += r.left < z.left ? r.left - z.left : r.right > z.right ? r.right - z.right : 0;
  };
  const bouge = e => {
    if (!g) return;
    if (e.touches.length > 1) return lacher();
    const t = e.touches[0], dx = Math.abs(t.clientX - g.x), dy = Math.abs(t.clientY - g.y);
    if (!g.sur) {
      if (dx < 10 && dy < 10) return;
      // Menu latéral plus long que l'écran : un geste vif le fait défiler, un doigt posé un instant choisit.
      const long = g.haut && g.r.parentNode.scrollHeight > g.r.parentNode.clientHeight + 2 && e.timeStamp - g.t < 200;
      if ((g.haut ? dy < dx : dx < dy) || long || !e.cancelable) return lacher();
      g.sur = true; g.r.classList.add('glisse');
    }
    e.preventDefault();
    if (g.haut ? dx > 120 : dy > 90) return lacher(); // le doigt s'éloigne : on renonce
    viser(t.clientX, t.clientY);
  };
  const lacher = () => {
    if (!g) return;
    const { el, r, b } = g; g = null;
    r.classList.remove('glisse'); b?.classList.remove('vise');
    for (const [n, f] of [['touchmove', bouge], ['touchend', fin], ['touchcancel', lacher]]) el.removeEventListener(n, f);
  };
  function fin(e) {
    const b = g?.sur && g.b;
    if (b && e.cancelable) e.preventDefault();
    lacher();
    if (b && b.getAttribute('aria-pressed') !== 'true' && !b.hasAttribute('aria-current')) b.click();
  }
  document.addEventListener('touchstart', e => {
    lacher();
    const r = e.target.closest?.('.seg,#app.nav>nav,.tiroir .gros');
    if (!r || e.touches.length > 1 || r.querySelectorAll('button').length < 2) return;
    const t = e.touches[0];
    g = { el: e.target, r, haut: r.matches('.gros'), t: e.timeStamp, x: t.clientX, y: t.clientY, b: null, sur: false };
    g.el.addEventListener('touchmove', bouge, { passive: false }); g.el.addEventListener('touchend', fin); g.el.addEventListener('touchcancel', lacher);
  }, { passive: true });
}
