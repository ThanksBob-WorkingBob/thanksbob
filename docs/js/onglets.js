// Les onglets du panneau de droite (demande du propriétaire) : un par page et par document, chacun avec sa croix.
// Ici : les pages du navigateur. Les documents restent à l'éditeur (atelier.js), qui dessine la rangée entière.
import { L } from './langue.js';

/** Celui qui prend la place d'un onglet fermé : le suivant, sinon celui d'avant. */
export const releve = (l, i) => l[i + 1] || l[i - 1] || null;
/** La même page, sans regarder ce qui suit le « # ». */
export const memePage = (a, b) => !!a && !!b && a.split('#')[0] === b.split('#')[0];
const hote = u => { try { return new URL(u).host.replace(/^www\./, ''); } catch { return u; } };
/** Le nom d'un onglet : le titre de la page, sinon le fichier ou le site. */
export const nomPage = p => (p.t || p.doc.split('/').pop() || hote(p.u) || L`Nouvelle page`).slice(0, 80);

/** Chaque page est à part (webview) : elle ne voit rien de l'application. `change(avant, apres)` : une autre page est devant. `prete(w)` : une page vient d'arriver. */
export function pagesWb({ $, toast, profil, change, prete, dessine }) {
  let l = [], ici = null, n = 0;
  /** La barre d'adresse : le nom du fichier pour un document du dépôt, l'adresse sinon. */
  const dite = (p = ici) => p ? p.doc || p.u : '';
  const barre = () => { const z = $('#atadr'); if (z && document.activeElement !== z) z.value = dite(); };
  function montrer(p) {
    const a = ici; ici = p || null; for (const x of l) x.w?.classList.toggle('on', x === ici); barre();
    if (a !== ici) change(a?.w || null, ici?.w || null); dessine();
  }
  const neuve = () => { const p = { id: ++n, w: null, pret: false, u: '', t: '', doc: '', profil: '' }; l.push(p); return p; };
  function charger(p, u, doc = '') {
    if (!memePage(p.u, u)) p.t = ''; p.u = p.de = u; p.doc = doc;
    if (p.w && p.profil !== profil()) { p.w.remove(); p.w = null; p.pret = false; }   // autre profil : autres connexions, donc une autre page
    if (p.w) return void p.w.loadURL(u).catch(() => {});
    const w = p.w = document.createElement('webview'); p.profil = profil(); w.setAttribute('partition', 'persist:navigateur' + (p.profil ? '-' + p.profil : '')); w.setAttribute('allowpopups', ''); w.src = u; $('#atweb').append(w);
    const mien = () => p.w === w;
    for (const k of ['did-navigate', 'did-navigate-in-page']) w.addEventListener(k, e => { if (e.isMainFrame === false || !mien()) return; if (k === 'did-navigate' && !memePage(p.u, e.url)) p.t = ''; p.u = e.url; if (!memePage(e.url, p.de)) p.doc = ''; if (p === ici) barre(); dessine(); });
    w.addEventListener('page-title-updated', e => { if (mien()) { p.t = e.explicitSet === false ? '' : e.title; dessine(); } });
    w.addEventListener('dom-ready', () => { if (mien()) { p.pret = true; prete(w, p === ici); } });
    w.addEventListener('did-fail-load', e => { if (mien() && e.isMainFrame && e.errorCode !== -3) toast(L`Cette page ne répond pas.`, 'alerte'); });
  }
  return {
    liste: () => l, ici: () => ici, dite, montrer, neuve, charger,
    /** La page d'un webview s'il est encore là, sinon celle qui est devant. Rien tant qu'elle n'est pas arrivée. */
    web: w => { const p = w && l.find(x => x.w === w) || ici; return p?.pret ? p.w : null; },
    /** Ferme vraiment la page : elle s'arrête et libère sa mémoire. */
    fermer(p) { const i = l.indexOf(p); if (i < 0) return; l.splice(i, 1); const w = p.w; p.w = null; p.pret = false; if (ici === p) { ici = null; change(w, null); } w?.remove(); },
    remettre(p, i) { l = l.filter(x => x !== p); l.splice(i, 0, p); },
  };
}
