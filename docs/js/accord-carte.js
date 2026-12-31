// Les demandes d'accord pour une commande ou un outil, en carte au-dessus de la saisie (demande du propriétaire).
// L'ordinateur garde la main : bureau/atelier.js pose la question, attend la réponse, et ouvre sa propre fenêtre si la page ne peut pas montrer la carte.
// Seul un vrai geste de la personne répond : ni la voix, ni l'IA, ni une action de l'application n'y a accès.
import { L } from './langue.js';
import { ic } from './images.js';

const DELAI = 400;   // un clic déjà parti quand la carte apparaît ne vaut pas accord
const esc = t => String(t ?? '').replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x]);

/** `h` : { pont, ouvert() : une fenêtre de l'application couvre la page, draw, attendre, avertir, mac }. */
export const cartesAccord = h => {
  const l = [];
  const finir = n => { const i = l.findIndex(x => x.n === n); if (i < 0) return; const [x] = l.splice(i, 1); if (l[0]) l[0].vu = performance.now(); x.fini(); h.draw(); };
  const repondre = oui => { const x = l[0]; if (!x || performance.now() - x.vu < DELAI) return false; const toujours = !!x.coche; h.pont('accordrep', x.n, oui, toujours).catch(e => console.error(e.message)); finir(x.n); return true; };
  const vue = () => { const x = l[0]; return x ? `<section class="carteac" role="alertdialog" aria-label="${esc(x.message)}"><button class="accx" data-acc="non" aria-label="${L`Refuser`}" title="${L`Refuser`}">${ic('x')}</button><p>${esc(x.message)}${l.length > 1 ? ` <span class="soft">${L`1 sur ${l.length}`}</span>` : ''}</p>${x.pourquoi ? `<p class="soft">${esc(x.pourquoi)}</p>` : ''}${x.detail ? `<pre tabindex="0">${esc(x.detail)}</pre>` : ''}${x.reel ? `<details><summary>${L`Fichiers de clés et de mots de passe exclus`}</summary><pre tabindex="0">${esc(x.reel)}</pre></details>` : ''}${x.choix ? `<label><input type="checkbox"${x.coche ? ' checked' : ''}>${esc(x.choix)}</label>` : ''}<div class="accb"><button class="btn" data-acc="oui">${esc(x.oui)}<kbd>${h.mac ? '⌘' : 'Ctrl'}</kbd><kbd>⏎</kbd></button><button class="btn alt" data-acc="non">${L`Refuser`}</button></div></section>` : ''; };
  // La case cochée se garde ici : la page se redessine pendant qu'une réponse arrive, et la coche ne doit pas s'y perdre.
  document.addEventListener('change', e => { if (l[0] && e.isTrusted && e.target.matches?.('.carteac input[type=checkbox]')) l[0].coche = e.target.checked; }, true);
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-acc]'); if (!b) return; e.preventDefault(); e.stopPropagation(); if (e.isTrusted) repondre(b.dataset.acc === 'oui'); }, true);
  // Ctrl + Entrée accepte, sauf si un message est en train de s'écrire : la touche reste alors celle du message.
  document.addEventListener('keydown', e => { if (!l.length || !e.isTrusted || e.repeat || e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || h.ouvert() || e.target.closest?.('input,textarea,[contenteditable]') && (e.target.value ?? e.target.textContent)) return; e.preventDefault(); e.stopPropagation(); repondre(true); }, true);
  return {
    vue,
    /** Combien de demandes attendent la personne. */
    nombre: () => l.length,
    /** Hors d'une discussion, la carte se pose en bas de la page. */
    placer() { let z = document.querySelector('#accf'); const t = l.length && !document.querySelector('.ft .carteac') ? vue() : ''; if (!t) return z?.remove(); if (!z) { z = document.createElement('div'); z.id = 'accf'; document.body.append(z); } if (z.dataset.n !== String(l[0].n)) { z.dataset.n = l[0].n; z.innerHTML = t; } },
    async recu(d) {
      if (d.fin) return finir(d.fin);
      if (h.ouvert() || !await h.pont('accordvu', d.n).catch(() => false)) return;   // l'ordinateur ouvre alors sa fenêtre
      l.push({ ...d, vu: performance.now(), fini() {} }); h.attendre(new Promise(ok => { l.at(-1).fini = ok; })); h.avertir(); h.draw();
    },
  };
};
