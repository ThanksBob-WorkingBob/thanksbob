// Mémoire et profils : souvenirs, profils enfant et adulte, effacement des données.
// Ce sont des actions de boutons (data-a). app.js les réunit dans X et leur passe `o`, ses fonctions,
// et `E`, ses variables qui changent (E.S : les données ; E.busy : la discussion qui répond…).
import { L } from './langue.js';
import * as cx from './connexions.js';
import * as pro from './pro.js';
import * as cpt from './compte.js';
import { esc } from './texte.js';
import * as stock from './stock.js';
import { coder, bonCode, attente, erreurCode } from './enfant.js';

export const actionsProfils = (o, E) => { const { $, btn, code, dlg, draw, fermerBtn, go, images, neuf, nid, pad, patience, prets, save, shut, toast, X } = o; return {
  mem(i, p = '') { const x = E.S.mem.find(x => x.id == i); dlg(`<h1 id="dt">${x ? L`Souvenir` : L`Ajouter un souvenir`}</h1><input type="text" id="mt" aria-labelledby="dt" maxlength="90" value="${esc(x ? x.t : '')}">${btn(`memok:${i}:${p}`, L`Enregistrer`)}${x ? btn('oubli:' + i, L`Oublier`, 'alt') : ''}${fermerBtn()}`); $('#mt').focus(); },
  memok(i, p) { const t = $('#mt').value.trim(), x = E.S.mem.find(x => x.id == i); if (!t) return $('#mt').focus(); if (x) x.t = t; else E.S.mem.push({ id: nid(), who: E.S.cur, p: +p || undefined, t }); shut(); draw(1); },
  oubli(i) { const o = E.S.mem; E.S.mem = o.filter(x => x.id != i); shut(); draw(1); toast(L`Souvenir oublié`, () => { E.S.mem = o; draw(1); }); },
  pers(i) { E.S.ed = +i; go('pers'); },
  async k(n) {
    if (!E.creation && attente(E.S.essais)) { E.pin = ''; return pad(); }
    if (n === 'x') E.pin = ''; else if (E.pin.length < 4) E.pin += n;
    if (E.pin.length < 4) return pad();
    const p = E.pin, f = E.suite; E.pin = '';
    if (E.creation) { E.S.code = await coder(p); E.S.essais = null; shut(); save(); return f(); }
    if (await bonCode(p, E.S.code)) { if (typeof E.S.code === 'string') E.S.code = await coder(p); E.S.essais = null; shut(); save(); return f(); }
    E.S.essais = erreurCode(E.S.essais); save(); pad(patience() || L`Code incorrect.`);
  },
  add(r) { const f = () => { const id = Math.max(...E.S.people.map(p => p.id)) + 1; E.S.people.push({ id, n: r === 'enfant' ? L`Enfant` : L`Adulte`, r, ...r === 'enfant' ? { allow: prets().filter(x => !x.serveur).map(x => x.id) } : {} }); X.pers(id); $('#pname').select(); }; r === 'enfant' && !E.S.code ? code(f, true) : f(); },
  allow(p, id) { const u = E.S.people.find(q => q.id == p); u.allow = u.allow.includes(id) ? u.allow.filter(y => y !== id) : [...u.allow, id]; draw(1); },
  rm(i) { const o = E.S.people; E.S.people = o.filter(p => p.id != i); if (E.S.cur == i) { E.S.cur = 1; cx.profil(1); cpt.profil(1); } cx.oublierProfil(i); pro.oublier(i); cpt.oublierProfil(i); X.rg('compte'); toast(L`Profil supprimé`, () => { E.S.people = o; draw(1); }); },
  reset() { dlg(`<h1 id="dt">${L`Effacer mes données ?`}</h1><p>${L`Les discussions, les souvenirs, les profils et les accès aux applications seront perdus. Les IA installées restent.`}</p>${btn('resetok', L`Tout effacer`)}${fermerBtn()}`); },
  async resetok() { E.arreterTout(); shut(); cx.toutOublier(); pro.toutOublier(); cx.profil(1); cpt.toutOublier(); cpt.profil(1); for (const i of images.values()) URL.revokeObjectURL(i.url); images.clear(); E.S = neuf(); if (E.have.size) E.S.v = 'home'; await stock.effacer(); draw(); },
  async ajouter() { E.invite?.prompt(); E.invite = null; draw(1); },
}; };
