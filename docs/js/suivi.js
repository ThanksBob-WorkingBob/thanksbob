// Pull requests et tickets de Working Bob : tout ce qui est ouvert dans les projets GitHub de la personne, sur une page.
// Le navigateur parle directement à GitHub (github.js). Rien n'est gardé, sauf le tri, les filtres et les vues : S.suivi = { prs: { tri, etat, genre, projet, vues: [{ n, q, tri, etat, genre, projet }] }, tickets: {…} }.
import { sansCredit } from './regles-wb.js';
import { L } from './langue.js';
import { ic } from './images.js';
import { esc } from './texte.js';
import * as cx from './connexions.js';
import * as gh from './github.js';
import { PONT } from './dossier.js';
import { panne } from './actions-github.js';
import * as fg from './forges.js';
import { demandes, lue, trier } from './tri.js';

const TRIS = k => [['', L`Dernière activité`], ['neuf', L`Les plus récentes d’abord`], ['vieux', L`Les plus anciennes d’abord`], k === 'prs' ? ['gros', L`Les plus gros changements`] : ['mots', L`Les plus commentés`]];
const GENRES = k => k === 'prs' ? [['', L`Toutes`], ['conflit', L`En conflit`], ['brouillon', L`Brouillons`], ['prete', L`Prêtes à relire`]] : [['', L`Tous`], ['moi', L`Confiés à moi`], ['muet', L`Sans réponse`]];
export function pageGithub(o, E) {
  const { $, btn, D, dlg, draw, fermerBtn, save, shut, toast } = o;
  const lus = {}, visages = new Map(), details = new Map(); let q = '', moi = '', projets = null, tour = 0, moiF = {}; const pannes = {};
  const regl = k => ((E.S.suivi ||= {})[k] ||= {}), ici = () => ['prs', 'tickets'].includes(E.S.v) ? E.S.v : '';
  const cle = k => k + (regl(k).etat || ''), conf = k => E.S.at?.forges?.[k] || {}, sources = k => [...cx.relie('github') ? ['github'] : [], ...fg.reliees(k)], nomS = s => s === 'github' ? 'GitHub' : fg.FORGES()[s].n, amoi = x => x.qui === (x.s ? moiF[x.s] : moi);
  const oublier = () => { for (const k of Object.keys(lus)) delete lus[k]; projets = null; moi = ''; moiF = {}; };
  const ilya = t => { const m = Math.max(0, (Date.now() - t) / 6e4); return m < 1 ? L`à l’instant` : m < 60 ? L`il y a ${Math.floor(m)} min` : m < 1440 ? L`il y a ${Math.floor(m / 60)} h` : L`il y a ${Math.floor(m / 1440)} j`; };

  async function parmi(l, n, f) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < l.length) await f(l[i++]); })); }
  /** Les photos des auteurs passent par la page : GitHub ne reçoit pas de cookie, et la politique de la page reste stricte. */
  async function visage(x) {
    if (!x.img || visages.has(x.qui)) return; visages.set(x.qui, '');
    try { const r = await fetch(x.img + (x.img.includes('?') ? '&' : '?') + 's=48', { credentials: 'omit' }), b = await r.blob(); if (r.ok && /^image\//.test(b.type)) visages.set(x.qui, URL.createObjectURL(b)); } catch { /* l'initiale reste */ }
  }
  async function charger(force) {
    const k = ici(); if (!k || !sources(k).length) return;
    const c = cle(k), d = lus[c]; if (d && !force && (d.attend || Date.now() - d.le < 60000)) return;
    const n = ++tour, a = lus[c] = { l: d?.l || null, le: Date.now(), attend: true }; montrer();
    // GitLab, Bitbucket, Azure, Linear, Jira : chacun à son rythme. Une panne de l'un n'empêche pas les autres.
    const autres = Promise.all(fg.reliees(k).map(async s => { try { const f = fg.forge(s, conf(s)); moiF[s] ||= await f.moi(); const l = (await f[k](regl(k).etat === 'ferme')).map(x => ({ ...x, s })); delete pannes[s]; return l; } catch (e) { console.error(e); pannes[s] = fg.dite(e, nomS(s)); return []; } })).then(l => l.flat());
    if (!cx.relie('github')) { a.l = await autres; a.attend = false; if (ici() && cle(ici()) === c) montrer(); return; }
    try {
      if (!moi) [moi, projets] = await Promise.all([gh.moi(), gh.projets()]);
      const miens = new Set(projets.map(p => p.d.toLowerCase())), l = [];
      a.total = 0; await parmi(demandes(projets, `is:${k === 'prs' ? 'pr' : 'issue'} is:${regl(k).etat === 'ferme' ? 'closed' : 'open'} archived:false`), 3, async x => { const r = await gh.chercher(x); a.total += r.total_count; l.push(...r.items.map(lue)); });
      const siens = l.filter(x => miens.size >= 300 || miens.has(x.d.toLowerCase()));
      a.l = siens; if (fg.reliees(k).length) { if (n === tour) montrer(); a.l = [...siens, ...await autres]; } a.attend = false; a.manque = a.total > l.length; if (n === tour) montrer();
      // Les lignes ajoutées et les conflits se demandent un par un.
      const suite = [parmi([...new Map(siens.map(x => [x.qui, x])).values()], 6, visage)];
      if (k === 'prs' && regl(k).etat !== 'ferme') suite.push(parmi(siens.slice(0, 80), 6, async x => { const i = x.url + x.maj; try { if (!details.has(i)) { const y = await gh.demande(x.d, x.n); details.set(i, { plus: y.additions, moins: y.deletions, conflit: y.mergeable === null ? undefined : !y.mergeable, vers: y.base.ref }); } Object.assign(x, details.get(i)); if (x.conflit === undefined) details.delete(i); } catch (e) { console.error(e); } }));
      await Promise.all(suite);
      // GitHub calcule un conflit à la première demande : on repasse une fois.
      if (!force && k === 'prs' && siens.some(x => x.plus !== undefined && x.conflit === undefined) && !a.repasse) { a.repasse = true; setTimeout(async () => { await parmi(siens.filter(x => x.plus !== undefined && x.conflit === undefined), 6, async x => { try { const y = await gh.demande(x.d, x.n); if (y.mergeable !== null) x.conflit = !y.mergeable; } catch (e) { console.error(e); } }); if (ici() === k) montrer(); }, 4000); }
    } catch (e) { console.error(e); if (e.message === 'reconnecter') { cx.delier('github'); oublier(); if (ici()) draw(1); return; } a.l = await autres; if (a.l.length) pannes.github = panne(e); else a.err = panne(e); a.attend = false; a.le = 0; }
    if (ici() && cle(ici()) === c) montrer();
  }
  const montrer = () => { const z = $('#suil'); if (z) z.innerHTML = liste(ici()); const b = $('[data-a="suimaj"]'); if (b) b.classList.toggle('tourne', !!lus[cle(ici())]?.attend); };

  const tete = x => visages.get(x.qui) ? `<img src="${visages.get(x.qui)}" alt="">` : `<i aria-hidden="true">${esc((x.qui[0] || '?').toUpperCase())}</i>`;
  const fusible = (x, k) => k === 'prs' && !x.ferme && !x.fusion && !x.brouillon && !x.conflit;
  const ligne = (x, k) => `<div class="suir"><a class="sui" href="${esc(x.url)}" target="_blank" rel="noopener"><span class="sue${x.conflit ? ' ko' : x.brouillon ? ' gris' : x.fusion ? ' uni' : x.ferme ? ' fini' : ''}">${ic(k === 'prs' ? 'demande' : 'ticket')}</span><span class="sut"><b>${esc(x.t)}</b> <small>${x.id ? esc(x.id) : '#' + x.n}</small><span>${tete(x)}${esc(x.qui)}<em>${esc(x.d)}</em>${x.labels.slice(0, 4).map(y => `<u>${esc(y)}</u>`).join('')}</span></span>
    <span class="suf"><span>${k === 'prs' ? (x.plus === undefined ? '' : `<ins>+${x.plus.toLocaleString()}</ins> <del>−${x.moins.toLocaleString()}</del>`) : x.mots ? `${ic('chat')}${x.mots}` : ''}</span><span>${x.conflit ? `<strong>${L`En conflit avec ${esc(x.vers)}`}</strong> ` : x.brouillon ? L`Brouillon` + ' · ' : x.fusion ? L`Fusionnée` + ' · ' : ''}${ilya(x.maj)}</span></span></a>${fusible(x, k) ? `<button class="mini" data-a="fusion:${encodeURIComponent(x.url)}" aria-label="${L`Fusionner ${esc(x.t)}`}">${L`Fusionner`}</button>` : ''}</div>`;
  const groupe = (i, t, l, k) => l.length ? `<h2 class="sug">${ic(i)}${t}<span>${l.length}</span></h2>${l.map(x => ligne(x, k)).join('')}` : '';
  function liste(k) {
    const d = lus[cle(k)], r = regl(k); if (d?.err) return `<p>${d.err}</p>${btn('suimaj', L`Réessayer`, 'alt')}`;
    if (!d?.l) return `<p class="soft" role="status">${k === 'prs' ? L`Je cherche vos pull requests…` : L`Je cherche vos tickets…`}</p>`;
    const l = trier(d.l.map(x => x.s && x.pour.includes(moiF[x.s]) ? { ...x, pour: [...x.pour, moi] } : x), { ...r, q }, moi), fin = d.manque ? `<p class="soft">${L`GitHub ne donne que les 100 plus récents de chaque compte.`}</p>` : '', droit = k === 'tickets' && /^github_pat_/.test(cx.cleDe('github') || '') ? `<p class="soft">${L`Il manque des tickets ? Votre clé GitHub doit avoir le droit « Issues ».`}</p>` : '';
    const rates = sources(k).filter(s => pannes[s]).map(s => `<p class="soft">${pannes[s]}</p>`).join(''), un = (s, l) => l.length ? `<h2 class="sug">${ic('ticket')}${nomS(s)}<span>${new Set(l.map(x => x.d)).size > 1 ? L`${new Set(l.map(x => x.d)).size} dépôts` : esc(l[0].d)}</span></h2>` + l.map(x => ligne(x, k)).join('') : '';
    if (!l.length) return rates + `<p class="soft">${d.l.length ? L`Aucun résultat.` : k === 'prs' ? L`Aucune pull request dans vos dépôts.` : L`Aucun ticket dans vos dépôts.`}</p>` + droit;
    return rates + (k === 'prs' ? groupe('pen', L`Créées par moi`, l.filter(amoi), k) + groupe('moi', L`Autres`, l.filter(x => !amoi(x)), k) : sources(k).map(s => un(s, l.filter(x => (x.s || 'github') === s))).join('')) + fin + droit;
  }
  /** La page. `ouvreur` : le bouton qui rouvre le menu quand il est masqué. */
  function page(k, ouvreur) {
    const n = k === 'prs' ? L`Pull requests` : L`Tickets`, r = regl(k), cache = (E.S.at?.sansnav || '').split(',');
    // Le menu n'a qu'une entrée, « GitHub » : on passe de l'une à l'autre ici.
    const deux = cache.includes('prs') || cache.includes('tickets') ? '' : `<div class="seg suideux" role="group" aria-label="GitHub">${[['prs', L`Pull requests`], ['tickets', L`Tickets`]].map(([x, t]) => `<button data-a="go:${x}" aria-pressed="${x === k}">${t}</button>`).join('')}</div>`;
    if (!sources(k).length) return `<main tabindex="-1">${ouvreur ? `<div class="top">${ouvreur}</div>` : ''}<div class="sc suiv">${deux}<h1>${n}</h1><div class="portes">${btn('github', L`Se connecter à GitHub`)}${btn('forges', L`Un autre service`, 'alt')}</div></div></main>`;
    setTimeout(charger);
    const b = (a, i, t, on) => `<button class="sq alt nomme" data-a="${a}" aria-haspopup="dialog" aria-pressed="${!!on}">${ic(i)}<span>${t}</span></button>`;
    return `<main tabindex="-1">${ouvreur ? `<div class="top">${ouvreur}</div>` : ''}<div class="sc suiv"><h1 class="sr">${n}</h1>${deux}<div class="sub"><label class="suq">${ic('loupe')}<input id="suq" type="search" value="${esc(q)}" placeholder="${k === 'prs' ? L`Rechercher des pull requests, ou label:bug` : L`Rechercher des tickets, ou label:bug`}" aria-label="${L`Rechercher`}" autocomplete="off" spellcheck="false"></label>${b('suitri', 'swap', L`Trier`, r.tri)}${b('suifiltre', 'filtre', L`Filtres`, r.genre || r.etat)}${b('suivues', 'signet', L`Vues`)}${b('forges', 'prise', L`Services`)}${b('suiprojet', 'projet', r.projet ? esc(r.projet.split('/').at(-1)) : L`Tous`, r.projet)}<button class="sq alt" data-a="suimaj" aria-label="${L`Actualiser`}" title="${L`Actualiser`}">${ic('relire')}</button></div><div id="suil">${liste(k)}</div></div></main>`;
  }
  /** Une petite liste sous son bouton, comme celle du bouton « + ». */
  const menu = (a, t, h) => {
    const b = $(`#app [data-a="${a}"]`); dlg(`<h1 id="dt" class="sr">${t}</h1>${h}`, 'menu suim'); const e = $('#dt'); e.tabIndex = -1; e.focus();
    const c = b?.getBoundingClientRect(); if (!c) return; D.style.left = Math.max(8, Math.min(c.left, innerWidth - D.offsetWidth - 8)) + 'px'; D.style.top = Math.min(c.bottom + 8, Math.max(8, innerHeight - D.offsetHeight - 8)) + 'px';
  };
  const choix = (k, v, t, on) => `<button data-a="suimet:${k}:${encodeURIComponent(v)}" aria-pressed="${on}"><span>${t}</span>${on ? ic('ok') : ''}</button>`;
  document.addEventListener('input', e => { if (e.target.id === 'suq') { q = e.target.value; montrer(); } });

  const METHODES = () => [['', L`Fusion simple`, 'Merge commit'], ['squash', L`Une seule version`, 'Squash and merge'], ['rebase', L`À la suite`, 'Rebase and merge']];
  let choisie = null;
  return { page, oublier, METHODES, actions: {
    // ---------- Fusionner ----------
    fusion(u) {
      const x = lus[cle(ici())]?.l?.find(x => x.url === decodeURIComponent(u)); if (!x) return; choisie = x;
      const m = E.S.at?.fusion === 'derniere' ? E.S.at.fusionder || '' : E.S.at?.fusion || '', l = METHODES().filter(([v]) => !(['gitlab', 'origin'].includes(x.s) && v === 'rebase'));
      dlg(`<h1 id="dt">${L`Fusionner cette pull request ?`}</h1><div class="details"><p><b>${L`Titre`}</b><span>${esc(x.t)}</span></p><p><b>${L`Dépôt`}</b><span>${esc(x.d)}${x.vers ? ' → ' + esc(x.vers) : ''}</span></p></div><label><b>${L`Méthode`}</b><select id="fum">${l.map(([v, t]) => `<option value="${v}" ${v === m ? 'selected' : ''}>${t}</option>`).join('')}</select></label><p class="err" id="fue" hidden></p>${btn('fusionok', L`Fusionner`)}${fermerBtn()}`);
    },
    async fusionok() {
      const x = choisie, b = $('[data-a="fusionok"]'), e0 = $('#fue'), m = $('#fum').value; if (!x || b.disabled) return; b.disabled = true; e0.hidden = true;
      try { if (x.s) await fg.forge(x.s, conf(x.s)).fusionner(x.ref, m); else await gh.fusionner(x.d, x.n, m, E.S.at?.sanscredit && sansCredit); if (E.S.at?.fusion === 'derniere') E.S.at.fusionder = m; choisie = null;
        if (E.S.at?.closfusion) for (const c of E.S.chats) if (c.who === E.S.cur && !E.occupe(c.id) && c.ms.some(g => !g.me && g.t.includes(x.url))) c.ar = 1;
        shut(); toast(L`Pull request fusionnée`, 'ok'); for (const k of Object.keys(lus)) if (lus[k].l) lus[k].l = lus[k].l.filter(y => y.url !== x.url); montrer(); for (const c of E.S.chats) if (c.pr?.n === x.n && c.pr.d === x.d) c.pr.e = 'fusion'; o.peindreFils(); setTimeout(() => charger(true), 1500); }
      catch (e) { console.error(e); if (e0.isConnected) { e0.textContent = x.s ? fg.dite(e, nomS(x.s)) : [405, 409, 422].includes(e.status) ? L`${'GitHub'} refuse cette fusion : une relecture ou une vérification manque peut-être, ou cette méthode n’est pas permise dans ce dépôt.` : panne(e); e0.hidden = false; b.disabled = false; } }
    },
    // ---------- Les autres services de code ----------
    forges() {
      const un = (a, n, on, s) => `<button class="rang" data-a="${a}"><span>${n}<small>${s}</small></span>${on ? ic('ok') : `<i>${ic('next')}</i>`}</button>`, quoi = f => f.prs && f.tickets ? L`Pull requests et tickets` : f.prs ? L`Pull requests` : L`Tickets`;
      dlg(`<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${L`Services de code et de tickets`}</h1></div><div class="grp">${un(cx.relie('github') ? 'app:github' : 'github', 'GitHub', cx.relie('github'), L`Pull requests et tickets`)}${Object.entries(fg.FORGES()).map(([k, f]) => un('forge:' + k, f.n, fg.relie(k), fg.relie(k) ? quoi(f) + (moiF[k] ? ' · ' + esc(moiF[k]) : '') : f.bureau && !PONT ? L`Dans l’application pour ordinateur` : quoi(f))).join('')}</div>`, 'feuille');
    },
    forge(k, e = '') {
      const f = fg.FORGES()[k], c = conf(k); if (!f) return;
      if (f.bureau && !PONT) return dlg(`<h1 id="dt">${f.n}</h1><p>${L`${f.n} ne répond pas aux navigateurs. Reliez-le depuis l’application pour ordinateur.`}</p>${fermerBtn(L`Fermer`)}`);
      if (fg.relie(k) && !e) return dlg(`<h1 id="dt">${f.n}</h1><p>${L`Relié.`} ${esc(c.u || c.org || c.mail || '')}</p>${btn('forgeoter:' + k, L`Déconnecter`, 'alt')}${fermerBtn(L`Fermer`)}`);
      dlg(`<h1 id="dt">${L`Relier ${f.n}`}</h1><p>${f.aide}</p><a class="btn alt" href="${f.page}" target="_blank" rel="noopener">${L`Ouvrir la page de ${f.n}`}</a>${f.champs.map(([i, t, ex, d]) => `<label><b>${t}</b><input type="text" id="fg-${i}" value="${esc(c[i] || d)}" placeholder="${ex}" autocomplete="off" spellcheck="false"></label>`).join('')}${f.outil ? '' : `<label><b>${L`Clé`}</b><input type="password" id="fg-cle" autocomplete="off"></label>`}<p class="err" id="fge" ${e ? '' : 'hidden'}>${esc(e)}</p>${btn('forgeok:' + k, L`Relier`)}${f.outil ? '' : `<p class="soft">${L`La clé reste sur cet appareil et ne part que chez ${f.n}.`}</p>`}${fermerBtn()}`);
    },
    async forgeok(k) {
      const f = fg.FORGES()[k], b = $(`[data-a="forgeok:${k}"]`), e0 = $('#fge'), cleF = f.outil ? 'outil' : $('#fg-cle').value.trim(), dit = t => { if (e0.isConnected) { e0.textContent = t; e0.hidden = false; b.disabled = false; } };
      if (b.disabled) return; const c = fg.propre(k, Object.fromEntries(f.champs.map(([i]) => [i, $('#fg-' + i).value]))); if (!c) return dit(['gitlab', 'jira', 'forgejo', 'bitbucketdc'].includes(k) ? L`Vérifiez l’adresse et l’e-mail.` : k === 'azure' ? L`Écrivez le nom de votre organisation, tel qu’il est dans l’adresse dev.azure.com/…` : L`Vérifiez l’e-mail.`); if (!cleF) return $('#fg-cle').focus();
      b.disabled = true; e0.hidden = true;
      try { moiF[k] = await fg.relier(k, c, cleF); ((E.S.at ||= { d: true }).forges ||= {})[k] = c; oublier(); shut(); draw(1); toast(L`${f.n} est relié`, 'ok'); } catch (e) { console.error(e); dit(fg.dite(e, f.n)); }
    },
    forgeoter(k) { fg.retirer(k); if (E.S.at?.forges) delete E.S.at.forges[k]; delete pannes[k]; oublier(); shut(); draw(1); toast(L`${fg.FORGES()[k].n} est déconnecté`); },

    suimaj() { oublier(); charger(true); },
    suitri() { const k = ici(), r = regl(k); menu('suitri', L`Trier`, TRIS(k).map(([v, t]) => choix('tri', v, t, (r.tri || '') === v)).join('')); },
    suifiltre() { const k = ici(), r = regl(k); menu('suifiltre', L`Filtres`, [['', k === 'prs' ? L`Ouvertes` : L`Ouverts`], ['ferme', k === 'prs' ? L`Fermées` : L`Fermés`]].map(([v, t]) => choix('etat', v, t, (r.etat || '') === v)).join('') + '<hr>' + GENRES(k).map(([v, t]) => choix('genre', v, t, (r.genre || '') === v)).join('')); },
    suiprojet() { const k = ici(), r = regl(k), l = [...new Set((lus[cle(k)]?.l || []).map(x => x.d))].sort(); menu('suiprojet', L`Dépôts`, [['', L`Tous les dépôts`], ...l.map(d => [d, esc(d)])].map(([v, t]) => choix('projet', v, t, (r.projet || '') === v)).join('')); },
    suimet(k, v) { const r = regl(ici()); v = decodeURIComponent(v); if (v) r[k] = v; else delete r[k]; shut(); draw(1); },
    suivues() {
      const r = regl(ici()), l = r.vues || [];
      menu('suivues', L`Vues`, `<button data-a="suivue:-1"><span>${L`Tout voir`}</span></button>` + l.map((v, i) => `<div class="suv"><button data-a="suivue:${i}"><span>${esc(v.n)}</span></button><button class="sq0" data-a="suivueoter:${i}" aria-label="${L`Supprimer la vue ${esc(v.n)}`}">${ic('x')}</button></div>`).join('') + `<hr><button data-a="suivueneuve">${ic('plus')}<span>${L`Enregistrer cette vue`}</span></button>`);
    },
    suivue(i) { const r = regl(ici()), v = r.vues?.[i] || {}; for (const c of ['tri', 'etat', 'genre', 'projet']) if (v[c]) r[c] = v[c]; else delete r[c]; q = v.q || ''; shut(); draw(1); },
    suivueneuve() { dlg(`<h1 id="dt">${L`Enregistrer cette vue`}</h1><label><b>${L`Nom`}</b><input type="text" id="suvn" maxlength="40" value="${esc(q)}"></label><p class="soft">${L`La recherche, le tri et les filtres d’aujourd’hui reviennent d’un clic.`}</p>${btn('suivueok', L`Enregistrer`)}${fermerBtn()}`); $('#suvn').focus(); },
    suivueok() { const n = $('#suvn').value.trim(); if (!n) return $('#suvn').focus(); const r = regl(ici()), { tri, etat, genre, projet } = r; r.vues = [...(r.vues || []).filter(v => v.n !== n), JSON.parse(JSON.stringify({ n, q: q || undefined, tri, etat, genre, projet }))].slice(-20); shut(); save(); toast(L`Vue enregistrée : ${n}`, 'ok'); },
    suivueoter(i) { regl(ici()).vues.splice(i, 1); save(); this.suivues(); },
  } };
}
