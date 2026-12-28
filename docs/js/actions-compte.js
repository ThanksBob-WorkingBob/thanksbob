// Compte : connexion, code reçu par mail, abonnement, suppression du compte.
// Ce sont des actions de boutons (data-a). app.js les réunit dans X et leur passe `o`, ses fonctions,
// et `E`, ses variables qui changent (E.S : les données ; E.busy : la discussion qui répond…).
import { L, REGION } from './langue.js';
import * as cpt from './compte.js';
import { esc } from './texte.js';

export const actionsCompte = (o, E) => { const { $, btn, connecteOk, D, dlg, draw, erreur, fermerBtn, me, shut, synchro, toast, X } = o; return {
  async abo() {
    if (!cpt.vend()) return X.moncompte();
    if (!cpt.connecte()) return X.offre();
    const e = await cpt.actualiser().catch(() => cpt.etatCompte());
    if (!e) return X.offre();
    draw(1);
    const j = e.fin && new Date(e.fin).toLocaleDateString(REGION, { day: 'numeric', month: 'long' });
    dlg(`<h1 id="dt">${L`Mon abonnement`}</h1><p>${esc(e.email)}</p>${e.actif ? `<div class="jauge" role="img" aria-label="${L`${e.part} % utilisés`}"><i style="width:${e.part}%"></i></div><p>${e.arret ? L`${e.part} % utilisés ce mois-ci. S’arrête le ${j}.` : L`${e.part} % utilisés ce mois-ci. Se renouvelle le ${j}.`}</p>${btn('payer:gerer', L`Gérer, changer ou arrêter`)}` : e.abonne ? btn('payer:gerer', L`Régler mon paiement`) : btn('payer:simple', L`Simple, ${cpt.PRIX} par mois`) + btn('payer:intensif', L`Intensif, ${cpt.PRIX_INTENSIF} par mois`, 'alt')}${btn('sortir', L`Se déconnecter`, 'alt')}${btn('effcompte', L`Supprimer mon compte`, 'alt')}${fermerBtn(L`Fermer`)}`);
  },
  offre() { E.ensuite = 'abo'; if (cpt.connecte() && cpt.etatCompte()) return X.abo(); dlg(`<h1 id="dt">${L`Grandes IA`}</h1><p>${L`${cpt.PRIX} par mois pour s’en servir tous les jours, ou ${cpt.PRIX_INTENSIF} avec des IA plus fortes. Sans engagement.`}</p><p>${L`Vos messages sont traités par ${esc(cpt.hebergeurs() || 'Thanks Bob')} et ne sont gardés nulle part.`}</p><p>${L`Les IA installées restent gratuites.`}</p>${btn('compte', L`Continuer`)}${fermerBtn()}`); },
  cnxmode() { E.cn = { nv: E.cn.nv ? '' : '1', m: $('#cm').value.trim(), e: '', code: false }; draw(); },
  cnxretour() { E.cn = { ...E.cn, e: '', code: false }; draw(); },
  cnxtard() { me().sans = 1; draw(); },
  async cnxmail() {
    const m = $('#cm').value.trim(), dire = e => { E.cn = { ...E.cn, m, e, code: false }; draw(); $('#cm')?.focus(); };
    if (!/^\S+@\S+\.\S+$/.test(m)) return dire(L`Vérifiez l’adresse.`);
    $('[data-a="cnxmail"]').textContent = L`Envoi…`;
    try { await cpt.demander(m, E.cn.nv); E.cn = { ...E.cn, m, e: '', code: true }; draw(); $('#cc')?.focus(); }
    catch (e) { console.error(e); dire(/429/.test(e.message) ? L`Trop de codes demandés. Attendez quelques minutes.` : !E.cn.nv && /HTTP 4(00|22)/.test(e.message) ? L`Aucun compte avec cette adresse. Touchez « Créer un compte ».` : L`Le code n’a pas pu être envoyé. Réessayez.`); }
  },
  async cnxcode() {
    const c = $('#cc').value.replace(/\s/g, ''), nv = E.cn.nv;
    $('[data-a="cnxcode"]').textContent = L`Connexion…`;
    try { await cpt.verifier(E.cn.m, c); E.cn = { nv: '', m: '', e: '', code: false }; draw(); synchro.voir(); toast(nv ? L`Compte créé` : L`Vous êtes connecté`); }
    catch (e) { console.error(e); E.cn.e = /user_banned/.test(e.message) ? L`Ce compte est bloqué.` : L`Ce code n’est pas bon ou a expiré.`; draw(); $('#cc')?.focus(); }
  },
  moncompte() { if (!cpt.connecte()) return X.compte(); dlg(`<h1 id="dt">${L`Compte Thanks Bob`}</h1><p>${esc(cpt.etatCompte()?.email || '')}</p>${btn('sortir', L`Se déconnecter`, 'alt')}${btn('effcompte', L`Supprimer mon compte`, 'alt')}${fermerBtn(L`Fermer`)}`); },
  compte(e = '', v = '', nv = '') {
    if (!e && !v && !D.open) E.ensuite = '';
    const f = cpt.fournisseurs();
    dlg(`<h1 id="dt">${nv ? L`Créer un compte` : L`Se connecter`}</h1>${f.map(x => `<button class="btn alt four" data-a="par:${x.id}"><img src="img/apps/${x.id === 'azure' ? 'microsoft' : x.id}.svg" alt="">${L`Continuer avec ${x.n}`}</button>`).join('')}<p>${f.length ? L`Ou recevez un code par mail.` : L`Vous recevrez un code par mail.`}</p><label><b>${L`Adresse mail`}</b><input type="email" id="cm" autocomplete="email" data-nv="${nv}" value="${esc(v)}"></label>${e ? `<p class="err">${e}</p>` : ''}${btn('codemail', L`Recevoir le code`)}${btn(nv ? 'dejala' : 'creer2', nv ? L`J’ai déjà un compte` : L`Créer un compte`, 'alt')}${fermerBtn()}`);
    if (!f.length) $('#cm').focus();
  },
  creer() { E.ensuite = ''; X.compte('', '', '1'); },
  creer2() { X.compte('', $('#cm').value.trim(), '1'); },
  dejala() { X.compte('', $('#cm').value.trim()); },
  async codemail() {
    const m = $('#cm').value.trim(), nv = $('#cm').dataset.nv;
    if (!/^\S+@\S+\.\S+$/.test(m)) return X.compte(L`Vérifiez l’adresse.`, m, nv);
    $('#dlg .btn:not(.four)').textContent = L`Envoi…`;
    try { await cpt.demander(m, nv); X.codeform(m, '', nv); } catch (e) { console.error(e); X.compte(/429/.test(e.message) ? L`Attendez une minute avant de redemander un code.` : !nv && /HTTP 4(00|22)/.test(e.message) ? L`Aucun compte avec cette adresse. Touchez « Créer un compte ».` : L`Le code n’a pas pu être envoyé. Réessayez.`, m, nv); }
  },
  codeform(m, e = '', nv = '') { dlg(`<h1 id="dt">${L`Code reçu par mail`}</h1><p>${L`Envoyé à ${esc(m)}.`}</p><label><b>${L`Code`}</b><input type="text" inputmode="numeric" autocomplete="one-time-code" id="cc" data-m="${esc(m)}" data-nv="${nv}"></label>${e ? `<p class="err">${e}</p>` : ''}${btn('codeok', nv ? L`Créer mon compte` : L`Se connecter`)}${fermerBtn()}`); $('#cc').focus(); },
  async codeok() {
    const f = $('#cc'), m = f.dataset.m, nv = f.dataset.nv, c = f.value.replace(/\s/g, '');
    $('#dlg .btn').textContent = L`Connexion…`;
    try { await cpt.verifier(m, c); connecteOk(nv); } catch (e) { console.error(e); X.codeform(m, /user_banned/.test(e.message) ? L`Ce compte est bloqué.` : L`Ce code n’est pas bon ou a expiré.`, nv); }
  },
  async payer(a) { $('#dlg .btn').textContent = L`Ouverture…`; try { await (a === 'gerer' ? cpt.gerer() : cpt.abonner(a)); } catch (e) { console.error(e); shut(); toast(erreur(e)); } },
  async sortir() { shut(); await cpt.sortir(); draw(1); toast(L`Vous êtes déconnecté`); },
  effcompte() { dlg(`<h1 id="dt">${L`Supprimer votre compte ?`}</h1><p>${cpt.vend() ? `${L`L’abonnement s’arrête tout de suite.`} ` : ''}${synchro.active() ? `${L`La copie en ligne est effacée.`} ` : ''}${L`Vos discussions restent sur cet appareil.`}</p>${btn('effok', L`Supprimer`)}${fermerBtn()}`); },
  async effok() { $('#dlg .btn').textContent = L`Suppression…`; try { await cpt.supprimer(); delete me().sy; shut(); draw(1); toast(L`Compte supprimé`); } catch (e) { console.error(e); shut(); toast(L`Le compte n’a pas pu être supprimé. Réessayez.`); } },
}; };
