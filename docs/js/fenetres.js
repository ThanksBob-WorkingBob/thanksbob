// Les fenêtres posées sur l'écran (#dlg). Trois règles, demandées par le propriétaire :
// 1. chacune se ferme : un bouton, la touche Échap, ou un clic à côté ;
// 2. dans Working Bob, celles des paramètres s'ouvrent dans les paramètres, d'où qu'on vienne ;
// 3. celle qui en remplace une autre a un bouton pour y revenir.
import { L } from './langue.js';
import { ic } from './images.js';

/** Les actions qui ouvrent une fenêtre des paramètres, et la page où elle a sa place : une rubrique, ou un écran (« cx » : Applications). */
const OU = { pro: 'code', procle: 'code', ciplus: 'code', srv: 'code', mcpcmd: 'mcp', mcpoutils: 'mcp', distneuf: 'distants', distport: 'distants', forges: 'versions', forge: 'versions', plus: 'code', mistral: 'code', compte: 'compte', moncompte: 'compte', mdp: 'compte', deux: 'compte', abo: 'compte', offre: 'compte', sync: 'compte', budget: 'usage', diccle: 'voix', voix: 'voix', langue: 'apparence', github: 'versions', ghcle: 'versions', ghpc: 'versions', app: '=cx', appurl: '=cx', fourn: '=cx', mem: '=mem', cleneuve: 'cles', cleremplace: 'cles' };
const LIBRE = /\b(menu|tiroir|plein)\b/;   // ni bouton ajouté, ni retour
// Une écoute, une installation, un code : on n'y revient pas, et un clic à côté ne les coupe pas.
const VIF = '#pb,.listen,.pin,progress';

/** o : D, l'élément ; S(), l'état ; wb(), dans() : Working Bob, ses paramètres ouverts ; pc() ; montrer(lieu) ; quitter() ; accord() : une demande attend sa réponse. */
export function fenetres(o) {
  const { D } = o; let pile = [], clic = '', attend = '', venu = null, dehors = false;
  const lieu = () => ({ v: o.S().v, rg: o.S().rg, conv: o.S().conv }), cible = k => k[0] === '=' ? { v: k.slice(1) } : { v: 'rg', rg: k };
  const la = z => z.v === o.S().v && (z.v !== 'rg' || z.rg === o.S().rg), titre = () => D.querySelector('h1')?.textContent || '';
  const rond = (a, i, t) => `<button class="sq0" data-a="${a}" aria-label="${t}" title="${t}">${ic(i)}</button>`;

  /** Pose la fenêtre à la place de la page des paramètres, à droite des rubriques. */
  const placer = () => {
    if (!D.classList.contains('dansrg')) return;
    const f = document.querySelector('.rwf'), t = f?.querySelector('.rwt'); if (!t) return;
    const r = t.getBoundingClientRect(), z = f.getBoundingClientRect();
    Object.assign(D.style, { left: r.left + 'px', top: z.top + 'px', width: z.right - r.left + 'px', height: z.height + 'px' });
  };
  const habiller = page => {
    const h = D.querySelector('#dt'), tf = D.querySelector('.tete-f'), ret = page || pile.length;
    if (page) {
      const t = document.createElement('div'); t.className = 'tete-d'; t.innerHTML = rond('dret', 'back', L`Retour`) + rond('dfin', 'x', L`Fermer`);
      if (h) t.firstChild.after(h); tf?.remove(); D.prepend(t); return placer();
    }
    if (tf) { if (ret) { const x = tf.querySelector('[data-a="shut"]'); if (x) tf.append(x); tf.insertAdjacentHTML('afterbegin', rond('dret', 'back', L`Retour`)); } return; }
    const x = !D.querySelector('[data-a="shut"]'); if (!ret && !x) return;
    D.insertAdjacentHTML('afterbegin', `<div class="tete-d">${ret ? rond('dret', 'back', L`Retour`) : ''}<i></i>${x ? rond('shut', 'x', L`Fermer`) : ''}</div>`);
  };

  /** Ouvre une fenêtre, ou remplace celle qui est ouverte. */
  function ouvrir(h, c = '') {
    const ouverte = D.open, sur = !!o.accord(), a = clic || attend, k = o.pc() && !LIBRE.test(c) && c !== 'cia' && !(a === 'budget' && o.S().v === 'usage') && OU[a];   // la page Utilisation garde sa fenêtre
    const avant = ouverte && { t: titre(), c: D.className, s: D.getAttribute('style'), n: [...D.childNodes], l: lieu(), non: sur || LIBRE.test(D.className) || !!D.querySelector(VIF) };
    if (k && !o.dans()) { venu = { de: lieu(), a: cible(k) }; o.montrer(venu.a); }
    D.className = c; D.removeAttribute('style'); D.innerHTML = h;
    if (!ouverte) pile = []; else if (titre() !== avant.t) { if (!clic) pile = []; else if (!avant.non) pile.push(avant); }
    if (!D.open) D.showModal();
    if (LIBRE.test(c) || D.querySelector('.etape')) return;
    const page = o.pc() && o.dans() && !c && !D.querySelector(VIF) && (k || avant && /dansrg/.test(avant.c) || D.querySelector('input,select,textarea'));
    if (page) D.classList.add('dansrg');
    habiller(!!page);
  }
  /** Revient à la fenêtre d'avant, telle qu'elle était. Sans fenêtre avant : la page dessous. */
  function retour() {
    const e = pile.pop(); if (!e) { venu = null; return D.close(); }
    if (!la(e.l)) { venu = null; o.montrer(e.l); }
    D.className = e.c; if (e.s) D.setAttribute('style', e.s); else D.removeAttribute('style'); D.replaceChildren(...e.n); placer();
    (D.querySelector('input:not([type=hidden])') || D.querySelector('button'))?.focus();
  }
  /** Ferme tout : la fenêtre, et les paramètres si elle s'y trouve. */
  const fin = () => { const v = venu; D.close(); if (!v) o.quitter(); };

  D.addEventListener('close', () => { if (D.open) return; pile = []; const v = venu; venu = null; if (v && la(v.a)) o.montrer(v.de); });
  D.addEventListener('pointerdown', e => { dehors = a(e); });
  const a = e => { if (e.target !== D) return false; const r = D.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
  D.addEventListener('click', e => {
    if (e.target !== D) return; if (D.className === 'tiroir') return D.close(); if (!dehors || !a(e)) return;
    if (D.classList.contains('dansrg')) {   // un clic sur une rubrique y va, comme si la fenêtre n'était pas là
      venu = null; D.close(); document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-a]')?.click(); return;
    }
    if (/\b(menu|feuille|cia)\b/.test(D.className) || !o.accord() && !D.querySelector(VIF + ',input,select,textarea')) D.close();
  });
  addEventListener('resize', placer);

  return { ouvrir, retour, fin, placer,
    /** Une action lancée par la personne : ce qu'elle ouvre tout de suite garde le chemin du retour. */
    lancer(nom, f) {
      const vieux = clic; clic = nom; let r;
      try { r = f(); } finally { clic = vieux; }
      if (r?.then) { attend = nom; const z = () => { if (attend === nom) attend = ''; }; r.then(z, e => { z(); console.error(e); }); } else if (!vieux) attend = '';
    } };
}
