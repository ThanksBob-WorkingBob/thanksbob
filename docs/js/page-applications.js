// La page Applications : toutes celles que Bob peut relier, rangées par sujet, avec une recherche, puis le catalogue public et l'ajout par adresse (dessins validés par le propriétaire).
// Une application livrée ici a son adresse vérifiée (catalogue-apps.js) ; celle du catalogue public est d'un éditeur peu connu, et Bob demande même pour lire.
import { L, plat } from './langue.js';
import { ic } from './images.js';
import { esc } from './texte.js';
import * as cx from './connexions.js';
import { CATALOGUE, SUJET, SUJETS } from './catalogue-apps.js';
import { chercherCatalogue } from './catalogue-public.js';
import { CHOIX, GENRES, regle } from './regles-apps.js';

/** `h` : { ouvreur, marque, lit(x) : où part ce que l'IA y lit, reprendre(id) : la discussion qui attendait cette application }. */
export function pageApplications(o, E, h) {
  const { $, btn, dlg, draw, fermerBtn, shut, toast } = o, S = () => E.S;
  let q = '', suj = '', cat = null, attente = 0, arret = null;   // cat : { q, l } ou { q, panne }
  const NOMR = { oui: () => L`Oui`, demander: () => L`Demander`, jamais: () => L`Jamais` }, NOMG = { lire: () => L`Chercher et lire`, ecrire: () => L`Créer et modifier`, suppr: () => L`Supprimer` };
  const sujet = x => x.s || SUJET[x.id] || '', toutes = () => cx.liste().filter(x => x.type !== 'appareil' && !x.local && (x.url || cx.identifiant(x.type)));
  const livree = x => !x.perso, dit = x => plat([x.n, x.d, ...SUJETS().filter(([k]) => k === sujet(x)).map(([, n]) => n)].join(' '));

  const carte = x => { const r = cx.relie(x.id);
    return `<div class="apc" data-r="${r ? 1 : ''}"><button data-a="apvoir:${x.id}">${h.marque(x)}<b>${esc(x.n)}</b></button>${r ? `<i class="apok" role="img" aria-label="${L`Reliée`}" title="${L`Reliée`}">${ic('ok')}</i>` : `<button class="applus" data-a="aprelier:${x.id}" aria-label="${L`Relier ${esc(x.n)}`}" title="${L`Relier ${esc(x.n)}`}">${ic('plus')}</button>`}</div>`; };
  const grille = l => `<div class="apg">${l.map(carte).join('')}</div>`;
  const ajout = () => `<div class="apadr"><span><b>${L`La vôtre n’y est pas ?`}</b> ${L`Cherchez-la dans tout le catalogue public, ou collez son adresse.`}</span><button class="mini" data-a="appurl">${L`Ajouter une adresse`}</button></div>`;
  function corps() {
    const l = toutes(), m = plat(q.trim()), vu = l.filter(x => (!suj || sujet(x) === suj) && (!m || dit(x).includes(m)));
    if (m) return (vu.length ? grille(vu) : `<p class="soft">${L`Rien de ce nom parmi les applications proposées.`}</p>`)
      + `<h2>${L`Plus de choix`} <small>${L`tout le catalogue public`}</small></h2>` + (!cat || cat.q !== q.trim() ? `<p class="soft" role="status">${q.trim().length < 2 ? L`Écrivez au moins deux lettres.` : L`Je cherche dans le catalogue…`}</p>` : cat.panne ? `<p class="soft">${L`Le catalogue public ne répond pas en ce moment. Réessayez dans un instant.`}</p>` : !cat.l.length ? `<p class="soft">${L`Rien de ce nom dans le catalogue public.`}</p>`
        : `<div class="apl">${cat.l.map((x, i) => `<div class="apr">${h.marque({ id: '', n: x.n })}<span><b>${esc(x.n)}</b><small>${esc(x.d)}</small></span><em>${L`Éditeur peu connu`}</em><button class="mini" data-a="appub:${i}" aria-label="${L`Voir ${esc(x.n)}`}">${L`Voir`}</button></div>`).join('')}</div>`) + ajout();
    const perso = vu.filter(x => !sujet(x));
    return (perso.length && !suj ? `<h2>${L`Ajoutées par vous`}</h2>` + grille(perso) : '') + SUJETS().filter(([k]) => !suj || k === suj).map(([k, n]) => { const z = vu.filter(x => sujet(x) === k); return z.length ? `<h2>${n}</h2>` + grille(z) : ''; }).join('') + ajout();
  }
  function vue() {
    const m = h.ouvreur();
    return `<main tabindex="-1">${m ? `<div class="top">${m}</div>` : ''}<div class="sc suiv agp apps"><div><div class="agh"><h1>${L`Applications`}</h1><input class="rech" id="apq" type="search" placeholder="${L`Chercher une application…`}" aria-label="${L`Chercher une application`}" value="${esc(q)}"></div>
      <div class="apsuj" role="group" aria-label="${L`Filtrer par sujet`}">${[['', L`Toutes`], ...SUJETS()].map(([k, n]) => `<button data-a="apsuj:${k}" aria-pressed="${k === suj}">${n}</button>`).join('')}</div><div id="apz">${corps()}</div></div></div></main>`;
  }
  const peindre = () => { const z = $('#apz'); if (z) z.innerHTML = corps(); };
  document.addEventListener('input', e => {
    if (e.target.id !== 'apq') return; q = e.target.value; clearTimeout(attente); arret?.abort(); peindre(); const m = q.trim(); if (m.length < 2 || cat?.q === m) return;
    attente = setTimeout(async () => { const a = arret = new AbortController(); let r; try { r = { q: m, l: await chercherCatalogue(m, toutes().map(x => x.url).filter(Boolean), a.signal) }; } catch (e) { if (a.signal.aborted) return; console.error(e); r = { q: m, panne: 1 }; } cat = r; if (q.trim() === m) peindre(); }, 350);
  });

  // Un éditeur peu connu demande même pour lire : « Oui » n'y est pas proposé. Un outil qui lit s'y accepte une fois pour toutes dans sa demande d'accord.
  const regles = (id, connu) => { const r = cx.reglesDe(id), vaut = k => { const v = regle(r, k); return v === 'oui' && !connu ? 'demander' : v; }; return `<div class="apreg">${GENRES.map(k => `<div><span>${NOMG[k]()}</span><span role="group" aria-label="${NOMG[k]()}">${CHOIX[k].filter(v => connu || v !== 'oui').map(v => `<button data-a="apregle:${id}:${k}:${v}" data-v="${v}" aria-pressed="${vaut(k) === v}">${NOMR[v]()}</button>`).join('')}</span></div>`).join('')}</div>`; };
  const entete = (x, connu) => `<div class="aph">${h.marque(x)}<span><h1 id="dt">${esc(x.n)}</h1><small data-c="${connu ? 1 : ''}">${connu ? ic('ok') + L`Éditeur vérifié` : L`Éditeur peu connu`}</small></span></div>${x.d ? `<p>${esc(x.d)}</p>` : ''}`;
  /** Ce qui attend la personne avant qu'elle relie : vrai pour toutes, sans exception. */
  const promesse = (x, connu) => `<p class="soft">${connu ? x.argent || x.id === 'paypal' ? L`Bob vous demandera avant chaque paiement, chaque envoi et chaque changement, même avec l’accès complet.` : L`Bob vous demandera avant d’envoyer, de modifier ou de supprimer.` : L`Working Bob ne connaît pas cet éditeur. Bob vous demandera avant chaque action, même pour lire.`} ${L`Vous vous connectez sur le site de ${esc(x.n)} : Bob ne voit pas votre mot de passe.`}</p>`;
  const actions = {
    apsuj(k) { suj = k; draw(1); },
    apvoir(id) {
      const x = cx.service(id); if (!x) return; const r = cx.relie(id), connu = livree(x);
      if (!r) return dlg(`${entete(x, connu)}${promesse(x, connu)}${btn('aprelier:' + id, L`Relier`)}${fermerBtn()}`);
      dlg(`${entete(x, connu)}${regles(id, connu)}<p class="soft">${L`Vous changez ces règles quand vous voulez.`} ${h.lit()}</p>${id === 'github' ? btn('projetsgh', L`Ouvrir un dépôt`) : btn('avec2:' + id, L`Utiliser`)}${btn('delier:' + id, L`Déconnecter`, 'alt')}${fermerBtn(L`Fermer`)}`);
    },
    aprelier(id) { const x = cx.service(id); if (x) { shut(); o.X.app(id); } },
    apregle(id, k, v) { cx.poserRegle(id, k, v); actions.apvoir(id); },
    appub(i) { const x = cat?.l?.[i]; if (!x) return; dlg(`${entete({ id: '', n: x.n, d: x.d }, 0)}<p class="apad">${L`Son adresse : ${esc(x.h)}`}</p>${promesse(x, 0)}${btn('appubok:' + i, L`Relier`)}${fermerBtn()}`); },
    appubok(i) { const x = cat?.l?.[i]; if (x) o.X.relier(0, { id: 'x' + x.url.replace(/[^\w]/g, '').slice(0, 60), n: x.n, d: x.h, url: x.url, perso: 1 }, ''); },
  };
  return { vue, actions };
}
