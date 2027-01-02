// Onglet IA : installer, choisir, supprimer une IA ; Mistral 5 ; serveur d’IA.
// Ce sont des actions de boutons (data-a). app.js les réunit dans X et leur passe `o`, ses fonctions,
// et `E`, ses variables qui changent (E.S : les données ; E.busy : la discussion qui répond…).
import { L } from './langue.js';
import { BUREAU } from './config.js';
import { MISTRAL, MISTRAL5, depuisLien } from './modeles.js';
import * as moteur from './moteur.js';
import { feter } from './bob.js';
import { esc } from './texte.js';
import { estRef, lacher, origine, poserApres } from './coffre.js';
import { prixDe } from './actions-conso.js';

export const actionsIa = (o, E) => { const { $, besoin, btn, chez, conv, D, dit, dlg, draw, fermerBtn, fermerSuivi, go, go1, installer, me, mod, mod_, pic, pourcent, shut, suivi, toast, trop, X } = o; return {
  use(id) {
    const x = mod_(id), h = E.have.has(id), u = mod()?.id === id;
    dlg(`${pic(x)}<h1 id="dt">${esc(x.n)}</h1>${x.p ? `<p>${esc(x.p)}</p>` : ''}<dl><dt>${x.nuage ? L`Hébergé par` : L`Éditeur`}</dt><dd>${esc(x.e)}</dd>${x.serveur || x.perso ? '' : `<dt>${L`Licence`}</dt><dd>` + (x.lic || 'Apache 2.0') + '</dd>'}${x.mo ? `<dt>${L`Taille`}</dt><dd>${go1(x.mo)}</dd><dt>${L`Mémoire conseillée`}</dt><dd>${L`${x.ram} Go`}</dd>` : ''}<dt>${L`Lit`}</dt><dd>${x.vue ? L`Texte et photos` : L`Texte`}</dd></dl>${x.serveur ? `<p>${L`Vos messages sont envoyés à ${esc(chez(x, L`ce serveur`))}. ${x.nuage ? L`Ils ne sont gardés nulle part.` : L`Working Bob ne les garde pas.`}`}</p>` : ''}${u ? '' : x.serveur || h ? btn('yes:' + id, L`Utiliser`) : E.inst ? `<p>${L`Installation en cours : ${pourcent()}`}</p>${E.inst.id === id ? btn('arret', L`Annuler l’installation`, 'alt') : ''}` : btn('dl:' + id, L`Installer`)}${h ? btn('unin:' + id, L`Désinstaller`, 'alt') : ''}${x.pro ? prixDe(x) : ''}${x.pro ? btn('pro:' + x.pro, L`Changer de clé`, 'alt') + btn('pronon:' + x.pro, L`Retirer ${x.chez}`, 'alt') : x.chez && !x.nuage ? btn('mistral', L`Changer de clé`, 'alt') + btn('misnon', L`Retirer Mistral 5`, 'alt') : ''}${x.perso && !h && !E.inst ? btn('oublier:' + id, L`Retirer de la liste`, 'alt') : ''}${btn('shut', L`Fermer`, 'alt')}`);
  },
  yes(id) { shut(); me().model = id; if (E.retour && conv()) { E.retour = false; go('chat'); } else draw(1); },
  dl(id, oui) {
    shut(); const x = mod_(id), p = me(), ac = E.S.v === 'wel', neuve = !E.have.has(id);
    // Une IA trop grande pour l'appareil risque de ne jamais s'ouvrir : on le dit avant de télécharger plusieurs Go.
    if (!oui && neuve && trop(x)) return dlg(`${pic(x)}<h1 id="dt">${esc(x.n)}</h1><p>${L`Cette IA est sans doute trop grande pour cet appareil : elle risque de ne pas s’ouvrir.`}</p>${btn('shut', L`Choisir une autre IA`)}${btn('dl:' + id + ':oui', L`Installer quand même`, 'alt')}`);
    return installer(x, () => {
      if (neuve) feter();
      p.model = id; if (p.r === 'enfant' && !p.allow.includes(id)) p.allow.push(id);
      const suivait = fermerSuivi();
      if (ac && E.S.v === 'wel') E.S.fini = id;
      // La question attendait cette IA : elle part toute seule. Une photo sans complément redemande simplement de l'installer.
      else if (me() === p && !E.busy && (suivait || !neuve && x.vue) && ['home', 'chat'].includes(E.S.v) && (E.brouillon.trim() || E.piece) && !(E.piece?.image && x.vue && !E.havueSet.has(id))) X.send();
      else toast(E.piece?.image && x.vue && !E.havueSet.has(id) ? L`L’installation s’est arrêtée. Relancez-la : elle reprendra où elle en était.` : dit(x), 'alerte');
    });
  },
  vite(id) { if (E.travail) return toast(L`Attendez la fin de la réponse.`); X.dl(id); if (E.inst?.id === id) suivi(); },
  besoin(k) { besoin(!k); },
  arret() { shut(); E.inst?.stop.abort(); },
  voirimg() { X.go('mod'); E.mf = 'img'; draw(1); },
  toutes() { E.tv = true; draw(); },
  async unin(id) { if (E.travail) return toast(L`Attendez la fin de la réponse.`); dlg(`<h1 id="dt">${L`Désinstaller ${esc(mod_(id).n)} ?`}</h1>${btn('uninok:' + id, L`Désinstaller`)}${fermerBtn()}`); },
  async uninok(id) { shut(); await moteur.supprimer(mod_(id)); E.have.delete(id); E.havueSet.delete(id); draw(1); },
  oublier(id) { shut(); E.S.perso = E.S.perso.filter(x => x.id !== id); draw(1); },
  plus(e = '', v = '') { dlg(`<h1 id="dt">${L`Ajouter une IA`}</h1><label><b>${L`Lien Hugging Face d’un fichier GGUF`}</b><input type="url" id="lien" value="${esc(v)}" placeholder="https://huggingface.co/…"></label>${e ? `<p class="err">${e}</p>` : ''}${btn('lienok', L`Ajouter`)}${btn('ciplus', L`Avec une clé API`, 'alt')}${me().mis ? '' : btn('mistral', L`Ajouter Mistral 5`, 'alt')}${fermerBtn()}`); $('#lien').focus(); },
  lienok() { const v = $('#lien').value, x = depuisLien(v); if (!x) return X.plus(L`Ce lien ne mène pas à un fichier GGUF.`, v); if (!mod_(x.id)) E.S.perso.push(x); E.mf = ''; shut(); draw(1); X.use(x.id); },
  mistral(e = '') {
    dlg(`${pic(MISTRAL5[0])}<h1 id="dt">${L`Ajouter Mistral 5`}</h1><p>${L`Cette IA est trop grande pour cet appareil. Elle marche chez Mistral, avec votre compte.`}</p><ol class="pas"><li><a data-prend="mistral" href="https://console.mistral.ai/api-keys" target="_blank" rel="noopener">${L`Créez une clé chez Mistral`}</a></li><li>${L`Copiez-la, puis collez-la ici.`}</li></ol><label><b>${L`Clé Mistral`}</b><input type="password" id="mk" autocomplete="off" data-seul="misok"></label>${BUREAU ? `<p class="soft">${L`Copiez la clé, puis revenez ici : Bob la prend tout seul.`}</p>` : ''}${e ? `<p class="err">${e}</p>` : ''}<p class="soft">${L`Mistral reçoit vos messages et vous facture, moins d’un centime par question en général. Il peut s’en servir pour améliorer ses IA :`} <a href="https://admin.mistral.ai" target="_blank" rel="noopener">${L`refusez dans son menu Privacy`}</a>.</p>${btn('misok', L`Ajouter`)}${fermerBtn()}`);
  },
  async misok() {
    const c = $('#mk').value.trim(), p = me(); if (!c) return X.mistral(L`Collez votre clé.`);
    const b = D.querySelector('[data-a=misok]'); b.disabled = $('#mk').disabled = true; b.textContent = L`Vérification…`;
    try {
      const [r, l] = await poserApres(c, [origine(MISTRAL)], 'Mistral', 'mis/' + p.id, async r => moteur.modelesServeur(MISTRAL, r), { i: 'mistral' }), a = MISTRAL5.filter(x => l.includes(x.api));
      if (!a.length || !D.open || !D.contains(b)) { lacher(r); if (!D.open || !D.contains(b)) return; }
      if (!a.length) return X.mistral(L`Ce compte ne donne pas accès à Mistral 5.`);
      p.mis = { cle: r, l: a.map(x => x.api) }; p.model = a[0].id; E.mf = E.ms = ''; shut(); go('mod'); toast(L`Mistral 5 est disponible`, 'ok');
    } catch (e) { if (D.contains(b)) X.mistral(/HTTP 40[13]/.test(e.message) ? L`Mistral a refusé cette clé.` : L`Mistral ne répond pas. Réessayez.`); }
  },
  misnon() { shut(); lacher(me().mis?.cle); delete me().mis; draw(1); toast(L`Mistral 5 retiré`, 'ok'); },
  srv(e = '', u = E.S.srv?.url || 'http://localhost:11434', c = E.S.srv?.cle || '') { dlg(`<h1 id="dt">${L`Serveur d’IA`}</h1><p>${L`Pour utiliser de grandes IA : Ollama sur votre PC, ou un hébergeur. Vos messages lui seront envoyés.`}</p><label><b>${L`Adresse`}</b><input type="url" id="su" value="${esc(u)}" placeholder="http://localhost:11434"></label><label><b>${L`Clé, si le serveur en demande une`}</b><input type="password" id="sk" value="${esc(estRef(c) ? '' : c)}" placeholder="${estRef(c) ? L`Clé déjà enregistrée` : ''}" autocomplete="off"></label>${e ? `<p class="err">${e}</p>` : ''}${btn('srvok', L`Se connecter`)}${E.S.srv ? btn('srvnon', L`Déconnecter`, 'alt') : ''}${fermerBtn()}`); },
  async srvok() { const u = $('#su').value.trim(), av = E.S.srv, c = $('#sk').value.trim() || (estRef(av?.cle) && origine(av.url) === origine(u) ? av.cle : ''); if (!/^https?:\/\/./.test(u)) return X.srv(L`L’adresse doit commencer par http:// ou https://.`, u, c); if (location.protocol === 'https:' && /^http:/.test(u) && !/^http:\/\/(localhost|127\.0\.0\.1)\b/.test(u)) return X.srv(L`Cette adresse doit commencer par https://. Seul ce PC (localhost) peut s’en passer.`, u, c); $('#dlg .btn').textContent = L`Connexion…`; try { const [r, l] = await poserApres(c, [origine(u)], new URL(u).host, 'srv/ia', async r => { const l = await moteur.modelesServeur(u, r); if (!l.length) throw new Error('vide'); return l; }, { http: true }); if (av?.cle !== r) lacher(av?.cle); E.S.srv = { url: u, cle: r, l: [...l], vues: l.vues }; shut(); E.mf = ''; go('mod'); toast(L`Serveur connecté`, 'ok'); } catch (e) { X.srv(/HTTP 40[13]/.test(e.message) ? L`Le serveur a refusé la clé.` : L`Ce serveur ne répond pas. Il doit être allumé et autoriser cette page.`, u, c); } },
  srvnon() { lacher(E.S.srv?.cle); E.S.srv = null; shut(); draw(1); },
}; };
