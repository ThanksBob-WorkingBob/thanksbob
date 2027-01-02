// Projets GitHub : relier son compte, ouvrir un projet, enregistrer les modifications de Bob.
// Ce sont des actions de boutons (data-a). app.js les réunit dans X et leur passe `o`, ses fonctions,
// et `E`, ses variables qui changent (E.S : les données ; E.busy : la discussion qui répond…).
import { L } from './langue.js';
import { BUREAU } from './config.js';
import * as cx from './connexions.js';
import * as cpt from './compte.js';
import * as gh from './github.js';
import { tousGh } from './ensemble.js';
import { PONT, pont } from './dossier.js';
import { ic } from './images.js';
import { esc } from './texte.js';

/** Une panne de GitHub, dite simplement. */
export const panne = e => e.dit ? e.dit : e.message === 'reconnecter' ? L`Votre accès à GitHub a expiré. Reliez-le à nouveau.` :
  e.limite ? L`GitHub reçoit trop de demandes de votre compte. Réessayez dans une heure.` :
  e.status === 403 || e.status === 404 ? L`GitHub refuse l’accès à ce dépôt. Vérifiez que votre clé le contient, avec le droit de le modifier.` :
  L`GitHub ne répond pas. Vérifiez votre connexion et réessayez.`;

export const actionsGithub = (o, E) => { const { $, btn, conv, D, dlg, draw, fermerBtn, go, marque, sauver, shut, start, toast, X } = o;
  const logo = () => marque({ id: 'github', n: 'GitHub' });
  const libre = () => { if (!E.busy && !E.inst) return true; shut(); toast(E.inst ? L`Attendez la fin de l’installation.` : L`Attendez la fin de la réponse.`); return false; };
  let essai = 0, cible = null;
  return {
    // Connexion : celle de l'ordinateur dans l'application de bureau ; ailleurs, la page de GitHub si elle est ouverte dans Supabase, sinon une clé créée par la personne.
    async github() {
      if (cx.relie('github')) return X.projetsgh();
      if (PONT) return X.ghpc();
      if (!cpt.github()) return X.ghcle();
      if (!libre()) return;
      toast(L`Ouverture de ${'GitHub'}…`);
      await sauver();
      try { await cpt.avecGithub(); } catch (e) { console.error(e); X.ghcle(); }
    },
    async ghpc() {
      const n = ++essai; X.ghattend({});
      let k; try { k = await pont('github'); } catch (e) {
        if (n !== essai) return;
        if (e.message !== 'sansgithub') { console.error(e); return X.ghcle(); }
        return dlg(`${logo()}<h1 id="dt">${L`Se connecter à GitHub`}</h1><p>${L`Il manque un outil gratuit de GitHub sur cet ordinateur. Installez-le, puis réessayez.`}</p><a class="btn" href="https://cli.github.com/" target="_blank" rel="noopener">${L`Installer l’outil de GitHub`}</a>${btn('ghpc', L`Réessayer`, 'alt')}${btn('ghcle', L`Utiliser une clé`, 'alt')}${fermerBtn()}`);
      }
      if (n !== essai || !$('#ghw')) return;   // fenêtre fermée entre-temps
      if (!k) return dlg(`${logo()}<h1 id="dt">${L`Se connecter à GitHub`}</h1><p>${L`La connexion n’a pas abouti.`}</p>${btn('ghpc', L`Réessayer`)}${btn('ghcle', L`Utiliser une clé`, 'alt')}${fermerBtn()}`);
      try { k = await cx.confier('github', k); await gh.verifier(k); } catch (e) { console.error(e); return X.ghcle(e.message === 'reconnecter' ? L`GitHub n’accepte pas cette clé.` : panne(e)); }
      await cx.poserCle('github', k); X.projetsgh();
    },
    /** Pendant la connexion : ce qui se passe, et le code à recopier quand GitHub en demande un. */
    ghattend(d) {
      if ((d.code || d.attend) && !$('#ghw')) return;
      dlg(`${logo()}<h1 id="dt">${L`Se connecter à GitHub`}</h1><div id="ghw" role="status"><p>${d.code ? L`Écrivez ce code sur la page de GitHub, puis acceptez.` : d.attend ? L`Acceptez sur la page de GitHub, puis revenez ici.` : L`Connexion…`}</p>${d.code ? `<p class="codegh">${esc(d.code)}</p>` : ''}</div>${btn('ghstop', L`Annuler`, 'alt')}`);
    },
    ghstop() { essai++; pont('githubfin').catch(() => {}); shut(); },
    ghcle(e = '') {
      dlg(`${logo()}<h1 id="dt">${L`Relier GitHub`}</h1><a class="btn alt" data-prend="github" href="${esc(gh.PAGE_CLE)}" target="_blank" rel="noopener">${L`Ouvrir la page de GitHub`}</a><ol class="pas"><li>${L`Dans « Repository access », choisissez « Only select repositories », puis vos dépôts.`}</li><li>${L`Touchez « Generate token », puis copiez la clé.`}</li></ol><label><b>${L`Collez la clé ici`}</b><input type="password" id="gk" autocomplete="off" data-seul="ghcleok"></label>${BUREAU ? `<p class="soft">${L`Copiez la clé, puis revenez ici : Bob la prend tout seul.`}</p>` : ''}${e ? `<p class="err">${e}</p>` : ''}${btn('ghcleok', L`Relier`)}${fermerBtn()}`);
    },
    async ghcleok() {
      let k = $('#gk').value.trim(); if ($('#gk').disabled) return;
      if (!/^(github_pat_|gh[a-z]_)\w{20,}$/.test(k)) return X.ghcle(L`Cette clé n’a pas la bonne forme.`);
      $('#gk').disabled = true; $('[data-a="ghcleok"]').textContent = L`Connexion…`;
      try { k = await cx.confier('github', k); await gh.verifier(k); } catch (e) { console.error(e); return X.ghcle(e.message === 'reconnecter' ? L`GitHub n’accepte pas cette clé.` : panne(e)); }
      await cx.poserCle('github', k); X.projetsgh();
    },
    async projetsgh() {
      if (!cx.relie('github')) return X.github();
      const tete = `<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${L`Ouvrir un dépôt GitHub`}</h1></div>`;
      dlg(`${tete}<p class="soft" id="ghl">${L`Je cherche vos dépôts…`}</p>`, 'feuille');
      const ici = $('#ghl');
      let l; try { l = await gh.projets(); } catch (e) { console.error(e); if (e.message === 'reconnecter') cx.delier('github'); if (ici.isConnected) dlg(`${tete}<p>${panne(e)}</p>${btn(e.message === 'reconnecter' ? 'github' : 'projetsgh', e.message === 'reconnecter' ? L`Relier` : L`Réessayer`)}`, 'feuille'); return; }
      if (!ici.isConnected) return;
      dlg(`${tete}${l.length > 7 ? `<input class="rech" id="ghq" type="search" placeholder="${L`Rechercher`}" aria-label="${L`Rechercher un dépôt`}">` : ''}${l.length ? `<div class="grp">${l.map(d => `<button class="rang" data-a="ghouvre:${esc(d.d)}:${esc(d.b)}">${ic('code')}<span>${esc(d.d.split('/')[1])}<small>${esc(d.d.split('/')[0])}</small></span><i>${ic('next')}</i></button>`).join('')}</div>` : `<p>${L`Aucun dépôt. Ajoutez-en à votre clé sur GitHub.`}</p>`}`, 'feuille');
      const t = $('#dt'); t.tabIndex = -1; t.focus();
      $('#ghq')?.addEventListener('input', e => { const q = e.target.value.toLowerCase(); for (const b of D.querySelectorAll('.rang')) b.hidden = !b.dataset.a.toLowerCase().includes(q); });
    },
    ghouvre(d, b) { shut(); (E.S.at ||= { d: true }).lieu = { d, b, le: Date.now() }; start(); conv().gh = { d, b, ch: {} }; draw(); $('#say')?.focus(); },

    // Rien ne part sur GitHub avant cette fenêtre.
    ghenv(i = 0) {
      const c = conv(), p = tousGh(c?.gh)[+i], l = Object.keys(p?.ch || {});
      if (!l.length || !libre()) return; cible = p;
      const m = c.ms.findLast(g => g.gh)?.q || c.t;
      dlg(`<h1 id="dt">${L`Enregistrer sur GitHub ?`}</h1><div class="details"><p><b>${L`Dépôt`}</b><span>${esc(p.d)}</span></p><p><b>${L`Fichiers`}</b><span>${l.map(f => esc(f) + (p.ch[f].h === null ? ' · ' + L`Retiré` : '')).join('\n')}</span></p></div><label><b>${L`Ce qui change`}</b><input type="text" id="ghm" maxlength="100" value="${esc(m.replace(/\s+/g, ' ').slice(0, 100))}"></label><p class="err" id="ghe" hidden></p>${btn('ghok:', L`Proposer`)}<p class="soft">${L`Le dépôt ne change pas avant votre accord sur GitHub.`}</p>${btn('ghok:1', L`Enregistrer directement`, 'alt')}${fermerBtn()}`);
    },
    async ghok(direct) {
      const c = conv(), p = cible || c.gh, m = $('#ghm').value.trim() || c.t, b = [...D.querySelectorAll('[data-a^="ghok"]')], e0 = $('#ghe');
      b.forEach(x => { x.disabled = true; }); e0.hidden = true;
      const dire = t => { if (e0.isConnected) { e0.textContent = t; e0.hidden = false; b.forEach(x => { x.disabled = false; }); } else toast(t); };
      try {
        const r = await gh.envoyer(p, m, !!direct);
        p.ch = {};
        c.ms.push({ t: (r.direct ? L`C’est enregistré sur GitHub.` : L`La proposition est sur GitHub. Le dépôt changera quand vous l’accepterez.`) + `\n\n[${r.direct ? L`Voir la modification` : L`Relire et accepter`}](${r.url})`, m: 'Bob' }); c.ts = Date.now();
        o.suivrePrs(); if (e0.isConnected) shut();
        if (E.S.conv === c.id && E.S.v === 'chat') draw(); else o.save();
      } catch (e) {
        console.error(e);
        if (e.message === 'reconnecter') { cx.delier('github'); shut(); return X.github(); }
        dire(e.message === 'change' ? L`Quelqu’un a modifié ${e.fichiers.join(', ')} entre-temps. Annulez, puis redemandez la modification.` : panne(e));
      }
    },
    ghannule() {
      const l = tousGh(conv()?.gh).map(g => [g, g.ch]);
      if (!l.length || !libre()) return;
      for (const [g] of l) g.ch = {}; draw(1);
      toast(L`Modifications annulées`, () => { for (const [g, ch] of l) g.ch = ch; draw(1); });
    },
  };
};
