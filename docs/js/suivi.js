// Pull requests et tickets de Working Bob : tout ce qui est ouvert dans les projets GitHub de la personne, sur une page.
// Le navigateur parle directement à GitHub (github.js). Rien n'est gardé, sauf le tri, les filtres et les vues : S.suivi = { prs: { tri, etat, genre, projet, vues: [{ n, q, tri, etat, genre, projet }] }, tickets: {…} }.
import { L } from './langue.js';
import { ic } from './images.js';
import { esc } from './texte.js';
import * as cx from './connexions.js';
import * as gh from './github.js';
import { panne } from './actions-github.js';
import { demandes, lue, trier } from './tri.js';

const TRIS = k => [['', L`Dernière activité`], ['neuf', L`Les plus récentes d’abord`], ['vieux', L`Les plus anciennes d’abord`], k === 'prs' ? ['gros', L`Les plus gros changements`] : ['mots', L`Les plus commentés`]];
const GENRES = k => k === 'prs' ? [['', L`Toutes`], ['conflit', L`En conflit`], ['brouillon', L`Brouillons`], ['prete', L`Prêtes à relire`]] : [['', L`Tous`], ['moi', L`Confiés à moi`], ['muet', L`Sans réponse`]];
export function pageGithub(o, E) {
  const { $, btn, D, dlg, draw, fermerBtn, save, shut, toast } = o;
  const lus = {}, visages = new Map(), details = new Map(); let q = '', moi = '', projets = null, tour = 0;
  const regl = k => ((E.S.suivi ||= {})[k] ||= {}), ici = () => ['prs', 'tickets'].includes(E.S.v) ? E.S.v : '';
  const cle = k => k + (regl(k).etat || '');
  const oublier = () => { for (const k of Object.keys(lus)) delete lus[k]; projets = null; moi = ''; };
  const ilya = t => { const m = Math.max(0, (Date.now() - t) / 6e4); return m < 1 ? L`à l’instant` : m < 60 ? L`il y a ${Math.floor(m)} min` : m < 1440 ? L`il y a ${Math.floor(m / 60)} h` : L`il y a ${Math.floor(m / 1440)} j`; };

  async function parmi(l, n, f) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < l.length) await f(l[i++]); })); }
  /** Les photos des auteurs passent par la page : GitHub ne reçoit pas de cookie, et la politique de la page reste stricte. */
  async function visage(x) {
    if (!x.img || visages.has(x.qui)) return; visages.set(x.qui, '');
    try { const r = await fetch(x.img + (x.img.includes('?') ? '&' : '?') + 's=48', { credentials: 'omit' }), b = await r.blob(); if (r.ok && /^image\//.test(b.type)) visages.set(x.qui, URL.createObjectURL(b)); } catch { /* l'initiale reste */ }
  }
  async function charger(force) {
    const k = ici(); if (!k || !cx.relie('github')) return;
    const c = cle(k), d = lus[c]; if (d && !force && (d.attend || Date.now() - d.le < 60000)) return;
    const n = ++tour, a = lus[c] = { l: d?.l || null, le: Date.now(), attend: true }; montrer();
    try {
      if (!moi) [moi, projets] = await Promise.all([gh.moi(), gh.projets()]);
      const miens = new Set(projets.map(p => p.d.toLowerCase())), l = [];
      a.total = 0; await parmi(demandes(projets, `is:${k === 'prs' ? 'pr' : 'issue'} is:${regl(k).etat === 'ferme' ? 'closed' : 'open'} archived:false`), 3, async x => { const r = await gh.chercher(x); a.total += r.total_count; l.push(...r.items.map(lue)); });
      a.l = l.filter(x => miens.size >= 300 || miens.has(x.d.toLowerCase())); a.attend = false; a.manque = a.total > l.length; if (n === tour) montrer();
      // Les lignes ajoutées et les conflits se demandent un par un.
      const suite = [parmi([...new Map(a.l.map(x => [x.qui, x])).values()], 6, visage)];
      if (k === 'prs' && regl(k).etat !== 'ferme') suite.push(parmi(a.l.slice(0, 80), 6, async x => { const i = x.url + x.maj; try { if (!details.has(i)) { const y = await gh.demande(x.d, x.n); details.set(i, { plus: y.additions, moins: y.deletions, conflit: y.mergeable === null ? undefined : !y.mergeable, vers: y.base.ref }); } Object.assign(x, details.get(i)); if (x.conflit === undefined) details.delete(i); } catch (e) { console.error(e); } }));
      await Promise.all(suite);
      // GitHub calcule un conflit à la première demande : on repasse une fois.
      if (!force && k === 'prs' && a.l.some(x => x.plus !== undefined && x.conflit === undefined) && !a.repasse) { a.repasse = true; setTimeout(async () => { await parmi(a.l.filter(x => x.plus !== undefined && x.conflit === undefined), 6, async x => { try { const y = await gh.demande(x.d, x.n); if (y.mergeable !== null) x.conflit = !y.mergeable; } catch (e) { console.error(e); } }); if (ici() === k) montrer(); }, 4000); }
    } catch (e) { console.error(e); if (e.message === 'reconnecter') { cx.delier('github'); oublier(); if (ici()) draw(1); return; } a.err = panne(e); a.attend = false; a.le = 0; }
    if (ici() && cle(ici()) === c) montrer();
  }
  const montrer = () => { const z = $('#suil'); if (z) z.innerHTML = liste(ici()); const b = $('[data-a="suimaj"]'); if (b) b.classList.toggle('tourne', !!lus[cle(ici())]?.attend); };

  const tete = x => visages.get(x.qui) ? `<img src="${visages.get(x.qui)}" alt="">` : `<i aria-hidden="true">${esc((x.qui[0] || '?').toUpperCase())}</i>`;
  const ligne = (x, k) => `<a class="sui" href="${esc(x.url)}" target="_blank" rel="noopener"><span class="sue${x.conflit ? ' ko' : x.brouillon ? ' gris' : x.fusion ? ' uni' : x.ferme ? ' fini' : ''}">${ic(k === 'prs' ? 'demande' : 'ticket')}</span><span class="sut"><b>${esc(x.t)}</b> <small>#${x.n}</small><span>${tete(x)}${esc(x.qui)}<em>${esc(x.d)}</em>${x.labels.slice(0, 4).map(y => `<u>${esc(y)}</u>`).join('')}</span></span>
    <span class="suf"><span>${k === 'prs' ? (x.plus === undefined ? '' : `<ins>+${x.plus.toLocaleString()}</ins> <del>−${x.moins.toLocaleString()}</del>`) : x.mots ? `${ic('chat')}${x.mots}` : ''}</span><span>${x.conflit ? `<strong>${L`En conflit avec ${esc(x.vers)}`}</strong> ` : x.brouillon ? L`Brouillon` + ' · ' : x.fusion ? L`Fusionnée` + ' · ' : ''}${ilya(x.maj)}</span></span></a>`;
  const groupe = (i, t, l, k) => l.length ? `<h2 class="sug">${ic(i)}${t}<span>${l.length}</span></h2>${l.map(x => ligne(x, k)).join('')}` : '';
  function liste(k) {
    const d = lus[cle(k)], r = regl(k); if (d?.err) return `<p>${d.err}</p>${btn('suimaj', L`Réessayer`, 'alt')}`;
    if (!d?.l) return `<p class="soft" role="status">${k === 'prs' ? L`Je cherche vos pull requests…` : L`Je cherche vos tickets…`}</p>`;
    const l = trier(d.l, { ...r, q }, moi), fin = d.manque ? `<p class="soft">${L`GitHub ne donne que les 100 plus récents de chaque compte.`}</p>` : '', droit = k === 'tickets' && /^github_pat_/.test(cx.cleDe('github') || '') ? `<p class="soft">${L`Il manque des tickets ? Votre clé GitHub doit avoir le droit « Issues ».`}</p>` : '';
    if (!l.length) return `<p class="soft">${d.l.length ? L`Aucun résultat.` : k === 'prs' ? L`Aucune pull request dans vos projets.` : L`Aucun ticket dans vos projets.`}</p>` + droit;
    return (k === 'prs' ? groupe('pen', L`Créées par moi`, l.filter(x => x.qui === moi), k) + groupe('moi', L`Autres`, l.filter(x => x.qui !== moi), k) : `<h2 class="sug">${ic('ticket')}GitHub<span>${new Set(l.map(x => x.d)).size > 1 ? L`${new Set(l.map(x => x.d)).size} projets` : esc(l[0].d)}</span></h2>` + l.map(x => ligne(x, k)).join('')) + fin + droit;
  }
  /** La page. `ouvreur` : le bouton qui rouvre le menu quand il est masqué. */
  function page(k, ouvreur) {
    const n = k === 'prs' ? L`Pull requests` : L`Tickets`, r = regl(k);
    if (!cx.relie('github')) return `<main tabindex="-1">${ouvreur ? `<div class="top">${ouvreur}</div>` : ''}<div class="sc suiv"><h1>${n}</h1><p>${k === 'prs' ? L`Toutes les pull requests de vos projets GitHub, au même endroit : celles à relire, celles en conflit, les vôtres.` : L`Tous les tickets de vos projets GitHub, au même endroit.`}</p>${btn('github', L`Se connecter à GitHub`)}</div></main>`;
    setTimeout(charger);
    const b = (a, i, t, on) => `<button class="sq alt nomme" data-a="${a}" aria-haspopup="dialog" aria-pressed="${!!on}">${ic(i)}<span>${t}</span></button>`;
    return `<main tabindex="-1">${ouvreur ? `<div class="top">${ouvreur}</div>` : ''}<div class="sc suiv"><h1 class="sr">${n}</h1><div class="sub"><label class="suq">${ic('loupe')}<input id="suq" type="search" value="${esc(q)}" placeholder="${k === 'prs' ? L`Rechercher des pull requests, ou label:bug` : L`Rechercher des tickets, ou label:bug`}" aria-label="${L`Rechercher`}" autocomplete="off" spellcheck="false"></label>${b('suitri', 'swap', L`Trier`, r.tri)}${b('suifiltre', 'filtre', L`Filtres`, r.genre || r.etat)}${b('suivues', 'signet', L`Vues`)}${b('suiprojet', 'projet', r.projet ? esc(r.projet.split('/').at(-1)) : L`Tous`, r.projet)}<button class="sq alt" data-a="suimaj" aria-label="${L`Actualiser`}" title="${L`Actualiser`}">${ic('relire')}</button></div><div id="suil">${liste(k)}</div></div></main>`;
  }
  /** Une petite liste sous son bouton, comme celle du bouton « + ». */
  const menu = (a, t, h) => {
    const b = $(`#app [data-a="${a}"]`); dlg(`<h1 id="dt" class="sr">${t}</h1>${h}`, 'menu suim'); const e = $('#dt'); e.tabIndex = -1; e.focus();
    const c = b?.getBoundingClientRect(); if (!c) return; D.style.left = Math.max(8, Math.min(c.left, innerWidth - D.offsetWidth - 8)) + 'px'; D.style.top = Math.min(c.bottom + 8, Math.max(8, innerHeight - D.offsetHeight - 8)) + 'px';
  };
  const choix = (k, v, t, on) => `<button data-a="suimet:${k}:${encodeURIComponent(v)}" aria-pressed="${on}"><span>${t}</span>${on ? ic('ok') : ''}</button>`;
  document.addEventListener('input', e => { if (e.target.id === 'suq') { q = e.target.value; montrer(); } });

  return { page, oublier, actions: {
    suimaj() { oublier(); charger(true); },
    suitri() { const k = ici(), r = regl(k); menu('suitri', L`Trier`, TRIS(k).map(([v, t]) => choix('tri', v, t, (r.tri || '') === v)).join('')); },
    suifiltre() { const k = ici(), r = regl(k); menu('suifiltre', L`Filtres`, [['', k === 'prs' ? L`Ouvertes` : L`Ouverts`], ['ferme', k === 'prs' ? L`Fermées` : L`Fermés`]].map(([v, t]) => choix('etat', v, t, (r.etat || '') === v)).join('') + '<hr>' + GENRES(k).map(([v, t]) => choix('genre', v, t, (r.genre || '') === v)).join('')); },
    suiprojet() { const k = ici(), r = regl(k), l = [...new Set((lus[cle(k)]?.l || []).map(x => x.d))].sort(); menu('suiprojet', L`Projets`, [['', L`Tous les projets`], ...l.map(d => [d, esc(d)])].map(([v, t]) => choix('projet', v, t, (r.projet || '') === v)).join('')); },
    suimet(k, v) { const r = regl(ici()); v = decodeURIComponent(v); if (v) r[k] = v; else delete r[k]; shut(); draw(1); },
    suivues() {
      const r = regl(ici()), l = r.vues || [];
      menu('suivues', L`Vues`, `<button data-a="suivue:-1"><span>${L`Tout voir`}</span></button>` + l.map((v, i) => `<div class="suv"><button data-a="suivue:${i}"><span>${esc(v.n)}</span></button><button class="sq0" data-a="suivueoter:${i}" aria-label="${L`Supprimer la vue ${esc(v.n)}`}">${ic('x')}</button></div>`).join('') + `<hr><button data-a="suivueneuve">${ic('plus')}<span>${L`Enregistrer cette vue`}</span></button>`);
    },
    suivue(i) { const r = regl(ici()), v = r.vues?.[i] || {}; for (const c of ['tri', 'etat', 'genre', 'projet']) if (v[c]) r[c] = v[c]; else delete r[c]; q = v.q || ''; shut(); draw(1); },
    suivueneuve() { dlg(`<h1 id="dt">${L`Enregistrer cette vue`}</h1><label><b>${L`Nom`}</b><input type="text" id="suvn" maxlength="40" value="${esc(q)}"></label><p class="soft">${L`La recherche, le tri et les filtres d’aujourd’hui reviennent d’un clic.`}</p>${btn('suivueok', L`Enregistrer`)}${fermerBtn()}`); $('#suvn').focus(); },
    suivueok() { const n = $('#suvn').value.trim(); if (!n) return $('#suvn').focus(); const r = regl(ici()), { tri, etat, genre, projet } = r; r.vues = [...(r.vues || []).filter(v => v.n !== n), JSON.parse(JSON.stringify({ n, q: q || undefined, tri, etat, genre, projet }))].slice(-20); shut(); save(); toast(L`Vue enregistrée : ${n}`); },
    suivueoter(i) { regl(ici()).vues.splice(i, 1); save(); this.suivues(); },
  } };
}
