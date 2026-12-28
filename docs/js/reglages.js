// Pages de réglages. Les choses propres à une personne sont gardées dans son profil (moi()), le reste dans S.
import { APPLE, BUREAU, NATIF, VERSION } from './config.js';
import { L, LANGUE, LANGUES, REGION, changerLangue, enumerer } from './langue.js';
import { ETAPES, SOURCE, bilan, litres } from './eau.js';

const mois = () => new Date().toISOString().slice(0, 7), jour = () => new Date().toLocaleDateString('sv');
export const compter = (p, nom) => { const u = p.us?.mo === mois() ? p.us : p.us = { mo: mois(), n: 0, m: {} }; u.n++; u.m[nom] = (u.m[nom] || 0) + 1; };

// ---------- Votre Bob : ce que l'IA doit respecter ----------
export const preferences = (p, code) => [
  p.lg === 'court' ? L`Réponds en trois phrases au plus.` : p.lg === 'long' ? L`Donne une réponse détaillée, avec des exemples.` : '',
  p.ton === 'direct' ? L`Sois direct, sans formule de politesse.` : p.ton === 'doux' ? L`Sois encourageant et rassurant.` : '',
  p.note ? `${L`Souhaits de la personne :`}\n` + p.note : '',
  code && p.ncode ? `${L`Souhaits pour ses projets :`}\n` + p.ncode : '',
].filter(Boolean).join('\n');

// ---------- Notifications ----------
const NOTIF = APPLE || 'Notification' in window;
const permise = async () => APPLE ? (webkit.messageHandlers.thanksbob.postMessage({ notifier: '' }), true) : NOTIF && (await Notification.requestPermission()) === 'granted';
export const avertir = async texte => {
  if (!document.hidden) return;
  if (APPLE) return webkit.messageHandlers.thanksbob.postMessage({ notifier: texte });
  if (!NOTIF || Notification.permission !== 'granted') return;
  const o = { icon: 'img/web-192.png', tag: 'thanksbob' }, r = BUREAU ? null : await navigator.serviceWorker?.getRegistration();
  try { r ? await r.showNotification(texte, o) : new Notification(texte, o); } catch (e) { console.error(e); }
};

// ---------- Voix ----------
export const voix = () => { try { return speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith(LANGUE)); } catch { return []; } };
export const phrase = (texte, S) => {
  const u = new SpeechSynthesisUtterance(texte), v = voix().find(x => x.voiceURI === S.vx);
  u.lang = REGION; u.rate = +S.vit || .95; if (v) u.voice = v;
  return u;
};

export const tempsFini = p => p.r === 'enfant' && p.max > 0 && p.t?.j === jour() && p.t.s >= p.max * 60;

/** o : outils de app.js. Rend les pages (V) et leurs actions (X). */
export function reglages(o) {
  const { page, btn, ligne, tog, seg, ic, esc, dlg, shut, fermerBtn, draw, toast, rond, bob, go1, code, cpt, A } = o;
  const moi = () => o.moi();
  const rang = (a, i, t, v = '', c = '') => `<button class="rang ${c}" data-a="${a}">${ic(i)}<span>${t}</span>${v ? `<em>${esc(v)}</em>` : ''}${c ? '' : `<i>${ic('next')}</i>`}</button>`;
  const grp = (...l) => l.some(Boolean) ? `<div class="grp">${l.join('')}</div>` : '';
  const info = (t, v) => `<div class="item info"><span><b>${esc(t)}</b></span><span class="soft">${esc(v)}</span></div>`;
  const zone = (k, t, ex) => `<label><b>${t}</b><textarea class="zone" data-p="${k}" rows="4" maxlength="400" placeholder="${ex}">${esc(moi()[k] || '')}</textarea></label>`;
  const roles = { parent: L`Principal`, adulte: L`Adulte`, enfant: L`Enfant` };
  const abo = () => cpt.vend() ? ligne('abo', L`Mon abonnement`, cpt.etatCompte()?.actif ? L`${cpt.etatCompte().part} % utilisés ce mois-ci` : L`Pour les grands modèles`) : '';
  const taille = l => l.reduce((n, x) => n + (x.mo || 0), 0);

  const eau = () => {
    const l = moi().eau || 0, b = bilan(l), pc = Math.floor(b.part * 100);
    return `<b class="nb">${litres(l)}</b><span>${L`d’eau économisés, environ`}</span><span class="jauge" role="progressbar" aria-label="${L`Avancement vers ${b.suite ? b.suite[1] : L`la dernière étape`}`}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pc}"><i style="width:${l ? Math.max(3, pc) : 0}%"></i></span><b>${b.texte || (o.kid() ? L`Pose une question à une IA installée pour commencer` : L`Posez une question à une IA installée pour commencer`)}</b>${b.suite ? `<small>${L`Prochaine étape : ${b.suite[1]}, ${litres(b.suite[0])}`}</small>` : ''}`;
  };

  const P = {
    eau() {
      const l = moi().eau || 0;
      return page(`<h1>${L`Eau économisée`}</h1><div class="eau">${eau()}</div><h2>${L`Les étapes`}</h2>${ETAPES.map(e => `<div class="item info${l >= e[0] ? '' : ' avenir'}"><span><b>${e[1][0].toUpperCase() + e[1].slice(1)}</b></span><span class="soft">${l >= e[0] ? L`Atteint` : litres(e[0])}</span></div>`).join('')}<h2>${L`D’où vient ce chiffre ?`}</h2><p>${L`C’est une estimation. Une grande IA en ligne utilise environ 45 mL d’eau pour une réponse d’une page, selon ${`<a href="${SOURCE}" target="_blank" rel="noopener">`}une étude de Mistral avec l’ADEME${'</a>'}. Le compteur ajoute cette eau, selon la longueur du texte, chaque fois qu’une IA installée sur cet appareil répond.`}</p><p>${L`D’autres IA en ligne en utilisent moins. L’électricité de votre appareil demande aussi un peu d’eau, qui n’est pas déduite ici.`}</p>`);
    },
    compte() {
      const S = o.S(), p = moi();
      return page(`<h1>${L`Compte`}</h1>${cpt.pret() && !o.kid() ? cpt.connecte() ? ligne('moncompte', cpt.etatCompte()?.email || L`Compte Thanks Bob`, L`Connecté`) + o.synchro.ligne() : `<p class="sous">${L`Mode limité, sans compte. Connectez-vous pour Internet, vos applications, les IA en ligne et les comparaisons.`}</p>` + ligne('compte', L`Se connecter`, L`Compte Thanks Bob`) + ligne('creer', L`Créer un compte`, L`Gratuit, avec votre adresse mail`) : ''}<label><b>${L`Prénom`}</b><input type="text" data-n="${p.id}" value="${esc(p.n)}" maxlength="20"></label><h2>${L`Profils`}</h2>${S.people.map(x => ligne('pers:' + x.id, x.n, roles[x.r])).join('')}${ligne('add:adulte', L`Ajouter un adulte`, '', `<span class="end">${ic('plus')}</span>`)}${ligne('add:enfant', L`Ajouter un enfant`, '', `<span class="end">${ic('plus')}</span>`)}${S.code ? `<h2>${L`Sécurité`}</h2>${ligne('codenv', L`Changer le code parent`)}` : ''}`);
    },
    facture() {
      return page(`<h1>${L`Facturation`}</h1>${info(L`Formule`, cpt.etatCompte()?.actif ? L`Abonnement` : L`Gratuite`)}${abo()}<p class="sous">${L`Les IA installées sur cet appareil sont gratuites et sans limite.`}</p>`);
    },
    usage() {
      const S = o.S(), p = moi(), u = p.us?.mo === mois() ? p.us : { n: 0, m: {} }, l = o.installes();
      return page(`<h1>${L`Utilisation`}</h1><h2>${L`Ce mois-ci`}</h2>${info(L`Réponses`, u.n)}${Object.entries(u.m).sort((a, b) => b[1] - a[1]).map(([n, v]) => info(n, v)).join('')}<h2>${L`Sur cet appareil`}</h2>${info(L`Discussions`, S.chats.filter(c => c.who === S.cur && c.ms.length).length)}${info(L`Souvenirs`, S.mem.filter(m => m.who === S.cur).length)}${l.length ? ligne('go:mod', L`IA installées`, `${l.length} · ${go1(taille(l))}`) : info(L`IA installées`, 0)}${cpt.etatCompte()?.actif ? `<h2>${L`En ligne`}</h2>` + abo() : ''}`);
    },
    apparence() {
      const S = o.S();
      return page(`<h1>${L`Apparence`}</h1>${ligne('langue', L`Langue`, LANGUES[LANGUE])}<h2>${L`Thème`}</h2>${seg('theme', [['', L`Automatique`], ['light', L`Clair`], ['dark', L`Sombre`]], S.theme, L`Thème`)}${tog('big', S.big, L`Texte plus grand`)}${tog('rgs:calme', !S.calme, L`Animations`, L`La mascotte et les transitions`)}`);
    },
    bob() {
      const p = moi(), s = (k, t, l) => `<h2>${t}</h2>${seg('rgp:' + k, l, p[k] || '', t)}`;
      return page(`<h1>${L`Votre Bob`}</h1>${s('lg', L`Longueur des réponses`, [['court', L`Courtes`], ['', L`Normales`], ['long', L`Détaillées`]])}${s('ton', L`Ton`, [['', L`Chaleureux`], ['doux', L`Doux`], ['direct', L`Direct`]])}${p.r === 'enfant' || LANGUE === 'en' ? '' : s('tu', L`Bob vous dit`, [['', L`Vous`], ['tu', L`Tu`]])}${zone('note', L`Vos souhaits`, L`Par exemple : je suis végétarien, évitez les mots anglais`)}`);
    },
    capacites() {
      const S = o.S();
      return page(`<h1>${L`Capacités`}</h1>${o.kid() ? '' : `<h2>${L`Chercher sur Internet`}</h2>${seg('rgweb', [['', L`Demander`], ['oui', L`Toujours`], ['non', L`Jamais`]], S.web === undefined ? '' : S.web ? 'oui' : 'non', L`Chercher sur Internet`)}`}${tog('memOn', S.memOn, L`Utiliser mes souvenirs`)}${ligne('go:mem', L`Mémoire`)}${tog('gpu', S.gpu, L`Accélérer avec la carte graphique`, L`À couper si les réponses sont illisibles`)}${ligne('srv', L`Serveur d’IA`, S.srv ? (S.srv.l.length > 1 ? L`${S.srv.l.length} modèles disponibles` : L`Un modèle disponible`) : L`Ollama ou un hébergeur`)}`);
    },
    notifs() {
      const S = o.S();
      return page(`<h1>${L`Notifications`}</h1>${NOTIF ? tog('rgn:nrep', S.nrep, L`Réponse prête`, L`Quand vous êtes ailleurs`) + tog('rgn:nins', S.nins, L`IA installée`) : `<p>${/iPhone|iPad/.test(navigator.userAgent) ? L`Ajoutez d’abord Thanks Bob à l’écran d’accueil : Partager, puis « Sur l’écran d’accueil ».` : L`Ce navigateur ne permet pas les notifications.`}</p>`}`);
    },
    prive() {
      const S = o.S(), p = moi(), nb = enumerer([S.srv && L`votre serveur d’IA`, p.mis && 'Mistral'].filter(Boolean), 1);
      return page(`<h1>${L`Confidentialité`}</h1><p>${o.synchro.active() ? L`Vos discussions et vos souvenirs sont copiés entre vos appareils. La copie en ligne est chiffrée : sans votre code, personne ne peut la lire.` : L`Vos discussions et vos souvenirs restent sur cet appareil.`} ${nb ? L`Sinon, seuls sortent les mots d’une recherche Internet, les messages envoyés à ${nb} et les demandes faites à une application reliée.` : L`Sinon, seuls sortent les mots d’une recherche Internet et les demandes faites à une application reliée.`}</p><h2>${L`Effacer mes discussions après`}</h2>${seg('rggarde', [['0', L`Jamais`], ['30', L`30 jours`], ['90', L`90 jours`]], String(p.garde || 0), L`Effacer mes discussions`)}${ligne('export', L`Télécharger mes données`)}${ligne('importer', L`Ouvrir un fichier de données`, L`Pour les reprendre d’un autre appareil`)}${ligne('rgeff', L`Effacer toutes mes discussions`)}${p.r === 'parent' ? ligne('reset', L`Effacer toutes les données de l’appareil`) : ''}`);
    },
    bien() {
      const S = o.S(), k = S.people.filter(p => p.r === 'enfant');
      return page(`<h1>${L`Bien-être`}</h1><h2>${L`Proposer une pause après`}</h2>${seg('rgpause', [['0', L`Jamais`], ['30', L`30 min`], ['60', L`1 h`]], String(S.pause || 0), L`Proposer une pause`)}${tog('rgs:soir', S.soir, L`Rappel du soir`, L`À partir de 22 h`)}${k.map(p => `<h2>${L`Temps par jour de ${esc(p.n)}`}</h2>${seg('rgmax:' + p.id, [['0', L`Sans limite`], ['30', L`30 min`], ['60', L`1 h`], ['120', L`2 h`]], String(p.max || 0), L`Temps par jour`)}`).join('')}`);
    },
    code() {
      const S = o.S(), l = S.chats.filter(c => c.who === S.cur && c.a === 'code' && c.ms.length).reverse();
      return page(`<h1>${L`Code`}</h1>${zone('ncode', L`Vos souhaits pour chaque projet`, L`Par exemple : couleurs douces, gros boutons`)}${l.length ? `<h2>${L`Projets`}</h2>` + l.map(c => ligne('open:' + c.id, c.t, c.vs?.length ? (c.vs.length > 1 ? L`${c.vs.length} versions` : L`Une version`) : '')).join('') : ''}`, btn('new:code', L`Nouveau projet`));
    },
    appli() {
      const pose = matchMedia('(display-mode: standalone)').matches || navigator.standalone, ios = /iPhone|iPad/.test(navigator.userAgent);
      return page(`<h1>${L`Application`}</h1>${NATIF || pose ? '' : o.invite() ? ligne('ajouter', L`Installer sur cet appareil`) : ios ? ligne('poser', L`Ajouter à l’écran d’accueil`) : ''}${info(L`Version`, VERSION)}${info(L`Sans Internet`, NATIF || navigator.serviceWorker?.controller ? L`Prête` : L`Pas encore`)}${APPLE ? '' : ligne('maj', L`Chercher une mise à jour`)}`);
    },
    voix() {
      const S = o.S(), v = voix(), n = v.find(x => x.voiceURI === S.vx);
      return page(`<h1>${L`Voix et dictée`}</h1><h2>${L`Lecture`}</h2>${tog('rgs:lire', S.lire, L`Lire les réponses à voix haute`)}${v.length ? ligne('voix', L`Voix`, n?.name || L`Automatique`) : ''}<h2>${L`Vitesse`}</h2>${seg('rgvit', [['0.8', L`Lente`], ['', L`Normale`], ['1.2', L`Rapide`]], S.vit || '', L`Vitesse`)}${btn('essai', L`Écouter un exemple`, 'alt')}${o.Reco && o.enregistre ? `<h2>${L`Dictée`}</h2>${seg('rgdic', [['', L`Rapide`], ['ici', L`Privée`]], S.dic || '', L`Dictée`)}<p class="sous">${S.dic ? L`Votre voix reste sur cet appareil. Un complément s’installe une fois.` : L`Votre navigateur transcrit la voix et peut l’envoyer à son éditeur.`}</p>` : ''}`);
    },
    widgets() {
      const w = o.widgets();
      return page(`<h1>${L`Raccourcis`}</h1><p>${L`Choisissez les raccourcis de l’accueil.`}</p>${o.outils().map(a => tog('rgw:' + a, w.includes(a), A[a][0], A[a][3])).join('')}`);
    },
  };

  const V = {
    par() {
      const S = o.S(), p = moi(), k = o.kid(), t = (a, i, n, v) => rang('rg:' + a, i, n, v);
      return page(`<h1>${L`Paramètres`}</h1>${grp(`<button class="rang moi" data-a="${S.people.length > 1 ? 'go:who' : 'pers:' + p.id}"><b class="pic" aria-hidden="true">${esc(p.n[0].toUpperCase())}</b><span>${esc(p.n)}<small>${roles[p.r]}</small></span><i>${ic('next')}</i></button>`)}<button class="eau" data-a="rg:eau">${eau()}</button>${grp(t('compte', 'moi', L`Compte`), k ? '' : t('facture', 'carte', L`Facturation`, cpt.etatCompte()?.actif ? L`Abonnement` : L`Gratuit`), t('usage', 'jauge', L`Utilisation`))}${grp(t('apparence', 'palette', L`Apparence`), t('bob', 'sonnette', L`Votre Bob`), t('capacites', 'valise', L`Capacités`), t('notifs', 'cloche', L`Notifications`), t('prive', 'cadenas', L`Confidentialité`), t('bien', 'coeur', L`Bien-être`))}${k ? '' : grp(rang('go:cx', 'prise', 'Plug-ins'), t('code', 'code', L`Code`))}${grp(t('appli', 'tel', L`Application`), t('voix', 'onde', L`Voix et dictée`), t('widgets', 'tuiles', L`Raccourcis`))}${grp(rang('deco', 'sortie', L`Se déconnecter`, '', 'rouge'))}`, '', rond('infos', 'info', L`À propos`, 'fin'));
    },
    rg: () => (P[o.S().rg] || V.par)(),
  };

  const X = {
    rg(n) { o.S().rg = n; o.aller('rg'); }, retourrg() { o.aller('par'); },
    rgs(k) { const S = o.S(); S[k] = !S[k]; draw(1); },
    rgp(k, v) { moi()[k] = v; draw(1); },
    rgweb(v) { o.S().web = v ? v === 'oui' : undefined; draw(1); },
    rgvit(v) { o.S().vit = v; draw(1); }, rgdic(v) { o.S().dic = v; draw(1); },
    async rgn(k) { const S = o.S(); if (!S[k] && !await permise()) return toast(L`Autorisez les notifications dans les réglages de votre navigateur.`); S[k] = !S[k]; draw(1); },
    rgpause(v) { o.S().pause = +v; depuis = Date.now(); draw(1); }, rgmax(i, v) { o.S().people.find(p => p.id == i).max = +v; draw(1); },
    rggarde(v) { const p = moi(), S = o.S(), avant = p.garde, l = S.chats; p.garde = +v; const n = l.length - menage(S, p, o.occupe()); draw(1); if (n) toast(n > 1 ? L`${n} discussions effacées` : L`Une discussion effacée`, () => { o.S().chats = l; p.garde = avant; draw(1); }); },
    rgeff() { dlg(`<h1 id="dt">${L`Effacer vos discussions ?`}</h1><p>${o.synchro.active() ? L`Elles seront perdues, aussi sur vos autres appareils. Vos souvenirs restent.` : L`Elles seront perdues. Vos souvenirs restent.`}</p>${btn('rgeffok', L`Effacer`)}${fermerBtn()}`); },
    rgeffok() { shut(); if (o.occupe()) return toast(L`Attendez la fin de la réponse.`); const S = o.S(); S.chats = S.chats.filter(c => c.who !== S.cur); S.conv = null; draw(1); toast(L`Discussions effacées`); },
    rgw(a) { const p = moi(), w = o.widgets(); p.wid = o.outils().filter(x => x === a ? !w.includes(a) : w.includes(x)); draw(1); },
    export() {
      const S = o.S(), p = moi(), a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify({ profil: p.n, le: new Date().toISOString(), souhaits: p.note || '', souvenirs: S.mem.filter(m => m.who === S.cur).map(m => m.t), discussions: S.chats.filter(c => c.who === S.cur && c.ms.length).map(c => ({ titre: c.t, outil: A[c.a][0], messages: c.ms.map(m => ({ de: m.me ? 'moi' : m.m || 'Bob', texte: m.t, ...m.f ? { fichier: m.f } : {} })), ...c.vs ? { versions: c.vs } : {} })) }, null, 2)], { type: 'application/json' }));
      a.download = 'mes-donnees-thanks-bob.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    },
    importer() {
      const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
      i.onchange = async () => {
        try {
          const d = JSON.parse(await i.files[0].text()), S = o.S(), p = moi();
          if (!Array.isArray(d.souvenirs) || !Array.isArray(d.discussions)) throw new Error('format');
          if (o.occupe()) return toast(L`Attendez la fin de la réponse.`);
          const t = x => typeof x === 'string', vus = new Set(S.mem.filter(m => m.who === S.cur).map(m => m.t)), deja = new Set(S.chats.filter(c => c.who === S.cur).map(c => JSON.stringify(c.ms.map(m => m.t))));
          const mem = [...new Set(d.souvenirs.filter(t))].filter(x => x && !vus.has(x)).map(x => ({ id: S.nid++, who: S.cur, t: x.slice(0, 400) }));
          const chats = d.discussions.filter(c => Array.isArray(c?.messages) && c.messages.length && c.messages.every(m => t(m?.texte)) && !deja.has(JSON.stringify(c.messages.map(m => m.texte)))).map(c => {
            const a = Object.keys(A).find(k => A[k][0] === c.outil) || 'ask', vs = Array.isArray(c.versions) && c.versions.every(v => t(v?.h)) ? c.versions : null;
            return { id: S.nid++, who: S.cur, a: a === 'code' && !vs ? 'ask' : a, t: String(c.titre || '').slice(0, 70), ts: Date.now(), ms: c.messages.map(m => ({ ...m.de === 'moi' ? { me: 1 } : t(m.de) && m.de !== 'Bob' ? { m: m.de } : {}, t: m.texte, ...t(m.fichier) ? { f: m.fichier } : {} })), ...vs && a === 'code' ? { vs, vc: vs.length - 1 } : {} };
          });
          S.mem.push(...mem); S.chats.unshift(...chats); if (!p.note && t(d.souhaits)) p.note = d.souhaits.slice(0, 400);
          draw(1); toast(mem.length + chats.length ? L`C’est repris. Souvenirs : ${mem.length}. Discussions : ${chats.length}.` : L`Tout était déjà sur cet appareil`);
        } catch (e) { console.error(e); toast(L`Ce fichier ne vient pas de Thanks Bob.`); }
      };
      i.click();
    },
    codenv() { code(() => code(() => toast(L`Code changé`), true)); },
    voix() { const S = o.S(); dlg(`<h1 id="dt">${L`Voix`}</h1><div class="ex">${[['', L`Automatique`], ...voix().map(v => [v.voiceURI, v.name])].map(([u, n]) => `<button data-v="${esc(u)}" data-a="voixok" aria-pressed="${(S.vx || '') === u}">${esc(n)}</button>`).join('')}</div>${fermerBtn()}`); },
    voixok() { const b = document.activeElement?.dataset; o.S().vx = b?.v || ''; shut(); draw(1); X.essai(); },
    langue() { dlg(`<h1 id="dt">${L`Langue`}</h1><div class="langues">${Object.entries(LANGUES).map(([k, n]) => `<button class="item" lang="${k}" data-a="parler_:${k}" aria-pressed="${k === LANGUE}"><span><b>${n}</b></span><span class="end">${k === LANGUE ? ic('ok') : ''}</span></button>`).join('')}</div>${fermerBtn()}`); },
    parler_(l) { if (o.occupe()) return toast(L`Attendez la fin de la réponse.`); if (l === LANGUE) return shut(); changerLangue(l); },
    essai() { try { speechSynthesis.cancel(); speechSynthesis.speak(phrase(L`Bonjour, je suis Bob. Voici ma voix.`, o.S())); } catch { toast(L`La lecture à voix haute n’est pas disponible ici.`); } },
    poser() { dlg(`<h1 id="dt">${L`Ajouter à l’écran d’accueil`}</h1><p>${L`Touchez Partager dans Safari, puis « Sur l’écran d’accueil ».`}</p>${fermerBtn(L`Fermer`)}`); },
    maj() { if (BUREAU) thanksbobBureau.maj(); else location.reload(); },
    infos() { dlg(`<h1 id="dt">Thanks Bob</h1><p>${L`Version ${VERSION}`}</p>${fermerBtn(L`Fermer`)}`); },
    async deco() { if (o.occupe()) return toast(L`Attendez la fin de la réponse.`); if (cpt.connecte()) await cpt.sortir(); o.aller('who'); },
  };

  // ---------- Bien-être : temps passé, compté seulement quand l'app est visible ----------
  let depuis = Date.now(), vu = Date.now();
  setInterval(() => {
    const t = Date.now(), S = o.S(), p = moi(), pas = Math.min((t - vu) / 1000, 30);
    if (document.hidden || ['wel', 'who'].includes(S.v)) { if (t - vu > 3e5) depuis = t; return; }
    if (t - vu > 3e5) depuis = t;
    vu = t;
    const avant = tempsFini(p);
    p.t = p.t?.j === jour() ? { j: p.t.j, s: p.t.s + pas } : { j: jour(), s: pas };
    o.garder();
    if (document.querySelector('dialog[open]') || o.occupe()) return;
    if (!avant && tempsFini(p)) return X.fini();
    const h = new Date().getHours();
    if (S.pause && t - depuis >= S.pause * 6e4) { depuis = t; return dlg(`${bob('grand salut')}<h1 id="dt">${L`Une petite pause ?`}</h1><p>${S.pause === 60 ? L`Vous êtes là depuis une heure.` : L`Vous êtes là depuis ${S.pause} minutes.`}</p>${fermerBtn(L`Continuer`)}`); }
    if (S.soir && h >= 22 && S.soirvu !== jour()) { S.soirvu = jour(); dlg(`${bob('grand salut')}<h1 id="dt">${L`Il est tard`}</h1><p>${L`Tout sera encore là demain.`}</p>${fermerBtn(L`Continuer`)}`); }
  }, 15000);
  X.fini = () => dlg(`${bob('grand salut')}<h1 id="dt">${L`C’est fini pour aujourd’hui`}</h1><p>${L`On se retrouve demain !`}</p>${fermerBtn(L`Fermer`)}`);
  return { V, X };
}

/** Efface les discussions plus vieilles que la durée choisie par la personne. Rend le nombre restant. */
export const menage = (S, p, sauf) => {
  if (p.garde) { const l = Date.now() - p.garde * 864e5; S.chats = S.chats.filter(c => c.who !== p.id || c.id === sauf || !c.ts || c.ts > l); }
  return S.chats.length;
};
