// Les demandes d'accord pour une commande ou un outil, en carte au-dessus de la saisie (demande du propriétaire).
// L'ordinateur garde la main : bureau/atelier.js pose la question, attend la réponse, et ouvre sa propre fenêtre si la page ne peut pas montrer la carte.
// Seul un vrai geste de la personne répond : ni la voix, ni l'IA, ni une action de l'application n'y a accès.
import { L } from './langue.js';
import { ic } from './images.js';
import { parties, quoi } from './danger.js';

const DELAI = 400;   // un clic déjà parti quand la carte apparaît ne vaut pas accord
const esc = t => String(t ?? '').replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x]);

/** `h` : { pont, ouvert() : une fenêtre de l'application couvre la page, draw, attendre, avertir, mac }. */
export const cartesAccord = h => {
  const l = []; let locale = 0;   // les questions de l'application ont des numéros négatifs, celles de l'ordinateur des positifs
  // Un agent parti seul attend la personne longtemps : sa carte se montre dans sa discussion et sur sa page, jamais devant ce qu'elle est en train de faire.
  const visibles = () => l.filter(x => !x.fil || x.fil === h.ici?.() || !h.ou?.(x.fil)), ici = () => visibles()[0];
  const finir = n => { const i = l.findIndex(x => x.n === n); if (i < 0) return; const [x] = l.splice(i, 1); for (const y of l) y.vu = performance.now(); x.fini(); h.draw(); };
  const repondre = (oui, n) => { const x = n ? l.find(y => y.n === n) : ici(); if (!x || performance.now() - x.vu < DELAI) return false; const toujours = !!x.coche; if (x.ok) x.ok(oui && x.choix ? { toujours } : oui); else h.pont('accordrep', x.n, oui, toujours).catch(e => console.error(e.message)); finir(x.n); return true; };
  /** Pourquoi elle est demandée ; ce qui s'efface est nommé quand c'est écrit en clair. */
  const dit = x => { const e = x.risque === 'efface', z = e && quoi(x.detail), t = z ? z.d ? L`Efface le dossier « ${z.n} »` : L`Efface « ${z.n} »` : x.pourquoi; return t ? `<p class="${e ? 'accr' : 'soft'}">${esc(t)}</p>` : ''; };
  const vue = (x = ici(), seule) => { const nb = seule ? 1 : visibles().length, r = k => `data-acc="${k}" data-accn="${x.n}"`; if (x && x.montre !== (seule ? 2 : 1)) { x.montre = seule ? 2 : 1; x.vu = performance.now(); } return x ? `<section class="carteac" role="alertdialog" aria-label="${esc(x.message)}"><button class="accx" ${r('non')} aria-label="${L`Refuser`}" title="${L`Refuser`}">${ic('x')}</button><p class="accq">${ic('cadenas')}${esc(x.message)}${nb > 1 ? ` <span class="soft">${L`1 sur ${nb}`}</span>` : ''}</p>${x.detail ? `<pre tabindex="0">${'risque' in x ? parties(x.detail).map(([t, e]) => e ? `<mark class="efface">${esc(t)}</mark>` : esc(t)).join('') : esc(x.detail)}</pre>` : ''}${dit(x)}${x.reel ? `<details><summary>${L`Fichiers de clés et de mots de passe exclus`}</summary><pre tabindex="0">${esc(x.reel)}</pre></details>` : ''}${x.choix ? `<label><input type="checkbox"${x.coche ? ' checked' : ''}>${esc(x.choix)}</label>` : ''}<div class="accb"><button class="btn" ${r('oui')}>${esc(x.oui)}<kbd>${h.mac ? '⌘' : 'Ctrl'}</kbd><kbd>⏎</kbd></button><button class="btn alt" ${r('non')}>${L`Refuser`}</button></div></section>` : ''; };
  // La case cochée se garde ici : la page se redessine pendant qu'une réponse arrive, et la coche ne doit pas s'y perdre.
  document.addEventListener('change', e => { if (!e.isTrusted || !e.target.matches?.('.carteac input[type=checkbox]')) return; const n = +e.target.closest('.carteac').querySelector('[data-accn]').dataset.accn, x = l.find(y => y.n === n); if (x) x.coche = e.target.checked; }, true);
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-acc]'); if (!b) return; e.preventDefault(); e.stopPropagation(); if (e.isTrusted) repondre(b.dataset.acc === 'oui', +b.dataset.accn); }, true);
  // Ctrl + Entrée accepte, sauf si un message est en train de s'écrire : la touche reste alors celle du message.
  document.addEventListener('keydown', e => { if (!ici() || !e.isTrusted || e.repeat || e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || h.ouvert() || e.target.closest?.('input,textarea,[contenteditable]') && (e.target.value ?? e.target.textContent)) return; e.preventDefault(); e.stopPropagation(); repondre(true, ici().n); }, true);
  return {
    vue: () => vue(),
    /** La carte d'une discussion précise, pour la page de son agent. */
    pour: fil => { const x = l.find(y => y.fil === fil); return x ? vue(x, true) : ''; },
    /** Une question de l'application elle-même, posée de la même façon : rend vrai ou faux, ou { toujours } si `choix` propose une case. `signal` : plus besoin de réponse. */
    demander: (d, signal) => new Promise(ok => { if (signal?.aborted) return ok(false); const n = --locale, x = { ...d, n, vu: performance.now(), fini() {}, ok }; l.push(x); h.attendre(new Promise(f => { x.fini = f; }), d.fil || 0); signal?.addEventListener('abort', () => { finir(n); ok(false); }, { once: true }); h.avertir(d.fil); h.draw(); }),
    /** Combien de demandes attendent la personne. */
    nombre: () => visibles().length,
    /** Hors d'une discussion, la carte se pose en bas de la page. */
    placer() { let z = document.querySelector('#accf'); const x = ici(), t = x && !document.querySelector('.ft .carteac') ? vue() : ''; if (!t) return z?.remove(); if (!z) { z = document.createElement('div'); z.id = 'accf'; document.body.append(z); } if (z.dataset.n !== String(x.n)) { z.dataset.n = x.n; z.innerHTML = t; } },
    async recu(d) {
      if (d.fin) return finir(d.fin);
      if (!d.fil && h.ouvert() || !await h.pont('accordvu', d.n).catch(() => false)) return;   // l'ordinateur ouvre alors sa fenêtre
      const x = { ...d, vu: performance.now(), fini() {} }; l.push(x); h.attendre(new Promise(ok => { x.fini = ok; }), d.fil || 0); h.avertir(d.fil); h.draw();
    },
  };
};
