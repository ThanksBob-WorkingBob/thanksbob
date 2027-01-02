// Paramètres de Working Bob : une fenêtre, les rubriques à gauche, les réglages à droite. Elle n'existe que dans ce mode.
// Les réglages propres au code sont dans S.at. Ceux que les deux modes partagent (compte, voix…) reprennent les pages de reglages.js.
import { apercu, carte as dessinee, cartes } from './cartes.js';
import { PONT, pont } from './dossier.js';
import { BETA } from './config.js';
import { profilsNav } from './texte.js';
import { HM, L, LANGUE, LANGUES, REGION, elider } from './langue.js';
import * as accesB from './acces.js';
import { reportee } from './taches.js';
import { GROUPES, de, donner, ecrit, possible, prise, touches } from './raccourcis.js';
import { guides, moments, QUAND } from './regles-wb.js';
import { docsDe } from './indexe.js';
import { THEMES, palette, teinte } from './themes.js';
import { bord, changees } from './tailles.js';

/** Réglages remis à zéro par « Rétablir ». Les projets, les scripts et les panneaux ouverts restent. */
export const REMIS = ['besoin', 'nappli', 'aplat', 'ordre', 'encours', 'taille', 'retour', 'envoi', 'etapes', 'sanscout', 'acces', 'prefixe', 'clos', 'accueil',
  'sansnav', 'cepingle', 'carch', 'csup', 'cterm', 'reste', 'heure', 'jeu', 'theme', 'couleur', 'contraste', 'largeur', 'pd', 'police', 'corps', 'mono', 'img', 'relance', 'fin', 'annonce', 'titrefil', 'difcote', 'difesp', 'difouvert', 'difcoul', 'difpan', 'liens', 'touches',
  'moteur', 'navprive', 'depart', 'closgarde', 'matin', 'tirer', 'eveil', 'diffusion', 'zone', 'sanscap', 'capmuet', 'capsansflash', 'secours', 'reprise', 'fils', 'sansregles', 'sansvif', 'navsites', 'sitesia', 'compact', 'suite', 'revue', 'profils', 'profil', 'fusion', 'vidvoix', 'apppage', 'canal',
  'quitter', 'panfil', 'apercuh', 'sanscarte', 'lignefil', 'lignefilplus', 'effortvue', 'sansmaths', 'riche', 'verre', 'ctrlinverse', 'oufichier', 'prici', 'quand', 'audio', 'capson', 'captexte', 'capglobal', 'cliargsclaude', 'cliargscodex', 'sansusageclaude', 'sansusagecodex', 'climajauto', 'climajint', 'texteia', 'titres', 'reports', 'closfusion', 'iadef', 'effdef', 'lieudef', 'clonehote',
  'navia', 'navflotte', 'vidfps', 'vidtouches', 'appia', 'convcommit', 'sanscredit', 'guides', 'copou', 'copdistant', 'copvite', 'copfils', 'copfusion', 'copjours', 'sanslocal', 'reprendre', 'fond', 'menage', 'groupefond', 'compactfond', 'etapesvieux', 'voix', 'sansordres', 'sansappel', 'sansraconte', 'sansyaps', 'tab', 'tabia', 'sanspoints', 'sansindex', 'docs', 'sansskauto', 'ide', 'sanscl', 'main', 'ordrefil', 'vue', 'lignes', 'fet', 'fou', 'fde'];
/** Composants open source livrés avec l'application : nom, version, licence, fichier du texte. Les versions sont celles de docs/moteur/VERSIONS.md. */
export const COMPOSANTS = [
  ['wllama (llama.cpp)', '4.1.0', 'MIT', 'moteur/LICENCE-wllama.txt'], ['PDF.js', '6.5.438', 'Apache 2.0', 'moteur/LICENCE-pdfjs.txt'], ['Tesseract.js', '7.0.0', 'Apache 2.0', 'moteur/LICENCE-tesseract.txt'],
  ['fflate', '0.8.4', 'MIT', 'moteur/LICENCE-fflate.txt'], ['libheif', '1.23.7', 'LGPL 3.0', 'moteur/LICENCE-libheif.txt'], ['Atkinson Hyperlegible Next', '', 'SIL Open Font License 1.1', 'polices/OFL-atkinson.txt'], ['ONNX Runtime Web', '1.31.0', 'MIT', 'moteur/ecoute/LICENCE-onnxruntime.txt'], ['Parakeet TDT 0.6B v3 (NVIDIA)', '', 'CC BY 4.0', ''], ['Pocket TTS (Kyutai)', '', 'CC BY 4.0', ''], ['Phonon 31M (Gradium)', '', 'Apache 2.0', ''], ['Electron', '', 'MIT', '']];
/** Tâches planifiées proposées en exemple. */
export const EXEMPLES = () => [
  { n: L`Résumé du matin`, m: L`Résumez ce qui a changé dans ce dépôt depuis hier et proposez la suite.`, q: 'semaine', h: '09:00' },
  { n: L`Vérifier les dépendances`, m: L`Vérifiez si des dépendances de ce dépôt ont une version plus récente, et dites-moi lesquelles mettre à jour.`, q: 'jour', h: '18:00' },
  { n: L`Lancer les essais`, m: L`Lancez les essais du dépôt et dites-moi ceux qui échouent.`, q: 'heures', x: 6 }];
/** Le nom d'un jour, 0 pour dimanche. */
export const jourDe = j => new Date(2024, 0, 7 + (+j || 0)).toLocaleDateString(REGION, { weekday: 'long' });
/** Le rythme d'une tâche, en clair. */
export const rythme = t => t.q === 'main' ? L`Quand vous le lancez` : t.q === 'hebdo' ? L`Chaque ${jourDe(t.j)} à ${t.h}` : t.q === 'heures' ? L`Toutes les ${+t.x || 6} heures` : t.q === 'semaine' ? L`En semaine à ${t.h}` : L`Tous les jours à ${t.h}`;
export const quand = t => new Date(t).toLocaleString(REGION, { weekday: 'short', day: 'numeric', month: 'short', ...HM() });
/** Discussion rangée dans Archives : à la main, ou après un temps sans rien écrire. */
export const rangee = (c, a = {}, t = Date.now()) => c.ar === 1 || !!a.clos && c.ar !== 0 && !(a.closgarde && (c.ep || Object.keys(c.gh?.ch || {}).length)) && !!c.ts && t - c.ts > a.clos * 864e5;
/** Ordre des projets et des discussions dans le menu : [clé, discussions]. Les plus récentes d'abord. */
export function rangs(chats, a = {}, occupe = () => false) {
  const cle = c => a.aplat ? '' : c.gh?.src || c.gh?.local || c.gh?.d || '', g = new Map(), haut = [];
  for (const c of [...chats].reverse()) {
    if (a.encours && (occupe(c.id) || c.nv || Object.keys(c.gh?.ch || {}).length)) { haut.push(c); continue; }
    const k = cle(c); g.has(k) || g.set(k, []); g.get(k).push(c);
  }
  const l = [...g], n = x => x[1][0].gh?.d.split('/').at(-1) || '\uffff';
  if (a.ordre === 'nom') l.sort((x, y) => n(x).localeCompare(n(y)));
  return { haut, l };
}

export function fenetre(o, P, h) {
  const { btn, ligne, tog, ic, esc, cpt } = o, seg = cartes, { info, zone, rang, grp, version, place, pros } = h;
  const at = () => o.S().at || {}, moi = () => o.moi();
  const RUB = () => [
    ['', [['general', 'droite', L`Général`], ['apparence', 'palette', L`Apparence`], ['clavier', 'menu', L`Raccourcis clavier`]]],
    [L`IA`, [['code', 'ai', L`Fournisseurs`], ['auto', 'auto', L`Mode Auto`], ['usage', 'jauge', L`Utilisation`], ['capacites', 'cube', L`Outils`], ['skills', 'book', 'Skills'], ['mcp', 'prise', L`Serveurs MCP`], ['navigateur', 'globe', L`Navigateur`]]],
    [L`Discussions`, [['discussion', 'chat', L`Discussion`], ['convs', 'relire', L`Habitudes`], ['voix', 'mic', L`Voix et dictée`], ['captures', 'cam', L`Captures d’écran`], ['archives', 'valise', L`Archives`]]],
    [L`Code`, [['projets', 'projet', L`Dépôts`], ...PONT ? [['editeur', 'pen', L`Éditeur`]] : [], ['versions', 'swap', L`Modifications et GitHub`], ['copies', 'copy', L`Worktrees`]]],
    [L`Travail automatique`, [['taches', 'horloge', L`Agents`], ...PONT ? [['nuit', 'srv', L`Travail de nuit`], ['flux', 'next', L`Suites d’étapes`]] : []]],
    [L`Autres appareils`, [['appareils', 'appareils', L`Appareils et simulateurs`], ['distants', 'term', L`Environnements distants`], ['partage', 'lien', L`Partage et tunnels`]]],
    [L`Compte`, [['compte', 'moi', L`Compte`], ...cpt.vend() ? [['facture', 'carte', L`Facturation`]] : [], ['prive', 'cadenas', L`Confidentialité`], ['bien', 'coeur', L`Bien-être`]]],
    [L`Aide et maintenance`, [['appli', 'down', L`Maintenance`], ['labo', 'toque', L`En cuisine`], ['propos', 'info', L`À propos`]]],
  ];
  const carte = (t, ...l) => `${t ? `<h2>${t}</h2>` : ''}<div class="rwc">${l.join('')}</div>`;
  const choix = (t, s, z) => `<div class="rwl"><span><b>${t}</b>${s ? `<span class="soft">${s}</span>` : ''}</span>${z}</div>`;
  const champ = (k, t, s, ex) => `<label class="rwl"><span><b>${t}</b>${s ? `<span class="soft">${s}</span>` : ''}</span><input type="text" data-at="${k}" value="${esc(at()[k] || '')}" placeholder="${ex}" maxlength="200" autocomplete="off" spellcheck="false"></label>`;
  const liste = (k, l, v, n) => `<select data-at="${k}" aria-label="${n}">${l.map(([x, t]) => `<option value="${x}" ${x === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  const titre = t => `<h1>${t}</h1>`, mac = /Mac/.test(navigator.platform) ? '⌘ ' : 'Ctrl + ';
  /** Une réglette : la valeur du début (d) ne s'écrit pas dans les réglages. */
  const glisse = (k, t, s, min, max, pas, d, u) => `<label class="rwl"><span><b>${t}</b>${s ? `<span class="soft">${s}</span>` : ''}</span><input type="range" data-at="${k}" data-d="${d}" min="${min}" max="${max}" step="${pas}" value="${+at()[k] || d}"><output>${+at()[k] || d}${u}</output></label>`;
  const nomPolice = t => esc(String(t).replace(/["\\;{}<>]/g, ''));

  const plus = () => o.atelier().outils.plus, kit = () => ({ titre, carte, choix, champ, ligne });
  const zoneAt = (k, t, s, ex, n = 4) => `<label class="rwl haut"><span><b>${t}</b><span class="soft">${s}</span></span><textarea data-at="${k}" rows="${n}" maxlength="4000" placeholder="${ex}">${esc(at()[k] || '')}</textarea></label>`;
  /** Plusieurs éléments à montrer ou non : ceux qui sont cachés sont écrits dans S.at[k]. */
  const cases = (k, l) => l.map(([x, t, s]) => tog(`rgcase:${k}:${x}`, !(at()[k] || '').split(',').includes(x), t, s));
  const listeIa = (k, vide, l = o.prets().filter(x => k === 'iadef' || !x.cli)) => `<select data-at="${k}" aria-label="${vide}"><option value="">${vide}</option>${l.map(x => `<option value="${esc(x.id)}" ${at()[k] === x.id ? 'selected' : ''}>${esc(x.n)}</option>`).join('')}</select>`;

  const W = {
    code() {
      const a = at(), S = o.S();
      // Le compte d'abord, la clé ensuite. Les réglages de l'outil sont plus bas : presque personne n'en a besoin.
      // `et` : ce que l'outil relié répond maintenant (atelier.js, verifieClis). « Connecté » n'est écrit que si c'est vrai.
      const la = k => a['cli' + k], et = k => la(k) && o.atelier().cliEtat?.(k), mienne = (k, f, nom, ed, n) => carte(nom,
        choix(et(k)?.absent ? L`Introuvable` : et(k) ? L`Déconnecté` : la(k) ? L`Connecté` : L`Avec mon compte ${nom}`, et(k)?.absent ? L`${n} n’est plus sur cet ordinateur, ou sa commande de lancement est fausse. « Reconnecter » le retrouve, ou propose de le réinstaller.` : et(k) ? L`${n} n’est plus connecté à votre abonnement.` : la(k) ? L`Avec votre abonnement.` + (la(k) === '1' ? '' : ' ' + L`Version ${esc(la(k))}.`) : elider(L`Votre abonnement déjà payé, sans rien de plus. La page de ${ed} s’ouvre ; ${n}, son outil gratuit, s’installe s’il manque.`, ed),
          (la(k) ? `<button class="mini" data-a="cliconnecte:${k}">${L`Reconnecter`}</button>` : '') + `<button class="mini${la(k) ? '' : ' fort'}" data-a="cliactive:${k}">${la(k) ? L`Déconnecter` : L`Se connecter`}</button>`),
        ligne('procle:' + f, L`Avec une clé API`, o.relieIa(f) ? L`Reliée` : L`Payée à part, selon l’usage`));
      const outil = (k, n, cmd, dir, ex) => carte(L`Réglages de ${n}`,
        champ('clicmd' + k, L`Commande de lancement`, L`Laissez vide pour « ${cmd} ». Écrivez un chemin entier si l’outil est installé ailleurs.`, cmd),
        champ('clidir' + k, L`Dossier de configuration`, L`Laissez vide pour celui de ${n}. Un autre dossier, c’est un autre compte.`, dir),
        champ('climod' + k, L`Modèle`, L`Laissez vide pour celui que ${n} choisit.`, ex),
        champ('cliargs' + k, L`Options de lancement`, '', k === 'claude' ? '--add-dir ../commun' : '--search'),
        ligne('clivarsv:' + k, L`Variables d’environnement`, L`Données à ${n} à chaque lancement`),
        tog('rgatb:sansusage' + k, !a['sansusage' + k], L`Compter dans Utilisation`, L`Les tokens de ${n} s’ajoutent à vos chiffres.`),
        la(k) || plus().nouvelle(k) ? choix(L`Mise à jour`, plus().nouvelle(k) ? L`${esc(plus().nouvelle(k))} est disponible.` : L`Prend la dernière version de ${n}.`, `<button class="mini" data-a="climaj:${k}">${L`Mettre à jour`}</button>`) : '');
      return titre(L`Fournisseurs`) + `<p class="sous">${PONT ? L`Claude et ChatGPT se relient avec votre compte, celui de votre abonnement, ou avec une clé API. Rien ne passe par Working Bob.` : L`Ici, les IA en ligne se relient avec une clé API. Pour utiliser votre abonnement Claude ou ChatGPT, prenez Working Bob sur ordinateur.`}</p>`
        + (PONT ? mienne('claude', 'anthropic', 'Claude', 'Anthropic', 'Claude Code') + mienne('codex', 'openai', 'ChatGPT', 'OpenAI', 'Codex') : '')
        + carte(PONT ? L`Autres IA en ligne` : L`Avec une clé API`, ...pros(PONT)) + carte(L`Autres IA`, ligne('go:mod', L`IA installées et en ligne`), ligne('srv', L`Votre serveur d’IA`, S.srv?.url || ''))
        + carte(L`Petits textes`, choix(L`IA qui écrit les titres et les messages de version`, L`Une petite demande de plus à chaque fois. Prenez la moins chère.`, listeIa('texteia', L`Celle de la discussion`)))
        + (PONT ? outil('claude', 'Claude Code', 'claude', '~/.claude', 'sonnet') + outil('codex', 'Codex', 'codex', '~/.codex', '') : '');
    },
    general() {
      const S = o.S(), a = at();
      return titre(L`Général`) + carte(L`Notifications`,
        tog('rgn:nrep', S.nrep, L`Notifications`, L`Un message de l’ordinateur quand Bob a fini, échoue ou attend votre accord, si vous êtes dans une autre fenêtre.`),
        tog('rgatb:besoin', a.besoin, L`Seulement quand Bob a besoin de vous`, L`Accords et échecs. Les réponses terminées restent silencieuses.`),
        tog('rgatb:nappli', a.nappli, L`Message dans l’application`, L`Quand une autre discussion se termine pendant que vous travaillez.`),
        tog('rgn:nins', S.nins, L`IA installée`)) + carte(L`Menu de gauche`,
        tog('rgatb:sanscl', !a.sanscl, L`Regrouper par classeur`, L`Les discussions hors des classeurs suivent le réglage d’après.`),
        tog('rgatb:aplat', !a.aplat, L`Regrouper par dépôt`, L`Les discussions d’un même dossier restent ensemble.`),
        choix(L`Ordre des dépôts`, '', seg('rgat:ordre', [['', L`Dernier message`], ['nom', L`Nom`], ['main', L`À la main`]], a.ordre || '', L`Ordre des dépôts`)),
        tog('rgatb:encours', a.encours, L`Section En cours`, L`Les discussions où Bob travaille, ou qui vous attendent, passent en haut.`),
        ...[['home', L`Nouvelle discussion`], ['agents', L`Agents`], ['prs', L`Pull requests`], ['tickets', L`Tickets`], ['cx', L`Applications`], ['usage', L`Utilisation`]].map(([k, t]) => tog('rgnav:' + k, !(a.sansnav || '').split(',').includes(k), t))) + carte(L`Confirmations`,
        tog('rgatb:csup', a.csup, L`Avant de supprimer une discussion`, L`Sans cela, un bouton Annuler reste affiché quelques secondes.`),
        tog('rgatb:carch', a.carch, L`Avant d’archiver une discussion`),
        tog('rgatb:cepingle', a.cepingle, L`Avant de désépingler une discussion`),
        tog('rgatb:cterm', a.cterm, L`Avant d’arrêter un terminal`, L`Ce qui tourne dedans s’arrête avec lui.`)) + carte(L`Affichage`,
        tog('rgatb:reste', a.reste, L`Montrer ce qui reste`, L`Les jauges du contexte et de la limite du mois se vident au lieu de se remplir.`),
        choix(L`Format de l’heure`, '', seg('rgat:heure', [['', L`Celui de l’ordinateur`], ['12', L`12 h`], ['24', L`24 h`]], a.heure || '', L`Format de l’heure`))) + (PONT ? carte(L`Fermer l’application`, choix(L`Quitter avec ${mac}Q`, L`Pour ne pas tout fermer par erreur.`, seg('rgat:quitter', [['', L`Tout de suite`], ['double', L`Deux appuis`], ['long', L`Appui long`]], a.quitter || '', L`Quitter au clavier`))) : '');
    },
    apparence() {
      const S = o.S(), a = at();
      const clair = document.documentElement.classList.contains('clair');
      return titre(L`Apparence`) + carte(L`Couleurs`,
        a.theme === 'clair' ? '' : choix(L`Jeu de couleurs`, '', seg('rgat:jeu', [['', L`Sombre`], ['clair', L`Clair`], ['sys', L`Comme l’ordinateur`]], a.jeu || '', L`Jeu de couleurs`)),
        `<div class="rwl"><span><b>${L`Thème`}</b></span><div class="cartes themes" role="group" aria-label="${L`Thème`}">${THEMES().map(([k, n, t]) => dessinee('rgat:theme', k, (a.theme || '') === k, n, `<svg viewBox="0 0 160 90" aria-hidden="true">${apercu(palette(t ?? teinte(a.couleur), k === 'clair' || a.theme !== 'clair' && clair))}</svg>`)).join('')}</div></div>`,
        a.theme === 'perso' ? `<label class="rwl"><span><b>${L`Votre couleur`}</b></span><input type="color" data-at="couleur" value="${/^#[0-9a-f]{6}$/i.test(a.couleur || '') ? a.couleur : '#4d68ff'}"></label>` : '',
        glisse('contraste', L`Contraste`, L`Plus haut, le texte ressort davantage.`, 60, 160, 10, 100, ' %'), glisse('verre', L`Opacité du verre`, '', 50, 100, 5, 100, ' %')) + carte(L`Interface`, ligne('langue', L`Langue`, LANGUES[LANGUE]), tog('rgs:calme', !S.calme, L`Animations`, L`La mascotte et les transitions`),
        choix(L`Largeur de la discussion`, '', seg('rgat:largeur', [['', L`Confortable`], ['large', L`Large`], ['pleine', L`Toute la place`]], a.largeur || '', L`Largeur de la discussion`)),
        choix(L`Largeur du panneau de droite`, L`Fichiers, modifications et navigateur.`, seg('rgat:pd', [['etroit', L`Étroit`], ['', L`Normal`], ['large', L`Large`]], a.pd || '', L`Largeur du panneau de droite`)),
        choix(L`Taille des sections`, L`Tirez le bord d’une section : menu, panneau de droite, liste des fichiers, terminal, zone d’écriture.`, changees() ? `<button class="mini" data-a="tailles">${L`Remettre`}</button>` : ''),
        choix(L`Largeurs du panneau de droite`, L`Quand vous tirez son bord.`, seg('rgat:panfil', [['', L`La même partout`], ['1', L`Une par discussion`]], a.panfil || '', L`Largeurs du panneau de droite`)),
        choix(L`Aperçu des pages`, L`La hauteur des pages que Bob crée dans la discussion.`, seg('rgat:apercuh', [['', L`Normale`], ['haut', L`Haute`], ['plein', L`Toute la hauteur`]], a.apercuh || '', L`Aperçu des pages`)),
        choix(L`Réflexion de l’IA`, L`Sous la zone d’écriture.`, seg('rgat:effortvue', [['', L`Masquée`], ['mot', L`En un mot`], ['barres', L`En barres`]], a.effortvue || '', L`Réflexion de l’IA`)),
        tog('rgatb:sansmaths', !a.sansmaths, L`Formules mathématiques`, 'LaTeX'))
        + carte(L`Lignes du menu`, tog('rgcase:lignefil:etat', !(a.lignefil || '').split(',').includes('etat'), L`Point de couleur`, L`L’IA travaille, vous attend, a répondu ou a échoué.`), ...[['heure', L`Dernier message`, L`Sinon, l’heure se lit au survol.`], ['logo', L`Logo de la branche`, L`Avec l’état de la pull request.`], ['branche', L`Branche`], ['logoia', L`Logo de l’IA`], ['ia', L`IA`]].map(([x, t, d]) => tog('rgcase:lignefilplus:' + x, (a.lignefilplus || '').split(',').includes(x), t, d)), ligne('signes', L`Que veulent dire ces logos ?`))
        + carte(L`Détails de la discussion`, ...cases('sanscarte', [['ia', L`IA et confidentialité`], ['projet', L`Dépôt`], ['scripts', L`Scripts`], ['versions', L`Versions`], ['documents', L`Documents`], ['memoire', L`Souvenirs`]])) + carte(L`Typographie`,
        champ('police', L`Police de l’interface`, L`Le nom d’une police installée sur cet ordinateur. Vide : celle de Working Bob.`, 'Atkinson Hyperlegible Next'),
        glisse('corps', L`Taille du texte`, L`Celle des menus. Les discussions suivent.`, 12, 20, 1, 14, ' px'),
        `<div class="rwl apercu"><p>${L`Bob lit votre dépôt, propose une modification et attend votre accord.`}</p></div>`,
        champ('mono', L`Police du code`, L`Pour le code, les modifications et les commandes. Le terminal garde la sienne.`, 'Consolas'),
        glisse('taille', L`Taille du code`, L`Dans l’éditeur et le terminal.`, 11, 18, 1, 13, ' px'),
        `<div class="rwl apercu dif"><pre style="font-size:${+a.taille || 13}px"><span class="m">- const total = prix * 1.2;</span><span class="p">+ const total = prix * (1 + tva);</span></pre></div>`,
        tog('rgatb:retour', a.retour, L`Revenir à la ligne`, L`Dans l’éditeur, pour les lignes longues`));
    },
    discussion() {
      const a = at(), p = moi(), s = (k, t, l) => choix(t, '', seg('rgp:' + k, l, p[k] || '', t));
      return titre(L`Discussion`) + carte('', choix(L`Envoyer avec`, L`Maj + Entrée va toujours à la ligne.`, seg('rgat:envoi', [['', L`Entrée`], ['ctrl', mac + L`Entrée`]], a.envoi || '', L`Envoyer avec`)),
        tog('rgatb:sansregles', !a.sansregles, L`Suivre les règles du dépôt`, L`Bob lit les fichiers AGENTS.md, CLAUDE.md, .cursorrules et .cursor/rules du dépôt. Ils ne donnent jamais un accord à votre place.`),
        tog('rgatb:sansindex', !a.sansindex, L`Chercher par le sens`, L`Bob trouve un passage par ce qu’il fait, et voit quels fichiers dépendent les uns des autres. L’index se fait sur cet ordinateur, sans rien envoyer.`),
        choix(L`Pendant que Bob répond`, L`Les messages en attente partent un par un, dans l’ordre. Une erreur ou « Arrêter » met la file en pause.`, seg('rgat:relance', [['non', L`Ne rien envoyer`], ['', L`Mettre en attente`], ['stop', L`Arrêter Bob et envoyer`]], a.relance === 'file' ? '' : a.relance || '', L`Pendant que Bob répond`)),
        a.relance !== 'non' && a.envoi !== 'ctrl' ? tog('rgatb:ctrlinverse', a.ctrlinverse, L`Faire l’inverse avec ${mac}Entrée`, a.relance !== 'stop' ? L`Arrête Bob et envoie, juste pour ce message.` : L`Met en attente, juste pour ce message.`) : '',
        tog('rgatb:riche', a.riche, L`Mise en forme pendant l’écriture`),
        choix(L`Images jointes`, L`Une grande image est lue plus finement, et plus lentement.`, seg('rgat:img', [['640', L`Petites`], ['', L`Normales`], ['2000', L`Grandes`]], String(a.img || ''), L`Images jointes`)),
        tog('rgatb:fin', !a.fin, L`Ouvrir les discussions à votre dernier message`, L`Sinon, tout en bas de la discussion.`)) + carte(L`Discussions entre elles`,
        choix(L`Messages d’une discussion à l’autre`, L`L’IA peut lire vos autres discussions et leur écrire, même si le dépôt n’est pas le même. Une discussion interrogée ne modifie rien sans votre accord. Celles restées sur l’appareil ne partent pas vers une IA en ligne.`, seg('rgat:fils', [['', L`Toutes seules`], ['demande', L`Avec mon accord`], ['non', L`Jamais`]], a.fils || '', L`Messages d’une discussion à l’autre`))) + carte(L`Activité de Bob`,
        choix(L`Étapes de Bob`, L`Les fichiers lus, les recherches et les commandes.`, seg('rgat:etapes', [['', L`Repliées`], ['1', L`Ouvertes`], ['rate', L`Seulement les ratées`], ['zen', L`Masquées`]], ['zen', 'rate'].includes(a.etapes) ? a.etapes : a.etapes ? '1' : '', L`Étapes de Bob`)),
        tog('rgatb:sanscout', !a.sanscout, L`Tokens et coût`, L`Sous chaque réponse`),
        PONT ? choix(L`Fichiers cités par Bob`, L`Un clic sur leur nom les ouvre.`, seg('rgat:oufichier', [['', L`Dans le panneau`], ['grand', L`En grand`], ['non', L`Pas de lien`]], a.oufichier || '', L`Fichiers cités par Bob`)) : '') + carte(L`Lecteur d’écran`,
        choix(L`Annonce à la fin d’une réponse`, '', seg('rgat:annonce', [['statut', L`« Bob a répondu »`], ['', L`Avec le texte de la réponse`]], a.annonce || '', L`Annonce à la fin d’une réponse`)),
        tog('rgatb:titrefil', a.titrefil, L`Nom de la discussion dans le titre de la fenêtre`)) + carte(L`Réponses de Bob`,
        s('lg', L`Longueur des réponses`, [['court', L`Courtes`], ['', L`Normales`], ['long', L`Détaillées`]]), s('ton', L`Ton`, [['', L`Chaleureux`], ['doux', L`Doux`], ['direct', L`Direct`]]),
        LANGUE === 'en' ? '' : s('tu', L`Tutoiement`, [['', L`Bob me vouvoie`], ['tu', L`Bob me tutoie`]])) + zone('ncode', L`Vos instructions pour le code`, L`Par exemple : couleurs douces, gros boutons`);
    },
    clavier() {
      const a = at(), n = Object.keys(a.touches || {}).length;
      return titre(L`Raccourcis clavier`) + `<p class="sous">${L`Cliquez sur un raccourci, puis appuyez sur les nouvelles touches. Échap annule, Retour arrière retire le raccourci.`}</p><div class="rkh"><label class="rwq">${ic('loupe')}<input id="rkq" type="search" placeholder="${L`Rechercher`}" aria-label="${L`Rechercher un raccourci`}"></label>${n ? `<button class="mini" data-a="raccremet">${L`Rétablir les raccourcis`}</button>` : ''}</div>` +
        GROUPES().map(([g, l]) => `<section class="rkg">` + carte(g, ...l.map(x => { const c = de(x, a), pris = prise.id === x[0]; return `<div class="rwl rk"><span><b>${x[1]}</b>${x[3] ? `<span class="soft">${L`Quand un dossier est ouvert`}</span>` : ''}</span>${x[0] in (a.touches || {}) && !pris ? `<button class="mini" data-a="raccremet:${x[0]}" aria-label="${L`Rétablir le raccourci de ${x[1]}`}">${L`Rétablir`}</button>` : ''}${c ? `<select data-quand="${x[0]}" aria-label="${L`Quand : ${x[1]}`}">${QUAND().filter(x => PONT || !['term', 'sansterm', 'nav'].includes(x[0])).map(([k, t]) => `<option value="${k}" ${(a.quand?.[x[0]] || '') === k ? 'selected' : ''}>${t}</option>`).join('')}</select>` : ''}<button class="touche${c || pris ? '' : ' sans'}" data-a="raccprend:${x[0]}" aria-pressed="${pris}" aria-label="${L`Changer le raccourci de ${x[1]}`}">${pris ? L`Appuyez sur les touches…` : c ? `<kbd>${ecrit(c)}</kbd>` : L`Non attribué`}</button></div>`; })) + `</section>`).join('') +
        `<section class="rkg">` + carte(L`Toujours là`, ...[[mac + '1 … 9', L`Ouvrir la discussion de ce rang dans le menu`], ['1 … 9', L`Choisir une IA, quand la liste est ouverte`], ...PONT ? [['N, T, F, M', L`Ouvrir un panneau, quand le menu de droite est affiché`]] : [], ['/', L`Rechercher dans les paramètres`]].map(([k, t]) => `<div class="rwl rk"><span><b>${t}</b></span><kbd>${k}</kbd></div>`)) + `</section>`;
    },
    convs() {
      const a = at(), p = moi();
      return titre(L`Habitudes`) + carte('', ligne('ia', L`IA qui répond`, o.nomIA() || L`Aucune IA disponible`), ligne('budget', L`Limite du mois`, p.bud ? h.argent(p.bud) : L`Aucune`)) + carte(L`Rangement`,
        choix(L`Archiver toute seule`, L`Une discussion sans message depuis ce temps. Rien n’est effacé.`, seg('rgat:clos', [['', L`Jamais`], ['7', L`7 jours`], ['30', L`30 jours`], ['90', L`90 jours`]], String(a.clos || ''), L`Archiver toute seule`)),
        tog('rgatb:closgarde', a.closgarde, L`Garder les discussions épinglées et celles qui vous attendent`, L`Elles ne sont jamais archivées toutes seules.`),
        tog('rgatb:closfusion', a.closfusion, L`Archiver après la fusion`, L`Quand vous fusionnez ici la pull request d’une discussion.`),
        choix(L`Effacer mes discussions après`, '', seg('rggarde', [['0', L`Jamais`], ['30', L`30 jours`], ['90', L`90 jours`]], String(p.garde || 0), L`Effacer mes discussions`))) + carte(L`Reporter`,
        choix(L`Le matin commence à`, L`Pour « Demain matin » et « Lundi matin », quand vous reportez une discussion.`, seg('rgat:matin', [['7', L`7 h`], ['8', L`8 h`], ['', L`9 h`], ['10', L`10 h`]], String(a.matin || ''), L`Le matin commence à`)),
        champ('reports', L`Moments proposés`, moments(a.reports).length || !a.reports ? L`Séparés par des virgules. Vide : 1 heure, 3 heures, demain, lundi.` : L`Bob n’a pas compris. Écrivez par exemple : 30 min, 2 h, vendredi, 18:30.`, '30 min, 2 h, vendredi')) + carte(L`Nouvelles discussions`,
        choix(L`IA de départ`, L`Vide : la dernière choisie.`, listeIa('iadef', L`La dernière choisie`)),
        choix(L`Réflexion de départ`, L`Pour les IA qui ont ce réglage.`, liste('effdef', [['', L`La dernière choisie`], ['low', L`Faible`], ['medium', L`Moyenne`], ['high', L`Élevée`], ['xhigh', L`Très élevée`], ['max', L`Maximale`]], a.effdef || '', L`Réflexion de départ`)),
        PONT ? choix(L`Où travailler`, L`Dans un worktree, le dossier ouvert ne change pas tant que vous ne fusionnez pas.`, seg('rgat:lieudef', [['', L`Dans le dossier`], ['copie', L`Dans un worktree neuf`]], a.lieudef || '', L`Où travailler`)) : '',
        tog('rgatb:titres', a.titres, L`Titre écrit par l’IA`, L`Sinon, le début de votre premier message.`)) + carte(L`Nouveaux dépôts`,
        PONT ? tog('rgatb:clonehote', a.clonehote, L`Ranger les dépôts clonés par site`, L`Par exemple Code/github.com/equipe/boutique.`) : '',
        champ('depart', L`Dossier de départ`, L`Celui qui s’ouvre quand vous choisissez un dossier. Vide : celui de l’ordinateur.`, '~/Code'))
        + carte(L`Quand une IA ne répond pas`,
          `<label class="rwl"><span><b>${L`IA de secours`}</b><span class="soft">${L`Elle reprend la même demande, une fois, si l’IA choisie est en panne, à sa limite ou sans crédit.`}</span></span><select data-at="secours" aria-label="${L`IA de secours`}"><option value="">${L`Aucune`}</option>${o.prets().filter(x => x.serveur).map(x => `<option value="${esc(x.id)}" ${a.secours === x.id ? 'selected' : ''}>${esc(x.n)}</option>`).join('')}</select></label>`,
          tog('rgatb:reprise', a.reprise, L`Réessayer après une limite`, L`Après une erreur 429, Bob renvoie la demande : après 1 minute, puis 5, puis 15.`))
        + carte(L`Longues discussions`, tog('rgatb:compact', a.compact, L`Résumer toute seule une discussion presque pleine`, L`À 80 % du contexte, Bob résume le début avant de répondre. Cela coûte une requête de plus.`))
        + carte(L`Après une réponse`, tog('rgatb:suite', a.suite, L`Proposer le message suivant`, L`Une suite probable, sous la réponse : un clic la met dans votre message. Avec les IA en ligne, pour une petite demande de plus à chaque réponse.`));
    },
    navigateur() {
      const a = at();
      return titre(L`Navigateur`) + carte('', champ('accueil', L`Page d’accueil`, L`Ouverte avec le navigateur du panneau de droite.`, 'localhost:3000'),
        choix(L`Moteur de recherche`, '', seg('rgat:moteur', [['', 'DuckDuckGo'], ['google', 'Google'], ['bing', 'Bing'], ['qwant', 'Qwant'], ['ecosia', 'Ecosia'], ['brave', 'Brave']], a.moteur || '', L`Moteur de recherche`)),
        choix(L`Ouvrir les liens des réponses dans`, L`Les adresses de votre ordinateur (localhost) s’ouvrent toujours dans Working Bob.`, seg('rgat:liens', [['', L`Le navigateur de l’ordinateur`], ['1', 'Working Bob']], a.liens ? '1' : '', L`Ouvrir les liens des réponses dans`))) + carte(L`Données`,
        champ('profils', L`Profils`, L`Des noms séparés par des virgules. Chaque profil garde ses propres connexions : un pour le travail, un pour vous.`, L`Travail, Perso`),
        profilsNav(a.profils).length ? choix(L`Profil utilisé`, L`Le navigateur se rouvre avec les connexions de ce profil.`, seg('rgat:profil', [['', L`Par défaut`], ...profilsNav(a.profils).map(n => [n, esc(n)])], profilsNav(a.profils).includes(a.profil) ? a.profil : '', L`Profil utilisé`)) : '',
        PONT ? tog('rgatb:navflotte', a.navflotte, L`Garder un aperçu flottant`, L`Panneau fermé, la page reste visible en petit, dans un coin.`) : '',
        PONT ? tog('rgatb:sansvif', !a.sansvif, L`Voir l’application pendant qu’elle se construit`, L`Sa page s’ouvre à côté de la discussion, et se recharge à chaque fichier modifié.`) : '',
        PONT ? tog('rgatb:navia', a.navia, L`Laisser l’IA utiliser le navigateur`, L`Elle ouvre, lit et essaie les sites de cet ordinateur (localhost). Avec votre clé ou votre abonnement.`) : '',
        PONT && a.navia ? tog('rgatb:navsites', a.navsites, L`Aussi sur les vrais sites`, L`Pour les services sans MCP. Bob demande votre accord pour chaque site, puis avant d’envoyer, de payer ou de supprimer.`) : '',
        PONT && a.navia && a.navsites ? champ('sitesia', L`Sites toujours autorisés`, L`Séparés par des virgules. Retirez-en un pour que Bob redemande.`, 'exemple.fr') : '',
        tog('rgatb:navprive', a.navprive, L`Navigation sans traces`, L`Connexions, cookies et pages gardées sont effacés à chaque ouverture de Working Bob.`),
        ligne('atnavvide', L`Effacer les données du navigateur`, L`Connexions, cookies et pages gardées. Vos dépôts ne changent pas.`));
    },
    captures() {
      const a = at(), x = GROUPES().flatMap(g => g[1]).find(x => x[0] === 'capture'), c = de(x, a);
      return titre(L`Captures d’écran`) + `<p class="sous">${L`Montrez à Bob ce que vous voyez : l’image d’une fenêtre ou de tout l’écran se joint à votre message.`}</p>` + carte('',
        tog('rgatb:sanscap', !a.sanscap, L`Captures d’écran`, L`Rien n’est capturé sans votre clic. L’ordinateur demande votre accord la première fois.`),
        `<div class="rwl"><span><b>${L`Raccourci de capture`}</b><span class="soft">${L`Aussi dans la liste de toutes les commandes.`}</span></span>${c ? `<kbd>${ecrit(c)}</kbd>` : ''}<button class="mini" data-a="rg:clavier">${L`Modifier`}</button></div>`,
        PONT ? tog('capglobale', a.capglobal, L`Depuis toutes les applications`, L`Le même raccourci marche quand Working Bob est derrière : il prend la fenêtre devant.`) : '',
        PONT && /Win/.test(navigator.platform) ? tog('rgatb:captexte', a.captexte, L`Joindre aussi le texte de la fenêtre`, L`Ce que Windows sait lire dans la fenêtre. Plus fidèle que l’image pour un long texte.`) : '',
        tog('rgatb:capmuet', !a.capmuet, L`Son de capture`, L`Un son bref quand l’image est prise.`),
        a.capmuet ? '' : choix(L`Choix du son`, '', seg('capbip', [['', L`Clic`], ['doux', L`Doux`], ['cloche', L`Cloche`]], a.capson || '', L`Choix du son`)),
        tog('rgatb:capsansflash', !a.capsansflash, L`Flash de capture`)) + carte(L`Vidéos`,
        ligne('video', L`Enregistrer une vidéo de l’écran`, L`Une fenêtre ou tout l’écran, gardé dans un fichier sur votre ordinateur.`),
        tog('rgatb:vidvoix', a.vidvoix, L`Avec votre voix`, L`Le micro est enregistré avec l’image.`),
        choix(L`Fluidité`, '', seg('rgat:vidfps', [['', '30'], ['60', '60']], a.vidfps || '', L`Fluidité`)),
        PONT ? tog('rgatb:vidtouches', a.vidtouches, L`Montrer les clics et les touches`, L`Dans le navigateur de Working Bob et dans ses fenêtres. Ce qui est tapé dans un mot de passe n’apparaît jamais.`) : '');
    },
    taches() {
      const l = at().taches || [];
      return titre(L`Agents`) + `<p class="sous">${L`Un agent refait une demande tout seul, à l’heure choisie, ou quand vous le lancez, dans une nouvelle discussion. Il part tant que Working Bob est ouvert ; un départ manqué se rattrape à l’ouverture suivante. Il se crée et se lance aussi depuis une discussion, le menu « / », Ctrl + K ou à la voix.`}</p>` +
        (l.length ? carte('', ...l.map(t => `<div class="rwl tache"><span><b>${esc(t.n)}</b><span class="soft">${rythme(t)} · ${o.S().cls?.find(k => k.u === t.cl) ? esc(o.S().cls.find(k => k.u === t.cl).n) + ' · ' : ''}${t.p ? esc(t.p.d) : L`Sans dépôt`}${t.on ? ' · ' + L`Prochain départ : ${quand(t.pr)}` : ''}</span></span>${t.q === 'main' ? '' : `<button class="mini" data-a="tacheon:${t.id}" aria-pressed="${!!t.on}" aria-label="${L`Activer ${esc(t.n)}`}">${t.on ? L`Actif` : L`En pause`}</button>`}<button class="mini" data-a="tachelance:${t.id}">${L`Lancer`}</button><button class="mini" data-a="tacheneuve:${t.id}">${L`Modifier`}</button><button class="mini" data-a="tachesup:${t.id}" aria-label="${L`Supprimer ${esc(t.n)}`}">${L`Supprimer`}</button></div>`)) : `<p>${L`Pas encore d’agent.`}</p>`) +
        carte('', ligne('tacheneuve', L`Nouvel agent`)) + carte(L`Partir d’un exemple`, ...EXEMPLES().map((e, i) => ligne('tacheneuve:ex' + i, e.n, rythme(e))));
    },
    nuit: () => o.atelier().nuit.page({ titre, carte, choix, champ, ligne }),
    skills: () => o.atelier().ctx.skills.vue(kit()),
    ...Object.fromEntries(['mcp', 'appareils', 'distants', 'partage'].map(k => [k, () => o.atelier().outils[k](kit())])),
    editeur() {
      const a = at();
      return titre(L`Éditeur`) + carte(L`Bob dans l’éditeur`,
        tog('tab', a.tab, L`Compléter avec Tab`, L`L’IA propose la suite pendant que vous écrivez. Tab l’accepte, Échap l’ignore.`),
        choix(L`IA de l’éditeur`, L`Pour la touche Tab. Prenez une IA rapide et peu chère : elle répond à chaque pause.`, listeIa('tabia', L`Celle des petits textes`)),
        choix(L`Modifier sur place`, L`Choisissez un passage, appuyez sur ces touches et dites ce que vous voulez.`, `<kbd>${ecrit(de(GROUPES().flatMap(g => g[1]).find(x => x[0] === 'surplace'), a))}</kbd>`))
        + carte(L`Ce que Bob peut consulter`,
          PONT ? zoneAt('docs', L`Documentations`, docsDe(a.docs).length ? L`Tapez @docs dans un message pour en citer une : ${docsDe(a.docs).map(x => esc(x.n)).join(', ')}. Bob les consulte aussi seul.` : L`Une par ligne : un nom, puis son adresse. Bob lit cette page et celles rangées dessous, 25 au plus.`, 'React https://react.dev/reference/react', 4) : '',
          PONT && docsDe(a.docs).length ? choix(L`Relire les documentations`, L`Elles sont gardées trois jours sur cet ordinateur.`, `<button class="mini" data-a="docessai">${L`Relire`}</button>`) : '',
ligne('rg:skills', 'Skills', L`Vos façons de faire, pour toutes les IA`))
        + (PONT ? carte(L`Venir d’un autre éditeur`, choix(L`VS Code ou Cursor`, L`Reprend la taille, la police, les couleurs et les raccourcis. Vous voyez ce qui change avant d’accepter.`, `<button class="mini" data-a="vscode">${L`Reprendre`}</button>`)) : '')
        + carte(L`Points de retour`, tog('rgatb:sanspoints', !a.sanspoints, L`Garder l’état des fichiers avant chaque demande`, L`Sous chacun de vos messages, « Revenir ici » remet les fichiers comme avant. Les points de retour restent sur cet ordinateur, hors de votre dépôt. Ils ne gardent ni les fichiers de clés, ni les fichiers ignorés par .gitignore, ni le contenu d’un dépôt placé dans un autre.`));
    },
    copies: () => plus().copies(kit()), diag: () => plus().diag(kit()), flux: () => plus().flux(kit()), projets: () => plus().projets(kit()),
    labo() {
      const a = at();
      return titre(L`En cuisine`) + `<div class="cuis" role="note">${ic('toque')}<span><b>${L`Fonctionnalités en bêta et en test`}</b><span class="soft">${L`Bob les teste encore : elles peuvent changer, ou rater de temps en temps. Allumez celles que vous voulez goûter.`}</span></span></div>` + carte('',
        tog('rgatb:diffusion', a.diffusion, L`Mode diffusion`, L`Masque à l’écran les adresses e-mail, les adresses IP et les clés reconnues, pour partager votre écran. Certaines peuvent rester visibles. Le texte envoyé et copié ne change pas.`),
        /Mac/.test(navigator.platform) ? '' : tog('rgatb:zone', a.zone, L`Rester dans la zone de notification`, L`Fermer la fenêtre laisse Working Bob ouvert, pour que Bob finisse son travail. Rouvrez-le ou quittez-le depuis son icône.`),
        ligne('rg:flux', L`Suites d’étapes`, L`Plusieurs demandes préparées d’avance, envoyées l’une après l’autre`),
        tog('rgatb:groupefond', a.groupefond, L`Couleur du groupe`, L`Le haut d’une discussion prend une teinte propre à son groupe ou à son dépôt.`),
        tog('rgatb:compactfond', a.compactfond, L`Résumer en arrière-plan`, L`Juste après une réponse, si la discussion est presque pleine : la demande suivante n’attend pas. Une petite demande de plus.`),
        tog('rgatb:etapesvieux', a.etapesvieux, L`Oublier les anciennes étapes`, L`Les étapes de Bob quittent toutes seules les discussions de plus de 30 jours. Les messages et les réponses restent.`))
        + (PONT ? carte(L`Voix et yap`,
          tog('rgatb:voix', a.voix, L`Barre de voix`, L`Une barre de boutons à gauche de la discussion. Parlez sans vous arrêter : le texte s’écrit, et vous relisez avant d’envoyer.`),
          ...a.voix ? [tog('rgatb:sansordres', !a.sansordres, L`Commander à la voix`, L`Dites « Bob, nouvelle discussion dans le dépôt boutique sur la branche main ». Dépôts, branches, IA et écrans. Un accord reste toujours un clic.`), a.sansordres ? '' : ligne('ordresvoix', L`Ce que vous pouvez dire`), tog('rgatb:sansappel', !a.sansappel, L`Appeler Bob`, L`Vous parlez, il répond à voix haute, puis il écoute de nouveau.`),
            tog('rgatb:sansraconte', !a.sansraconte, L`Raconte-moi`, L`Bob lit sa dernière réponse à voix haute, avec les fichiers changés.`),
            tog('rgatb:sansyaps', !a.sansyaps, L`Mes yaps`, L`Garde sur cet appareil le texte de chaque yap, pour le reprendre plus tard.`)] : [],
          ligne('rg:voix', L`Voix et dictée`, L`Ce qui écoute votre voix, et la voix de Bob`)) + (a.voix && o.S().dic === 'non' ? `<p class="soft">${L`La dictée est désactivée. Réactivez-la dans Paramètres, Voix et dictée.`}</p>` : '') : '');
    },
    versions() {
      const a = at();
      return titre(L`Modifications et GitHub`) + carte('', choix(L`Accès de Bob`, accesB.CHOIX().find(x => x[0] === accesB.lu(a.acces))[2], seg('rgacces', accesB.CHOIX().map(x => [x[0], accesB.COURT(x[0])]), accesB.lu(a.acces), L`Accès de Bob`)),
        PONT ? ligne('atcmds', L`Commandes toujours autorisées`, L`Celles que vous avez cochées sur une demande de Bob, dépôt par dépôt.`) : '',
        champ('prefixe', L`Début du nom des branches`, L`Proposé quand vous créez une branche.`, 'bob/'),
        tog('rgatb:tirer', a.tirer, L`Mettre le dépôt à jour à l’ouverture`, L`Reprend les dernières versions avec Git, seulement si rien n’a changé sur cet ordinateur.`),
        PONT ? tog('rgatb:sanslocal', !a.sanslocal, L`Commandes sur cet ordinateur`, L`Sinon, Bob lit et modifie les fichiers, mais ne lance rien. Vos terminaux ne changent pas. Claude Code et Codex gardent leurs propres règles.`) : '') + carte(L`Relecture`,
        zoneAt('revue', L`Instructions de relecture`, L`Ce que Bob doit regarder quand vous lui demandez de relire ou de vérifier du code.`, L`Par exemple : chercher les fautes de sécurité, vérifier que chaque fonction a un essai`),
        zoneAt('guides', L`Guides de relecture`, guides(a.guides).length ? L`Tapez / dans un message pour en choisir un : ${guides(a.guides).map(g => esc(g.n)).join(', ')}.` : L`Un titre « # » par guide, puis ses instructions. Tapez / dans un message pour en choisir un.`, L`# Sécurité`, 6)) + carte(L`Messages de version`,
        choix(L`Style`, L`Quand Bob écrit pour vous le message d’une version ou d’une pull request.`, seg('rgat:convcommit', [['', L`Comme le dépôt`], ['conv', 'feat: …'], ['simple', L`Une phrase`]], a.convcommit || '', L`Style des messages`)),
        tog('rgatb:sanscredit', a.sanscredit, L`Retirer la signature des IA`, L`Les lignes « Co-Authored-By: Claude » et semblables ne sont pas gardées dans vos versions ni dans la fusion.`)) + carte(L`Modifications`,
        tog('rgatb:difcote', a.difcote, L`Avant et après côte à côte`, L`L’ancien texte à gauche, le nouveau à droite.`),
        tog('rgatb:difesp', a.difesp, L`Masquer les changements d’espaces`, L`Une ligne où seuls les espaces changent n’est plus signalée.`),
        tog('rgatb:difouvert', a.difouvert, L`Montrer les modifications dépliées`, L`Dans la discussion, sous chaque réponse.`),
        choix(L`Couleurs des modifications`, '', seg('rgat:difcoul', [['', L`Rouge et vert`], ['bo', L`Orange et bleu`]], a.difcoul || '', L`Couleurs des modifications`)),
        tog('rgatb:difpan', a.difpan, L`Ouvrir les fichiers après une grosse modification`, L`Dès 3 fichiers ou 50 lignes changés.`)) + carte('GitHub', ligne(o.relieGh() ? 'app:github' : 'github', o.relieGh() ? L`Compte GitHub` : L`Se connecter à GitHub`, o.relieGh() ? L`Connecté` : L`Avec la connexion de cet ordinateur, ou dans votre navigateur`), ligne('projetsgh', L`Ouvrir un dépôt GitHub`))
        + carte(L`Pull requests et tickets`, tog('rgatb:prici', a.prici, L`Ouvrir les pull requests ici`, L`Dans le navigateur de Working Bob. Sinon, dans le vôtre.`), choix(L`Méthode de fusion`, L`Celle qui est choisie d’avance quand vous fusionnez une pull request.`, liste('fusion', [...o.X().methodesFusion(), ['derniere', L`La dernière utilisée`]], a.fusion || '', L`Méthode de fusion`)), ligne('forges', L`GitLab, Bitbucket, Azure, Forgejo, Linear, Jira`, L`Relier un autre service`));
    },
    appli: () => titre(L`Maintenance`) + carte(L`Pendant que Bob travaille`, tog('rgatb:eveil', at().eveil, L`Garder l’ordinateur éveillé`, L`Il ne se met pas en veille avant la fin de la réponse. Fermer le capot d’un portable le met quand même en veille.`)) + plus().entretien(kit()) + carte(L`Discussions`, ligne('rgallege', L`Alléger les anciennes discussions`, L`Retire les étapes de Bob des discussions de plus de 30 jours. Les messages et les réponses restent.`)) + carte(L`Application`, ligne('export', L`Télécharger mes données`), ligne('import', L`Restaurer mes données`, L`Depuis un fichier téléchargé ici ou sur un autre appareil`), ligne('rgeff', L`Effacer toutes mes discussions`)) + `<button class="vers" data-a="mesures" title="${L`Copier ces informations`}" id="place">${place()}</button>`,
    licences: () => titre(L`Licences des composants`) + `<p class="sous">${L`Working Bob s’appuie sur ces composants open source. Merci à celles et ceux qui les écrivent. L’application elle-même n’est pas open source.`}</p>`
      + carte('', ...COMPOSANTS.map(([n, v, l, f]) => `<div class="rwl"><span><b>${n}</b><span class="soft">${v ? L`Version ${v}` + ' · ' : ''}${l}</span></span>${f ? `<button class="mini" data-a="licence:${f}" aria-label="${L`Lire la licence de ${n}`}">${L`Lire`}</button>` : ''}</div>`),
        `<div class="rwl"><span><b>${L`Éditeur, terminal et outils de code`}</b><span class="soft">${L`Plusieurs composants, chacun avec sa licence`}</span></span><button class="mini" data-a="licence:atelier/LICENCES.txt">${L`Lire`}</button></div>`)
      + `<p class="soft">${L`Chaque IA du catalogue indique son éditeur et sa licence dans sa fiche.`}</p>`,
    propos: () => titre(L`À propos`) + `<div class="rwa"><img src="img/working-bob-192.png" alt="" width="72" height="72"><b>Working Bob${BETA && ` (${BETA})`}</b><span class="soft">${version()}</span></div>` + carte(L`Mise à jour`, ligne('maj', L`Chercher une mise à jour`), PONT ? choix(L`Canal de mise à jour`, L`En avant-première, vous recevez les nouveautés plus tôt, avec plus de défauts.`, liste('canal', [['', L`Stable`], ['avance', L`Avant-première`]], at().canal || '', L`Canal de mise à jour`)) : '') + carte('', ligne('rg:legal', L`Informations légales`), ligne('rg:licences', L`Licences des composants`), ligne('visite:0', L`Revoir la visite guidée`), ligne('visiteneuf', L`Voir les nouveautés`), plus().commande(), h.lien(h.VITRINE, 'home', L`Page d’accueil`), h.lien(h.VITRINE + 'confidentialite.html', 'cadenas', L`Politique de confidentialité`), h.lien('https://app.thanksbob.app/', 'tel', L`Sur votre téléphone`), h.support ? ligne('support', L`Contacter le support`) : ''),
    archives() {
      const S = o.S(), l = S.chats.filter(c => c.who === S.cur && c.a === 'code' && c.ms.length && rangee(c, at())).reverse();
      const rp = S.chats.filter(c => c.who === S.cur && c.a === 'code' && c.ms.length && reportee(c));
      const reports = rp.length ? carte(L`Reportées`, ...rp.map(c => `<div class="rwl"><span><b>${esc(c.t)}</b><span class="soft">${L`Revient ${quand(c.rp)}`}</span></span><button class="mini" data-a="open:${c.id}">${L`Ouvrir`}</button><button class="mini" data-a="revient:${c.id}" aria-label="${L`Remettre ${esc(c.t)} dans le menu`}">${L`Remettre`}</button></div>`)) : '';
      return titre(L`Archives`) + reports + (l.length ? carte('', ...l.map(c => `<div class="rwl"><span><b>${esc(c.t)}</b><span class="soft">${c.gh ? esc(c.gh.d.split('/').at(-1)) : L`Sans dépôt`}</span></span><button class="mini" data-a="open:${c.id}">${L`Ouvrir`}</button><button class="mini" data-a="desarchive:${c.id}" aria-label="${L`Remettre ${esc(c.t)} dans le menu`}">${L`Remettre`}</button></div>`)) : `<p>${L`Aucune discussion archivée. Le bouton Archiver est en haut de chaque discussion.`}</p>`);
    },
  };
  // Les IA, les applications et la mémoire gardent leur rubrique allumée.
  const la = () => { const S = o.S(); return { par: 'general', mod: 'code', cx: 'capacites', mem: 'capacites', pers: 'compte' }[S.v] || S.rg; };
  /** La fenêtre autour d'une page : son titre passe en haut, ses boutons restent en bas. */
  const cadre = (b, f = '') => {
    const x = la(), r = RUB(); let t = '';
    b = b.replace(/^<h1[^>]*>(.*?)<\/h1>/, (_, y) => { t = y; return ''; });
    // Sur un téléphone, les rubriques d'abord, seules ; puis une page à la fois.
    const court = innerWidth < 900, liste = court && o.S().v === 'par'; if (liste) t = L`Paramètres`;
    const remet = ['general', 'discussion', 'apparence', 'versions', 'convs', 'navigateur', 'captures', 'labo', 'copies'].includes(x) && !liste && ['par', 'rg'].includes(o.S().v) ? `<button class="mini" data-a="rgremet">${L`Rétablir les réglages`}</button>` : '';
    return `<main tabindex="-1" class="rw${liste ? ' rwl0' : ''}"><button class="rwv" data-a="rgferme" tabindex="-1" aria-hidden="true"></button><div class="rwf" role="dialog" aria-label="${L`Paramètres`}"><nav class="rwn" aria-label="${L`Rubriques`}"><label class="rwq">${ic('loupe')}<input id="rwq" type="search" placeholder="${L`Rechercher`}" aria-label="${L`Rechercher un réglage`}"></label><div>${r.map(([n, l]) => `<section>${n ? `<h2>${n}</h2>` : ''}${l.map(([k, i, n]) => `<button data-a="rg:${k}" ${k === x ? 'aria-current="page"' : ''}>${ic(i)}<span>${n}</span></button>`).join('')}</section>`).join('')}</div></nav>${bord('rubriques')}<header class="rwt"><button class="sq0" data-a="rgretour" aria-label="${L`Retour`}" title="${L`Retour`}">${ic('back')}</button><h1>${court ? '' : `<span class="soft">${L`Paramètres`} /</span> `}${t}</h1>${court ? '' : remet}<button class="sq0" data-a="rgferme" aria-label="${L`Fermer`}" title="${L`Fermer`}">${ic('x')}</button></header><div class="sc">${liste ? '' : b + (court ? remet : '')}</div>${f && !liste ? `<div class="ft">${f}</div>` : ''}</div></main>`;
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
  document.addEventListener('input', e => {
    if (e.target.id === 'rkq') { const q = plat(e.target.value.trim()); for (const r of document.querySelectorAll('.rk')) { const z = r.cloneNode(true); z.querySelectorAll('select,.choixliste,[aria-haspopup=listbox]').forEach(x => x.remove()); r.hidden = !!q && !plat(z.textContent).includes(q); }; for (const g of document.querySelectorAll('.rkg')) g.hidden = ![...g.querySelectorAll('.rk')].some(r => !r.hidden); }
    if (e.target.type === 'range' && e.target.dataset.at) e.target.nextElementSibling.textContent = e.target.value + e.target.nextElementSibling.textContent.replace(/^[\d.]+/, '');
  });
  document.addEventListener('change', e => { const w = e.target.dataset?.quand; if (w) { const a = o.S().at ||= { d: true }, q = a.quand ||= {}; if (e.target.value) q[w] = e.target.value; else delete q[w]; if (!Object.keys(q).length) delete a.quand; return o.draw(1); } const k = e.target.dataset?.at; if (k) { const a = o.S().at ||= { d: true }, v = e.target.value.trim(); if (v && v !== e.target.dataset.d) a[k] = v; else delete a[k]; if (k === 'canal') pont('canal', v || 'stable').catch(console.error); o.draw(1); o.atelier().taille?.(); } });
  document.addEventListener('keydown', e => {
    if (prise.id) {   // les touches reviennent au raccourci en cours de choix
      if (!document.querySelector('.rk')) { prise.id = ''; return; }
      e.preventDefault(); e.stopPropagation();
      const a = o.S().at ||= { d: true }, c = touches(e), seul = !e.ctrlKey && !e.metaKey && !e.altKey;
      if (e.key === 'Escape') prise.id = '';
      else if (seul && ['Backspace', 'Delete'].includes(e.key)) { donner(a, prise.id, ''); prise.id = ''; }
      else if (!c) return;
      else if (!possible(c)) return o.toast(L`Ajoutez ${mac.trim().replace(' +', '')} ou Alt : une lettre seule doit rester une lettre.`);
      else { const perd = donner(a, prise.id, c); prise.id = ''; if (perd) o.toast(L`« ${perd} » n’a plus de raccourci.`); }
      return o.draw(1);
    }
    if (document.querySelector('dialog[open]')) return;
    const f = document.querySelector('.rw');
    if (f && e.key === 'Escape') { e.preventDefault(); o.X().rgferme(); }
    else if (f && e.key === '/' && !e.target.closest('input,textarea')) { e.preventDefault(); document.querySelector('#rwq')?.focus(); }
    else if (e.target.id === 'rwq' && e.key === 'Enter') document.querySelector('.rwn section:not([hidden]) button:not([hidden])')?.click();
  });
  return { W, cadre };
}
