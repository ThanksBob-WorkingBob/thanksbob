// Synchronisation entre appareils : activation, code de secours, arrêt.
// Ce sont des actions de boutons (data-a). app.js les réunit dans X et leur passe `o`, ses fonctions,
// et `E`, ses variables qui changent (E.S : les données ; E.busy : la discussion qui répond…).
import { L } from './langue.js';
import * as cpt from './compte.js';
import { lireCode, nouveauCode } from './synchro.js';
import { esc } from './texte.js';

export const actionsSynchro = (o, E) => { const { $, btn, dlg, draw, fermerBtn, me, shut, synchro, toast, X } = o; return {
  async sync() {
    const e = synchro.active();
    const non = (E.S.clnon || []).filter(k => k.who === E.S.cur), sans = non.length ? `<p>${L`Classeurs qui ne viennent pas sur cet appareil :`}</p>${non.map(k => btn('clssuivre:' + k.u, L`Suivre à nouveau ${esc(k.n)}`, 'alt')).join('')}` : '';
    if (e) return dlg(`<h1 id="dt">${L`Synchronisation`}</h1><p>${synchro.dit()}</p>${sans}<p>${L`Votre code, pour vos autres appareils :`}</p><p class="cs">${e.code}</p>${btn('synccopie', L`Copier le code`)}${btn('syncfin', L`Arrêter sur cet appareil`, 'alt')}${btn('synceff', L`Supprimer la sauvegarde en ligne`, 'alt')}${fermerBtn(L`Fermer`)}`);
    dlg(`<h1 id="dt">${L`Synchronisation`}</h1><p>${L`Retrouvez vos souvenirs, vos discussions et vos réglages sur vos autres appareils. Tout est chiffré avec un code que vous seul connaissez.`}</p><p>${L`Vos IA installées, vos photos et vos mots de passe ne sont pas copiés.`}</p>${btn('syncoui', L`Activer`)}${fermerBtn(L`Plus tard`)}`);
  },
  async syncoui() {
    const b = $('#dlg .btn'); b.textContent = L`Un instant…`; b.disabled = true;
    try { const l = await cpt.distant.lire(); if (l?.donnees) X.synccode(); else X.syncneuf(nouveauCode()); }
    catch (e) { console.error(e); shut(); toast(L`La synchronisation n’a pas pu démarrer. Réessayez.`, 'alerte'); }
  },
  syncneuf(c) { dlg(`<h1 id="dt">${L`Notez ce code`}</h1><p>${L`Il sera demandé sur vos autres appareils. Personne d’autre ne l’a, même pas Working Bob : si vous le perdez partout, la sauvegarde en ligne ne pourra plus être lue.`}</p><p class="cs">${c}</p>${btn('synccopie', L`Copier le code`, 'alt')}${btn('syncva:' + c, L`C’est noté, activer`)}${fermerBtn()}`); },
  synccode(e = '') { dlg(`<h1 id="dt">${L`Votre code`}</h1><p>${e || L`Une sauvegarde existe déjà. Le code est sur votre premier appareil : Paramètres, Compte, Synchronisation.`}</p><input type="text" id="sc" aria-label="${L`Code de synchronisation`}" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXXX-XXXXX-XXXXX-XXXXX">${btn('syncok', L`Continuer`)}${btn('syncperdu', L`J’ai perdu mon code`, 'alt')}${fermerBtn()}`); $('#sc').focus(); },
  syncok() { const c = lireCode($('#sc').value); c ? X.syncva(c) : X.synccode(L`Ce code n’est pas complet. Il a 20 lettres et chiffres.`); },
  syncperdu() { dlg(`<h1 id="dt">${L`Repartir de zéro ?`}</h1><p>${L`La sauvegarde en ligne sera remplacée par celle de cet appareil. Vos autres appareils gardent leurs données et demanderont le nouveau code.`}</p>${btn('syncrefaire', L`Créer un nouveau code`)}${fermerBtn()}`); },
  async syncrefaire() { try { await synchro.vider(); X.syncneuf(nouveauCode()); } catch (e) { console.error(e); shut(); toast(L`La sauvegarde n’a pas pu être remplacée. Réessayez.`, 'alerte'); } },
  async syncva(code) {
    const p = me();
    try { p.sy = { code, uid: await cpt.compteId() }; shut(); draw(1); toast(L`Synchronisation…`); const r = await synchro.lancer(true); if (r === 'code') return X.synccode(L`Ce n’est pas le bon code.`); toast(r === 'ok' ? L`Vos appareils sont synchronisés` : L`La synchronisation reprendra dès que possible.`, r === 'ok' ? 'ok' : ''); }
    catch (e) { console.error(e); delete p.sy; shut(); draw(1); toast(L`La synchronisation n’a pas pu démarrer. Réessayez.`, 'alerte'); }
  },
  synccopie() { const c = $('#dlg .cs').textContent; navigator.clipboard.writeText(c).then(() => { $('#dlg [data-a=synccopie]').textContent = L`Code copié`; }, () => { $('#dlg [data-a=synccopie]').textContent = L`Copie impossible, notez-le`; }); },
  syncfin() { delete me().sy; shut(); draw(1); toast(L`Synchronisation arrêtée. Vos données restent ici.`); },
  synceff() { dlg(`<h1 id="dt">${L`Supprimer la sauvegarde en ligne ?`}</h1><p>${L`Vos données restent sur chacun de vos appareils, mais ne passeront plus de l’un à l’autre.`}</p>${btn('synceffok', L`Supprimer`)}${fermerBtn()}`); },
  async synceffok() { try { await synchro.vider(); delete me().sy; shut(); draw(1); toast(L`Sauvegarde supprimée`, 'ok'); } catch (e) { console.error(e); shut(); toast(L`La sauvegarde n’a pas pu être supprimée. Réessayez.`, 'alerte'); } },
}; };
