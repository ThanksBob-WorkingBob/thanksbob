// Compte : connexion, code reçu par mail, abonnement, suppression du compte.
// Ce sont des actions de boutons (data-a). app.js les réunit dans X et leur passe `o`, ses fonctions,
// et `E`, ses variables qui changent (E.S : les données ; E.busy : la discussion qui répond…).
import { L, REGION } from './langue.js';
import * as cpt from './compte.js';
import { esc } from './texte.js';
import { ic } from './images.js';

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
  offre() { E.ensuite = 'abo'; if (cpt.connecte() && cpt.etatCompte()) return X.abo(); dlg(`<h1 id="dt">${L`Grandes IA`}</h1><p>${L`${cpt.PRIX} par mois pour s’en servir tous les jours, ou ${cpt.PRIX_INTENSIF} avec des IA plus fortes. Sans engagement.`}</p><p>${L`Vos messages sont traités par ${esc(cpt.hebergeurs() || 'Working Bob')} et ne sont gardés nulle part.`}</p><p>${L`Les IA installées restent gratuites.`}</p>${btn('compte', L`Continuer`)}${fermerBtn()}`); },
  cnxretour() { E.cn = { ...E.cn, e: '', code: false }; draw(); },
  async cnxmail() {
    const m = $('#cm').value.trim(), dire = e => { E.cn = { ...E.cn, m, e, code: false }; draw(); $('#cm')?.focus(); };
    if (!/^\S+@\S+\.\S+$/.test(m)) return dire(L`Vérifiez l’adresse.`);
    $('[data-a="cnxmail"]').textContent = L`Envoi…`;
    try { await cpt.demander(m); E.cn = { ...E.cn, m, e: '', code: true }; draw(); $('#cc')?.focus(); }
    catch (e) { console.error(e); dire(/429/.test(e.message) ? L`Trop de codes demandés. Attendez quelques minutes.` : L`Le code n’a pas pu être envoyé. Réessayez.`); }
  },
  async cnxcode() {
    const c = $('#cc').value.replace(/\s/g, '');
    $('[data-a="cnxcode"]').textContent = L`Connexion…`;
    try { await cpt.verifier(E.cn.m, c); E.cn = { m: '', e: '', code: false }; if (cpt.attend()) return X.deuxform(); draw(); synchro.voir(); toast(L`Vous êtes connecté`, 'ok'); }
    catch (e) { console.error(e); E.cn.e = /user_banned/.test(e.message) ? L`Ce compte est bloqué.` : L`Ce code n’est pas bon ou a expiré.`; draw(); $('#cc')?.focus(); }
  },
  moncompte() { if (!cpt.connecte()) return X.compte(); dlg(`<h1 id="dt">${L`Compte`}</h1><p>${esc(cpt.etatCompte()?.email || '')}</p>${btn('mdp', L`Mot de passe`, 'alt')}${btn('deux', L`Double authentification`, 'alt')}${btn('sortir', L`Se déconnecter`, 'alt')}${btn('effcompte', L`Supprimer mon compte`, 'alt')}${fermerBtn(L`Fermer`)}`); },
  // Une adresse, un code : le compte se crée tout seul à la première connexion. Six chiffres écrits ou collés partent sans autre bouton.
  compte(e = '', v = '') {
    if (cpt.attend()) return X.deuxform();
    if (!e && !v && !D.open) E.ensuite = '';
    const f = cpt.fournisseurs();
    dlg(`<h1 id="dt">${L`Se connecter`}</h1>${f.map(x => `<button class="btn alt four" data-a="par:${x.id}"><img src="img/apps/${x.id === 'azure' ? 'microsoft' : x.id}.svg" alt="">${L`Continuer avec ${x.n}`}</button>`).join('')}<p>${f.length ? L`Ou recevez un code par mail.` : L`Vous recevrez un code par mail.`} ${L`Pas encore de compte ? Il se crée tout seul.`}</p><label><b>${L`Adresse mail`}</b><input type="email" id="cm" autocomplete="email" value="${esc(v)}"></label>${e ? `<p class="err">${e}</p>` : ''}${btn('codemail', L`Recevoir le code`)}<button class="lien" data-a="mdpform">${L`J’ai un mot de passe`}</button>${fermerBtn()}`);
    if (!f.length) $('#cm').focus();
  },
  async codemail() {
    const m = $('#cm').value.trim();
    if (!/^\S+@\S+\.\S+$/.test(m)) return X.compte(L`Vérifiez l’adresse.`, m);
    $('#dlg .btn:not(.four)').textContent = L`Envoi…`;
    try { await cpt.demander(m); X.codeform(m); } catch (e) { console.error(e); X.compte(/429/.test(e.message) ? L`Attendez une minute avant de redemander un code.` : L`Le code n’a pas pu être envoyé. Réessayez.`, m); }
  },
  codeform(m, e = '') { dlg(`<h1 id="dt">${L`Code reçu par mail`}</h1><p>${L`Envoyé à ${esc(m)}.`}</p><label><b>${L`Code`}</b><input type="text" inputmode="numeric" autocomplete="one-time-code" id="cc" data-seul="codeok" data-m="${esc(m)}"></label>${e ? `<p class="err">${e}</p>` : ''}${btn('codeok', L`Se connecter`)}${fermerBtn()}`); $('#cc').focus(); },
  async codeok() {
    const f = $('#cc'), m = f.dataset.m, c = f.value.replace(/\s/g, ''); if (f.disabled) return; f.disabled = true;
    $('#dlg .btn').textContent = L`Connexion…`;
    try { await cpt.verifier(m, c); if (cpt.attend()) return X.deuxform(); connecteOk(); } catch (e) { console.error(e); X.codeform(m, /user_banned/.test(e.message) ? L`Ce compte est bloqué.` : L`Ce code n’est pas bon ou a expiré.`); }
  },
  // ---------- Mot de passe : facultatif, pour ne plus attendre de mail ----------
  mdpform(e = '', v = $('#cm')?.value.trim() || E.cn?.m || '') {
    dlg(`<h1 id="dt">${L`Se connecter`}</h1><label><b>${L`Adresse mail`}</b><input type="email" id="cm" autocomplete="username" value="${esc(v)}"></label><label><b>${L`Mot de passe`}</b><input type="password" id="md" autocomplete="current-password"></label>${e ? `<p class="err" role="alert">${e}</p>` : ''}${btn('mdpok', L`Se connecter`)}<button class="lien" data-a="mdpoubli">${L`Pas de mot de passe, ou oublié ? Recevez un code`}</button>${fermerBtn()}`); (v ? $('#md') : $('#cm')).focus();
  },
  mdpoubli() { const v = $('#cm').value.trim(); X.compte('', v); if (/^\S+@\S+\.\S+$/.test(v)) X.codemail(); },
  async mdpok() {
    const m = $('#cm').value.trim(), p = $('#md').value, b = $('#dlg .btn'); if (b.disabled) return; if (!/^\S+@\S+\.\S+$/.test(m)) return X.mdpform(L`Vérifiez l’adresse.`, m); if (!p) return $('#md').focus();
    b.disabled = true; b.textContent = L`Connexion…`;
    try { await cpt.parMotDePasse(m, p); } catch (e) { console.error(e); return X.mdpform(/user_banned/.test(e.message) ? L`Ce compte est bloqué.` : /429/.test(e.message) ? L`Trop d’essais. Attendez quelques minutes.` : /HTTP 4/.test(e.message) ? L`L’adresse ou le mot de passe n’est pas bon.` : L`La connexion n’a pas abouti. Réessayez.`, m); }
    if (cpt.attend()) return X.deuxform(); E.cn = { m: '', e: '', code: false }; connecteOk();
  },
  /** Choisir ou changer le mot de passe. `code` : Supabase veut d'abord un code envoyé par mail. */
  mdp(e = '', code = '') {
    if (!cpt.connecte()) return X.compte();
    dlg(`<h1 id="dt">${L`Mot de passe`}</h1><p>${L`Pour vous connecter sans attendre de mail. Le code par mail marche toujours.`}</p><input type="email" autocomplete="username" value="${esc(cpt.etatCompte()?.email || '')}" hidden><label><b>${L`Nouveau mot de passe`}</b><input type="password" id="md1" autocomplete="new-password" aria-describedby="mda"></label><p class="soft" id="mda">${L`Dix caractères au moins. Une phrase de quelques mots est facile à retenir et difficile à deviner.`}</p><label><b>${L`Encore une fois`}</b><input type="password" id="md2" autocomplete="new-password"></label>${code ? `<label><b>${L`Code reçu par mail`}</b><input type="text" inputmode="numeric" autocomplete="one-time-code" id="mdc"></label>` : ''}${e ? `<p class="err" role="alert">${e}</p>` : ''}${btn('mdpgarde', L`Enregistrer`)}${fermerBtn()}`); $('#md1').focus();
  },
  async mdpgarde() {
    const a = $('#md1').value, c = $('#mdc')?.value.replace(/\s/g, ''), code = $('#mdc') ? '1' : '', b = $('#dlg .btn'); if (b.disabled) return;
    if (a.length < 10) return X.mdp(L`Il faut dix caractères au moins.`, code); if (a !== $('#md2').value) return X.mdp(L`Les deux mots de passe ne sont pas les mêmes.`, code);
    b.disabled = true; b.textContent = L`Enregistrement…`;
    try { await cpt.changerMotDePasse(a, c); shut(); toast(L`Mot de passe enregistré`, 'ok'); }
    catch (e) {
      console.error(e.message); const m = e.message;
      if (/reauthentication_needed/.test(m)) try { await cpt.codeMotDePasse(); X.mdp(L`Votre connexion est ancienne : un code vient de partir par mail. Entrez-le pour finir.`, '1'); $('#md1').value = $('#md2').value = a; return $('#mdc').focus(); } catch (x) { console.error(x.message); return X.mdp(L`Le code n’a pas pu être envoyé. Réessayez.`); }
      X.mdp(/reauthentication|nonce/.test(m) ? L`Ce code n’est pas bon ou a expiré.` : /weak_password/.test(m) ? L`Ce mot de passe est trop facile à deviner. Choisissez-en un autre.` : /same_password/.test(m) ? L`C’est déjà votre mot de passe.` : m === 'compte' ? L`Reconnectez-vous d’abord.` : L`Le mot de passe n’a pas pu être enregistré. Réessayez.`, code);
    }
  },
  // ---------- Double authentification : le code d'une application du téléphone, en plus ----------
  async deux() {
    if (!cpt.connecte()) return X.compte();
    dlg(`<h1 id="dt">${L`Double authentification`}</h1><p class="soft" id="dxa" role="status">${L`Je vérifie…`}</p>${fermerBtn()}`); const la = $('#dxa');
    try { const f = (await cpt.facteurs()).find(x => x.status === 'verified'); if (!la.isConnected) return; if (cpt.attend()) return X.deuxform();
      dlg(`<h1 id="dt">${L`Double authentification`}</h1><p>${f ? L`Activée. À chaque connexion, un code de votre application d’authentification est demandé en plus.` : L`Un code à 6 chiffres, donné par une application de votre téléphone, est demandé en plus à chaque connexion. Même avec votre mot de passe ou votre boîte mail, personne d’autre n’entre.`}</p>${f ? btn('deuxretire:' + f.id, L`Désactiver`, 'alt') : btn('deuxva', L`Activer`)}${fermerBtn(L`Fermer`)}`);
    } catch (e) { console.error(e); if (la.isConnected) la.textContent = L`La vérification n’a pas abouti. Réessayez.`; }
  },
  async deuxva() {
    const b = $('#dlg .btn'); if (b.disabled) return; b.disabled = true;
    try { const f = await cpt.ajouterFacteur(); if (!b.isConnected) return;
      dlg(`<h1 id="dt">${L`Double authentification`}</h1><p>${L`Scannez cette image avec une application d’authentification (Google Authenticator, 1Password, Mots de passe d’Apple…), puis entrez le code qu’elle affiche.`}</p><img class="qrc" src="${esc(f.totp.qr_code)}" alt="${L`Image à scanner`}" width="190" height="190"><p class="soft">${L`Sans appareil photo, tapez cette clé. Gardez-la aussi en lieu sûr : elle remet le code sur un nouveau téléphone.`}</p><p class="qrk"><b id="dxk">${esc(f.totp.secret)}</b><button class="mini" data-a="deuxcopie">${ic('copy')}${L`Copier`}</button></p><label><b>${L`Code à 6 chiffres`}</b><input type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="7" id="c2" data-seul="deuxok" data-f="${esc(f.id)}"></label><p class="err" id="dxe" role="alert" hidden></p>${btn('deuxok', L`Activer`)}${fermerBtn()}`); $('#c2').focus();
    } catch (e) { console.error(e); shut(); toast(/mfa|not_enabled|HTTP 4(04|22)/.test(e.message) ? L`La double authentification n’est pas encore ouverte. Réessayez plus tard.` : L`L’activation n’a pas pu commencer. Réessayez.`, 'alerte'); }
  },
  async deuxcopie() { try { await navigator.clipboard.writeText($('#dxk').textContent); toast(L`Clé copiée`, 'ok'); } catch (e) { console.error(e); } },
  /** Vérifie le code écrit : pour activer, ou pour finir une connexion. */
  async deuxok() {
    const f = $('#c2'), c = f.value.replace(/\D/g, ''), entree = !f.dataset.f, dire = t => { const e = $('#dxe'); if (!f.isConnected) return; e.textContent = t; e.hidden = false; f.disabled = false; f.value = ''; f.focus(); }; if (f.disabled) return; if (c.length !== 6) return dire(L`Le code a 6 chiffres.`); f.disabled = true;
    try { const id = f.dataset.f || (await cpt.facteurs()).find(x => x.status === 'verified')?.id; if (id) await cpt.validerFacteur(id, c); await cpt.actualiser(); }
    catch (e) { console.error(e.message); return e.message === 'compte' ? X.compte(L`Reconnectez-vous d’abord.`) : dire(/HTTP 4/.test(e.message) ? L`Ce code n’est pas bon. Attendez le suivant et réessayez.` : L`La vérification n’a pas abouti. Réessayez.`); }
    if (entree) { E.cn = { m: '', e: '', code: false }; return connecteOk(); } shut(); draw(1); toast(L`Double authentification activée`, 'ok');
  },
  deuxform() { dlg(`<h1 id="dt">${L`Double authentification`}</h1><p>${L`Entrez le code à 6 chiffres de votre application d’authentification.`}</p><label><b>${L`Code à 6 chiffres`}</b><input type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="7" id="c2" data-seul="deuxok"></label><p class="err" id="dxe" role="alert" hidden></p>${btn('deuxok', L`Se connecter`)}<button class="lien" data-a="sortir">${L`Utiliser un autre compte`}</button>${fermerBtn()}`); $('#c2').focus(); },
  deuxretire(id) { dlg(`<h1 id="dt">${L`Désactiver la double authentification ?`}</h1><p>${L`Votre compte sera protégé seulement par votre boîte mail et votre mot de passe.`}</p>${btn('deuxretireok:' + id, L`Désactiver`)}${fermerBtn()}`); },
  async deuxretireok(id) { try { await cpt.retirerFacteur(id); shut(); draw(1); toast(L`Double authentification désactivée`, 'ok'); } catch (e) { console.error(e); shut(); toast(L`La double authentification n’a pas pu être désactivée. Réessayez.`, 'alerte'); } },
  async payer(a) { $('#dlg .btn').textContent = L`Ouverture…`; try { await (a === 'gerer' ? cpt.gerer() : cpt.abonner(a)); } catch (e) { console.error(e); shut(); toast(erreur(e), 'alerte'); } },
  async sortir() { shut(); await cpt.sortir(); draw(1); toast(L`Vous êtes déconnecté`); },
  effcompte() { dlg(`<h1 id="dt">${L`Supprimer votre compte ?`}</h1><p>${cpt.vend() ? `${L`L’abonnement s’arrête tout de suite.`} ` : ''}${synchro.active() ? `${L`La sauvegarde en ligne est effacée.`} ` : ''}${L`Vos discussions restent sur cet appareil.`}</p>${btn('effok', L`Supprimer`)}${fermerBtn()}`); },
  async effok() { $('#dlg .btn').textContent = L`Suppression…`; try { await cpt.supprimer(); delete me().sy; shut(); draw(1); toast(L`Compte supprimé`, 'ok'); } catch (e) { console.error(e); shut(); toast(L`Le compte n’a pas pu être supprimé. Réessayez.`, 'alerte'); } },
}; };
