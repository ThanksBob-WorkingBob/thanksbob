// Paramètres de Working Bob : une fenêtre, les rubriques à gauche, les réglages à droite. Elle n'existe que dans ce mode.
// Les réglages propres au code sont dans S.at. Ceux que les deux modes partagent (compte, voix…) reprennent les pages de reglages.js.
import { PONT } from './dossier.js';
import { L, LANGUE, LANGUES } from './langue.js';

/** Réglages remis à zéro par « Rétablir ». Les projets, les scripts et les panneaux ouverts restent. */
export const REMIS = ['besoin', 'nappli', 'aplat', 'ordre', 'encours', 'taille', 'retour', 'envoi', 'etapes', 'sanscout', 'acces', 'prefixe', 'clos', 'accueil'];
/** Discussion rangée dans Archives : à la main, ou après un temps sans rien écrire. */
export const rangee = (c, a = {}, t = Date.now()) => c.ar === 1 || !!a.clos && c.ar !== 0 && !!c.ts && t - c.ts > a.clos * 864e5;
/** Ordre des projets et des discussions dans le menu : [clé, discussions]. Les plus récentes d'abord. */
export function rangs(chats, a = {}, occupe = 0) {
  const cle = c => a.aplat ? '' : c.gh?.local || c.gh?.d || '', g = new Map(), haut = [];
  for (const c of [...chats].reverse()) {
    if (a.encours && (c.id === occupe || c.nv || Object.keys(c.gh?.ch || {}).length)) { haut.push(c); continue; }
    const k = cle(c); g.has(k) || g.set(k, []); g.get(k).push(c);
  }
  const l = [...g], n = x => x[1][0].gh?.d.split('/').at(-1) || '\uffff';
  if (a.ordre === 'nom') l.sort((x, y) => n(x).localeCompare(n(y)));
  return { haut, l };
}

export function fenetre(o, P, h) {
  const { btn, ligne, tog, seg, ic, esc, cpt } = o, { info, zone, rang, grp, logos, bascule, version, place, pros } = h;
  const at = () => o.S().at || {}, moi = () => o.moi();
  const RUB = () => [
    ['', [['general', 'droite', L`Général`], ['apparence', 'palette', L`Apparence`], ['discussion', 'chat', L`Discussion`], ['clavier', 'menu', L`Raccourcis clavier`], ['voix', 'mic', L`Voix et dictée`]]],
    [L`IA`, [['code', 'ai', L`Fournisseurs`], ['capacites', 'prise', L`Outils`], ['convs', 'relire', L`Conversations`], ['navigateur', 'globe', L`Navigateur`]]],
    [L`Code`, [['projets', 'projet', L`Projets`], ['versions', 'swap', L`Modifications et GitHub`], ['usage', 'jauge', L`Utilisation`]]],
    [L`Compte`, [['compte', 'moi', L`Compte`], ...cpt.vend() ? [['facture', 'carte', L`Facturation`]] : [], ['prive', 'cadenas', L`Confidentialité`], ['bien', 'coeur', L`Bien-être`]]],
    ['', [['appli', 'down', L`Maintenance`], ['propos', 'info', L`À propos`], ['archives', 'valise', L`Archives`]]],
  ];
  const carte = (t, ...l) => `${t ? `<h2>${t}</h2>` : ''}<div class="rwc">${l.join('')}</div>`;
  const choix = (t, s, z) => `<div class="rwl"><span><b>${t}</b>${s ? `<span class="soft">${s}</span>` : ''}</span>${z}</div>`;
  const champ = (k, t, s, ex) => `<label class="rwl"><span><b>${t}</b><span class="soft">${s}</span></span><input type="text" data-at="${k}" value="${esc(at()[k] || '')}" placeholder="${ex}" maxlength="200" autocomplete="off" spellcheck="false"></label>`;
  const titre = t => `<h1>${t}</h1>`, mac = /Mac/.test(navigator.platform) ? '⌘ ' : 'Ctrl + ';

  const W = {
    general() {
      const S = o.S(), a = at();
      return titre(L`Général`) + bascule(true) + carte(L`Notifications`,
        tog('rgn:nrep', S.nrep, L`Notifications`, L`Un message de l’ordinateur quand Bob a fini, échoue ou attend votre accord, si vous êtes dans une autre fenêtre.`),
        tog('rgatb:besoin', a.besoin, L`Seulement quand Bob a besoin de vous`, L`Accords et échecs. Les réponses terminées restent silencieuses.`),
        tog('rgatb:nappli', a.nappli, L`Message dans l’application`, L`Quand une autre discussion se termine pendant que vous travaillez.`),
        tog('rgn:nins', S.nins, L`IA installée`)) + carte(L`Menu de gauche`,
        tog('rgatb:aplat', !a.aplat, L`Regrouper par projet`, L`Les discussions d’un même dossier restent ensemble.`),
        choix(L`Ordre des projets`, '', seg('rgat:ordre', [['', L`Dernier message`], ['nom', L`Nom`]], a.ordre || '', L`Ordre des projets`)),
        tog('rgatb:encours', a.encours, L`Section En cours`, L`Les discussions où Bob travaille, ou qui vous attendent, passent en haut.`));
    },
    apparence() {
      const S = o.S(), a = at();
      return titre(L`Apparence`) + carte('', ligne('langue', L`Langue`, LANGUES[LANGUE]), tog('big', S.big, L`Texte plus grand`), tog('rgs:calme', !S.calme, L`Animations`, L`La mascotte et les transitions`)) + carte(L`Éditeur et terminal`,
        choix(L`Taille du code`, '', seg('rgat:taille', [['12', L`Petite`], ['', L`Normale`], ['15', L`Grande`]], String(a.taille || ''), L`Taille du code`)),
        tog('rgatb:retour', a.retour, L`Revenir à la ligne`, L`Dans l’éditeur, pour les lignes longues`)) + logos();
    },
    discussion() {
      const a = at(), p = moi(), s = (k, t, l) => choix(t, '', seg('rgp:' + k, l, p[k] || '', t));
      return titre(L`Discussion`) + carte('', choix(L`Envoyer avec`, L`Maj + Entrée va toujours à la ligne.`, seg('rgat:envoi', [['', L`Entrée`], ['ctrl', mac + L`Entrée`]], a.envoi || '', L`Envoyer avec`)),
        tog('rgatb:etapes', a.etapes, L`Garder les étapes ouvertes`, L`Les fichiers lus, les recherches et les commandes de Bob.`),
        tog('rgatb:sanscout', !a.sanscout, L`Tokens et coût`, L`Sous chaque réponse`)) + carte(L`Réponses de Bob`,
        s('lg', L`Longueur des réponses`, [['court', L`Courtes`], ['', L`Normales`], ['long', L`Détaillées`]]), s('ton', L`Ton`, [['', L`Chaleureux`], ['doux', L`Doux`], ['direct', L`Direct`]]),
        LANGUE === 'en' ? '' : s('tu', L`Tutoiement`, [['', L`Bob me vouvoie`], ['tu', L`Bob me tutoie`]])) + zone('ncode', L`Vos souhaits pour chaque projet`, L`Par exemple : couleurs douces, gros boutons`);
    },
    clavier: () => titre(L`Raccourcis clavier`) + carte('', ...[['P', L`Chercher un fichier`], ['J', L`Terminal`], ['B', L`Fichiers`], ['L', L`Écrire à Bob`], ['S', L`Enregistrer`], ['F', L`Chercher dans le fichier`], ['1 … 9', L`Choisir une IA, quand la liste est ouverte`], [',', L`Paramètres`]].map(([k, t]) => `<div class="rwl"><span><b>${t}</b></span><kbd>${mac + k}</kbd></div>`)),
    code: () => titre(L`Fournisseurs`) + `<p class="sous">${L`Les IA que vous branchez avec votre propre compte. Votre clé reste sur cet ordinateur.`}</p>` + carte('', ...pros()) + carte(L`Autres IA`, ligne('go:mod', L`IA installées et en ligne`), ligne('srv', L`Votre serveur d’IA`, o.S().srv?.url || '')),
    convs() {
      const a = at(), p = moi();
      return titre(L`Conversations`) + carte('', ligne('ia', L`IA qui répond`, o.nomIA() || L`Aucune IA disponible`), ligne('budget', L`Limite du mois`, p.bud ? h.argent(p.bud) : L`Aucune`)) + carte(L`Rangement`,
        choix(L`Archiver toute seule`, L`Une discussion sans message depuis ce temps. Rien n’est effacé.`, seg('rgat:clos', [['', L`Jamais`], ['7', L`7 jours`], ['30', L`30 jours`]], String(a.clos || ''), L`Archiver toute seule`)),
        choix(L`Effacer mes discussions après`, '', seg('rggarde', [['0', L`Jamais`], ['30', L`30 jours`], ['90', L`90 jours`]], String(p.garde || 0), L`Effacer mes discussions`)));
    },
    navigateur: () => titre(L`Navigateur`) + carte('', champ('accueil', L`Page d’accueil`, L`Ouverte avec le navigateur du panneau de droite.`, 'localhost:3000'), ligne('atnavvide', L`Effacer les données du navigateur`, L`Connexions, cookies et pages gardées. Vos projets ne changent pas.`)),
    projets() {
      const l = o.atelier().liste();
      return titre(L`Projets`) + carte('', ligne('atdossier', L`Ouvrir un dossier`), ligne('projetsgh', L`Ouvrir un projet GitHub`)) + (l.length ? carte(L`Récents`, ...l.map(d => `<div class="rwl"><span><b>${esc(d.nom)}</b><span class="soft">${esc(d.ou)}</span></span><button class="mini" data-a="atprojet:${d.id}:${encodeURIComponent(d.nom)}">${L`Ouvrir`}</button><button class="mini" data-a="atoublie:${d.id}" aria-label="${L`Retirer ${esc(d.nom)}`}">${L`Retirer`}</button></div>`)) + `<p class="soft">${L`Retirer un projet de cette liste n’efface aucun fichier.`}</p>` : '');
    },
    versions() {
      const a = at();
      return titre(L`Modifications et GitHub`) + carte('', choix(L`Accès de Bob`, L`Une nouvelle commande demande toujours votre accord.`, seg('rgat:acces', [['', L`Demander`], ['direct', L`Écrire directement`]], a.acces || '', L`Accès de Bob`)),
        champ('prefixe', L`Début du nom des branches`, L`Proposé quand vous créez une branche.`, 'bob/')) + carte('GitHub', ligne(o.relieGh() ? 'app:github' : 'github', o.relieGh() ? L`Compte GitHub` : L`Se connecter à GitHub`, o.relieGh() ? L`Connecté` : L`Avec la connexion de cet ordinateur, ou dans votre navigateur`), ligne('projetsgh', L`Ouvrir un projet GitHub`));
    },
    appli: () => titre(L`Maintenance`) + carte('', ligne('maj', L`Chercher une mise à jour`, version()), ligne('export', L`Télécharger mes données`), ligne('import', L`Restaurer mes données`, L`Depuis un fichier téléchargé ici ou sur un autre appareil`), ligne('rgeff', L`Effacer toutes mes discussions`)) + `<button class="vers" data-a="mesures" title="${L`Copier ces informations`}" id="place">${place()}</button>`,
    propos: () => titre(L`À propos`) + `<div class="rwa"><img src="img/working-bob-192.png" alt="" width="72" height="72"><b>Working Bob</b><span class="soft">${version()}</span></div>` + carte('', ligne('rg:legal', L`Informations légales`), ligne('visite:0', L`Revoir la visite guidée`), h.support ? ligne('support', L`Contacter le support`) : ''),
    archives() {
      const S = o.S(), l = S.chats.filter(c => c.who === S.cur && c.a === 'code' && c.ms.length && rangee(c, at())).reverse();
      return titre(L`Archives`) + (l.length ? carte('', ...l.map(c => `<div class="rwl"><span><b>${esc(c.t)}</b><span class="soft">${c.gh ? esc(c.gh.d.split('/').at(-1)) : L`Sans projet`}</span></span><button class="mini" data-a="open:${c.id}">${L`Ouvrir`}</button><button class="mini" data-a="desarchive:${c.id}" aria-label="${L`Remettre ${esc(c.t)} dans le menu`}">${L`Remettre`}</button></div>`)) : `<p>${L`Aucune discussion archivée. Le bouton Archiver est en haut de chaque discussion.`}</p>`);
    },
  };
  const la = () => { const S = o.S(); return S.v === 'par' ? 'general' : S.rg; };
  /** La fenêtre autour d'une page : son titre passe en haut, ses boutons restent en bas. */
  const cadre = (b, f = '') => {
    const x = la(), r = RUB(); let t = '';
    b = b.replace(/^<h1[^>]*>(.*?)<\/h1>/, (_, y) => { t = y; return ''; });
    // Utilisation prend toute la fenêtre : ses filtres remplacent les rubriques.
    if (x === 'usage') return `<main tabindex="-1" class="rw"><button class="rwv" data-a="rgferme" tabindex="-1" aria-hidden="true"></button><div class="rwf ue" role="dialog" aria-label="${t}"><header class="rwt"><h1><button data-a="rg:general">${L`Paramètres`}</button><span class="soft">/</span>${t}<span class="soft">/</span></h1>${h.uc.outils()}<button class="sq0" data-a="consomaj" aria-label="${L`Actualiser`}" title="${L`Actualiser`}">${ic('relire')}</button><button class="sq0" data-a="rgferme" aria-label="${L`Fermer`}" title="${L`Fermer`}">${ic('x')}</button></header><div class="sc">${b}</div></div></main>`;
    return `<main tabindex="-1" class="rw"><button class="rwv" data-a="rgferme" tabindex="-1" aria-hidden="true"></button><div class="rwf" role="dialog" aria-label="${L`Paramètres`}"><nav class="rwn" aria-label="${L`Rubriques`}"><label class="rwq">${ic('loupe')}<input id="rwq" type="search" placeholder="${L`Rechercher`}" aria-label="${L`Rechercher un réglage`}"></label><div>${r.map(([n, l]) => `<section>${n ? `<h2>${n}</h2>` : ''}${l.map(([k, i, n]) => `<button data-a="rg:${k}" ${k === x ? 'aria-current="page"' : ''}>${ic(i)}<span>${n}</span></button>`).join('')}</section>`).join('')}</div></nav><header class="rwt"><h1><span class="soft">${L`Paramètres`} /</span> ${t}</h1>${['general', 'discussion', 'apparence'].includes(x) ? `<button class="mini" data-a="rgremet">${L`Rétablir les réglages`}</button>` : ''}<button class="sq0" data-a="rgferme" aria-label="${L`Fermer`}" title="${L`Fermer`}">${ic('x')}</button></header><div class="sc">${b}</div>${f ? `<div class="ft">${f}</div>` : ''}</div></main>`;
  };
  // La recherche lit aussi le contenu de chaque rubrique : « branche » trouve Modifications et GitHub.
  const plat = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  document.addEventListener('input', e => {
    if (e.target.id !== 'rwq') return;
    const q = plat(e.target.value.trim());
    for (const b of document.querySelectorAll('.rwn button')) {
      const k = b.dataset.a.slice(3); let t = b.textContent;
      if (q) try { const z = document.createElement('template'); z.innerHTML = W[k] ? W[k]() : P[k]?.() || ''; z.content.querySelector('.rwn')?.remove(); t += ' ' + z.content.textContent; } catch (x) { console.error(x); }
      b.hidden = !!q && !plat(t).includes(q);
    }
    for (const s of document.querySelectorAll('.rwn section')) s.hidden = ![...s.querySelectorAll('button')].some(b => !b.hidden);
  });
  document.addEventListener('change', e => { const k = e.target.dataset?.at; if (k) { const a = o.S().at ||= { d: true }, v = e.target.value.trim(); if (v) a[k] = v; else delete a[k]; o.garder(); } });
  document.addEventListener('keydown', e => {
    if (!PONT || !o.wb() || document.querySelector('dialog[open]')) return;
    const f = document.querySelector('.rw');
    if (e.key === ',' && (e.ctrlKey || e.metaKey) && !f) { e.preventDefault(); o.X().go('par'); }
    else if (f && e.key === 'Escape') { e.preventDefault(); o.X().rgferme(); }
    else if (f && e.key === '/' && !e.target.closest('input,textarea')) { e.preventDefault(); document.querySelector('#rwq')?.focus(); }
    else if (e.target.id === 'rwq' && e.key === 'Enter') document.querySelector('.rwn section:not([hidden]) button:not([hidden])')?.click();
  });
  return { W, cadre };
}
