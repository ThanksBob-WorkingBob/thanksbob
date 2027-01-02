// Garder ou refuser ce que Bob a changé, passage par passage, et revenir à un moment de la discussion.
import { L } from './langue.js';
import { ic } from './images.js';
import { esc } from './texte.js';
import { assembler, morceaux } from './depot.js';
import * as dossier from './dossier.js';
import * as github from './github.js';
import { tousGh } from './ensemble.js';

const court = d => d.split('/').at(-1), PLACE = 200000;
/** `h` : { vu(), rafraichir(), vider(), libre(), oublier(chemins), ecrire() } de l'atelier. */
export function relecture(o, E, h) {
  const { btn, conv, D, dlg, draw, shut, toast } = o;

  // ---------- Passage par passage ----------
  let rl = null;   // { c, l : [{ g, p, avant, apres, m : passages, non : passages refusés, sur : déjà sur le disque }] }
  async function relire() {
    const c = conv(); if (!c?.gh || !h.libre()) return; dlg(`<h1 id="dt">${L`Relire`}</h1><p class="soft" id="rla">${L`Je rassemble les changements…`}</p>`, 'grandd'); const la = D.querySelector('#rla');
    try {
      await h.vider(); const l = [];
      for (const g of tousGh(c.gh)) {
        const attend = Object.entries(g.ch || {}), depot = g.local ? dossier : github, e = attend.length ? await depot.etat({ ...g, ch: {} }) : null;
        for (const [p, x] of attend) l.push({ g, p, avant: await depot.contenu({ ...g, ch: {} }, e, p) ?? null, apres: x.h });
        if (!attend.length && g.av) for (const [p, x] of Object.entries(g.av)) { const [y] = await dossier.pont('lire', g.local, [p]); l.push({ g, p, avant: x.h ?? null, apres: y.h ?? null, sur: 1, s: y.s || '' }); }
      }
      for (const x of l) { x.m = morceaux(x.avant ?? '', x.apres ?? ''); x.non = new Set(); }
      if (!la.isConnected) return; rl = { c, l: l.filter(x => x.m.length || (x.avant === null) !== (x.apres === null)) }; montrer();
    } catch (e) { console.error(e); if (la.isConnected) la.textContent = e.dit || L`Les changements n’ont pas pu être lus.`; }
  }
  const ligne = (k, t) => `<span${k === '+' ? ' class="p"' : k === '-' ? ' class="m"' : ''}>${esc(k + ' ' + t)}</span>`;
  function montrer() {
    const y = D.querySelector('.rlz')?.scrollTop || 0, plusieurs = tousGh(rl.c.gh).length > 1, tot = rl.l.reduce((n, x) => n + Math.max(1, x.m.length), 0), non = rl.l.reduce((n, x) => n + (x.tout ? Math.max(1, x.m.length) : x.non.size), 0);
    const bout = (a, on) => `<div class="seg0"><button data-a="rlk:${a}:1" class="rgo" aria-pressed="${on}">${L`Garder`}</button><button data-a="rlk:${a}:0" class="rgn" aria-pressed="${!on}">${L`Refuser`}</button></div>`;
    dlg(`<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${L`Relire passage par passage`}</h1></div><div class="rlz">${rl.l.map((x, i) => {
      const a = (x.avant ?? '').split('\n'), entier = x.avant === null || x.apres === null, refuse = x.tout || x.m.length > 0 && x.non.size === x.m.length;
      return `<section class="rlf"><header><b>${esc((plusieurs ? court(x.g.d) + ' / ' : '') + x.p)}</b>${x.avant === null ? `<small>${L`Nouveau`}</small>` : x.apres === null ? `<small>${L`Retiré`}</small>` : ''}${bout(i, !refuse)}</header>${entier ? `<div class="dif"><pre>${(x.avant === null ? x.apres : x.avant).split('\n').slice(0, 200).map(t => ligne(x.avant === null ? '+' : '-', t)).join('')}</pre></div>` : x.m.map((m, k) => `<div class="rlm${x.non.has(k) ? ' non' : ''}"><div class="dif"><pre>${a.slice(Math.max(0, m.a - 2), m.a).map(t => ligne(' ', t)).join('')}${m.moins.map(t => ligne('-', t)).join('')}${m.plus.map(t => ligne('+', t)).join('')}${a.slice(m.a + m.n, m.a + m.n + 2).map(t => ligne(' ', t)).join('')}</pre></div>${x.m.length > 1 ? `<footer><span class="soft">${L`Ligne ${m.a + 1}`}</span>${bout(i + '.' + k, !x.non.has(k))}</footer>` : ''}</div>`).join('')}</section>`; }).join('') || `<p class="soft">${L`Il n’y a rien à changer.`}</p>`}</div>${rl.l.length ? `<div class="rlfin">${btn('rlok', non ? L`Appliquer` : L`Tout garder`)}${non ? `<span role="status">${tot - non ? `<b class="bv">${tot - non > 1 ? L`${tot - non} gardés` : L`1 gardé`}</b>` : ''}<b class="br">${non > 1 ? L`${non} refusés` : L`1 refusé`}</b></span>` : ''}</div>` : ''}`, 'grandd');
    const z = D.querySelector('.rlz'); if (z) z.scrollTop = y;
  }
  /** Les fichiers comme la personne les veut. Ce qui attend reste en attente, ce qui était déjà écrit est réécrit. */
  async function appliquer() {
    const { c, l } = rl; if (conv() !== c || !h.libre()) return; const locaux = new Set();
    try {
      for (const x of l) {
        const refus = x.tout || x.m.length > 0 && x.non.size === x.m.length, t = x.avant === null || x.apres === null ? refus ? x.avant : x.apres : assembler(x.avant, x.m, x.m.map((_, k) => k).filter(k => !x.non.has(k)));
        if (!x.sur) { if (refus) delete x.g.ch[x.p]; else x.g.ch[x.p] = { ...x.g.ch[x.p], h: t }; if (x.g.local) locaux.add(x.g); continue; }
        if (t === x.apres) continue;
        await dossier.ecrire(x.g, { [x.p]: { h: t, s: x.s } }, true); if (refus) { delete x.g.av[x.p]; if (!Object.keys(x.g.av).length) x.g.av = null; }
      }
      const non = l.filter(x => x.tout || x.non.size).length; shut(); h.oublier(l.map(x => x.p));
      if ([...locaux].some(g => Object.keys(g.ch).length)) await h.ecrire(); else { await h.rafraichir(); draw(1); toast(non ? L`Votre choix est appliqué` : L`Tout est gardé`, 'ok'); }
    } catch (e) { console.error(e); toast(e.dit || L`L’ordinateur n’a pas pu le faire. Réessayez ; le journal en dit plus dans Paramètres, Diagnostics.`, 'alerte'); }
  }

  // ---------- Points de retour ----------
  const sansPoint = new Set();
  /** Avant une demande : l'état des fichiers, gardé avec le message. */
  async function garder(c, d) {
    if (E.S.at?.sanspoints || !c.gh || d.pt) return; const l = {}, ch = {}, non = []; let n = 0;
    for (const g of tousGh(c.gh).filter(g => !g.local)) { ch[g.d] = structuredClone(g.ch || {}); n += JSON.stringify(ch[g.d]).length; }
    await Promise.all(tousGh(c.gh).filter(g => g.local && dossier.PONT && !sansPoint.has(g.local)).map(async g => { try { const x = await dossier.pont('point', g.local); if (x) return l[g.local] = x;
      // Pas pris : la raison se lit sous le message. Un dossier trop gros le dit une fois, puis n'est plus essayé ; un refus de Git se réessaie au message suivant.
      const r = await dossier.pont('pointdit', g.local).catch(() => null); if (!r || r.c === 'gros' || r.c === 'sansgit') sansPoint.add(g.local); if (r) non.push({ d: String(g.d || '').split(/[\\/]/).at(-1), c: r.c, ...r.n ? { n: r.n } : {}, ...r.c === 'git' && r.dit ? { dit: String(r.dit).slice(0, 200) } : {} }); } catch (e) { console.error(e.message); sansPoint.add(g.local); } }));
    if (non.length && !d.pt) d.ptn = non;
    if (d.pt) return;   // « Refaire » pendant que le premier se prend : c'est lui, l'état d'avant, qui reste
    if (Object.keys(l).length || Object.keys(ch).length && n < PLACE) d.pt = { ...Object.keys(l).length ? { l } : {}, ...Object.keys(ch).length && n < PLACE ? { ch } : {} };
  }
  async function point(i) {
    const c = conv(), g = c?.ms[i]; if (!g?.pt || !h.libre()) return; await h.vider(); let l = []; const sous = []; let ignores = false;
    try { for (const [id, n] of Object.entries(g.pt.l || {})) { l.push(...(await dossier.pont('pointvoir', id, n)).map(x => ({ ...x, id }))); const m = await dossier.pont('pointlimites', id, n).catch(() => null); if (m) { sous.push(...m.sous, ...m.n > m.sous.length ? ['…'] : []); ignores ||= m.ignores; } } } catch (e) { console.error(e); return toast(e.message === 'point' ? L`Ce point de retour n’est plus gardé.` : e.dit, 'alerte'); }
    const ap = tousGh(c.gh).filter(x => !x.local && g.pt.ch?.[x.d]).flatMap(x => [...new Set([...Object.keys(x.ch), ...Object.keys(g.pt.ch[x.d])])].filter(p => x.ch[p]?.h !== g.pt.ch[x.d][p]?.h).map(p => ({ e: 'M', p }))); l.push(...ap);
    const mot = { A: L`Revient`, D: L`Retiré`, M: L`Comme avant` };
    dlg(`<h1 id="dt">${L`Revenir avant ce message ?`}</h1><p>${l.length ? L`Ces fichiers redeviennent comme ils étaient, même ceux que vous avez changés vous-même depuis. Vous pourrez annuler.` : L`Les fichiers n’ont pas changé depuis ce message.`}</p>${sous.length ? `<p class="soft">${L`Ce point de retour ne garde pas le contenu des dépôts placés dans le dépôt : ${esc(sous.join(', '))}.`}</p>` : ''}${ignores ? `<p class="soft">${L`Les fichiers ignorés par .gitignore ne sont pas gardés : ils ne reviennent pas.`}</p>` : ''}${l.length ? `<div class="grp">${l.slice(0, 60).map(x => `<div class="rang"><span>${esc(x.p)}<small>${mot[x.e] || mot.M}</small></span></div>`).join('')}</div>${l.length > 60 ? `<p class="soft">${L`Et ${l.length - 60} autres.`}</p>` : ''}${btn('pointok:' + i, L`Remettre les fichiers`)}` : ''}${btn(`pointok:${i}:1`, l.length ? L`Remettre les fichiers et reprendre la discussion d’ici` : L`Reprendre la discussion d’ici`, 'alt')}${o.fermerBtn()}`, 'feuille');
  }
  async function revenir(i, fil) {
    const c = conv(), g = c?.ms[i]; if (!g?.pt || !h.libre()) return; shut(); await h.vider();
    const av = { ms: c.ms, cli: c.cli, res: c.res, ctx: c.ctx, ch: tousGh(c.gh).map(x => [x, x.ch, x.av]), l: {} };
    try {
      for (const [id, n] of Object.entries(g.pt.l || {})) av.l[id] = (await dossier.pont('pointva', id, n)).avant;
      for (const x of tousGh(c.gh)) { if (x.local ? g.pt.l?.[x.local] : g.pt.ch?.[x.d]) { x.ch = x.local ? {} : structuredClone(g.pt.ch[x.d]); x.av = null; } }
      if (fil) { c.ms = c.ms.slice(0, i); delete c.cli; delete c.ctx; if ((c.res?.n || 0) > i) delete c.res; if (!E.brouillon.trim()) E.brouillon = g.t; }
      h.oublier(); await h.rafraichir(); draw(1);
      toast(L`Vos fichiers sont revenus comme avant`, async () => { try { for (const [id, n] of Object.entries(av.l)) await dossier.pont('pointva', id, n); for (const [x, ch, a] of av.ch) { x.ch = ch; x.av = a; } if (fil) { if (E.brouillon === g.t) E.brouillon = ''; Object.assign(c, { ms: av.ms, ...av.cli ? { cli: av.cli } : {}, ...av.res ? { res: av.res } : {}, ...av.ctx ? { ctx: av.ctx } : {} }); } h.oublier(); await h.rafraichir(); draw(1); } catch (e) { console.error(e); toast(e.dit || L`L’ordinateur n’a pas pu le faire. Réessayez ; le journal en dit plus dans Paramètres, Diagnostics.`, 'alerte'); } });
    } catch (e) { console.error(e); toast(e.message === 'point' ? L`Ce point de retour n’est plus gardé.` : e.dit || L`L’ordinateur n’a pas pu le faire. Réessayez ; le journal en dit plus dans Paramètres, Diagnostics.`, 'alerte'); }
  }
  /** Un point qui n'a pas été pris : la cause, en une ligne sous le message. */
  const pasPris = x => { const nom = esc(x.d || '?'); return `<p class="ptn">${x.c === 'gros' ? L`Aucun point de retour dans ${nom} : ce dossier a plus de ${+x.n} fichiers.` : x.c === 'sansgit' ? L`Aucun point de retour : Git est introuvable sur cet ordinateur.` : x.c === 'verrou' ? L`Pas de point de retour pour ce message : un autre se prenait encore dans ${nom}. Le prochain message réessaiera.` : x.c === 'lent' ? L`Pas de point de retour pour ce message : Git a été trop long dans ${nom}.` : L`Pas de point de retour pour ce message : Git a refusé dans ${nom}.`}${x.dit ? `<small>${esc(x.dit)}</small>` : ''}</p>`; };
  return {
    garder,
    /** Le bouton posé sous un message de la personne, ou la raison pour laquelle il n'y est pas. */
    bouton: (g, i) => (g.pt ? `<button class="ptr" data-a="point:${i}" title="${L`Remettre les fichiers comme avant ce message`}">${ic('relire')}${L`Revenir ici`}</button>` : '') + (Array.isArray(g.ptn) ? g.ptn.map(pasPris).join('') : ''),
    actions: {
      relire, rlok: appliquer, point: i => point(+i), pointok: (i, fil) => revenir(+i, fil),
      rlk(q, on) { const [i, k] = q.split('.'), x = rl?.l[i]; if (!x) return; if (k === undefined) { x.tout = on === '0' && !x.m.length || on === '0' && (x.avant === null || x.apres === null); x.non = new Set(on === '0' ? x.m.map((_, n) => n) : []); } else { x.tout = false; on === '1' ? x.non.delete(+k) : x.non.add(+k); } montrer(); },
    },
  };
}
