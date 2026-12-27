// Pages de réglages. Les choses propres à une personne sont gardées dans son profil (moi()), le reste dans S.
import { APPLE, BUREAU, NATIF, VERSION } from './config.js';
import { ETAPES, SOURCE, bilan, litres } from './eau.js';

const mois = () => new Date().toISOString().slice(0, 7), jour = () => new Date().toLocaleDateString('sv');
export const compter = (p, nom) => { const u = p.us?.mo === mois() ? p.us : p.us = { mo: mois(), n: 0, m: {} }; u.n++; u.m[nom] = (u.m[nom] || 0) + 1; };

// ---------- Votre Bob : ce que l'IA doit respecter ----------
export const preferences = (p, code) => [
  p.lg === 'court' ? 'Réponds en trois phrases au plus.' : p.lg === 'long' ? 'Donne une réponse détaillée, avec des exemples.' : '',
  p.ton === 'direct' ? 'Sois direct, sans formule de politesse.' : p.ton === 'doux' ? 'Sois encourageant et rassurant.' : '',
  p.note ? 'Souhaits de la personne :\n' + p.note : '',
  code && p.ncode ? 'Souhaits pour ses projets :\n' + p.ncode : '',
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
export const voix = () => { try { return speechSynthesis.getVoices().filter(v => /^fr/i.test(v.lang)); } catch { return []; } };
export const phrase = (texte, S) => {
  const u = new SpeechSynthesisUtterance(texte), v = voix().find(x => x.voiceURI === S.vx);
  u.lang = 'fr-FR'; u.rate = +S.vit || .95; if (v) u.voice = v;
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
  const roles = { parent: 'Principal', adulte: 'Adulte', enfant: 'Enfant' };
  const abo = () => cpt.vend() ? ligne('abo', 'Mon abonnement', cpt.etatCompte()?.actif ? cpt.etatCompte().part + ' % utilisés ce mois-ci' : 'Pour les grandes IA') : '';
  const taille = l => l.reduce((n, x) => n + (x.mo || 0), 0);

  let attente = null;                             // sauvegarde lue, en attente d'accord
  const signature = c => [c.t, c.ms.length, c.ms[0]?.t.slice(0, 80)].join('\u0001');
  const eau = () => {
    const l = moi().eau || 0, b = bilan(l), pc = Math.floor(b.part * 100);
    return `<b class="nb">${litres(l)}</b><span>d’eau économisés, environ</span><span class="jauge" role="progressbar" aria-label="Avancement vers ${b.suite ? b.suite[1] : 'la dernière étape'}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pc}"><i style="width:${l ? Math.max(3, pc) : 0}%"></i></span><b>${b.texte || (o.kid() ? 'Pose une question à une IA installée pour commencer' : 'Posez une question à une IA installée pour commencer')}</b>${b.suite ? `<small>Prochaine étape : ${b.suite[1]}, ${litres(b.suite[0])}</small>` : ''}`;
  };

  const P = {
    eau() {
      const l = moi().eau || 0;
      return page(`<h1>Eau économisée</h1><div class="eau">${eau()}</div><h2>Les étapes</h2>${ETAPES.map(e => `<div class="item info${l >= e[0] ? '' : ' avenir'}"><span><b>${e[1][0].toUpperCase() + e[1].slice(1)}</b></span><span class="soft">${l >= e[0] ? 'Atteint' : litres(e[0])}</span></div>`).join('')}<h2>D’où vient ce chiffre ?</h2><p>C’est une estimation. Une grande IA en ligne utilise environ 45 mL d’eau pour une réponse d’une page, selon <a href="${SOURCE}" target="_blank" rel="noopener">une étude de Mistral avec l’ADEME</a>. Le compteur ajoute cette eau, selon la longueur du texte, chaque fois qu’une IA installée sur cet appareil répond.</p><p>D’autres IA en ligne en utilisent moins. L’électricité de votre appareil demande aussi un peu d’eau, qui n’est pas déduite ici.</p>`);
    },
    compte() {
      const S = o.S(), p = moi();
      return page(`<h1>Compte</h1>${cpt.pret() && !o.kid() ? cpt.connecte() ? ligne('moncompte', cpt.etatCompte()?.email || 'Compte Thanks Bob', 'Connecté') + o.synchro.ligne() : `<p class="sous">Mode limité, sans compte. Connectez-vous pour Internet, vos applications, les IA en ligne et les comparaisons.</p>` + ligne('compte', 'Se connecter', 'Compte Thanks Bob') + ligne('creer', 'Créer un compte', 'Gratuit, avec votre adresse mail') : ''}<label><b>Prénom</b><input type="text" data-n="${p.id}" value="${esc(p.n)}" maxlength="20"></label><h2>Profils</h2>${S.people.map(x => ligne('pers:' + x.id, x.n, roles[x.r])).join('')}${ligne('add:adulte', 'Ajouter un adulte', '', `<span class="end">${ic('plus')}</span>`)}${ligne('add:enfant', 'Ajouter un enfant', '', `<span class="end">${ic('plus')}</span>`)}${S.code ? `<h2>Sécurité</h2>${ligne('codenv', 'Changer le code parent')}` : ''}`);
    },
    facture() {
      return page(`<h1>Facturation</h1>${info('Formule', cpt.etatCompte()?.actif ? 'Abonnement' : 'Gratuite')}${abo()}<p class="sous">Les IA installées sur cet appareil sont gratuites et sans limite.</p>`);
    },
    usage() {
      const S = o.S(), p = moi(), u = p.us?.mo === mois() ? p.us : { n: 0, m: {} }, l = o.installes();
      return page(`<h1>Utilisation</h1><h2>Ce mois-ci</h2>${info('Réponses', u.n)}${Object.entries(u.m).sort((a, b) => b[1] - a[1]).map(([n, v]) => info(n, v)).join('')}<h2>Sur cet appareil</h2>${info('Discussions', S.chats.filter(c => c.who === S.cur && c.ms.length).length)}${info('Souvenirs', S.mem.filter(m => m.who === S.cur).length)}${l.length ? ligne('go:mod', 'IA installées', `${l.length} · ${go1(taille(l))}`) : info('IA installées', 0)}${cpt.etatCompte()?.actif ? '<h2>En ligne</h2>' + abo() : ''}`);
    },
    apparence() {
      const S = o.S();
      return page(`<h1>Apparence</h1><h2>Thème</h2>${seg('theme', [['', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']], S.theme, 'Thème')}${tog('big', S.big, 'Texte plus grand')}${tog('rgs:calme', !S.calme, 'Animations', 'La mascotte et les transitions')}`);
    },
    bob() {
      const p = moi(), s = (k, t, l) => `<h2>${t}</h2>${seg('rgp:' + k, l, p[k] || '', t)}`;
      return page(`<h1>Votre Bob</h1>${s('lg', 'Longueur des réponses', [['court', 'Courtes'], ['', 'Normales'], ['long', 'Détaillées']])}${s('ton', 'Ton', [['', 'Chaleureux'], ['doux', 'Doux'], ['direct', 'Direct']])}${p.r === 'enfant' ? '' : s('tu', 'Tutoiement', [['', 'Bob me vouvoie'], ['tu', 'Bob me tutoie']])}${zone('note', 'Vos souhaits', 'Par exemple : je suis végétarien, évitez les mots anglais')}`);
    },
    capacites() {
      const S = o.S();
      return page(`<h1>Capacités</h1>${o.kid() ? '' : `<h2>Chercher sur Internet</h2>${seg('rgweb', [['', 'Demander'], ['oui', 'Toujours'], ['non', 'Jamais']], S.web === undefined ? '' : S.web ? 'oui' : 'non', 'Chercher sur Internet')}`}${tog('memOn', S.memOn, 'Utiliser mes souvenirs')}${ligne('go:mem', 'Mémoire')}${tog('gpu', S.gpu, 'Accélérer avec la carte graphique', 'À couper si les réponses sont illisibles')}${ligne('srv', 'Serveur d’IA', S.srv ? S.srv.l.length + ' IA disponible' + (S.srv.l.length > 1 ? 's' : '') : 'Ollama ou un hébergeur')}`);
    },
    notifs() {
      const S = o.S();
      return page(`<h1>Notifications</h1>${NOTIF ? tog('rgn:nrep', S.nrep, 'Réponse prête', 'Quand vous êtes ailleurs') + tog('rgn:nins', S.nins, 'IA installée') : `<p>${/iPhone|iPad/.test(navigator.userAgent) ? 'Ajoutez d’abord Thanks Bob à l’écran d’accueil : Partager, puis « Sur l’écran d’accueil ».' : 'Ce navigateur ne permet pas les notifications.'}</p>`}`);
    },
    prive() {
      const S = o.S(), p = moi(), k = o.kid(), sy = o.synchro.active(), li = l => '<ul class="sorties">' + l.filter(Boolean).map(x => `<li>${x}</li>`).join('') + '</ul>';
      return page(`<h1>Confidentialité</h1><p>${sy ? 'Vos discussions et vos souvenirs sont copiés entre vos appareils. La copie en ligne est chiffrée : sans votre code, personne ne peut la lire. Vos documents et vos photos restent sur cet appareil.' : 'Vos discussions, vos documents et vos souvenirs restent sur cet appareil.'}</p><h2>Ce qui sort de l’appareil</h2>${li([
        'L’installation d’une IA la télécharge chez Hugging Face ; l’écoute d’un enregistrement télécharge son complément chez Hugging Face et jsDelivr. Ils voient votre adresse Internet, pas vos messages.',
        k ? '' : 'Une recherche sur Internet envoie les mots cherchés à Exa ou à Parallel.',
        S.srv ? 'Vos messages partent à votre serveur d’IA quand vous choisissez une de ses IA.' : '',
        p.mis ? 'Vos messages partent chez Mistral quand vous choisissez Mistral 5.' : '',
        cpt.etatCompte()?.actif ? 'Vos messages partent chez l’hébergeur des grandes IA quand vous en choisissez une. Il ne les garde pas.' : '',
        k ? '' : 'Une application reliée reçoit les demandes que vous validez.',
        o.Reco && !S.dic ? 'La dictée rapide envoie votre voix à l’éditeur de votre navigateur. Choisissez la dictée privée dans Voix et dictée pour l’éviter.' : '',
        cpt.connecte() ? 'Votre adresse mail est gardée par Supabase, qui gère les comptes. ' + (sy ? 'La copie de vos discussions et de vos souvenirs y est gardée chiffrée.' : 'Aucune discussion n’y est envoyée.') : '',
      ])}<h2>Effacer mes discussions après</h2>${seg('rggarde', [['0', 'Jamais'], ['30', '30 jours'], ['90', '90 jours']], String(p.garde || 0), 'Effacer mes discussions')}${ligne('export', 'Télécharger mes données')}${ligne('import', 'Restaurer mes données', 'Depuis un fichier téléchargé ici ou sur un autre appareil')}${ligne('rgeff', 'Effacer toutes mes discussions')}${p.r === 'parent' ? ligne('reset', 'Effacer toutes les données de l’appareil') : ''}`);
    },
    bien() {
      const S = o.S(), k = S.people.filter(p => p.r === 'enfant');
      return page(`<h1>Bien-être</h1><h2>Proposer une pause après</h2>${seg('rgpause', [['0', 'Jamais'], ['30', '30 min'], ['60', '1 h']], String(S.pause || 0), 'Proposer une pause')}${tog('rgs:soir', S.soir, 'Rappel du soir', 'À partir de 22 h')}${k.map(p => `<h2>Temps par jour de ${esc(p.n)}</h2>${seg('rgmax:' + p.id, [['0', 'Sans limite'], ['30', '30 min'], ['60', '1 h'], ['120', '2 h']], String(p.max || 0), 'Temps par jour')}`).join('')}`);
    },
    code() {
      const S = o.S(), l = S.chats.filter(c => c.who === S.cur && c.a === 'code' && c.ms.length).reverse();
      return page(`<h1>Code</h1>${zone('ncode', 'Vos souhaits pour chaque projet', 'Par exemple : couleurs douces, gros boutons')}${l.length ? '<h2>Projets</h2>' + l.map(c => ligne('open:' + c.id, c.t, c.vs?.length ? c.vs.length + (c.vs.length > 1 ? ' versions' : ' version') : '')).join('') : ''}`, btn('new:code', 'Nouveau projet'));
    },
    appli() {
      const pose = matchMedia('(display-mode: standalone)').matches || navigator.standalone, ios = /iPhone|iPad/.test(navigator.userAgent);
      return page(`<h1>Application</h1>${NATIF || pose ? '' : o.invite() ? ligne('ajouter', 'Installer sur cet appareil') : ios ? ligne('poser', 'Ajouter à l’écran d’accueil') : ''}${info('Version', VERSION)}${info('Sans Internet', NATIF || navigator.serviceWorker?.controller ? 'Prête' : 'Pas encore')}${APPLE ? '' : ligne('maj', 'Chercher une mise à jour')}`);
    },
    voix() {
      const S = o.S(), v = voix(), n = v.find(x => x.voiceURI === S.vx);
      return page(`<h1>Voix et dictée</h1><h2>Lecture</h2>${tog('rgs:lire', S.lire, 'Lire les réponses à voix haute')}${v.length ? ligne('voix', 'Voix', n?.name || 'Automatique') : ''}<h2>Vitesse</h2>${seg('rgvit', [['0.8', 'Lente'], ['', 'Normale'], ['1.2', 'Rapide']], S.vit || '', 'Vitesse')}${btn('essai', 'Écouter un exemple', 'alt')}${o.Reco && o.enregistre ? `<h2>Dictée</h2>${seg('rgdic', [['', 'Rapide'], ['ici', 'Privée']], S.dic || '', 'Dictée')}<p class="sous">${S.dic ? 'Votre voix reste sur cet appareil. Un complément s’installe une fois.' : 'Votre navigateur transcrit la voix et peut l’envoyer à son éditeur.'}</p>` : ''}`);
    },
    widgets() {
      const w = o.widgets();
      return page(`<h1>Widgets</h1><p>Choisissez les raccourcis de l’accueil.</p>${o.outils().map(a => tog('rgw:' + a, w.includes(a), A[a][0], A[a][3])).join('')}`);
    },
  };

  const V = {
    par() {
      const S = o.S(), p = moi(), k = o.kid(), t = (a, i, n, v) => rang('rg:' + a, i, n, v);
      return page(`<h1>Paramètres</h1>${grp(`<button class="rang moi" data-a="${S.people.length > 1 ? 'go:who' : 'pers:' + p.id}"><b class="pic" aria-hidden="true">${esc(p.n[0].toUpperCase())}</b><span>${esc(p.n)}<small>${roles[p.r]}</small></span><i>${ic('next')}</i></button>`)}<button class="eau" data-a="rg:eau">${eau()}</button>${grp(t('compte', 'moi', 'Compte'), k || !cpt.vend() ? '' : t('facture', 'carte', 'Facturation', cpt.etatCompte()?.actif ? 'Abonnement' : 'Gratuit'), t('usage', 'jauge', 'Utilisation'))}${grp(t('apparence', 'palette', 'Apparence'), t('bob', 'sonnette', 'Votre Bob'), t('capacites', 'valise', 'Capacités'), t('notifs', 'cloche', 'Notifications'), t('prive', 'cadenas', 'Confidentialité'), t('bien', 'coeur', 'Bien-être'))}${k ? '' : grp(rang('go:cx', 'prise', 'Applications'), t('code', 'code', 'Code'))}${grp(t('appli', 'tel', 'Application'), t('voix', 'onde', 'Voix et dictée'), t('widgets', 'tuiles', 'Widgets'))}${cpt.connecte() && !k ? grp(rang('deco', 'sortie', 'Se déconnecter', '', 'rouge')) : ''}`, '', rond('infos', 'info', 'À propos', 'fin'));
    },
    rg: () => (P[o.S().rg] || V.par)(),
  };

  const X = {
    rg(n) { o.S().rg = n; o.aller('rg'); }, retourrg() { o.aller('par'); },
    rgs(k) { const S = o.S(); S[k] = !S[k]; draw(1); },
    rgp(k, v) { moi()[k] = v; draw(1); },
    rgweb(v) { o.S().web = v ? v === 'oui' : undefined; draw(1); },
    rgvit(v) { o.S().vit = v; draw(1); }, rgdic(v) { o.S().dic = v; draw(1); },
    async rgn(k) { const S = o.S(); if (!S[k] && !await permise()) return toast('Autorisez les notifications dans les réglages de votre navigateur.'); S[k] = !S[k]; draw(1); },
    rgpause(v) { o.S().pause = +v; depuis = Date.now(); draw(1); }, rgmax(i, v) { o.S().people.find(p => p.id == i).max = +v; draw(1); },
    rggarde(v) { const p = moi(), S = o.S(), avant = p.garde, l = S.chats; p.garde = +v; const n = l.length - menage(S, p, o.occupe()); draw(1); if (n) toast(n > 1 ? n + ' discussions effacées' : 'Une discussion effacée', () => { o.S().chats = l; p.garde = avant; draw(1); }); },
    rgeff() { dlg(`<h1 id="dt">Effacer vos discussions ?</h1><p>Elles seront perdues${o.synchro.active() ? ', aussi sur vos autres appareils' : ''}. Vos souvenirs restent.</p>${btn('rgeffok', 'Effacer')}${fermerBtn()}`); },
    rgeffok() { shut(); if (o.occupe()) return toast('Attendez la fin de la réponse.'); const S = o.S(); S.chats = S.chats.filter(c => c.who !== S.cur); S.conv = null; draw(1); toast('Discussions effacées'); },
    rgw(a) { const p = moi(), w = o.widgets(); p.wid = o.outils().filter(x => x === a ? !w.includes(a) : w.includes(x)); draw(1); },
    export() {
      const S = o.S(), p = moi(), a = document.createElement('a'), miens = S.mem.filter(m => m.who === S.cur);
      const donnees = {
        format: 2, profil: p.n, le: new Date().toISOString(), souhaits: p.note || '', souhaitsCode: p.ncode || '', souvenirs: miens.filter(m => !m.p).map(m => m.t),
        discussions: S.chats.filter(c => c.who === S.cur && c.ms.length).map(c => ({
          titre: c.t, outil: A[c.a][0], cle: c.a, ...c.ts ? { date: new Date(c.ts).toISOString() } : {},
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
        if (!attente) return toast('Ce fichier n’est pas une sauvegarde de Thanks Bob.');
        const S = o.S(), deja = new Set(S.chats.filter(c => c.who === S.cur).map(signature)), vus = new Set(S.mem.filter(m => m.who === S.cur && !m.p).map(m => m.t));
        attente.discussions = attente.discussions.filter(c => !deja.has(signature(c)));
        attente.souvenirs = attente.souvenirs.filter(t => !vus.has(t));
        const n = attente.discussions.length, m = attente.souvenirs.length;
        if (!n && !m) return toast('Tout ce que contient ce fichier est déjà là.');
        dlg(`<h1 id="dt">Restaurer dans le profil ${esc(moi().n)} ?</h1><p>${[n && (n > 1 ? n + ' discussions' : 'Une discussion'), m && (m > 1 ? m + ' souvenirs' : 'Un souvenir')].filter(Boolean).join(' et ')} à ajouter. Rien n’est effacé.</p>${btn('importok', 'Restaurer')}${fermerBtn()}`);
      };
      f.click();
    },
    importok() {
      shut();
      if (!attente) return;
      const S = o.S();
      for (const t of attente.souvenirs) S.mem.push({ id: o.nid(), who: S.cur, t });
      for (const { souvenirs, ...c } of attente.discussions) {
        const id = o.nid(); S.chats.push({ id, who: S.cur, ...c });
        for (const t of souvenirs) S.mem.push({ id: o.nid(), who: S.cur, p: id, t });
      }
      const n = attente.discussions.length; attente = null; draw(1);
      toast(n > 1 ? n + ' discussions restaurées' : n ? 'Une discussion restaurée' : 'Souvenirs restaurés');
    },
    codenv() { code(() => code(() => toast('Code changé'), true)); },
    voix() { const S = o.S(); dlg(`<h1 id="dt">Voix</h1><div class="ex">${[['', 'Automatique'], ...voix().map(v => [v.voiceURI, v.name])].map(([u, n]) => `<button data-v="${esc(u)}" data-a="voixok" aria-pressed="${(S.vx || '') === u}">${esc(n)}</button>`).join('')}</div>${fermerBtn()}`); },
    voixok() { const b = document.activeElement?.dataset; o.S().vx = b?.v || ''; shut(); draw(1); X.essai(); },
    essai() { try { speechSynthesis.cancel(); speechSynthesis.speak(phrase('Bonjour, je suis Bob. Voici ma voix.', o.S())); } catch { toast('La lecture à voix haute n’est pas disponible ici.'); } },
    poser() { dlg(`<h1 id="dt">Ajouter à l’écran d’accueil</h1><p>Touchez Partager dans Safari, puis « Sur l’écran d’accueil ».</p>${fermerBtn('Fermer')}`); },
    maj() { o.sauver().then(() => BUREAU ? thanksbobBureau.maj() : location.reload()); },
    infos() { dlg(`<h1 id="dt">Thanks Bob</h1><p>Version ${VERSION}</p><p>Les IA proposées sont open source : chacune indique son éditeur et sa licence dans l’onglet IA.</p><p>Le code de l’application est public : <a href="https://github.com/mcofirty/thanksbob" target="_blank" rel="noopener noreferrer">le lire sur GitHub</a>.</p><p class="soft">Polices Outfit et Atkinson Hyperlegible Next, sous licence libre OFL 1.1.</p>${fermerBtn('Fermer')}`); },
    async deco() { if (o.occupe()) return toast('Attendez la fin de la réponse.'); await cpt.sortir(); o.aller('home'); toast('Vous êtes déconnecté'); },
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
    if (S.pause && t - depuis >= S.pause * 6e4) { depuis = t; return dlg(`${bob('grand salut')}<h1 id="dt">Une petite pause ?</h1><p>Vous êtes là depuis ${S.pause === 60 ? 'une heure' : S.pause + ' minutes'}.</p>${fermerBtn('Continuer')}`); }
    if (S.soir && h >= 22 && S.soirvu !== jour()) { S.soirvu = jour(); dlg(`${bob('grand salut')}<h1 id="dt">Il est tard</h1><p>Tout sera encore là demain.</p>${fermerBtn('Continuer')}`); }
  }, 15000);
  X.fini = () => dlg(`${bob('grand salut')}<h1 id="dt">C’est fini pour aujourd’hui</h1><p>On se retrouve demain !</p>${fermerBtn('Fermer')}`);
  return { V, X };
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
    discussions.push({ a, t: txt(c.titre, 70) || ms[0].t.slice(0, 70), ...ts ? { ts } : {}, ms, ...vs.length ? { vs, vc: Number.isInteger(c.versionActuelle) && vs[c.versionActuelle] ? c.versionActuelle : vs.length - 1 } : {}, souvenirs: a === 'code' ? liste(c.souvenirs).map(t => txt(t, 90)).filter(Boolean) : [] });
  }
  // Ancien format : les souvenirs des projets étaient mêlés aux autres.
  return { souvenirs: [...new Set(liste(d.souvenirs).map(t => txt(t, 90)).filter(Boolean))], discussions };
}
