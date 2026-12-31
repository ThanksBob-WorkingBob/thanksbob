// Pages de réglages. Les choses propres à une personne sont gardées dans son profil (moi()), le reste dans S.
import { cartes } from './cartes.js';
import * as pro from './pro.js';
import * as auto from './auto.js';
import { PONT } from './dossier.js';
import { APPLE, BETA, BUREAU, NATIF, SUPPORT, VERSION, VERSION_WB, VITRINE } from './config.js';
import { L, LANGUE, LANGUES, MANQUE, REGION, changerLangue, enumerer, recevoir, recues } from './langue.js';
import * as terminal from './terminal.js';
import { consoVues } from './conso.js';
import { COMPOSANTS, EXEMPLES, REMIS, fenetre, jourDe, quand } from './fenetre.js';
import { plusTard, prochain } from './taches.js';
import { moment, moments } from './regles-wb.js';
import { prise } from './raccourcis.js';
import { ETAPES, SOURCE, bilan, litres } from './eau.js';
import { coul } from './images.js';
import * as tailles from './tailles.js';
import { pageAvant } from './barre.js';
import { MODELES, VOIX, posees } from './voix-liste.js';
import { SERVICES, voixDuService } from './voix-service.js';
let suiteAgent = null;   // l'agent proposé dans une discussion, en cours de relecture dans la fenêtre

const mois = () => new Date().toISOString().slice(0, 7), jour = () => new Date().toLocaleDateString('sv');
export const compter = (p, nom) => { const u = p.us?.mo === mois() ? p.us : p.us = { mo: mois(), n: 0, m: {} }; u.n++; u.m[nom] = (u.m[nom] || 0) + 1; };

// ---------- Votre Bob : ce que l'IA doit respecter ----------
export const preferences = (p, code) => [
  p.lg === 'court' ? L`Réponds en trois phrases au plus.` : p.lg === 'long' ? L`Donne une réponse détaillée, avec des exemples.` : '',
  p.ton === 'direct' ? L`Sois direct, sans formule de politesse.` : p.ton === 'doux' ? L`Sois encourageant et rassurant.` : '',
  p.note ? `${L`Instructions de la personne :`}\n` + p.note : '',
  code && p.ncode ? `${L`Instructions pour le code :`}\n` + p.ncode : '',
].filter(Boolean).join('\n');

// ---------- Notifications ----------
const NOTIF = APPLE || 'Notification' in window;
const permise = async () => APPLE ? (webkit.messageHandlers.thanksbob.postMessage({ notifier: '' }), true) : NOTIF && (await Notification.requestPermission()) === 'granted';
export const avertir = async texte => {
  if (!document.hidden) return;
  if (APPLE) return webkit.messageHandlers.thanksbob.postMessage({ notifier: texte });
  if (!NOTIF || Notification.permission !== 'granted') return;
  const o = { icon: terminal.icone(), tag: 'thanksbob' }, r = BUREAU ? null : await navigator.serviceWorker?.getRegistration();
  try { r ? await r.showNotification(texte, o) : new Notification(texte, o); } catch (e) { console.error(e); }
};

// ---------- Voix ----------
export const voix = () => { try { return speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith(LANGUE)); } catch { return []; } };
export const phrase = (texte, S, l = LANGUE) => {
  const u = new SpeechSynthesisUtterance(texte), v = voix().find(x => x.voiceURI === S.vx);
  u.lang = REGION; u.rate = +S.vit || .95; if (v) u.voice = v;
  // Une réponse en anglais dans une application en français se lit avec une voix anglaise, et l'inverse : l'accent reste juste.
  if (l !== LANGUE) { const a = speechSynthesis.getVoices().find(x => x.lang.toLowerCase().startsWith(l)); u.lang = l === 'fr' ? 'fr-FR' : 'en-US'; if (a) u.voice = a; else delete u.voice; }
  return u;
};

// ---------- Bas de la page Paramètres : version, et place réelle à l'écran ----------
/** Le site ne répond pas : la page vient de la copie gardée par sw.js, qui peut être ancienne. */
export const COPIE = L`Copie hors ligne, peut-être pas à jour`;
// Sert à corriger l'affichage sur un téléphone précis : la personne lit ces nombres ou les envoie au support.
const appareil = () => {
  const u = navigator.userAgent, n = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) || /Macintosh/.test(u) && navigator.maxTouchPoints > 1 ? 'iPad' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Macintosh/.test(u) ? 'Mac' : 'Linux';
  return NATIF || matchMedia('(display-mode: standalone)').matches || navigator.standalone ? L`app ${n}` : L`site sur ${n}`;
};
/** L'application ouverte et son numéro. Le navigateur contient les deux : le mode ouvert vient en premier. */
const numero = () => { const l = [['Thanks Bob', VERSION], ['Working Bob', VERSION_WB]].map(([n, v]) => n + (BETA && ` (${BETA})`) + ' ' + v); if (terminal.actif()) l.reverse(); return l[0]; };
const version = () => `${numero()} · ${appareil()}${document.documentElement.dataset.copie ? ' · ' + COPIE : ''}`;
const place = () => L`Écran ${`${screen.width} × ${screen.height}`} · Affichage ${`${innerWidth} × ${innerHeight}`}`;
/** Le détail complet, pour le support. */
const mesures = () => {
  const e = document.createElement('div'); e.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.append(e); const m = getComputedStyle(e).padding; e.remove();
  return [version(), place(), `Densité ${devicePixelRatio} · Marges ${m} · Texte ${getComputedStyle(document.documentElement).fontSize} · ${LANGUE}`, navigator.userAgent].join('\n');
};
addEventListener('resize', () => { const e = document.querySelector('#place'); if (e) e.textContent = place(); });

export const tempsFini = p => p.r === 'enfant' && p.max > 0 && p.t?.j === jour() && p.t.s >= p.max * 60;

/** o : outils de app.js. Rend les pages (V) et leurs actions (X). */
export function reglages(o) {
  const { btn, ligne, tog, ic, esc, dlg, shut, fermerBtn, draw, toast, rond, bob, go1, code, cpt, A } = o;
  const moi = () => o.moi();
  /** Une discussion quitte le menu : si c'est elle qui est ouverte, on revient à l'accueil. Sinon, l'écran ne bouge pas. */
  const partie = c => { const S = o.S(); if (S.conv === c.id) { S.conv = null; if (S.v !== 'rg') return o.aller('home'); } if (S.v !== 'chat' || S.conv) draw(1); else o.aller('home'); };
  // Dans Working Bob, chaque page s'ouvre dans sa fenêtre de paramètres.
  const page = (h, f, d) => o.wb() ? F.cadre(h, f) : o.page(h, f, d);
  const rang = (a, i, t, v = '', c = '') => `<button class="rang ${c}" data-a="${a}">${ic(i)}<span>${t}</span>${v ? `<em>${esc(v)}</em>` : ''}${c ? '' : `<i>${ic('next')}</i>`}</button>`;
  const grp = (...l) => l.some(Boolean) ? `<div class="grp">${l.join('')}</div>` : '';
  const info = (t, v) => `<div class="item info"><span><b>${esc(t)}</b></span><span class="soft">${esc(v)}</span></div>`;
  const zone = (k, t, ex) => `<label><b>${t}</b><textarea class="zone" data-p="${k}" rows="4" maxlength="400" placeholder="${ex}">${esc(moi()[k] || '')}</textarea></label>`;
  const lien = (h, i, t) => `<a class="rang" href="${h}" target="_blank" rel="noopener">${ic(i)}<span>${t}</span><i>${ic('next')}</i></a>`;
  const logos = () => { const S = o.S(); return !PONT && !terminal.permis() ? '' : `<h2>${L`Logo de l’application`}</h2><div class="logos" role="group" aria-label="${L`Logo de l’application`}">${[['thanks', 'Thanks Bob', 'web-192.png?5'], ['working', 'Working Bob', 'working-bob-192.png?2']].map(([v, n, i]) => `<button data-a="logo:${v}" aria-pressed="${terminal.working(S) === (v === 'working')}"><img src="img/${i}" alt="" width="64" height="64"><span>${n}</span></button>`).join('')}</div><p class="sous">${L`Chaque mode arrive avec son logo. Vous pouvez en changer ici.`}</p>`; };
  const pros = autres => Object.entries(pro.PRO).filter(([f]) => !autres || !['anthropic', 'openai'].includes(f)).map(([f, x]) => ligne('pro:' + f, x.f, o.parOu(f)));
  /** Les IA branchées et leurs dépenses sont l'affaire de Working Bob. Ailleurs, elles ne se montrent qu'à une personne qui en a déjà une. */
  const branche = () => terminal.choisi(o.S()) || Object.keys(pro.PRO).some(f => pro.acces(o.S().cur, f));
  /** Working Bob n'a ni profils adulte et enfant, ni code parent (demande du propriétaire) : ils se règlent dans Thanks Bob. */
  const sansProfils = () => terminal.choisi(o.S()) && !o.kid();
  const roles = { parent: L`Principal`, adulte: L`Adulte`, enfant: L`Enfant` };
  const abo = () => cpt.vend() ? ligne('abo', L`Mon abonnement`, cpt.etatCompte()?.actif ? L`${cpt.etatCompte().part} % utilisés ce mois-ci` : L`Pour les grandes IA`) : '';
  /** Tokens et dépenses, IA par IA : conso.js. */
  const etatPerro = () => { const n = o.perro(); return n ? `<span class="soft" role="status">${L`Parakeet se télécharge : ${Math.round(n / 1e6)} sur ${o.PARAKEET} Mo`}</span><progress max="${o.PARAKEET}" value="${n / 1e6}"></progress>` : localStorage.getItem('thanksbob-parakeet') ? `<span class="soft">${L`Parakeet est installé sur cet appareil.`}</span><button class="mini" data-a="perrooter">${L`Supprimer`}</button>` : ''; };
  /** Le choix du moteur de dictée : le navigateur, cet appareil, ou un service en ligne avec la clé de la personne. */
  const dictee = S => {
    const k = S.dic === 'non' ? 'non' : o.moteurDic(), kid = o.kid(), cle = x => !!pro.acces(S.cur, x), en = Object.entries(o.enligne);
    return `<h2>${L`Dictée`}</h2>` + seg('rgdic', [['non', L`Désactivée`, L`Sans bouton micro`], ...o.Reco ? [['', L`Navigateur`, L`Rapide. Peut envoyer votre voix à son éditeur.`]] : [], ['ici', 'Whisper', L`Sur cet appareil. Privé, sans Internet.`], ...o.mobile ? [] : [['parakeet', 'Parakeet', localStorage.getItem('thanksbob-parakeet') ? L`Sur cet appareil. Rapide et privé.` : L`À télécharger. Rapide et privé.`]], ...kid ? [] : en.map(([x, e]) => [x, e.n, cle(x) ? L`En ligne. Clé reliée.` : L`En ligne, avec votre clé.`])], k, L`Dictée`)
      + (o.mobile ? '' : `<div id="perro" class="perro">${etatPerro()}</div>`) + (o.enligne[k] ? `<div class="perro"><span class="soft">${L`${o.enligne[k].n} reçoit votre voix quand vous dictez.`}</span><button class="mini" data-a="diccle:${k}">${L`Changer la clé`}</button>${pro.PRO[k] ? '' : `<button class="mini" data-a="dicoter:${k}">${L`Retirer la clé`}</button>`}</div>` : '')
      // La langue qu'on dicte, et la taille de Whisper : le navigateur et Parakeet choisissent seuls.
      + (k === 'ici' || o.enligne[k] ? `<h2>${L`Langue de la dictée`}</h2>${o.seg('rgdl', [['', L`Automatique`], ...Object.entries(LANGUES)], LANGUES[S.dicl] ? S.dicl : '', L`Langue de la dictée`)}<p class="sous">${L`Automatique : Bob écrit dans la langue que vous parlez, phrase après phrase. Il ne traduit jamais.`}</p>` : '')
      + (k === 'ici' ? `<h2>${L`Précision de la dictée`}</h2>${o.seg('rgdm', [['tiny', L`Éclair · ${o.voixModeles.tiny.mo} Mo`], ['base', L`Rapide · ${o.voixModeles.base.mo} Mo`], ['small', L`Précise · ${o.voixModeles.small.mo} Mo`]], o.voixM(), L`Précision de la dictée`)}<p class="sous">${L`« Rapide » écrit presque aussitôt. « Précise » se trompe moins et fait attendre plus longtemps. « Éclair » est fait pour un appareil lent.`}${o.voixLa() ? '' : ' ' + L`Ce choix s’installe à la prochaine dictée.`}</p>` : '');
  };
  /** La voix de Bob : l'ordinateur, une voix téléchargée, ou un service en ligne. C'est un autre choix que la dictée, et la page le dit. */
  const etatVoix = l => { const m = MODELES[l], n = prend1 === l && o.voixBob.recu(); return n ? `<span class="soft" role="status">${L`La voix se télécharge : ${Math.round(n / 1e6)} sur ${m.mo} Mo`}</span><progress max="${m.mo}" value="${n / 1e6}"></progress>` : ''; };
  let prend1 = '';
  const accent = v => [v.g === 'h' ? L`Voix d’homme` : L`Voix de femme`, v.a === 'gb' ? L`accent britannique` : v.a === 'us' ? L`accent américain` : ''].filter(Boolean).join(', ');
  const parleurs = (S, v, n) => {
    const q = o.voixBob.qui(), b = S.vb || {}, la = posees();
    return `<h2>${L`La voix de Bob`}</h2><p class="sous">${L`C’est la voix qui lit les réponses et qui vous parle pendant un appel. La dictée, plus bas, écrit ce que vous dites : elle se choisit à part.`}</p>`
      + seg('rgvq', [['', L`Ordinateur`, L`Les voix déjà sur cet appareil.`], ...o.mobile ? [] : [['ici', L`À télécharger`, L`Gratuites, sans compte. Français et anglais.`]], ...o.kid() ? [] : Object.entries(SERVICES).map(([k, e]) => [k, e.n, pro.acces(S.cur, k)?.cle ? L`En ligne. Clé reliée.` : L`En ligne, avec votre clé.`])], q, L`La voix de Bob`)
      + (q ? '' : v.length ? ligne('voix', L`Voix`, n?.name || L`Automatique`) : '')
      + (q === 'ici' ? ['fr', 'en'].map(l => `<div class="perro">${la.includes(l) ? `<div class="ex">${Object.entries(VOIX).filter(([, x]) => x.l === l).map(([k, x]) => `<button data-a="vbici:${k}" aria-pressed="${o.voixBob.voixIci(l) === k}"><b>${x.n}</b> <small>${accent(x)}</small></button>`).join('')}</div><button class="mini" data-a="vboter:${l}">${l === 'fr' ? L`Supprimer les voix françaises` : L`Supprimer les voix anglaises`}</button>` : `<button class="mini" data-a="vbprendre:${l}">${l === 'fr' ? L`Ajouter les voix françaises` : L`Ajouter les voix anglaises`}</button>`}<span id="vb-${l}">${etatVoix(l)}</span></div>`).join('') + `<p class="sous">${L`Chaque voix parle sa langue maternelle. Une réponse en anglais se lit avec la voix anglaise, une réponse en français avec la française.`}</p>` : '')
      + (SERVICES[q] ? ligne('vbvoix:' + q, L`Voix`, b[q]?.n || L`Automatique`) + `<div class="perro"><span class="soft">${L`${SERVICES[q].n} reçoit le texte que Bob lit, et le facture selon votre compte.`}</span><button class="mini" data-a="vbcle:${q}">${L`Changer la clé`}</button></div>` : '');
  };
  const uc = consoVues(o, { ligne, seg: o.seg }), seg = cartes;
  const taille = l => l.reduce((n, x) => n + (x.mo || 0), 0);

  let choixVoix = [];                             // les voix du service, dans la fenêtre ouverte
  let attente = null;                             // sauvegarde lue, en attente d'accord
  const signature = c => [c.t, c.ms.length, c.ms[0]?.t.slice(0, 80)].join('\u0001');
  const eau = () => {
    const l = moi().eau || 0, b = bilan(l), pc = Math.floor(b.part * 100);
    return `<b class="nb">${litres(l)}</b><span>${L`d’eau économisés, environ`}</span><span class="jauge" role="progressbar" aria-label="${L`Avancement vers ${b.suite ? b.suite[1] : L`la dernière étape`}`}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pc}"><i style="width:${l ? Math.max(3, pc) : 0}%"></i></span><b>${b.texte || (o.kid() ? L`Pose une question à une IA installée pour commencer` : L`Posez une question à une IA installée pour commencer`)}</b>${b.suite ? `<small>${L`Prochaine étape : ${b.suite[1]}, ${litres(b.suite[0])}`}</small>` : ''}`;
  };

  /** L'IA du mode Auto pour chaque niveau : celle de la personne, sinon la moins chère qui suffit. */
  const autoNiveaux = () => {
    const p = moi(), l = o.prets(), n = auto.NIVEAUX(), ex = [L`Une question, une traduction, un petit changement`, L`Créer, corriger, expliquer, écrire`, L`Une application entière, la sécurité, un grand changement`];
    if (l.length < 2) return [`<p class="sous">${L`Le mode Auto demande au moins deux IA. Reliez-en une autre, ou installez-la.`}</p>`];
    const parties = new Map(); for (const x of l) { const k = x.cli ? L`${x.e}, avec votre abonnement` : x.pro ? pro.PRO[x.pro].n : x.serveur ? L`En ligne` : L`Sur cet appareil`; parties.set(k, [...parties.get(k) || [], x]); }
    return n.map((t, i) => { const v = p.niv?.[i], seule = o.autoPrend(i, undefined, { choix: null }), la = l.some(x => x.id === v), parti = v && !la ? p.nivn?.[v] || decodeURIComponent(v.replace(/^(p|s|cli)-/, '')).split('~').pop() : '';
      return `<label class="rwl niv"><span><b>${t}</b><span class="soft">${ex[i]}</span></span><select data-niv="${i}" aria-label="${t}"><option value="">${L`Automatique : ${esc(seule.n)}`}</option>${parti ? `<option value="${esc(v)}" selected>${L`${esc(parti)} (indisponible)`}</option>` : ''}${[...parties].map(([g, z]) => `<optgroup label="${esc(g)}">${z.map(x => `<option value="${esc(x.id)}"${la && x.id === v ? ' selected' : ''}>${esc(x.n)}</option>`).join('')}</optgroup>`).join('')}</select></label>`; });
  };
  const autoDit = () => L`Bob classe chaque demande sur cet appareil, aussitôt et sans dépenser de token, puis prend l’IA de son niveau. Si elle ne peut pas répondre, une autre la remplace.`;
  document.addEventListener('change', e => { const i = e.target.dataset?.niv; if (!i) return; const p = moi(), v = { ...p.niv }; if (e.target.value) { v[i] = e.target.value; const x = o.prets().find(x => x.id === v[i]); if (x) (p.nivn ||= {})[x.id] = x.n; } else delete v[i]; if (Object.keys(v).length) p.niv = v; else { delete p.niv; delete p.nivn; } draw(1); });

  const P = {
    auto() { return page(`<h1>${L`Mode Auto`}</h1><p class="sous">${autoDit()}</p><div class="rwc nivs">${autoNiveaux().join('')}</div>${moi().niv ? btn('autoremet', L`Tout remettre en automatique`, 'alt') : ''}`); },
    eau() {
      const l = moi().eau || 0;
      return page(`<h1>${L`Eau économisée`}</h1><div class="eau">${eau()}</div><h2>${L`Les étapes`}</h2>${ETAPES.map(e => `<div class="item info${l >= e[0] ? '' : ' avenir'}"><span><b>${e[1][0].toUpperCase() + e[1].slice(1)}</b></span><span class="soft">${l >= e[0] ? L`Atteint` : litres(e[0])}</span></div>`).join('')}<h2>${L`D’où vient ce chiffre ?`}</h2><p>${L`C’est une estimation. Une grande IA en ligne utilise environ 45 mL d’eau pour une réponse d’une page, selon ${`<a href="${SOURCE}" target="_blank" rel="noopener">`}une étude de Mistral avec l’ADEME${'</a>'}. Le compteur ajoute cette eau, selon la longueur du texte, chaque fois qu’une IA installée sur cet appareil répond.`}</p><p>${L`D’autres IA en ligne en utilisent moins. L’électricité de votre appareil demande aussi un peu d’eau, qui n’est pas déduite ici.`}</p>`);
    },
    compte() {
      const S = o.S(), p = moi();
      return page(`<h1>${L`Compte`}</h1>${cpt.pret() && !o.kid() ? cpt.connecte() ? ligne('moncompte', cpt.etatCompte()?.email || L`Compte Thanks Bob`, L`Connecté`) + ligne('mdp', L`Mot de passe`, L`Pour vous connecter sans attendre de mail`) + ligne('deux', L`Double authentification`, cpt.deuxActive() ? L`Activée` : L`Un code de votre téléphone en plus à chaque connexion`) + o.synchro.ligne() : `<p class="sous">${L`Mode limité, sans compte. Connectez-vous pour Internet, vos applications, les IA en ligne et les comparaisons.`}</p>` + ligne('compte', L`Se connecter`, L`Gratuit, avec votre adresse mail`) : ''}<label><b>${L`Prénom`}</b><input type="text" data-n="${p.id}" value="${esc(p.n)}" maxlength="20"></label>${sansProfils() ? '' : `<h2>${L`Profils`}</h2>${S.people.map(x => ligne('pers:' + x.id, x.n, roles[x.r])).join('')}${ligne('add:adulte', L`Ajouter un adulte`, '', `<span class="end">${ic('plus')}</span>`)}${ligne('add:enfant', L`Ajouter un enfant`, '', `<span class="end">${ic('plus')}</span>`)}${S.code ? `<h2>${L`Sécurité`}</h2>${ligne('codenv', L`Changer le code parent`)}` : ''}`}${o.wb() && cpt.pret() && cpt.connecte() ? grp(rang('deco', 'sortie', L`Se déconnecter`, '', 'rouge'), rang('effcompte', 'corbeille', L`Supprimer mon compte`, '', 'rouge')) : ''}`);
    },
    facture() {
      return page(`<h1>${L`Facturation`}</h1>${info(L`Formule`, cpt.etatCompte()?.actif ? L`Abonnement` : L`Gratuite`)}${abo()}<p class="sous">${L`Les IA installées sur cet appareil sont gratuites et sans limite.`}</p>`);
    },
    /** cadre : celui des paramètres, ou une page ordinaire quand on vient du menu de gauche. */
    usage(cadre = page) {
      const S = o.S(), p = moi(), u = p.us?.mo === mois() ? p.us : { n: 0, m: {} }, l = o.installes();
      return cadre(`<h1>${L`Utilisation`}</h1>${o.kid() || !branche() ? '' : `<div class="uo">${uc.outils()}<button class="sq0" data-a="consomaj" aria-label="${L`Actualiser`}" title="${L`Actualiser`}">${ic('relire')}</button></div>${uc.page()}`}${o.wb() ? '' : `<h2>${L`Ce mois-ci`}</h2>${info(L`Réponses`, u.n)}${Object.entries(u.m).sort((a, b) => b[1] - a[1]).map(([n, v]) => info(n, v)).join('')}<h2>${L`Sur cet appareil`}</h2>${info(L`Discussions`, S.chats.filter(c => c.who === S.cur && c.ms.length).length)}${info(L`Souvenirs`, S.mem.filter(m => m.who === S.cur).length)}${l.length ? ligne('go:mod', L`IA installées`, `${l.length} · ${go1(taille(l))}`) : info(L`IA installées`, 0)}${cpt.etatCompte()?.actif ? `<h2>${L`En ligne`}</h2>` + abo() : ''}`}`);
    },
    apparence() {
      const S = o.S();
      return page(`<h1>${L`Apparence`}</h1>${ligne('langue', L`Langue`, LANGUES[LANGUE])}<h2>${L`Thème`}</h2>${seg('theme', [['', L`Automatique`], ['light', L`Clair`], ['dark', L`Sombre`]], S.theme, L`Thème`)}${logos()}${tog('big', S.big, L`Texte plus grand`)}${tog('rgs:calme', !S.calme, L`Animations`, L`La mascotte et les transitions`)}`);
    },
    bob() {
      const p = moi(), s = (k, t, l) => `<h2>${t}</h2>${seg('rgp:' + k, l, p[k] || '', t)}`;
      return page(`<h1>${L`Votre Bob`}</h1>${s('lg', L`Longueur des réponses`, [['court', L`Courtes`], ['', L`Normales`], ['long', L`Détaillées`]])}${s('ton', L`Ton`, [['', L`Chaleureux`], ['doux', L`Doux`], ['direct', L`Direct`]])}${p.r === 'enfant' || LANGUE === 'en' ? '' : s('tu', L`Tutoiement`, [['', L`Bob me vouvoie`], ['tu', L`Bob me tutoie`]])}${zone('note', L`Vos instructions`, L`Par exemple : je suis végétarien, évitez les mots anglais`)}`);
    },
    capacites() {
      const S = o.S();
      return page(`<h1>${o.wb() ? L`Outils` : L`Capacités`}</h1>${o.wb() ? ligne('go:cx', L`Applications`, L`Mails, agenda, fichiers`) : ''}${o.kid() ? '' : `<h2>${L`Chercher sur Internet`}</h2>${seg('rgweb', [['', L`Demander`], ['oui', L`Auto`], ['non', L`Jamais`]], S.web === undefined ? '' : S.web ? 'oui' : 'non', L`Chercher sur Internet`)}`}${tog('memOn', S.memOn, L`Utiliser mes souvenirs`)}${ligne('go:mem', L`Souvenirs`)}${tog('gpu', S.gpu, L`Accélérer avec la carte graphique`, L`À couper si les réponses sont illisibles`)}${ligne('srv', L`Serveur d’IA`, S.srv ? (S.srv.l.length > 1 ? L`${S.srv.l.length} IA disponibles` : L`Une IA disponible`) : L`Ollama ou un hébergeur`)}`);
    },
    notifs() {
      const S = o.S();
      return page(`<h1>${L`Notifications`}</h1>${NOTIF ? tog('rgn:nrep', S.nrep, L`Réponse prête`, L`Quand vous êtes ailleurs`) + tog('rgn:nins', S.nins, L`IA installée`) : `<p>${/iPhone|iPad/.test(navigator.userAgent) ? L`Ajoutez d’abord Thanks Bob à l’écran d’accueil : Partager, puis « Sur l’écran d’accueil ».` : L`Ce navigateur ne permet pas les notifications.`}</p>`}`);
    },
    prive() {
      const S = o.S(), p = moi(), k = o.kid(), sy = o.synchro.active(), li = l => '<ul class="sorties">' + l.filter(Boolean).map(x => `<li>${x}</li>`).join('') + '</ul>';
      return page(`<h1>${L`Confidentialité`}</h1><p>${sy ? L`Vos discussions et vos souvenirs sont copiés entre vos appareils. La sauvegarde en ligne est chiffrée : sans votre code, personne ne peut la lire. Vos documents et vos photos restent sur cet appareil.` : L`Vos discussions, vos documents et vos souvenirs restent sur cet appareil.`}</p><h2>${L`Ce qui sort de l’appareil`}</h2>${li([
        L`L’installation d’une IA la télécharge chez Hugging Face ; l’écoute d’un enregistrement télécharge son complément chez Hugging Face et jsDelivr. Ils voient votre adresse Internet, pas vos messages.`,
        k ? '' : L`Une recherche sur Internet envoie les mots cherchés à Exa ou à Parallel.`,
        S.srv ? L`Vos messages partent à votre serveur d’IA quand vous choisissez une de ses IA.` : '',
        p.mis ? L`Vos messages partent chez Mistral quand vous choisissez Mistral 5.` : '',
        ...Object.keys(pro.PRO).filter(f => pro.acces(p.id, f)).map(f => L`Vos messages, et les fichiers du dépôt utiles à la demande, partent chez ${pro.PRO[f].n} quand vous choisissez ${pro.PRO[f].f}.`),
        cpt.etatCompte()?.actif ? L`Vos messages partent chez l’hébergeur des grandes IA quand vous en choisissez une. Il ne les garde pas.` : '',
        k ? '' : L`Une application reliée reçoit les demandes que vous validez.`,
        !o.moteurDic() ? L`La dictée rapide envoie votre voix à l’éditeur de votre navigateur. Choisissez la dictée privée dans Voix et dictée pour l’éviter.` : o.enligne[o.moteurDic()] ? L`Votre voix quand vous dictez : elle part chez ${o.enligne[o.moteurDic()].n}. Choisissez une dictée sur cet appareil dans Voix et dictée pour l’éviter.` : '',
        cpt.connecte() ? L`Votre adresse mail est gardée par Supabase, qui gère les comptes.` + ' ' + (sy ? L`La sauvegarde de vos discussions et de vos souvenirs y est gardée chiffrée.` : S.cls?.some(c => c.pt && c.who === p.id) ? '' : L`Aucune discussion n’y est envoyée.`) + (S.cls?.some(c => c.pt && c.who === p.id) ? ' ' + L`Vos classeurs partagés, et les discussions que vous y partagez, y sont gardés chiffrés : seules les personnes invitées peuvent les lire.` : '') : '',
      ])}<h2>${L`Effacer mes discussions après`}</h2>${seg('rggarde', [['0', L`Jamais`], ['30', L`30 jours`], ['90', L`90 jours`]], String(p.garde || 0), L`Effacer mes discussions`)}${PONT && !k ? ligne('atautor', L`Autorisations de l’ordinateur`, L`Terminal, micro, notifications`) : ''}${ligne('export', L`Télécharger mes données`)}${ligne('import', L`Restaurer mes données`, L`Depuis un fichier téléchargé ici ou sur un autre appareil`)}${ligne('rgeff', L`Effacer toutes mes discussions`)}${p.r === 'parent' ? ligne('reset', L`Effacer toutes les données de l’appareil`) : ''}`);
    },
    bien() {
      const S = o.S(), k = sansProfils() ? [] : S.people.filter(p => p.r === 'enfant');
      return page(`<h1>${L`Bien-être`}</h1><h2>${L`Proposer une pause après`}</h2>${seg('rgpause', [['0', L`Jamais`], ['30', L`30 min`], ['60', L`1 h`]], String(S.pause || 0), L`Proposer une pause`)}${tog('rgs:soir', S.soir, L`Rappel du soir`, L`À partir de 22 h`)}${k.map(p => `<h2>${L`Temps par jour de ${esc(p.n)}`}</h2>${seg('rgmax:' + p.id, [['0', L`Sans limite`], ['30', L`30 min`], ['60', L`1 h`], ['120', L`2 h`]], String(p.max || 0), L`Temps par jour`)}`).join('')}`);
    },
    code() {
      const S = o.S(), l = S.chats.filter(c => c.who === S.cur && c.a === 'code' && c.ms.length).reverse();
      return page(`<h1>${L`Code`}</h1>${branche() ? pros().join('') : ''}${zone('ncode', L`Vos instructions pour le code`, L`Par exemple : couleurs douces, gros boutons`)}${l.length ? `<h2>${L`Créations`}</h2>` + l.map(c => ligne('open:' + c.id, c.t, c.vs?.length ? (c.vs.length > 1 ? L`${c.vs.length} versions` : L`Une version`) : '')).join('') : ''}`, btn('new:code', L`Nouvelle création`));
    },
    appli() {
      const pose = matchMedia('(display-mode: standalone)').matches || navigator.standalone, ios = /iPhone|iPad/.test(navigator.userAgent);
      return page(`<h1>${L`À propos`}</h1>${info('Thanks Bob' + (BETA && ` (${BETA})`), VERSION)}${NATIF || pose ? '' : o.invite() ? ligne('ajouter', L`Installer sur cet appareil`) : ios ? ligne('poser', L`Ajouter à l’écran d’accueil`) : ''}${info(L`Sans Internet`, NATIF || navigator.serviceWorker?.controller ? L`Prête` : L`Pas encore`)}${APPLE ? '' : ligne('maj', L`Chercher une mise à jour`)}`);
    },
    voix() {
      const S = o.S(), v = voix(), n = v.find(x => x.voiceURI === S.vx);
      return page(`<h1>${L`Voix et dictée`}</h1><h2>${L`Lecture`}</h2>${tog('rgs:lire', S.lire, L`Lire les réponses à voix haute`)}${parleurs(S, v, n)}<h2>${L`Vitesse`}</h2>${seg('rgvit', [['0.8', L`Lente`], ['', L`Normale`], ['1.2', L`Rapide`]], S.vit || '', L`Vitesse`)}${btn('essai', L`Écouter un exemple`, 'alt')}${o.enregistre ? dictee(S) : ''}${o.Reco || o.enregistre ? `${tog('rgpb:net', moi().net, L`Nettoyer ce que vous dictez`, L`Sans « euh », sans mot répété, avec une majuscule et un point.`)}<label><b>${L`Votre dictionnaire`}</b><textarea class="zone" data-p="dico" rows="3" maxlength="1500" placeholder="${L`Des mots à écrire comme vous, séparés par des virgules : Anthropic, TypeScript, Maëlys`}">${esc(moi().dico || '')}</textarea></label><p class="sous">${L`Quand la dictée entend un de ces mots, à une lettre près, elle l’écrit comme ici.`}</p>` : ''}${o.wb() ? tog('rgatb:audio', S.at?.audio, L`Joindre l’enregistrement tel quel`, L`Un fichier son ajouté à un message part directement à l’IA, sans être transcrit. Gemini et GPT-6.3 Astra le permettent avec votre clé ; les autres IA reçoivent le texte.`) : ''}`);
    },
    infos() {
      const p = moi(), c = !o.kid() && cpt.pret();
      return page(`<h1>${L`Mes infos`}</h1><label><b>${L`Prénom`}</b><input type="text" id="pname" data-n="${p.id}" value="${esc(p.n)}" maxlength="20"></label>${c ? `<h2>${L`Adresse mail`}</h2>${cpt.connecte() ? info(cpt.etatCompte()?.email || L`Compte Thanks Bob`, L`Connecté`) : ligne('compte', L`Se connecter`, L`Compte Thanks Bob`)}` : ''}`, btn('retourrg', L`Terminé`));
    },
    legal() {
      return page(`<h1>${L`Informations légales`}</h1>${grp(lien(VITRINE + 'confidentialite.html', 'cadenas', L`Politique de confidentialité`))}<h2>${L`Les IA`}</h2><p>${L`Les IA proposées sont open source : chacune indique son éditeur et sa licence dans l’onglet IA.`}</p><h2>${L`Les marques`}</h2><p>${L`Les logos et les noms des IA et des applications appartiennent à leurs propriétaires.`}</p><h2>${L`Les polices`}</h2><p>${L`Polices Outfit et Atkinson Hyperlegible Next, sous licence libre OFL 1.1.`}</p>`);
    },
    widgets() {
      const w = o.widgets();
      return page(`<h1>${L`Raccourcis`}</h1><p>${L`Choisissez les raccourcis de l’accueil.`}</p>${o.outils().map(a => tog('rgw:' + a, w.includes(a), A[a][0], A[a][3])).join('')}`);
    },
  };

  const F = fenetre(o, P, { info, zone, rang, grp, logos, version, place, pros, uc, argent: pro.argent, support: SUPPORT, lien, VITRINE });
  const V = {
    par() {
      if (o.wb()) return F.cadre(F.W.general());
      const S = o.S(), p = moi(), k = o.kid(), t = (a, i, n, v) => rang('rg:' + a, i, n, v);
      return page(`<h1>${L`Paramètres`}</h1>${grp(`<button class="rang moi" data-a="${sansProfils() ? 'rg:compte' : S.people.length > 1 ? 'go:who' : 'pers:' + p.id}"><b class="pic" aria-hidden="true">${esc((String(p.n || '')[0] || '?').toUpperCase())}</b><span>${esc(p.n)}${sansProfils() ? '' : `<small>${roles[p.r]}</small>`}</span><i>${ic('next')}</i></button>`)}<button class="eau" data-a="rg:eau">${eau()}</button>${grp(t('compte', 'moi', L`Compte`), k || !cpt.vend() ? '' : t('facture', 'carte', L`Facturation`, cpt.etatCompte()?.actif ? L`Abonnement` : L`Gratuit`), t('usage', 'jauge', L`Utilisation`))}${grp(t('apparence', 'palette', L`Apparence`), t('bob', 'sonnette', L`Votre Bob`), !k && o.prets().length > 1 ? t('auto', 'auto', L`Mode Auto`) : '', t('capacites', 'valise', L`Capacités`), t('notifs', 'cloche', L`Notifications`), t('prive', 'cadenas', L`Confidentialité`), t('bien', 'coeur', L`Bien-être`))}${k ? '' : grp(terminal.choisi(S) ? rang('go:mod', 'cube', L`IA`) : '', rang('go:cx', 'prise', L`Applications`), t('code', 'code', L`Code`))}${grp(t('appli', 'info', L`À propos`), t('voix', 'onde', L`Voix et dictée`), t('widgets', 'tuiles', L`Raccourcis`))}${grp(t('infos', 'moi', L`Modifier mes infos`), k || !SUPPORT ? '' : rang('support', 'chat', L`Contacter le support`), t('legal', 'doc', L`Informations légales`))}${k || !cpt.pret() ? '' : cpt.connecte() ? grp(rang('deco', 'sortie', L`Se déconnecter`, '', 'rouge'), rang('effcompte', 'corbeille', L`Supprimer mon compte`, '', 'rouge')) : grp(rang('compte', 'sortie', L`Se connecter`))}<p class="vers">${version()}</p><button class="vers" data-a="mesures" title="${L`Copier ces informations`}" id="place">${place()}</button>`);
    },
    rg: () => o.wb() && F.W[o.S().rg] ? F.cadre(F.W[o.S().rg]()) : (P[o.S().rg] || V.par)(),
  };

  const X = {
    tailles() { tailles.oublier(); draw(1); },
    async rgacces(k) { if (!await o.atelier().accorde(k)) return draw(1); (o.S().at ||= { d: true }).acces = k; draw(1); },
    rgat(k, v) { const a = o.S().at ||= { d: true }; if (k === 'pd') tailles.oublier('projet'); if (v) a[k] = v; else delete a[k]; draw(1); }, rgatb(k) { const a = o.S().at ||= { d: true }; if (a[k]) delete a[k]; else a[k] = true; draw(1); o.atelier().retour(); },
    rgferme() { prise.id = ''; o.quitter(); },
    /** La page d'avant dans les paramètres ; à la première, on en sort. */
    rgretour() { prise.id = ''; const e = pageAvant(); if (!e) return innerWidth < 900 && o.wb() && o.S().v !== 'par' ? o.aller('par') : o.quitter(); if (e.v === 'rg') X.rg(e.rg); else o.aller(e.v); },
    /** Une case d'une liste gardée dans un seul réglage : « a,b ». */
    rgcase(k, v) { const a = o.S().at ||= { d: true }, l = new Set((a[k] || '').split(',').filter(Boolean)); l.has(v) ? l.delete(v) : l.add(v); if (l.size) a[k] = [...l].join(); else delete a[k]; draw(1); },
    rgnav(k) { const a = o.S().at ||= { d: true }, l = new Set((a.sansnav || '').split(',').filter(Boolean)); l.has(k) ? l.delete(k) : l.add(k); if (l.size) a.sansnav = [...l].join(); else delete a.sansnav; draw(1); },
    rgpb(k) { const p = moi(); if (p[k]) delete p[k]; else p[k] = 1; draw(1); },
    // Raccourcis clavier : le suivant à choisir, ou le retour à ceux du début.
    raccprend(id) { prise.id = prise.id === id ? '' : id; draw(1); },
    raccremet(id) { const a = o.S().at; if (!a?.touches) return; if (id) delete a.touches[id]; if (!id || !Object.keys(a.touches).length) delete a.touches; prise.id = ''; draw(1); },
    rgremet() { dlg(`<h1 id="dt">${L`Rétablir les réglages ?`}</h1><p>${L`Les réglages de Working Bob reviennent comme au début. Vos dépôts, vos discussions et vos clés restent.`}</p>${btn('rgremetok', L`Rétablir`)}${fermerBtn()}`); },
    rgremetok() { const a = o.S().at; if (a) for (const k of REMIS) delete a[k]; shut(); draw(1); o.atelier().retour(); o.atelier().taille(); toast(L`Réglages rétablis`); },
    // Reporter une discussion : elle quitte le menu et revient à l'heure choisie (Paramètres, Archives, pour la reprendre avant).
    reporter(i, k) {
      const S = o.S(), c = S.chats.find(c => c.id == i), m = +S.at?.matin || 9; if (!c || o.occupe() === c.id) return;
      if (!k) return dlg(`<h1 id="dt">${L`Reporter cette discussion`}</h1><p>${L`Elle quitte le menu et revient à l’heure choisie.`}</p>${(moments(S.at?.reports, m).map(x => ['m' + encodeURIComponent(x), esc(x), moment(x, Date.now(), m)]).concat(moments(S.at?.reports, m).length ? [] : [['h1', L`Dans 1 heure`], ['h3', L`Dans 3 heures`], ['demain', L`Demain matin`], ['lundi', L`Lundi matin`]].map(([x, t]) => [x, t, plusTard(x, Date.now(), m)])).concat(Object.entries(S.at?.lims || {}).filter(([, d]) => d > Date.now()).map(([k, d]) => ['f' + k, L`Fin de la limite de ${{ 'cli-claude': 'Claude Code', 'cli-codex': 'Codex' }[k] || pro.PRO[k]?.f || k}`, d + 60000]))).map(([x, t, d]) => `<button class="rang" data-a="reporter:${i}:${x}"><span>${t}</span><span class="soft">${quand(d)}</span></button>`).join('')}${fermerBtn()}`);
      shut(); c.rp = k[0] === 'f' ? (S.at?.lims?.[k.slice(1)] || Date.now() + 36e5) + 60000 : k[0] === 'm' ? moment(decodeURIComponent(k.slice(1)), Date.now(), m) || plusTard('h1') : plusTard(k, Date.now(), m); partie(c); toast(L`Discussion reportée`, () => { delete c.rp; draw(1); });
    },
    renommer(i) { const c = o.S().chats.find(c => c.id == i); if (!c) return; dlg(`<h1 id="dt">${L`Renommer la discussion`}</h1><label><b>${L`Titre`}</b><input type="text" id="rnt" maxlength="70" value="${esc(c.t)}" autocomplete="off"></label>${btn('renommerok:' + i, L`Enregistrer`)}${fermerBtn()}`); document.querySelector('#rnt').select(); },
    renommerok(i) { const c = o.S().chats.find(c => c.id == i), t = document.querySelector('#rnt').value.trim(); if (c && t) c.t = t; shut(); draw(1); },
    revient(i) { const c = o.S().chats.find(c => c.id == i); if (c) delete c.rp; draw(1); },
    // Tâches planifiées : un message envoyé à Bob à heure fixe (taches.js calcule les dates, atelier.js les lance).
    // `prop` : un agent proposé dans une discussion, à relire ; `prop.fait` reçoit son numéro une fois enregistré.
    tacheneuve(i = '', prop = null) {
      const cl = typeof prop === 'string' ? prop : ''; if (cl) prop = null;   // depuis la page d'un classeur : son numéro
      const a = o.S().at ||= { d: true }, t = prop || (a.taches || []).find(x => x.id == i) || EXEMPLES()[+i.slice(2)] || {}, l = o.atelier().liste(); suiteAgent = prop?.fait;
      const premier = cl && !t.p && o.S().cls.find(k => k.u === cl)?.gh.find(g => g.local); if (premier) t.p = { id: premier.local, d: premier.d };
      const ici = t.p ? [{ id: t.p.id || 'gh:' + (t.p.b || 'main'), nom: t.p.d }, ...l.filter(d => d.id !== t.p.id)] : l, choisi = t.p && (t.p.id || 'gh:' + (t.p.b || 'main'));
      dlg(`<h1 id="dt">${t.id ? L`Modifier l’agent` : L`Nouvel agent`}</h1><label><b>${L`Nom`}</b><input type="text" id="tn" value="${esc(t.n || '')}" maxlength="80" autocomplete="off"></label>
<label><b>${L`Message pour Bob`}</b><textarea id="tm" rows="4" maxlength="4000">${esc(t.m || '')}</textarea></label>
${(o.S().cls || []).some(k => k.who === o.S().cur) ? `<label><b>${L`Classeur`}</b><select id="tk"><option value="">${L`Sans classeur`}</option>${o.S().cls.filter(k => k.who === o.S().cur).map(k => `<option value="${k.u}"${(cl || t.cl) === k.u ? ' selected' : ''}>${esc(k.n)}</option>`).join('')}</select></label>` : ''}<label><b>${L`Dépôt`}</b><select id="tp"><option value="">${L`Sans dépôt`}</option>${ici.map(d => `<option value="${esc(d.id)}" data-n="${esc(d.nom)}"${choisi === d.id ? ' selected' : ''}>${esc(d.nom)}</option>`).join('')}</select></label><label class="coche"><input type="checkbox" id="tc"${t.cw ? ' checked' : ''}><span>${L`Dans un worktree neuf, si un dépôt de cet ordinateur est choisi`}</span></label>
<label><b>${L`Quand`}</b><select id="tq">${[['jour', L`Tous les jours`], ['semaine', L`Du lundi au vendredi`], ['hebdo', L`Toutes les semaines`], ['heures', L`Toutes les quelques heures`], ['main', L`Seulement quand je le lance`]].map(([k, n]) => `<option value="${k}"${(t.q || 'jour') === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
<label class="tqj"><b>${L`Jour`}</b><select id="tj">${[1, 2, 3, 4, 5, 6, 0].map(j => `<option value="${j}"${(t.j ?? 1) === j ? ' selected' : ''}>${jourDe(j)}</option>`).join('')}</select></label>
<label class="tqh"><b>${L`Heure de départ`}</b><input type="time" id="th" value="${esc(t.h || '09:00')}"></label>
<label class="tqx"><b>${L`Nombre d’heures entre deux départs`}</b><input type="number" id="tx" min="1" max="168" value="${+t.x || 6}"></label>
<p class="err" id="terr" hidden></p>${btn('tacheok:' + (t.id || ''), L`Enregistrer`)}${fermerBtn()}`);
    },
    tacheok(i) {
      const v = k => document.querySelector('#' + k), a = o.S().at ||= { d: true }, n = v('tn').value.trim(), m = v('tm').value.trim(), z = v('terr');
      if (!n || !m) { z.textContent = L`Donnez un nom à l’agent et écrivez le message pour Bob.`; z.hidden = false; return; }
      const d = v('tp').selectedOptions[0], q = v('tq').value, gh = d.value.startsWith('gh:');
      const id = o.atelier().ctx.agents.poser({ id: +i || 0, n, m, q, j: +v('tj').value, h: /^\d\d:\d\d$/.test(v('th').value) ? v('th').value : '09:00', x: Math.min(168, Math.max(1, Math.round(+v('tx').value) || 6)), ...gh ? { p: { d: d.dataset.n, b: d.value.slice(3) } } : d.value ? { p: { id: d.value, d: d.dataset.n }, ...v('tc').checked ? { cw: 1 } : {} } : {}, ...v('tk')?.value ? { cl: v('tk').value } : {} });
      suiteAgent?.(id); suiteAgent = null; shut(); draw(1);
    },
    tacheon(i) { const t = (o.S().at?.taches || []).find(x => x.id == i); if (!t) return; if (t.on) delete t.on; else { t.on = 1; t.pr = prochain(t); } draw(1); },
    tachesup(i) { const a = o.S().at; if (!a?.taches) return; a.taches = a.taches.filter(x => x.id != i); if (!a.taches.length) delete a.taches; draw(1); },
    // Maintenance : les étapes de Bob (fichiers lus, commandes) quittent les discussions de plus de 30 jours.
    async licence(...f) {
      f = f.join(':'); if (!['atelier/LICENCES.txt', ...COMPOSANTS.map(x => x[3])].includes(f) || !f) return;
      let t = ''; try { const r = await fetch(f); if (!r.ok) throw new Error('HTTP ' + r.status); t = await r.text(); } catch (e) { console.error(e); return toast(L`La licence n’a pas pu être lue. Vérifiez votre connexion.`); }
      dlg(`<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${L`Licence`}</h1></div><pre class="lic" tabindex="0">${esc(t.slice(0, 400000))}</pre>`, 'feuille');
    },
    rgallege() {
      const n = o.alleger(30);
      draw(1); toast(n ? L`${n} étapes retirées des anciennes discussions` : L`Rien à retirer : aucune discussion de plus de 30 jours ne garde d’étapes.`);
    },
    desarchive(i) { const c = o.S().chats.find(c => c.id == i); if (c) c.ar = 0; draw(1); },
    archive(i, ok) {
      const c = o.S().chats.find(c => c.id == i); if (!c || o.occupe() === c.id) return;
      if (!ok && o.S().at?.carch) return dlg(`<h1 id="dt">${L`Archiver cette discussion ?`}</h1><p>${L`Elle se range tout en bas du menu, sous « Archivées ». Rien n’est effacé.`}</p>${btn(`archive:${i}:1`, L`Archiver`)}${fermerBtn()}`);
      shut(); c.ar = 1; partie(c); toast(L`Discussion archivée`, () => { c.ar = 0; draw(1); }); },
    rg(n) { if (['projets', 'taches'].includes(n) && o.wb()) o.atelier().recents(); if (n === 'code' && o.wb()) o.atelier().verifieClis?.(); o.S().rg = n; o.aller('rg'); }, retourrg() { o.aller('par'); },
    rgs(k) { const S = o.S(); S[k] = !S[k]; draw(1); },
    rgp(k, v) { moi()[k] = v; draw(1); },
    rgweb(v) { o.S().web = v ? v === 'oui' : undefined; draw(1); },
    rgvit(v) { o.S().vit = v; draw(1); }, 
    rgdl(v) { o.S().dicl = v; draw(1); }, rgdm(v) { o.S().dicm = v; draw(1); o.chauffer(); },
    rgdic(v) {
      if (v === 'parakeet' && !localStorage.getItem('thanksbob-parakeet')) return X.perroquet();
      if (o.enligne[v] && !pro.acces(o.S().cur, v)) return X.diccle(v);
      o.S().dic = v; draw(1);
    },
    /** Parakeet se télécharge dans l'application, avec l'accord de la personne : c'est gros. */
    perroquet() {
      if (o.perro()) return toast(L`Le téléchargement est en cours.`);
      dlg(`<h1 id="dt">${L`Télécharger Parakeet ?`}</h1><p>${L`Parakeet, de NVIDIA, écrit ce que vous dites sans Internet. Il reconnaît tout seul 25 langues d’Europe.`}</p><p class="soft">${L`${o.PARAKEET} Mo, une seule fois. Votre voix reste sur cet appareil. Comptez 2 Go de mémoire libre.`}</p>${btn('perrook', L`Télécharger`)}${fermerBtn()}`);
    },
    async perrook() {
      shut(); let vu = 0; toast(L`Parakeet se télécharge. Vous pouvez continuer.`);
      const dire = () => { const e = document.querySelector('#perro'); if (e) e.innerHTML = etatPerro(); };
      try { await o.parakeet(null, () => { if (Date.now() - vu > 400) { vu = Date.now(); dire(); } }); o.S().dic = 'parakeet'; toast(L`Parakeet est prêt`); }
      catch (e) { console.error(e); toast(/HTTP|fetch|network|coupé/i.test(e.message) ? L`Le téléchargement s’est arrêté. Relancez-le : il reprendra où il en était.` : /quota|space/i.test(e.message) ? L`Il n’y a pas assez de place sur cet appareil pour Parakeet.` : L`Parakeet n’a pas pu s’installer sur cet appareil.`); }
      if (/^(par|rg)$/.test(o.S().v)) draw(1);
    },
    // ---------- La voix de Bob ----------
    rgvq(k) {
      if (k === 'ici' && !posees().length) return X.vbprendre(LANGUE === 'en' ? 'en' : 'fr');
      if (SERVICES[k] && !pro.acces(o.S().cur, k)?.cle) return X.vbcle(k);
      const b = o.S().vb ||= {}; b.q = k; o.hush(); if (k !== 'ici') o.voixBob.fermer(); draw(1); if (SERVICES[k] && !b[k]) X.vbvoix(k); else X.essai();
    },
    vbprendre(l) {
      if (prend1) return toast(L`Le téléchargement est en cours.`); const m = MODELES[l], n = Object.values(VOIX).filter(v => v.l === l).map(v => v.n);
      dlg(`<h1 id="dt">${l === 'fr' ? L`Télécharger les voix françaises ?` : L`Télécharger les voix anglaises ?`}</h1><p>${enumerer(n)}. ${L`Elles parlent sans Internet et sans compte, et rien de ce qu’elles lisent ne sort de cet appareil.`}</p><p class="soft">${L`${m.mo} Mo, une seule fois. Modèle ${m.n}, de ${m.par}, licence ${m.licence}.`}</p><p class="soft">${L`C’est une voix de synthèse : ne la faites pas passer pour une vraie personne.`}</p>${btn('vbok:' + l, L`Télécharger`)}${fermerBtn()}`);
    },
    async vbok(l) {
      shut(); let vu = 0; prend1 = l; toast(L`La voix se télécharge. Vous pouvez continuer.`); const b = o.S().vb ||= {};
      try { await o.voixBob.installer(l, () => { if (Date.now() - vu < 400) return; vu = Date.now(); const e = document.querySelector('#vb-' + l); if (e) e.innerHTML = etatVoix(l); }); b.q = 'ici'; toast(L`La voix est prête`); }
      catch (e) { console.error(e); toast(/HTTP|fetch|network|coupé/i.test(e.message) ? L`Le téléchargement s’est arrêté. Relancez-le : il reprendra où il en était.` : /quota|space/i.test(e.message) ? L`Il n’y a pas assez de place sur cet appareil pour cette voix.` : L`La voix n’a pas pu s’installer sur cet appareil.`); }
      prend1 = ''; if (/^(par|rg)$/.test(o.S().v)) draw(1);
    },
    vbici(k) { (o.S().vb ||= {})[VOIX[k].l] = k; draw(1); X.essai(VOIX[k].l); },
    async vboter(l) {
      const c = await caches.open('bob-voix'); o.voixBob.fermer(); localStorage.removeItem('thanksbob-voix-' + l); for (const r of await c.keys()) if (r.url.startsWith(MODELES[l].racine)) await c.delete(r);
      if (!posees().length && o.S().vb) o.S().vb.q = ''; draw(1); toast(L`Les voix sont supprimées de cet appareil.`);
    },
    vbcle(k, e = '') {
      const x = SERVICES[k];
      dlg(`<h1 id="dt">${L`Parler avec ${x.n}`}</h1><p>${L`${x.n} reçoit le texte que Bob lit à voix haute, et vous facture selon votre compte. La clé reste sur cet appareil.`}</p>${k === 'elevenlabs' ? `<p class="soft">${L`Sur le site d’ElevenLabs, donnez à la clé « Text to Speech » et la lecture des voix (« Voices »).`}</p>` : ''}<a class="btn alt" href="${x.cle}" target="_blank" rel="noopener">${L`Obtenir une clé`}</a><label><b>${L`Collez votre clé`}</b><input type="password" id="vbk" autocomplete="off"></label><p class="err"${e ? '' : ' hidden'}>${esc(e)}</p>${btn('vbcleok:' + k, L`Relier`)}${fermerBtn()}`);
    },
    vbcleok(k) {
      const c = document.querySelector('#vbk').value.trim(), a = pro.acces(o.S().cur, k); if (!(pro.PRO[k]?.forme || SERVICES[k].forme).test(c)) return X.vbcle(k, L`Cette clé n’a pas la bonne forme.`);
      pro.poser(o.S().cur, k, { ...a, cle: c, ...pro.PRO[k] ? { l: a?.l || [] } : {} }); (o.S().vb ||= {}).q = k; draw(1); X.vbvoix(k);
    },
    /** Les voix du compte. Celles qui ont l'accent de la langue de l'application d'abord, les autres sous un titre qui le dit. */
    async vbvoix(k) {
      const e = SERVICES[k], titre = `<h1 id="dt">${L`Voix ${e.n}`}</h1>`; dlg(`${titre}<p role="status">${L`Je demande les voix…`}</p>${fermerBtn(L`Fermer`)}`);
      let l; try { l = await voixDuService(k, pro.acces(o.S().cur, k)?.cle, LANGUE); } catch (x) { console.error(x); l = x.dit || L`${e.n} ne répond pas. Vérifiez votre connexion.`; }
      if (!document.querySelector('#dlg[open] [role="status"]')) return;
      if (typeof l === 'string') return dlg(`${titre}<p class="err">${esc(l)}</p>${btn('vbcle:' + k, L`Changer la clé`)}${fermerBtn(L`Fermer`)}`);
      choixVoix = l; const la = o.S().vb?.[k]?.id, rangee = v => `<div class="ex">${v.map(x => `<button data-a="vbprend:${k}:${choixVoix.indexOf(x)}" aria-pressed="${x.id === la}"><b>${esc(x.n)}</b>${x.d ? ` <small>${x.d === 'gb' ? L`accent britannique` : x.d === 'us' ? L`accent américain` : esc(x.d)}</small>` : ''}</button>`).join('')}</div>`, ici = l.filter(x => x.ici), pas = l.filter(x => !x.ici), ln = LANGUES[LANGUE];
      dlg(`${titre}${ici.length ? `<h2>${ici.every(x => x.l === '*') ? L`Voix qui parlent toutes les langues` : L`Voix natives · ${ln}`}</h2>${rangee(ici)}` : `<p>${k === 'elevenlabs' ? L`Aucune voix de votre compte n’a pour langue maternelle : ${ln}. Ajoutez-en une depuis la bibliothèque de voix d’ElevenLabs, elle apparaîtra ici.` : L`Aucune voix de ce compte n’a pour langue maternelle : ${ln}.`}</p>`}${pas.length ? `<h2>${L`Autres voix, avec leur accent`}</h2>${rangee(pas)}` : ''}${fermerBtn(L`Fermer`)}`);
    },
    vbprend(k, i) { const v = choixVoix[i]; if (!v) return; (o.S().vb ||= {})[k] = { id: v.id, n: v.n }; o.S().vb.q = k; shut(); draw(1); X.essai(); },
    async perrooter() { localStorage.removeItem('thanksbob-parakeet'); if (o.S().dic === 'parakeet') o.S().dic = 'ici'; o.perroFin(); await caches.delete('bob-parakeet'); draw(1); toast(L`Parakeet est supprimé de cet appareil.`); },
    /** La clé d'un fournisseur de dictée. Celles d'OpenAI, de Grok et d'OpenRouter servent aussi aux IA. */
    diccle(k, e = '') {
      const x = o.enligne[k];
      dlg(`<h1 id="dt">${L`Dicter avec ${x.n}`}</h1><p>${L`${x.n} reçoit votre voix quand vous dictez, l’écrit, et vous facture selon votre compte. La clé reste sur cet appareil.`}</p><a class="btn alt" href="${x.cle}" target="_blank" rel="noopener">${L`Obtenir une clé`}</a><label><b>${L`Collez votre clé`}</b><input type="password" id="dck" autocomplete="off"></label><p class="err"${e ? '' : ' hidden'}>${esc(e)}</p>${btn('dicleok:' + k, L`Relier`)}${fermerBtn()}`);
    },
    dicleok(k) {
      const c = document.querySelector('#dck').value.trim(); if (!(pro.PRO[k]?.forme || o.enligne[k].forme).test(c)) return X.diccle(k, L`Cette clé n’a pas la bonne forme.`);
      pro.poser(o.S().cur, k, { ...pro.acces(o.S().cur, k), cle: c, ...pro.PRO[k] ? { l: pro.acces(o.S().cur, k)?.l || [] } : {} }); o.S().dic = k; shut(); draw(1); toast(L`${o.enligne[k].n} transcrira votre voix`);
    },
    dicoter(k) { pro.poser(o.S().cur, k, null); if (o.S().dic === k) o.S().dic = ''; draw(1); },
   
    async rgn(k) { const S = o.S(); if (!S[k] && !await permise()) return toast(L`Autorisez les notifications dans les réglages de votre navigateur.`); S[k] = !S[k]; draw(1); },
    rgpause(v) { o.S().pause = +v; depuis = Date.now(); draw(1); }, rgmax(i, v) { o.S().people.find(p => p.id == i).max = +v; draw(1); },
    rggarde(v) { const p = moi(), S = o.S(), avant = p.garde, l = S.chats; p.garde = +v; const n = l.length - menage(S, p, o.occupe()); draw(1); if (n) toast(n > 1 ? L`${n} discussions effacées` : L`Une discussion effacée`, () => { o.S().chats = l; p.garde = avant; draw(1); }); },
    rgeff() { dlg(`<h1 id="dt">${L`Effacer vos discussions ?`}</h1><p>${o.synchro.active() ? L`Elles seront perdues, aussi sur vos autres appareils. Vos souvenirs restent.` : L`Elles seront perdues. Vos souvenirs restent.`}</p>${btn('rgeffok', L`Effacer`)}${fermerBtn()}`); },
    rgeffok() { shut(); if (o.occupe()) return toast(L`Attendez la fin de la réponse.`); const S = o.S(); S.chats = S.chats.filter(c => c.who !== S.cur); S.conv = null; draw(1); toast(L`Discussions effacées`); },
    rgw(a) { const p = moi(), w = o.widgets(); p.wid = o.outils().filter(x => x === a ? !w.includes(a) : w.includes(x)); draw(1); },
    export() {
      const S = o.S(), p = moi(), a = document.createElement('a'), miens = S.mem.filter(m => m.who === S.cur);
      const donnees = {
        format: 2, profil: p.n, le: new Date().toISOString(), souhaits: p.note || '', souhaitsCode: p.ncode || '', souvenirs: miens.filter(m => !m.p && !m.cl).map(m => m.t),
        ...p.cols?.length ? { collections: p.cols } : {},
        ...S.cls?.some(k => k.who === S.cur) ? { classeurs: S.cls.filter(k => k.who === S.cur).map(k => ({ cle: k.u, nom: k.n, icone: k.i, couleur: k.k, ...k.col ? { collection: k.col } : {}, ...k.ar ? { archive: true } : {}, instructions: k.c, souvenirs: miens.filter(m => m.cl === k.u).map(m => m.t), depots: k.gh.filter(g => !g.local).map(g => ({ depot: g.d, ...g.b ? { branche: g.b } : {} })) })) } : {},
        discussions: S.chats.filter(c => c.who === S.cur && c.ms.length).map(c => ({
          titre: c.t, outil: A[c.a][0], cle: c.a, ...c.cl ? { classeur: c.cl } : c.col ? { collection: c.col } : {}, ...c.ts ? { date: new Date(c.ts).toISOString() } : {},
          messages: c.ms.map(m => ({ de: m.me ? 'moi' : m.m || 'Bob', texte: m.t, ...m.f ? { fichier: m.f } : {}, ...m.d ? { document: m.d } : {}, ...m.r ? { recherche: m.r } : {}, ...m.v !== undefined ? { version: m.v } : {}, ...m.e ? { erreur: true } : {} })),
          ...c.vs ? { versions: c.vs, versionActuelle: c.vc } : {}, ...miens.some(m => m.p === c.id) ? { souvenirs: miens.filter(m => m.p === c.id).map(m => m.t) } : {},
        })),
      };
      a.href = URL.createObjectURL(new Blob([JSON.stringify(donnees, null, 2)], { type: 'application/json' }));
      a.download = 'mes-donnees-thanks-bob.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    },
    // Restaurer : le fichier de « Télécharger mes données » revient dans le profil ouvert. Rien n'est effacé ni remplacé.
    import() {
      const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json';
      f.onchange = async () => {
        try { attente = lireSauvegarde(JSON.parse(await f.files[0].text()), A); } catch (e) { console.error(e); attente = null; }
        if (!attente) return toast(L`Ce fichier n’est pas une sauvegarde de Thanks Bob.`);
        const S = o.S(), deja = new Set(S.chats.filter(c => c.who === S.cur).map(signature)), vus = new Set(S.mem.filter(m => m.who === S.cur && !m.p).map(m => m.t));
        attente.discussions = attente.discussions.filter(c => !deja.has(signature(c)));
        attente.souvenirs = attente.souvenirs.filter(t => !vus.has(t)); attente.classeurs = attente.classeurs.filter(k => !S.cls?.some(x => x.u === k.u && x.who === S.cur));
        const n = attente.discussions.length, m = attente.souvenirs.length, k = attente.classeurs.length;
        if (!n && !m && !k && attente.collections.every(x => moi().cols?.includes(x))) return toast(L`Tout ce que contient ce fichier est déjà là.`);
        dlg(`<h1 id="dt">${L`Restaurer dans le profil ${esc(moi().n)} ?`}</h1><p>${L`À ajouter. Discussions : ${n}. Souvenirs : ${m}. Rien n’est effacé.`}${k ? ' ' + L`Classeurs : ${k}.` : ''}</p>${btn('importok', L`Restaurer`)}${fermerBtn()}`);
      };
      f.click();
    },
    importok() {
      shut();
      if (!attente) return;
      const S = o.S();
      for (const t of attente.souvenirs) S.mem.push({ id: o.nid(), who: S.cur, t });
      // Les collections, même vides, et celles que portent les classeurs et les discussions restaurés.
      const p = moi(); for (const x of [...attente.collections, ...attente.classeurs.map(k => k.col), ...attente.discussions.map(c => c.col)]) if (x && !(p.cols ||= []).includes(x)) p.cols.push(x);
      for (const { m, ...k } of attente.classeurs) { (S.cls ||= []).push({ id: o.nid(), who: S.cur, ...k }); for (const t of m) S.mem.push({ id: o.nid(), who: S.cur, cl: k.u, t }); }
      for (const { souvenirs, ...c } of attente.discussions) {
        const id = o.nid(); S.chats.push({ id, who: S.cur, ...c });
        for (const t of souvenirs) S.mem.push({ id: o.nid(), who: S.cur, p: id, t });
      }
      const n = attente.discussions.length, k = attente.classeurs.length; attente = null; draw(1);
      toast(n ? L`Discussions restaurées : ${n}` : k ? L`Classeurs restaurés : ${k}` : L`Souvenirs restaurés`);
    },
    codenv() { code(() => code(() => toast(L`Code changé`), true)); },
    voix() { const S = o.S(); dlg(`<h1 id="dt">${L`Voix`}</h1><div class="ex">${[['', L`Automatique`], ...voix().map(v => [v.voiceURI, v.name])].map(([u, n]) => `<button data-v="${esc(u)}" data-a="voixok" aria-pressed="${(S.vx || '') === u}">${esc(n)}</button>`).join('')}</div>${fermerBtn()}`); },
    voixok() { const b = document.activeElement?.dataset; o.S().vx = b?.v || ''; shut(); draw(1); X.essai(); },
    async langue() { const la = [LANGUE, ...await recues()]; dlg(`<h1 id="dt">${L`Langue`}</h1><div class="langues">${Object.entries(LANGUES).map(([k, n]) => `<button class="item" lang="${k}" data-a="parler_:${k}" aria-pressed="${k === LANGUE}"><span><b>${n}</b>${la.includes(k) ? '' : `<span class="soft">${L`À télécharger, 0,2 Mo`}</span>`}</span><span class="end">${k === LANGUE ? ic('ok') : ''}</span></button>`).join('')}</div>${fermerBtn()}`); },
    async parler_(l) {
      if (o.occupe()) return toast(L`Attendez la fin de la réponse.`); if (l === LANGUE && !MANQUE) return shut();
      const b = document.querySelector(`[data-a="parler_:${l}"]`), s = b?.querySelector('.soft'); if (b?.disabled) return; if (s) { b.disabled = true; s.textContent = L`Téléchargement…`; }
      if (!await recevoir(l)) { if (s) { b.disabled = false; s.textContent = L`À télécharger, 0,2 Mo`; } return toast(L`Cette langue n’a pas pu être téléchargée. Vérifiez votre connexion à Internet.`); }
      o.sauver().then(() => changerLangue(l));
    },
    /** Un exemple, dans la langue de la voix choisie. */
    async essai(l) { if (await o.voixBob.lire(l === 'en' && LANGUE !== 'en' ? 'Hello, I am Bob. This is my voice.' : l === 'fr' && LANGUE !== 'fr' ? 'Bonjour, je suis Bob. Voici ma voix.' : L`Bonjour, je suis Bob. Voici ma voix.`, () => {}, l) === 'panne') toast(L`La lecture à voix haute n’est pas disponible ici.`); },
    poser() { dlg(`<h1 id="dt">${L`Ajouter à l’écran d’accueil`}</h1><p>${L`Touchez Partager dans Safari, puis « Sur l’écran d’accueil ».`}</p>${fermerBtn(L`Fermer`)}`); },
    maj() { o.sauver().then(() => BUREAU ? thanksbobBureau.maj() : location.reload()); },
    support() { dlg(`<h1 id="dt">${L`Contacter le support`}</h1><p>${L`Votre application de mails s’ouvre. La version et la taille de l’écran sont déjà écrites, pour vous aider plus vite.`}</p><a class="btn" data-a="shut" href="mailto:${SUPPORT}?subject=${encodeURIComponent(numero())}&body=${encodeURIComponent('\r\n\r\n\r\n---\r\n' + mesures().replace(/\n/g, '\r\n'))}">${L`Écrire un mail`}</a>${btn('adresse', L`Copier l’adresse`, 'alt')}${fermerBtn(L`Fermer`)}`); },
    adresse() { shut(); o.copier(SUPPORT, L`Adresse copiée`); },
    mesures() { o.copier(mesures(), L`Informations copiées`); },
    async deco() { if (o.occupe()) return toast(L`Attendez la fin de la réponse.`); await cpt.sortir(); o.aller('home'); toast(L`Vous êtes déconnecté`); },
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
  return { V, X, cadre: F.cadre, usage: () => P.usage(o.page) };
}

/** Efface les discussions plus vieilles que la durée choisie par la personne. Rend le nombre restant. */
export const menage = (S, p, sauf) => {
  if (p.garde) { const l = Date.now() - p.garde * 864e5; S.chats = S.chats.filter(c => c.who !== p.id || c.id === sauf || !c.ts || c.ts > l); }
  return S.chats.length;
};

// ---------- Sauvegarde ----------
const txt = (x, n) => typeof x === 'string' ? x.slice(0, n) : '';
const web = u => { try { return /^https?:$/.test(new URL(u).protocol); } catch { return false; } };
/**
 * Relit un fichier de « Télécharger mes données » (les deux formats) et n'en garde que des formes connues.
 * Rend { souvenirs: [texte], discussions: [{ a, t, ts, ms, vs?, vc?, souvenirs }] }, ou null si ce n'est pas une sauvegarde.
 */
export function lireSauvegarde(d, A) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.discussions)) return null;
  const outils = Object.keys(A).filter(k => A[k].length > 2), liste = x => Array.isArray(x) ? x : [];
  const discussions = [];
  for (const c of d.discussions.slice(0, 5000)) {
    if (!c || !Array.isArray(c.messages)) continue;
    const a = outils.includes(c.cle) ? c.cle : outils.find(k => A[k][0] === c.outil) || 'ask';
    const vs = liste(c.versions).filter(v => v && typeof v.h === 'string').map(v => ({ t: txt(v.t, 60), h: v.h }));
    const ms = c.messages.filter(m => m && typeof m.texte === 'string').map(m => {
      const g = m.de === 'moi' ? { me: 1, t: m.texte } : { t: m.texte, m: txt(m.de, 60) || 'Bob' };
      if (m.fichier) g.f = txt(m.fichier, 200);
      if (typeof m.document === 'string') g.d = m.document.slice(0, 24000);
      if (m.erreur) g.e = 1;
      if (Number.isInteger(m.version) && vs[m.version]) g.v = m.version;
      const r = m.recherche;
      if (r && typeof r.q === 'string') g.r = { q: txt(r.q, 220), n: txt(r.n, 40), s: liste(r.s).filter(x => x && web(x.u)).slice(0, 5).map(x => ({ t: txt(x.t, 120), u: x.u, h: txt(x.h, 100) })) };
      return g;
    });
    if (!ms.length) continue;
    const ts = Date.parse(c.date);
    discussions.push({ a, ...typeof c.classeur === 'string' && c.classeur ? { cl: txt(c.classeur, 60) } : txt(c.collection, 40) ? { col: txt(c.collection, 40) } : {}, t: txt(c.titre, 70) || ms[0].t.slice(0, 70), ...ts ? { ts } : {}, ms, ...vs.length ? { vs, vc: Number.isInteger(c.versionActuelle) && vs[c.versionActuelle] ? c.versionActuelle : vs.length - 1 } : {}, souvenirs: a === 'code' ? liste(c.souvenirs).map(t => txt(t, 90)).filter(Boolean) : [] });
  }
  // Ancien format : les souvenirs des projets étaient mêlés aux autres.
  const classeurs = liste(d.classeurs).slice(0, 500).filter(k => k && typeof k.cle === 'string' && k.cle && txt(k.nom, 60).trim()).map(k => ({ u: txt(k.cle, 60), n: txt(k.nom, 60).trim(), i: /^[\w-]{1,20}$/.test(k.icone) ? k.icone : undefined, k: /^[a-z]{1,12}$/.test(k.couleur) ? k.couleur : undefined, ...txt(k.collection, 40) ? { col: txt(k.collection, 40) } : {}, ...k.archive === true ? { ar: 1 } : {}, c: liste(k.instructions).map(t => txt(t, 2000)).filter(Boolean).slice(0, 40), gh: liste(k.depots).filter(g => g && /^[\w.-]+\/[\w.-]+$/.test(g.depot)).slice(0, 7).map(g => ({ d: g.depot, ...txt(g.branche, 100) ? { b: txt(g.branche, 100) } : {} })), m: liste(k.souvenirs).map(t => txt(t, 200)).filter(Boolean) }));
  return { classeurs, collections: [...new Set(liste(d.collections).map(t => txt(t, 40)).filter(Boolean))].slice(0, 200), souvenirs: [...new Set(liste(d.souvenirs).map(t => txt(t, 90)).filter(Boolean))], discussions };
}
