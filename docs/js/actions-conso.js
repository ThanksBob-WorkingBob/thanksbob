// IA branchées avec la clé de la personne, et ce qu'elles consomment : tokens, dépenses, limite du mois, contexte de la discussion.
// Ce sont des actions de boutons (data-a). app.js les réunit dans X et leur passe `o`, ses fonctions,
// et `E`, ses variables qui changent (E.S : les données ; E.busy : la discussion qui répond…).
import { L, REGION, elider } from './langue.js';
import { BUREAU } from './config.js';
import * as pro from './pro.js';
import * as moteur from './moteur.js';
import * as cx from './connexions.js';
import * as dehors from './dehors.js';
import { pont } from './dossier.js';
import { ic } from './images.js';
import { esc } from './texte.js';

export const lignesPrix = id => { const p = pro.prix(id); return p ? [[L`Envoyés`, p[0]], [L`Relus`, p[1]], [L`Reçus`, p[3]]] : null; };
/** Prix d'une IA, dans sa fiche. */
export const prixDe = x => { const l = lignesPrix(x.api); return `<p class="soft">${l ? L`Prix pour un million de tokens :` + ' ' + l.map(([t, n]) => `${t.toLowerCase()} ${pro.argent(n)}`).join(', ') + '. ' + L`Relevé le ${new Date(pro.RELEVE).toLocaleDateString(REGION)}.` : elider(L`Prix inconnu ici : voyez le site de ${x.chez}.`, x.chez)}</p>`; };

export const actionsConso = (o, E) => { const { $, btn, conv, D, dlg, draw, fermerBtn, me, mod, pic, sauver, shut, toast, X } = o;
  const tete = t => `<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${t}</h1></div>`;
  const rang = (t, v) => `<p><b>${t}</b><span>${v}</span></p>`;
  const champ = (f, e) => `<label><b>${f ? L`Collez votre clé` : L`Collez une clé, Bob reconnaît l’IA`}</b><input type="password" id="pk" autocomplete="off" data-seul="prook${f ? ':' + f : ''}"></label>${BUREAU && f && f !== 'openrouter' ? `<p class="soft">${L`Copiez la clé, puis revenez ici : Bob la prend tout seul.`}</p>` : ''}<p class="soft" id="pkw" role="status" hidden></p><p class="err"${e ? '' : ' hidden'}>${esc(e)}</p>`;
  o.champCle = champ;
  return {
    // Le moins de gestes possible : une clé collée se relie toute seule ; OpenRouter se relie sans clé, par sa page de connexion.
    /** Claude et ChatGPT : d'abord le compte déjà payé, par l'outil de son éditeur ; la clé reste possible. Les autres IA : la clé. */
    pro(f, e = '') {
      const k = !e && o.compteIa(f); if (!k) return X.procle(f, e);
      const n = { claude: 'Claude', codex: 'ChatGPT' }[k], p = pro.PRO[f], la = E.S.at?.['cli' + k], cle = pro.acces(E.S.cur, f), carte = (a, t, s, x = '') => `<button class="relc${x}" data-a="${a}"><b>${t}</b><span>${s}</span></button>`;
      dlg(`${pic({ n, e: p.n })}<h1 id="dt">${L`Relier ${n}`}</h1>${la ? `<p>${L`Connecté avec votre abonnement.`}</p>${btn('ciok:cli-' + k, L`Utiliser ${n}`)}${btn('cliconnecte:' + k, L`Reconnecter`, 'alt')}${btn('cliactive:' + k, L`Déconnecter`, 'alt')}` : carte('cliactive:' + k, L`Avec mon compte ${n}`, elider(L`Votre abonnement déjà payé, sans rien de plus. Vous vous connectez sur la page de ${p.n}.`, p.n), ' un')}${carte('procle:' + f, cle ? L`Ma clé API est reliée` : L`Avec une clé API`, cle ? L`La voir ou la retirer` : L`Payée à part, selon l’usage`)}${fermerBtn()}`);
    },
    procle(f, e = '') {
      
      const p = pro.PRO[f], la = pro.acces(E.S.cur, f); if (f === 'openrouter' && !la && !e) return X.openrouter();
      dlg(`${pic({ n: p.f, e: p.n })}<h1 id="dt">${la ? L`Relié à ${p.n}` : L`Relier ${p.n}`}</h1>${champ(f, e)}<p class="soft">${p.url ? L`${p.n} reçoit vos messages et vous facture selon votre compte. La clé reste sur cet appareil.` + (f === 'openrouter' ? ' ' + L`OpenRouter les transmet à l’hébergeur de l’IA choisie.` : f === 'google' || f === 'mistral' ? ' ' + L`Avec un compte gratuit, vos messages peuvent servir à améliorer ses IA.` : '') : L`${p.n} reçoit vos messages et vous facture au token. Un abonnement ${p.f === 'GPT' ? 'ChatGPT' : 'Claude'} ne suffit pas : la clé a son propre crédit. Elle reste sur cet appareil.` + (o.compteIa(f) ? '' : ' ' + L`Pour utiliser votre abonnement, prenez Working Bob sur ordinateur.`)}</p>${f === 'openrouter' ? btn('openrouter', L`Continuer avec ${p.n}`) : `<a class="btn${la ? ' alt' : ''}" data-prend="${f}" href="${p.cles}" target="_blank" rel="noopener">${L`Créer ma clé chez ${p.n}`}</a>`}${la ? btn('pronon:' + f, L`Retirer la clé`, 'alt') : ''}${fermerBtn()}`);
      if (innerWidth >= 900) $('#pk').focus();
    },
    /** Sans fournisseur : la clé dit elle-même d'où elle vient. */
    prook(f) {
      const t = $('#pk'), c = t.value.trim(); if (t.disabled || !c) return;
      const de = f || pro.deviner(c); if (!pro.PRO[de] || !pro.PRO[de].forme.test(c)) return f ? X.procle(f, L`Cette clé n’a pas la bonne forme.`) : X.ciplus(L`Bob ne reconnaît pas cette clé. Choisissez son IA ci-dessous.`);
      t.disabled = true; $('#pkw').textContent = L`Connexion…`; $('#pkw').hidden = false;
      return X.brancher(de, c);
    },
    async brancher(f, c, qui = E.S.cur) {
      const p = pro.PRO[f], t = $('#pk');
      try {
        const l = await pro.relier(qui, f, c, async r => { const l = await pro.verifier(f, r); if (!l.length) throw new Error('vide'); return l; }, (cle, l) => ({ cle, l })); if (E.S.cur !== qui) return;
        if (me().model !== 'auto') me().model = 'p-' + encodeURIComponent(pro.conseillee(l).id); if (t && D.contains(t)) shut(); draw(1); toast(L`${p.f} est prêt`, 'ok');
      } catch (e) { console.error(e.message); if (!t || D.contains(t)) X.procle(f, e.message === 'vide' ? L`Cette clé ne donne accès à aucune IA.` : e.dit ? e.dit : e.status === 401 ? L`${p.n} a refusé cette clé.` : pro.panne(e, f)); }
    },
    async openrouter() {
      if (E.travail || E.inst) { shut(); return toast(E.inst ? L`Attendez la fin de l’installation.` : L`Attendez la fin de la réponse.`); }
      toast(L`Ouverture de ${'OpenRouter'}…`); await sauver(); await cx.relierOpenRouter();
    },
    pronon(f) { shut(); pro.poser(E.S.cur, f, null); draw(1); toast(L`Clé retirée de cet appareil`, 'ok'); },
    conso(i) {
      const g = conv()?.ms[i], u = g?.u; if (!u) return;
      dlg(`${tete(L`Cette réponse`)}<div class="details">${rang('IA', esc(g.m || u.id))}${rang(L`Tokens envoyés`, Math.round(u.i + u.w).toLocaleString(REGION))}${u.c ? rang(L`Tokens relus, moins chers`, u.c.toLocaleString(REGION)) : ''}${rang(L`Tokens reçus`, u.o.toLocaleString(REGION))}${rang(L`Coût estimé`, u.d === null ? L`Prix inconnu` : u.d ? pro.argent(u.d) : String(u.id).startsWith('cli-') ? L`Compris dans votre abonnement` : L`Gratuit`)}</div><p class="soft">${u.env ? L`Cette IA ne donne pas ses chiffres : ils sont estimés d’après la longueur du texte.` + ' ' : ''}</p>${btn('rg:usage', L`Voir toute la consommation`, 'alt')}`, 'feuille');
    },
    contexte() {
      const c = conv(), x = c && o.ctxDe(c); if (!x) return toast(L`Posez d’abord une question.`);
      const t = x.sy + x.dis + x.fic, l = [['dis', L`Discussion et demande`, x.dis], ['fic', x.cli ? L`Fichiers, outils et instructions` : L`Fichiers et outils`, x.fic], ...x.cli ? [] : [['sy', L`Instructions de Bob`, x.sy], ['res', L`Place gardée pour la réponse`, x.res]]], libre = Math.max(0, x.max - t - x.res), auto = E.S.at?.compact, abo = /^cli-(claude|codex)/.exec(c.ms.findLast(g => !g.me && g.u)?.u.id || '')?.[1], pts = abo ? dehors.parts(c, E.S.chats, abo) : [];
      dlg(`${tete(L`Contexte`)}<p class="soft">${L`Estimé à la dernière réponse.`}</p><p class="ctxt"><b>${t >= x.max ? L`Plein` : L`${t / x.max < .01 ? '< 1' : Math.round(t / x.max * 100)} % utilisés`}</b><span>${pro.nombre(t)} / ${pro.nombre(x.max)}</span></p><div class="ctxb">${l.map(([k, , n]) => `<i class="${k}" style="flex:${n / x.max}"></i>`).join('')}<i style="flex:${libre / x.max}"></i></div><ul class="ctxl">${[...l, ['', L`Libre`, libre]].map(([k, n, v]) => `<li><i class="${k}"></i><span>${n}</span><b>${pro.nombre(v)}</b></li>`).join('')}</ul>${pts.length ? `<h2>${L`Votre abonnement`}</h2><p class="soft">${L`Ce que cette discussion a pris dans vos limites. C’est une estimation.`}</p><ul class="ctxl part">${pts.map(([n, p]) => `<li><i></i><span>${n}</span><b>${p < 1 ? L`moins de 1 %` : L`environ ${Math.round(p)} %`}</b></li>`).join('')}</ul>` : ''}${c.ms.length > 3 && !E.busy ? btn('compacter', L`Résumer la discussion`, 'alt') + `<p class="soft">${L`L’IA garde un résumé à la place du début : les réponses suivantes coûtent moins. Vos messages restent affichés.`}</p>` : ''}${o.tog('ctxauto', auto, L`Résumer toute seule une discussion presque pleine`, L`À 80 % du contexte, Bob résume le début avant de répondre. Cela coûte une requête de plus.`)}`, 'feuille');
    },
    async compacter() {
      const c = conv(), x = mod(), n = c.ms.length, trop = E.plein(x); if (E.busy || !x) return; if (trop) return toast(trop);
      const b = $('[data-a="compacter"]'); if (b) { b.disabled = true; b.textContent = L`Je résume…`; } else toast(L`Je résume…`); const s = new AbortController(), finir = E.occuper(c, x, s);
      try {
        await o.resumer(c, x, n, s.signal);
        toast(L`Discussion résumée`, 'ok');
      } catch (e) { console.error(e.message); if (!s.signal.aborted) toast(e.dit || (x.pro ? pro.panne(e, x.pro) : L`Le résumé n’a pas marché. Réessayez.`), 'alerte'); }
      finir(); if (b && D.contains(b)) shut(); draw(1);
    },
    budget(e = '', v = me().bud || '') { dlg(`<h1 id="dt">${L`Limite du mois`}</h1><p>${L`Bob s’arrête avant d’envoyer une nouvelle demande quand l’estimation atteint ce montant.`}</p><label><b>${L`Montant en dollars`}</b><input type="text" inputmode="decimal" id="bu" value="${esc(v)}" placeholder="20"></label>${e ? `<p class="err" role="alert">${e}</p>` : ''}<p class="soft">${L`C’est une estimation faite sur cet appareil. Fixez aussi une limite chez Anthropic ou OpenAI.`}</p>${btn('budok', L`Enregistrer`)}${me().bud ? btn('budok:0', L`Retirer la limite`, 'alt') : ''}${fermerBtn()}`); $('#bu').focus(); },
    budok(z) { const v = z === '0' ? '0' : $('#bu').value.trim().replace(/[\s$]/g, '').replace(',', '.'), n = /^\d+(\.\d+)?$/.test(v) ? +v : NaN; if (!(n >= 0) || !n && z !== '0') return X.budget(v ? L`Écrivez un montant plus grand que zéro, par exemple 20.` : L`Écrivez d’abord un montant, par exemple 20.`, $('#bu').value); if (n) me().bud = Math.round(n * 100) / 100; else delete me().bud; shut(); draw(1); },
    consovue(k, v) { E.S.cv = { ...typeof E.S.cv === 'object' && E.S.cv, [k]: v }; draw(1); },
    ctxauto() { X.rgatb('compact'); X.contexte(); },
    consomaj() { dehors.perime(); draw(1); },
    /** Compter aussi ce que Claude Code et Codex font hors de Bob : la fenêtre de l'ordinateur demande l'accord. */
    consodehors() { o.releverDehors(true); },
    /** Un compte Anthropic ou OpenAI entier : il faut une clé d'administration, gardée chiffrée par l'ordinateur. */
    comptecle(f, e = '') {
      const p = pro.PRO[f], la = dehors.etat().cles.includes(f), u = { anthropic: 'https://platform.claude.com/settings/admin-keys', openai: 'https://platform.openai.com/settings/organization/admin-keys' }[f];
      dlg(`<h1 id="dt">${L`Compte ${p.n} entier`}</h1><p>${L`Pour compter tout ce que vos clés ${p.n} consomment, même dans d’autres applications, ${p.n} demande une clé d’administration.`}</p><p class="soft">${L`Cette clé peut gérer votre compte. Working Bob s’en sert seulement pour lire les chiffres d’utilisation. Elle reste sur cet ordinateur, chiffrée.`}${f === 'anthropic' ? ' ' + L`Anthropic la réserve aux comptes qui ont créé une organisation.` : ''}</p><a class="btn alt" href="${u}" target="_blank" rel="noopener">${L`Créer la clé chez ${p.n}`}</a><label><b>${L`Collez votre clé`}</b><input type="password" id="cck" autocomplete="off" data-seul="comptecleok:${f}"></label><p class="err" role="alert"${e ? '' : ' hidden'}>${esc(e)}</p>${btn('comptecleok:' + f, L`Relier`)}${la ? btn('comptecleno:' + f, L`Ne plus compter ce compte`, 'alt') : ''}${fermerBtn()}`); $('#cck').focus();
    },
    async comptecleok(f) {
      const c = $('#cck').value.trim(), b = $('#dlg [data-a^="comptecleok"]'); if (!c) return X.comptecle(f, L`Collez votre clé`); b.disabled = true; b.textContent = L`Connexion…`;
      try { await pont('usagecle', f, c); } catch (e) { if (D.open) X.comptecle(f, e.dit); return; }
      shut(); toast(L`${pro.PRO[f].n} est relié`, 'ok'); o.releverDehors();
    },
    async comptecleno(f) { try { await pont('usagecle', f, ''); } catch (e) { toast(e.dit, 'alerte'); } shut(); o.releverDehors(); },
  };
};
