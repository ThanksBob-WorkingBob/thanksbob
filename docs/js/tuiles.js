// Plusieurs discussions côte à côte : de deux à quatre, chacune avec son IA. Une seule zone d'écriture, pour celle qui est choisie.
import { L } from './langue.js';
import { ic } from './images.js';
import { esc } from './texte.js';

export const MAX = 4;
/** Les discussions à montrer : celle qui est ouverte y est toujours, à la place de la dernière choisie. Moins de deux : pas de grille. */
export function rangees(l, existe, ici, avant) {
  let r = [...new Set((l || []).filter(existe))].slice(0, MAX); if (r.length < 2) return []; if (ici && !r.includes(ici)) { const i = r.indexOf(avant); r[i < 0 ? 0 : i] = ici; } return r;
}
/** `h` : { bulles(c), signe(c), ia(c), nom() } d'app.js. */
export function tuilesWb(o, E, h) {
  const { conv, D, dlg, draw, shut, toast } = o; let avant = 0; const at = () => E.S.at ||= { d: true };
  const possible = () => o.wb() && o.pc() && innerWidth >= 900 && E.S.v === 'chat';
  function liste() { if (!possible() || !at().tuiles) return []; const l = rangees(at().tuiles, id => E.S.chats.some(c => c.id === id && !c.ar), E.S.conv, avant); avant = E.S.conv; if (l.length) at().tuiles = l; else delete at().tuiles; return l; }
  const vue = l => `<div class="grille n${l.length}">${l.map(id => { const c = E.S.chats.find(x => x.id === id), la = id === E.S.conv; return `<section class="tuile${la ? ' la' : ''}" data-fil="${id}" aria-label="${esc(c.t || L`Discussion neuve`)}"><header>${h.signe(c)}<button class="tut" data-a="tuile:${id}" aria-pressed="${la}"><b>${esc(c.t || L`Discussion neuve`)}</b><small>${esc([c.gh?.d.split('/').at(-1), h.ia(c)].filter(Boolean).join(' · '))}</small></button>${E.occupe(id) ? `<button class="sq0" data-a="tuilestop:${id}" aria-label="${L`Arrêter`}" title="${L`Arrêter`}">${ic('stop')}</button>` : ''}<button class="sq0" data-a="tuileseul:${id}" aria-label="${L`Agrandir`}" title="${L`Agrandir`}">${ic('agrandir')}</button><button class="sq0" data-a="tuileote:${id}" aria-label="${L`Retirer de l’écran`}" title="${L`Retirer de l’écran`}">${ic('x')}</button></header><div class="sc"${la ? ' id="log"' : ''}>${c.ms.length ? h.bulles(c) : `<p class="soft">${L`Écrivez votre demande en bas.`}</p>`}</div></section>`; }).join('')}</div>`;
  /** Avant puis après un nouvel affichage : chaque discussion garde sa place. Celle qui était en bas y reste. */
  const places = () => new Map([...document.querySelectorAll('.tuile')].map(t => { const z = t.querySelector('.sc'); return [t.dataset.fil, z.scrollTop + z.clientHeight > z.scrollHeight - 40 ? -1 : z.scrollTop]; }));
  const remettre = m => { for (const t of document.querySelectorAll('.tuile')) { const z = t.querySelector('.sc'), y = m.get(t.dataset.fil); z.scrollTop = y === undefined || y < 0 ? z.scrollHeight : y; } };
  /** Une discussion devient celle à qui l'on écrit. */
  function choisir(id) { id = +id; if (id === E.S.conv || !E.S.chats.some(c => c.id === id)) return false; E.S.conv = id; h.choisie(conv()); return true; }
  let touche = 0;
  addEventListener('pointerdown', e => { const t = e.target.closest?.('.tuile'); if (t && choisir(t.dataset.fil)) { touche = 1; for (const x of document.querySelectorAll('.tuile')) x.classList.toggle('la', x === t); } }, true);
  addEventListener('click', () => { if (touche) { touche = 0; setTimeout(() => { if (!document.querySelector('dialog[open]')) draw(1); }); } });
  addEventListener('focusin', e => { const t = !touche && e.target.closest?.('.tuile'); if (t && e.target.matches(':focus-visible') && choisir(t.dataset.fil)) setTimeout(() => draw(1)); });
  function ouvrir() {
    if (!possible()) return toast(L`Ouvrez d’abord une discussion.`); const l = liste(), ici = l.length ? l : [E.S.conv], x = E.S.chats.filter(c => !c.ar && c.ms.length && c.who === E.S.cur).sort((a, b) => ici.includes(b.id) - ici.includes(a.id) || (b.ts || 0) - (a.ts || 0)).slice(0, 40);
    dlg(`<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${L`Discussions côte à côte`}</h1></div><p class="soft">${L`Quatre au plus. Cliquez dans l’une d’elles pour lui écrire.`}</p><div class="grp">${x.map(c => `<button class="rang" data-a="tuilemet:${c.id}" aria-pressed="${ici.includes(c.id)}"${c.id === E.S.conv ? ' disabled' : ''}>${ic(ici.includes(c.id) ? 'ok' : 'chat')}<span>${esc(c.t)}<small>${esc(c.gh?.d || '')}</small></span></button>`).join('')}</div>${o.btn('tuileneuve', L`Nouvelle discussion à côté`)}${l.length ? o.btn('tuilefin', L`N’en montrer qu’une`, 'alt') : ''}`, 'feuille');
  }
  const mettre = id => { const l = liste(), r = l.length ? l : [E.S.conv]; if (r.includes(id)) at().tuiles = r.filter(x => x !== id); else if (r.length >= MAX) return toast(L`Quatre discussions au plus.`), false; else at().tuiles = [...r, id]; return true; };
  return {
    possible, /** Une discussion s'ouvre à côté de celle-ci, et devient celle à qui l'on écrit. */
    aCote(c) { const l = liste(), r = (l.length ? l : [E.S.conv]).slice(0, MAX - 1); at().tuiles = [...r, c.id]; E.S.conv = c.id; avant = c.id; h.choisie(c); draw(); const z = document.querySelector('.tuile.la .sc'); if (z) z.scrollTop = z.scrollHeight; },
    liste, vue, places, remettre, montrer(l) { for (const c of E.S.chats) if (c.ar === 1 && l.includes(c.id)) delete c.ar;   // demandée : elle sort des archives
      at().tuiles = l.slice(0, MAX); E.S.conv = l[0]; h.choisie(conv()); shut(); o.go('chat'); },
    actions: {
      tuiles: ouvrir, tuile: id => { if (choisir(id)) draw(1); }, tuilefin() { delete at().tuiles; shut(); draw(); },
      tuilemet(id) { if (mettre(+id)) { draw(); ouvrir(); } }, tuileote(id) { at().tuiles = liste().filter(x => x !== +id); if (+id === E.S.conv) { E.S.conv = at().tuiles[0]; h.choisie(conv()); } draw(); },
      tuileseul(id) { delete at().tuiles; E.S.conv = +id; h.choisie(conv()); draw(); }, tuilestop: id => h.stop(+id),
      tuileneuve() { const v = conv(), l = liste(), r = l.length ? l : [v.id]; if (r.length >= MAX) return toast(L`Quatre discussions au plus.`); shut(); const c = h.neuve(v); at().tuiles = [...r, c.id]; E.S.conv = c.id; avant = c.id; draw(); document.querySelector('#say')?.focus(); },
    },
  };
}
