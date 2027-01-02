// Sous une réponse de Working Bob : copier, épingler, écouter, poser une question à part, partir sur une autre branche, répondre, et quand elle est arrivée.
import { HM, L, REGION } from './langue.js';
import { ic } from './images.js';
import { esc, nu } from './texte.js';
import { tousGh } from './ensemble.js';

/** Moins d'un jour : « il y a 4 minutes », « il y a 6 h ». Au-delà : la date et l'heure. */
export function ilYa(t, ici = Date.now(), langue = REGION) {
  const m = Math.floor(Math.max(0, ici - t) / 6e4), dit = (n, u, style) => new Intl.RelativeTimeFormat(langue, { style }).format(-n, u);
  const x = m < 1 ? L`à l’instant` : m < 60 ? dit(m, 'minute', 'long') : m < 1440 ? dit(Math.floor(m / 60), 'hour', 'short') : new Date(t).toLocaleString(langue, { day: 'numeric', month: 'short', ...new Date(t).getFullYear() === new Date(ici).getFullYear() ? {} : { year: 'numeric' }, ...HM() });
  return x[0].toUpperCase() + x.slice(1);
}
/** Une copie de la discussion `c` jusqu'au message `i` compris. Ce qui attend un accord sur l'ordinateur reste à l'original : deux discussions ne l'écrivent pas. */
export function copieDe(c, i, id, plus = {}) {
  const fin = i === c.ms.length - 1, ms = structuredClone(c.ms.slice(0, i + 1)); for (const g of ms) delete g.ep;
  const depot = g => ({ d: g.d, b: g.b || '', ch: fin && !g.local ? structuredClone(g.ch || {}) : {}, ...g.local ? { local: g.local } : {}, ...g.copie ? { copie: g.copie } : {}, ...g.src ? { src: g.src } : {} });
  const v = ms.findLast(g => g.v !== undefined)?.v, [un, ...autres] = tousGh(c.gh).map(depot);
  return { id, who: c.who, a: c.a, t: c.t, ms, ts: Date.now(), br: { de: c.id, t: c.t, n: i + 1 }, ...c.mo ? { mo: c.mo } : {}, ...c.cl ? { cl: c.cl } : {}, ...c.rg ? { rg: c.rg } : {}, ...c.inc ? { inc: 1 } : {}, ...un ? { gh: { ...un, ...autres.length ? { plus: autres } : {} } } : {},
    ...c.vs && v !== undefined ? { vs: structuredClone(c.vs.slice(0, Math.max(...ms.map(g => g.v ?? 0)) + 1)), vc: v } : {}, ...c.res && c.res.n <= i + 1 ? { res: { ...c.res } } : {}, ...plus };
}
/** Le message auquel la personne répond, tel que l'IA le reçoit : un fait, puis sa demande. */
export const avecCitation = g => g.rp ? `[The person replies to this part of an earlier answer:]\n${g.rp.t.split('\n').map(l => '> ' + l).join('\n')}\n\n${g.t}` : g.t;

/** « Titre », puis « Titre (2) », « Titre (3) » : dans le menu, une branche se distingue de l'originale. */
export const numerote = (t, pris) => { const nu = String(t || '').replace(/ \(\d+\)$/, ''); let n = 2; while (pris.includes(`${nu} (${n})`)) n++; return `${nu} (${n})`; };

/** `h` : { possible(), aCote(c) } des discussions côte à côte. */
export function sousReponse(o, E, h) {
  const { conv, dlg, draw, shut, toast } = o; let cite = null, choisi = '';
  const b = (a, i, t, plus = '') => `<button class="ge" data-a="${a}" title="${t}" aria-label="${t}"${plus}>${ic(i)}</button>`;
  const date = (c, g, i) => { const t = g.ts || (i === c.ms.length - 1 ? c.ts : 0); return t ? `<time data-ts="${t}" datetime="${new Date(t).toISOString()}" title="${esc(new Date(t).toLocaleString(REGION, { dateStyle: 'full', timeStyle: 'short' }))}">${ilYa(t)}</time>` : ''; };
  const gestes = (c, g, i) => `<span class="gs">` + b(`copy:${i}`, 'copy', L`Copier le message`) + b(`epm:${i}`, 'punaise', g.ep ? L`Ne plus épingler le message` : L`Épingler le message`, ` aria-pressed="${!!g.ep}"`) + b(`hear:${i}`, 'vol', L`Lire à haute voix`)
    + b(`msgpart:${i}`, 'apart', L`Poser une question à part, avec le contexte de la discussion`) + b(`msgbranche:${i}`, 'fourche', L`Créer une branche depuis cette réponse`) + b(`msgrep:${i}`, 'repondre', L`Répondre à ce message`) + b(`skrep:${i}`, 'book', L`Skills : celle qui a servi, ou en faire une`) + date(c, g, i) + '</span>';
  const bout = t => esc(nu(t).replace(/\s+/g, ' ').trim().slice(0, 160));
  const ligne = i => document.querySelector(`#log [data-a="epm:${i}"]`)?.closest('.tools');
  /** La réponse au-dessus de ses boutons. */
  const texteDe = t => { let e = t; while (e && !e.classList.contains('ai')) e = e.previousElementSibling; return e; };
  // Les boutons se montrent quand la souris est sur la réponse, quel que soit ce qu'elle contient (sources, fichiers, images).
  document.addEventListener('pointerover', e => {
    const log = e.target.closest?.('#log, .tuile .sc'); let t = null;
    if (log) { t = e.target; while (t && t.parentElement !== log) t = t.parentElement; while (t && !t.classList.contains('wrap') && !t.classList.contains('gestes')) t = t.nextElementSibling; if (t && !t.classList.contains('gestes')) t = null; }
    for (const x of document.querySelectorAll('.gestes.ici')) if (x !== t) x.classList.remove('ici'); t?.classList.add('ici');
  });
  // Un passage sélectionné : c'est à lui qu'on répond. Le clic efface la sélection, on la lit donc avant.
  document.addEventListener('pointerdown', e => { const x = e.target.closest?.('[data-a^="msgrep:"]'); if (!x) return; const s = getSelection(), z = texteDe(x.closest('.tools')); choisi = z && s.rangeCount && z.contains(s.anchorNode) && z.contains(s.focusNode) ? String(s).trim() : ''; }, true);
  setInterval(() => { for (const e of document.querySelectorAll('time[data-ts]')) { const t = ilYa(+e.dataset.ts); if (e.textContent !== t) e.textContent = t; } }, 20000);
  const copier = (i, plus) => { const c = conv(), n = copieDe(c, +i, o.nid(), plus); n.t = numerote(c.t, E.S.chats.map(x => x.t)); E.S.chats.push(n); return n; };
  return {
    gestes,
    /** Au-dessus de la saisie : le message auquel on répond. */
    puce: () => cite && cite.c === E.S.conv && E.S.v === 'chat' ? `<div class="pj"><div class="piece citep">${ic('repondre')}<b>${bout(cite.t)}</b><button data-a="sanscite" aria-label="${L`Ne plus répondre à ce message`}">${ic('x')}</button></div></div>` : '',
    /** Le message part : il emporte ce à quoi il répond. */
    remettre(c, x) { cite = { c: c.id, ...x }; },
    prendre(c) { if (cite?.c !== c.id) return null; const { i, t } = cite; cite = null; return { i, t }; },
    vue: g => g.rp ? `<p class="soft defil">${ic('repondre')}<button data-a="versmsg:${g.rp.i}">${bout(g.rp.t)}</button></p>` : '',
    /** D'où vient une branche, dit à l'endroit où elle commence. */
    origine: (c, i) => c.br?.n === i + 1 ? `<p class="soft brde">${ic(c.br.ap ? 'apart' : 'fourche')}<button data-a="versfil:${+c.br.de}">${c.br.ap ? L`Question à part de « ${esc(c.br.t || '?')} »` : L`Branche de « ${esc(c.br.t || '?')} »`}</button></p>` : '',
    bouton(c) { const n = c.ms.filter(g => g.ep).length; return n ? `<button class="sq0 epms" data-a="epms" aria-label="${L`Messages épinglés : ${n}`}" title="${L`Messages épinglés : ${n}`}">${ic('punaise')}<small>${n}</small></button>` : ''; },
    actions: {
      epm(i) { const g = conv()?.ms[i]; if (!g) return; if (g.ep) delete g.ep; else g.ep = 1; draw(1); if (document.querySelector('#dlg .epl')) o.X.epms(); else toast(g.ep ? L`Message épinglé : il se retrouve en haut de la discussion.` : L`Message désépinglé`); },
      epms() {
        const l = conv()?.ms.flatMap((g, i) => g.ep ? [[g, i]] : []) || []; if (!l.length) return shut();
        dlg(`<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${L`Messages épinglés`}</h1></div><div class="grp epl">${l.map(([g, i]) => `<div class="copie"><button class="rang" data-a="versmsg:${i}"><span>${bout(g.t)}${g.ts ? `<small>${ilYa(g.ts)}</small>` : ''}</span></button><button class="sq0" data-a="epm:${i}" aria-label="${L`Ne plus épingler le message`}" title="${L`Ne plus épingler le message`}">${ic('x')}</button></div>`).join('')}</div>`, 'feuille');
      },
      versmsg(i) { shut(); const z = texteDe(ligne(i)); if (!z) return toast(L`Ce message n’est plus là.`, 'alerte'); z.scrollIntoView({ block: 'start', behavior: E.S.calme ? 'auto' : 'smooth' }); z.classList.add('vise'); setTimeout(() => z.classList.remove('vise'), 1600); },
      versfil(id) { if (E.S.chats.some(c => c.id === +id)) o.X.open(+id); else toast(L`Cette discussion n’existe plus.`, 'alerte'); },
      msgrep(i) { const c = conv(), g = c?.ms[i]; if (!g) return; cite = { c: c.id, i: +i, t: (choisi || nu(g.t)).slice(0, 1500) }; choisi = ''; draw(1); document.querySelector('#say')?.focus(); },
      sanscite() { cite = null; draw(1); document.querySelector('#say')?.focus(); },
      msgbranche(i) { const n = copier(i); o.X.open(n.id); toast(n.gh?.local ? L`Nouvelle branche de la discussion. Les fichiers du dossier restent comme ils sont.` : L`Nouvelle branche de la discussion.`); document.querySelector('#say')?.focus(); },
      /** Une question à côté : l'IA connaît toute la discussion, mais celle-ci ne change pas, et aucun fichier non plus. */
      msgpart(i) { const n = copier(i, tousGh(conv().gh).length ? { plan: 'q' } : {}); n.br.ap = 1; if (h.possible()) h.aCote(n); else o.X.open(n.id); toast(L`Posez votre question ici : la discussion d’origine ne changera pas.`); document.querySelector('#say')?.focus(); },
    },
  };
}
