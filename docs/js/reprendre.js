// Reprendre ses réglages de VS Code ou de Cursor : la personne voit ce qui change ici avant de l'accepter, et peut revenir en arrière.
import { L } from './langue.js';
import { ic } from './images.js';
import { esc } from './texte.js';
import { PONT, pont } from './dossier.js';
import { TOUS, donner, ecrit } from './raccourcis.js';
import { traduire } from './vscode.js';

export function reprendreWb(o, E) {
  const { D, btn, dlg, draw, shut, toast } = o; let lu = null;
  const tete = t => `<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${t}</h1></div>`, dire = e => { console.error(e); toast(e.dit || L`L’ordinateur n’a pas pu le faire. Réessayez ; le journal en dit plus dans Paramètres, Diagnostics.`, 'alerte'); };
  function montrer(base) {
    const { at, dit, nom } = lu.r = traduire(lu.d, lu.base = !!base), N = { taille: () => L`Taille du code : ${at.taille}`, police: () => L`Police du code : ${esc(at.mono)}`, retour: () => at.retour ? L`Les longues lignes passent à la ligne` : L`Les longues lignes restent entières`, tab: () => at.tab ? L`Complétion avec Tab allumée` : L`Complétion avec Tab éteinte`, jeu: () => (at.jeu === 'clair' ? L`Apparence claire` : at.jeu === 'sys' ? L`Apparence de l’ordinateur` : L`Apparence sombre`) + (nom ? ` <small>${esc(nom)}</small>` : ''), couleur: () => `<i class="pastille" style="background:${at.couleur}"></i>${L`Couleur de votre thème`}`, touches: () => Object.keys(at.touches).length > 1 ? L`${Object.keys(at.touches).length} raccourcis` : L`1 raccourci` };
    const noms = new Map(TOUS().map(x => [x[0], x[1]]));
    dlg(tete(L`Reprendre de ${esc(lu.d.nom)}`) + `${dit.length ? `<div class="grp">${dit.map(k => `<div class="rang">${ic('ok')}<span>${N[k]()}</span></div>`).join('')}</div>` : `<p>${L`Rien à reprendre : ces réglages sont ceux du début.`}</p>`}${at.touches ? `<details class="repk"><summary>${L`Voir les raccourcis`}</summary>${Object.entries(at.touches).map(([k, t]) => `<p><span>${noms.get(k) || k}</span><kbd>${ecrit(t)}</kbd></p>`).join('')}</details>` : ''}<div class="grp"><button class="rang" data-a="vsbase" role="switch" aria-checked="${!!base}"><span>${L`Prendre aussi les raccourcis d’origine de ${esc(lu.d.nom)}`}</span><i class="sw"></i></button></div><p class="soft">${lu.d.extensions.length > 1 ? L`Vos ${lu.d.extensions.length} extensions ne fonctionnent pas dans Working Bob.` : L`Les extensions ne fonctionnent pas dans Working Bob.`}</p>${dit.length ? btn('vsok', L`Appliquer`) : ''}`, 'feuille');
  }
  return {
    /** Les éditeurs trouvés sur l'ordinateur. Rien n'est lu avant le choix. */
    async vscode() {
      if (!PONT) return; let l = []; try { l = await pont('vsliste'); } catch (e) { return dire(e); }
      dlg(tete(L`Reprendre de VS Code ou Cursor`) + (l.length ? `<p class="soft">${L`Réglages de l’éditeur, raccourcis et couleurs. Rien ne change dans l’autre application.`}</p><div class="grp">${l.map(x => `<button class="rang" data-a="vsprend:${x.k}">${ic('code')}<span>${esc(x.nom)}</span>${ic('next')}</button>`).join('')}</div>` : `<p>${L`Ni VS Code ni Cursor n’a été trouvé sur cet ordinateur.`}</p>`), 'feuille');
    },
    async vsprend(k) { try { const d = await pont('vslire', k); if (!d) return; lu = { d }; montrer(); } catch (e) { dire(e); } },
    vsbase() { if (lu) montrer(!lu.base); },
    vsok() {
      if (!lu) return; const a = E.S.at ||= { d: true }, avant = structuredClone(a), { touches, ...reste } = lu.r.at; for (const [k, v] of Object.entries(reste)) if (v || v === 0) a[k] = v; else delete a[k];
      for (const [k, t] of Object.entries(touches || {})) donner(a, k, t); lu = null; const suite = () => { draw(1); o.atl().retour(); o.atl().taille(); }; shut(); suite(); toast(L`Réglages repris`, () => { for (const k of Object.keys(a)) delete a[k]; Object.assign(a, avant); suite(); });
    },
  };
}
