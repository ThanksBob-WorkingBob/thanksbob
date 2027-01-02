// Souvenirs et effacement des données.
// Ce sont des actions de boutons (data-a). app.js les réunit dans X et leur passe `o`, ses fonctions,
// et `E`, ses variables qui changent (E.S : les données ; E.busy : la discussion qui répond…).
import { L } from './langue.js';
import * as cx from './connexions.js';
import * as pro from './pro.js';
import * as cpt from './compte.js';
import { esc } from './texte.js';
import * as stock from './stock.js';

export const actionsProfils = (o, E) => { const { $, btn, dlg, draw, fermerBtn, images, neuf, nid, shut, toast } = o; return {
  mem(i, p = '') { const x = E.S.mem.find(x => x.id == i); dlg(`<h1 id="dt">${x ? L`Souvenir` : L`Ajouter un souvenir`}</h1><input type="text" id="mt" aria-labelledby="dt" maxlength="90" value="${esc(x ? x.t : '')}">${btn(`memok:${i}:${p}`, L`Enregistrer`)}${x ? btn('oubli:' + i, L`Oublier`, 'alt') : ''}${fermerBtn()}`); $('#mt').focus(); },
  memok(i, p) { const t = $('#mt').value.trim(), x = E.S.mem.find(x => x.id == i); if (!t) return $('#mt').focus(); if (x) x.t = t; else E.S.mem.push({ id: nid(), who: E.S.cur, p: +p || undefined, t }); shut(); draw(1); },
  oubli(i) { const o = E.S.mem; E.S.mem = o.filter(x => x.id != i); shut(); draw(1); toast(L`Souvenir oublié`, () => { E.S.mem = o; draw(1); }); },
  reset() { dlg(`<h1 id="dt">${L`Effacer mes données ?`}</h1><p>${L`Les discussions, les souvenirs, les profils et les accès aux applications seront perdus. Les IA installées restent.`}</p>${btn('resetok', L`Tout effacer`)}${fermerBtn()}`); },
  async resetok() { E.arreterTout(); shut(); cx.toutOublier(); pro.toutOublier(); cx.profil(1); cpt.toutOublier(); cpt.profil(1); for (const i of images.values()) URL.revokeObjectURL(i.url); images.clear(); E.S = neuf(); await stock.effacer(); draw(); },
}; };
