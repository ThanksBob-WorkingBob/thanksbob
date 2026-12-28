// Recherche sur Internet et applications reliées : accords, connexion, serveurs MCP.
// Ce sont des actions de boutons (data-a). app.js les réunit dans X et leur passe `o`, ses fonctions,
// et `E`, ses variables qui changent (E.S : les données ; E.busy : la discussion qui répond…).
import { L } from './langue.js';
import * as cx from './connexions.js';
import { esc } from './texte.js';

export const actionsApplications = (o, E) => { const { $, btn, chez, D, dlg, draw, fermerBtn, go, LOGOS, marque, mod, post, sauver, shut, start, toast, X } = o; return {
  accorder() { const f = E.accord; E.accord = null; shut(); f?.(true); },
  web() { E.surWeb = !E.surWeb; if (D.open) shut(); draw(1); $('#say')?.focus(); },
  webok() { shut(); E.unWeb = true; post(E.brouillon); },
  webtoujours() { shut(); E.S.web = true; post(E.brouillon); },
  websans() { shut(); E.sansWeb = true; post(E.brouillon); },
  quandmeme() { shut(); E.sansCx = true; post(E.brouillon); },
  sansapp() { E.appli = null; draw(1); },
  avec(id) { shut(); E.appli = id; draw(1); $('#say')?.focus(); },
  app(id) {
    const x = cx.service(id), lit = mod()?.serveur ? L`Ce que l’IA y lit est envoyé à ${chez(mod())}.` : L`Ce que l’IA y lit reste sur cet appareil.`;
    if (id === 'github' && !cx.relie(id)) return X.github();
    if (cx.relie(id)) return dlg(`${marque(x)}<h1 id="dt">${esc(x.n)}</h1><p>${lit}</p>${id === 'github' ? btn('projetsgh', L`Ouvrir un projet`) : btn('avec2:' + id, L`Utiliser`)}${btn('delier:' + id, L`Déconnecter`, 'alt')}${fermerBtn(L`Fermer`)}`);
    // Un toucher ouvre tout de suite la page de connexion du service.
    if (cx.COMPTES[x.type]) return cx.identifiant(x.type) ? X.fournok(x.type, '') : X.ident(x.type);
    toast(L`Ouverture de ${x.n}…`); X.relier(id);
  },
  avec2(id) { shut(); start('ask'); X.avec(id); },
  fourn(t, encore = '') {
    if (!cx.identifiant(t)) return X.ident(t);
    if (!encore) return X.fournok(t, '');
    const c = cx.COMPTES[t], ou = mod()?.serveur ? L`Ce que l’IA y lit est envoyé à ${chez(mod())}.` : L`Ce que l’IA y lit reste sur cet appareil.`;
    dlg(`<div class="marques">${cx.liste().filter(x => x.type === t).filter((x, i, l) => l.findIndex(y => LOGOS[y.id] === LOGOS[x.id]) === i).map(marque).join('')}</div><h1 id="dt">${encore ? L`${c.n} redemande votre accord` : L`Relier ${c.d}`}</h1><p>${encore ? L`C’est normal après une heure. Touchez ensuite « Réessayer ».` : L`${ou} Rien n’est envoyé ni modifié sans votre accord.`}</p><button class="btn alt four" data-a="fournok:${t}:${encore}"><img src="img/apps/${LOGOS[t]}" alt="">${L`Continuer avec ${c.n}`}</button>${fermerBtn()}`);
  },
  async fournok(t, encore) {
    if (E.busy || E.inst) { shut(); return toast(E.inst ? L`Attendez la fin de l’installation.` : L`Attendez la fin de la réponse.`); }
    await sauver();
    try { await cx.relierCompte(t, encore); } catch (e) { console.error(e); shut(); toast(L`${cx.COMPTES[t].n} ne répond pas. Réessayez.`); }
  },
  ident(t, e = '') { const g = cx.COMPTES[t].n; dlg(`${marque({ id: t })}<h1 id="dt">${L`Relier ${cx.COMPTES[t].d}`}</h1><p>${L`${g} demande d’enregistrer Thanks Bob une seule fois.`} <a href="https://github.com/mcofirty/thanksbob/blob/main/CONNEXIONS.md" target="_blank" rel="noopener">${L`Voir les étapes`}</a></p><label><b>${L`Identifiant client ${g}`}</b><input type="text" id="cid" autocomplete="off"></label>${e ? `<p class="err">${e}</p>` : ''}${btn('identok:' + t, L`Continuer`)}${fermerBtn()}`); },
  identok(t) { const v = $('#cid').value.trim(); if (!(t === 'google' ? /^[\w-]+\.apps\.googleusercontent\.com$/ : /^[0-9a-f-]{36}$/i).test(v)) return X.ident(t, L`Cet identifiant n’a pas la bonne forme.`); cx.donnerIdentifiant(t, v); X.fournok(t, ''); },
  async relier(id, sv = cx.service(id), cle) {
    if (E.busy || E.inst) { shut(); return toast(E.inst ? L`Attendez la fin de l’installation.` : L`Attendez la fin de la réponse.`); }
    const b = $('#dlg .btn'); if (b) b.textContent = L`Connexion…`;
    await sauver();
    try { if (await cx.relier(sv, cle)) { shut(); go('cx'); toast(L`${sv.n} est relié`); } }
    catch (e) { console.error(e); const m = e.message === 'inscription' ? L`${sv.n} n’accepte pas encore Thanks Bob.` : L`${sv.n} ne répond pas à cette adresse.`; if (sv.perso) X.appurl(m, sv.url); else { shut(); toast(m); } }
  },
  delier(id) { shut(); cx.delier(id); draw(1); toast(L`Application déconnectée`); },
  appurl(e = '', v = '') { dlg(`<h1 id="dt">${L`Ajouter une application`}</h1><p>${L`Collez son adresse MCP, indiquée dans son aide.`}</p><label><b>${L`Adresse`}</b><input type="url" id="au" value="${esc(v)}" placeholder="https://…/mcp"></label><label><b>${L`Clé, si l’application en donne une`}</b><input type="password" id="ak" autocomplete="off"></label>${e ? `<p class="err">${esc(e)}</p>` : ''}${btn('appok', L`Relier`)}${fermerBtn()}`); },
  appok() { let u; try { u = new URL($('#au').value.trim()); } catch {} if (!u || u.protocol !== 'https:' && u.hostname !== 'localhost') return X.appurl(L`L’adresse doit commencer par https://.`, $('#au').value); const n = u.hostname.replace(/^(www|mcp|api)\./, '').split('.')[0]; X.relier(0, { id: 'x' + u.href.replace(/[^\w]/g, '').slice(0, 60), n: n[0].toUpperCase() + n.slice(1), d: u.hostname, url: u.href, perso: 1 }, $('#ak').value.trim()); },
}; };
