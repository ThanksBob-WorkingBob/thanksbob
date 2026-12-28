// Le menu du bouton « + » et sa feuille « Plus ».
// Ce sont des actions de boutons (data-a). app.js les réunit dans X et leur passe `o`, ses fonctions,
// et `E`, ses variables qui changent (E.S : les données ; E.surWeb : chercher pour le prochain message…).
import { L } from './langue.js';
import { ic } from './images.js';
import { esc } from './texte.js';
import { PONT } from './dossier.js';

export const actionsMenu = (o, E) => { const { $, btn, conv, D, dispo, dlg, draw, fermerBtn, kid, limite, mobile, outils, synchro, X } = o;
  const rangee = (a, i, t) => `<button data-a="${a}">${ic(i)}<span>${t}</span></button>`;
  const rang = (a, i, t, v = '') => `<button class="rang" data-a="${a}">${ic(i)}<span>${t}</span>${v ? `<em>${v}</em>` : ''}<i>${ic('next')}</i></button>`;
  const bascule = (a, i, t, on) => `<button class="rang" role="switch" aria-checked="${!!on}" data-a="${a}">${ic(i)}<span>${t}</span><span class="sw"></span></button>`;
  const grp = (...l) => l.some(Boolean) ? `<div class="grp">${l.join('')}</div>` : '';
  const titre = t => `<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${t}</h1></div>`;
  // Le titre prend le focus : aucune ligne n'a l'air déjà choisie.
  const ouvrir = (h, c) => { dlg(h, c); const t = $('#dt'); t.tabIndex = -1; t.focus(); };
  const plusDeRecherche = () => kid() || E.S.v === 'chat' && ['ach', 'code'].includes(conv()?.a);

  return {
    // Une petite liste posée juste au-dessus du bouton « + ».
    plusmenu() {
      const b = document.querySelector('#app [data-a="plusmenu"]');
      document.activeElement?.blur();
      ouvrir(`<h1 id="dt" class="sr">${L`Ajouter`}</h1>${mobile ? rangee('photo', 'cam', L`Appareil photo`) : ''}${rangee('photos', 'photo', L`Photos`)}${rangee('joindre', 'doc', L`Fichiers`)}${!kid() && outils().includes('code') ? rangee('projets', 'projet', L`Projet`) : ''}<hr>${kid() ? '' : rangee('applis', 'prise', L`Applications`)}${rangee('feuille', 'points', L`Plus`)}`, 'menu');
      const r = b?.getBoundingClientRect();
      if (!r) return;
      D.style.left = Math.max(8, Math.min(r.left - 6, innerWidth - D.offsetWidth - 8)) + 'px';
      D.style.top = (r.top > D.offsetHeight + 16 ? r.top - D.offsetHeight - 8 : Math.min(r.bottom + 8, innerHeight - D.offsetHeight - 8)) + 'px';
    },
    photos() {
      const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*'; f.multiple = true;
      f.onchange = () => f.files.length && X.fichier([...f.files]); D.close(); f.click();
    },
    projets() {
      const l = E.S.chats.filter(c => c.who === E.S.cur && c.a === 'code' && c.ms.length).reverse().slice(0, 6);
      ouvrir(`${titre(L`Projet`)}<p class="soft">${L`Les applications et les pages que Bob écrit pour vous.`}</p>${grp(...l.map(c => rang('open:' + c.id, 'projet', esc(c.t))))}${btn('new:code', L`Nouveau projet`)}${PONT ? btn('wb:1', L`Ouvrir Working Bob`, 'alt') : ''}${btn('projetsgh', L`Ouvrir un projet GitHub`, 'alt')}`, 'feuille');
    },
    applis() {
      const l = dispo();
      if (!l.length) return X.go('cx');
      ouvrir(`${titre(L`Applications`)}${grp(...l.map(x => rang('avec:' + x.id, 'prise', esc(x.n))))}${btn('go:cx', L`Relier une application`, 'alt')}`, 'feuille');
    },
    feuille() {
      const S = E.S, web = S.web === undefined ? L`Demander` : S.web ? L`Auto` : L`Jamais`;
      ouvrir(`${titre(L`Plus`)}${grp(plusDeRecherche() ? '' : bascule('recherche', 'loupe', L`Recherche`, E.surWeb && !limite()), bascule('memoire', 'mem', L`Mémoire`, S.memOn), rang('traduction', 'globe', `${L`Traduction en direct`} <small class="beta">${L`Bêta`}</small>`))}${kid() ? '' : grp(rang('autorisation', 'droit', L`Autorisation`, limite() ? L`Avec un compte` : web), rang('appareils', 'appareils', L`Appareils`, limite() ? L`Avec un compte` : synchro.active() ? L`Reliés` : ''))}`, 'feuille');
    },
    recherche() { if (limite()) return X.reserve('web'); E.surWeb = !E.surWeb; draw(1); X.feuille(); },
    memoire() { E.S.memOn = !E.S.memOn; draw(1); X.feuille(); },
    autorisation() {
      if (limite()) return X.reserve('web');
      const v = E.S.web === undefined ? '' : E.S.web ? 'oui' : 'non';
      ouvrir(`${titre(L`Autorisation`)}<p>${L`Quand Bob a besoin d’aller sur Internet :`}</p>${grp(...[['', L`Demander`, L`Il demande à chaque fois`], ['oui', L`Auto`, L`Il y va sans demander`], ['non', L`Jamais`, L`Seulement quand vous le demandez`]].map(([k, t, s]) => `<button class="rang" data-a="autor:${k}" aria-pressed="${v === k}"><span>${t}<small>${s}</small></span>${v === k ? ic('ok') : ''}</button>`))}<p class="soft">${L`Dans vos applications, rien n’est envoyé ni modifié sans votre accord.`}</p>`, 'feuille');
    },
    autor(k) { E.S.web = k ? k === 'oui' : undefined; draw(1); X.feuille(); },
    appareils() { if (limite()) return X.reserve('sync'); X.sync(); },
  };
};
