// La graduation de Working Bob, sur ordinateur : un trait par échange, sous la barre de voix, ou dans la marge si elle est éteinte.
// Les traits clairs sont ce qui est à l'écran. Au survol, sans cliquer : la question, le début de la réponse, les fichiers changés et le code. Un clic y mène.
import { L } from './langue.js';

const PAS = 12, HAUT = 168, SERRE = 5, ECART = 12;
/** La place voulue sous la barre de voix, en pixels. Un seul échange n'a pas besoin de repère. */
export const place = n => n < 2 ? 0 : Math.min(HAUT, n * PAS) + ECART;
/** Combien de traits tiennent, et l'écart entre deux. Quand il y a trop d'échanges, un trait en vaut plusieurs. */
export const traits = (n, h) => { const m = Math.max(1, Math.min(n, Math.floor(h / SERRE))); return { m, pas: Math.min(PAS, h / m) }; };
/** L'échange qui correspond à cette hauteur dans la graduation. */
export const vise = (y, n, haut) => Math.max(0, Math.min(n - 1, Math.floor(y / haut * n)));

export function reperes(o, E) {
  const $ = q => document.querySelector(q), barre = document.createElement('div'), carte = document.createElement('div');
  barre.id = 'rep'; barre.hidden = true; barre.tabIndex = 0; barre.setAttribute('role', 'slider'); barre.setAttribute('aria-orientation', 'vertical');
  carte.id = 'repc'; carte.hidden = true; carte.setAttribute('aria-hidden', 'true'); document.body.append(barre, carte);
  let n = 0, haut = 0, large = 34, ici = -1;
  const sous = () => $('main .top')?.getBoundingClientRect().bottom || 0;   // la conversation passe sous la barre du haut
  const la = () => o.wb() && o.pc() && E.S.v === 'chat' && !$('.grille') && $('#log'), echanges = () => la() ? [...$('#log').querySelectorAll('.wrap')] : [];

  const placer = () => {
    const l = echanges(), log = l.length > 1 && $('#log'), say = log && $('.say')?.getBoundingClientRect(); if (!say) return cacher();
    oeil.observe(log); oeil.observe($('.say'), { box: 'border-box' });
    const z = log.getBoundingClientRect(), v = $('#vx'), b = v && !v.hidden && v.getBoundingClientRect(), y0 = b ? b.bottom + ECART : Math.max(z.top, sous()) + 24, h = say.top - ECART - y0;
    if (h < 24) return cacher();
    n = l.length; const t = traits(n, h); haut = t.m * t.pas; large = b ? 34 : 20;
    barre.hidden = false; barre.setAttribute('aria-label', L`Repères de la conversation`); barre.setAttribute('aria-valuemin', 1); barre.setAttribute('aria-valuemax', n);
    barre.style.cssText = `left:${b ? b.left : z.left}px;top:${Math.round(b ? y0 : y0 + (h - haut) / 2)}px;width:${b ? 40 : 30}px;height:${haut}px;--pas:${t.pas}px;--bord:${b ? 14 : 8}px`;
    if (barre.children.length !== t.m) barre.replaceChildren(...Array.from({ length: t.m }, () => document.createElement('i')));
    voir(); if (ici >= n) quitter();
  };
  const cacher = () => { oeil.disconnect(); barre.hidden = true; quitter(); };
  /** Les échanges à l'écran sont en clair. */
  const voir = () => {
    if (barre.hidden) return; const l = echanges(), z = $('#log')?.getBoundingClientRect(), bas = $('.say')?.getBoundingClientRect().top; if (!z || !l.length) return;
    const vus = l.map((e, i) => e.getBoundingClientRect().top < bas - 8 && (l[i + 1] ? l[i + 1].getBoundingClientRect().top : Infinity) > Math.max(z.top, sous()) + 8), m = barre.children.length, p = vus.indexOf(true);
    [...barre.children].forEach((t, k) => t.classList.toggle('vu', vus.slice(Math.floor(k * n / m), Math.max(Math.floor(k * n / m) + 1, Math.floor((k + 1) * n / m))).includes(true)));
    if (ici < 0) dire(Math.max(0, p));
  };
  const titre = i => echanges()[i]?.querySelector('.me')?.textContent.replace(/\s+/g, ' ').trim() || '';
  const dire = i => { barre.setAttribute('aria-valuenow', i + 1); barre.setAttribute('aria-valuetext', titre(i).slice(0, 200)); };

  // Ce que montre la carte est repris de la page, déjà masqué si le mode diffusion est allumé. Tout est posé en texte.
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
  const remplir = i => {
    const s = []; for (let e = echanges()[i]?.nextElementSibling; e && !e.matches('.wrap'); e = e.nextElementSibling) s.push(e);
    const tout = q => s.flatMap(e => [...e.matches(q) ? [e] : [], ...e.querySelectorAll(q)]), rep = tout('.ai')[0]?.cloneNode(true); rep?.querySelectorAll('pre,button').forEach(e => e.remove()); rep?.querySelectorAll('p,li,h1,h2,h3,h4,tr,td,th,br').forEach(e => e.after(' '));
    const x = [el('b', '', titre(i))], t = rep?.textContent.replace(/\s+/g, ' ').trim(); if (t) x.push(el('p', '', t.slice(0, 400)));
    const f = tout('details.dif').filter(d => d.querySelector('summary small')), pre = tout('.ai pre')[0];
    for (const d of f.slice(0, 3)) { const m = d.querySelector('summary'), q = m.querySelector('small'), r = el('div', 'repf'); r.append(el('span', '', m.firstChild.textContent.trim()), el('small', '', q.textContent)); x.push(r); }
    if (f.length > 3) x.push(el('div', 'repf', `+ ${f.length - 3}`));
    const l = f.length ? [...f[0].querySelectorAll('.p,.m')].slice(0, 6).map(e => [e.classList.contains('p') ? 'p' : 'm', e.textContent]) : pre ? (pre.querySelector('code') || pre).textContent.trimEnd().split('\n').slice(0, 6).map(e => ['', e]) : [];
    if (l.length) { const c = el('pre'); c.append(...l.map(([k, e]) => el('span', k, e.replace(/\n/g, '') || ' '))); x.push(c); }
    carte.replaceChildren(...x);
  };
  const montrer = (i, y) => {
    [...barre.children].forEach((t, k, l) => { const d = (k + .5) * haut / l.length - y; t.style.width = 12 + (large - 12) * Math.exp(-d * d / 260) + 'px'; });
    if (i !== ici) { ici = i; remplir(i); dire(i); }
    carte.hidden = false; const r = barre.getBoundingClientRect(), h = carte.offsetHeight; carte.style.left = r.right + 8 + 'px'; carte.style.top = Math.max(60, Math.min(innerHeight - h - 12, r.top + y - h / 2)) + 'px';
  };
  const quitter = () => { ici = -1; carte.hidden = true; for (const t of barre.children) t.style.width = ''; };
  const mener = i => { const e = echanges()[i], g = $('#log'); if (!e) return; g.scrollTo({ top: g.scrollTop + e.getBoundingClientRect().top - Math.max(g.getBoundingClientRect().top, sous()) - 20, behavior: E.S.calme || matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
  const milieu = i => (i + .5) * haut / n, a = e => e.clientY - barre.getBoundingClientRect().top;
  barre.addEventListener('pointermove', e => montrer(vise(a(e), n, haut), a(e)));
  barre.addEventListener('pointerleave', quitter); barre.addEventListener('blur', quitter);
  barre.addEventListener('click', e => mener(vise(a(e), n, haut)));
  barre.addEventListener('keydown', e => {
    const k = e.key, i = ici < 0 ? +barre.getAttribute('aria-valuenow') - 1 : ici, j = { ArrowUp: i - 1, ArrowLeft: i - 1, ArrowDown: i + 1, ArrowRight: i + 1, Home: 0, End: n - 1 }[k];
    if (j !== undefined) { const m = Math.max(0, Math.min(n - 1, j)); montrer(m, milieu(m)); } else if (k === 'Enter' || k === ' ') mener(i); else if (k === 'Escape' && ici >= 0) quitter(); else return;
    e.preventDefault(); e.stopPropagation();
  });
  const oeil = new ResizeObserver(() => placer());
  document.addEventListener('scroll', e => { if (e.target.id === 'log') voir(); }, true); addEventListener('resize', placer);
  return { placer, besoin: () => place(echanges().length) };
}
