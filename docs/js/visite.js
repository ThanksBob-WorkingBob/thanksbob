// La visite guidée de Working Bob, en chapitres. L'écran s'assombrit, sauf l'endroit dont Bob parle, et une carte l'explique à côté.
// Elle va d'elle-même d'un écran à l'autre (accueil, page d'un classeur, panneau de droite, utilisation, paramètres), puis revient à l'accueil.
// À l'accueil, une étape dont l'endroit n'est pas affiché est sautée.
import { L } from './langue.js';
import { bob, poser } from './bob.js';
import { ic } from './images.js';
import { GUIDE } from './config.js';

/** Une étape : l'écran, l'endroit éclairé ('' : la carte au milieu), le titre, le texte, la pose de Bob, 1 pour une nouveauté. Sans pose, il reste calme : il ne joue pas à chaque étape (demande du propriétaire). */
const CHAPITRES = ({ pont, large }) => [
  [L`Pour commencer`, [
    ['home', '', L`Bienvenue chez Working Bob`, L`Je suis Bob. Je vous montre l’essentiel, écran par écran.`, 'salut'],
    ['home', '.ouv .lieu [data-a="lieux"]', L`Choisissez votre dépôt`, pont ? L`Un dossier de votre ordinateur ou un dépôt GitHub. Sans dépôt, vous posez simplement une question.` : L`Un dépôt GitHub. Sans dépôt, vous posez simplement une question.`, 'cherche'],
    ['home', '.say .ia, .ouv .lieu [data-a="ia"], .ouv .wbi, .ouv .premier', L`Choisissez l’IA`, L`Celle de cet appareil est gratuite. Reliez Claude, GPT ou une autre pour les gros travaux. Avec Auto, Bob prend la moins chère qui suffit.`, 'think'],
    ['home', '.say', L`Dites ce que vous voulez`, L`Une fonction à écrire, un bug à corriger, une question sur le code.`],
    ['home', '.say [data-a="plusmenu"]', L`Montrez au lieu d’expliquer`, L`Une photo d’écran, un fichier, une application reliée : ajoutez-les à votre message.`, 'surprise'],
    ['home', '.say [data-a^="mic"]', L`Parlez, Bob écoute`, L`Dictez votre message. Vous le relisez avant de l’envoyer.`, 'listen'],
  ]],
  [L`Rangez votre travail`, [
    ['home', '.clvues [data-a="clsou"]', L`Créez un classeur`, L`Il réunit des dépôts, des discussions et ce que l’IA doit savoir. Une collection réunit plusieurs classeurs, par client par exemple.`, 'gonfle'],
    ['home', 'nav.side .thr', L`Voyez ce qui vous attend`, L`Une réponse prête ou une question de Bob se range dans « À vous », en haut de la liste, puis s’en va une fois vue.`, '', 1],
    ['cls:regl', '[data-a^="clspt:"]', L`Travaillez à plusieurs`, L`Partagez un classeur avec le droit de lire ou de modifier. Tout est chiffré sur votre appareil : seules les personnes invitées peuvent le lire.`],
    ['home', 'nav.side .find', L`Retrouvez vos discussions`, L`Elles sont juste en dessous, par classeur et par dépôt. Glissez-les où vous voulez, renommez-les ou supprimez-les : vos fichiers ne bougent pas.`],
    ['home', 'nav.side [data-a="agents"]', L`Confiez ce qui revient`, L`Un agent refait une demande à l’heure dite, ou quand vous le lancez : un résumé le matin, des essais chaque soir, tant que l’application est ouverte.`, 'clin'],
    ['home', 'nav.side [data-a="agents"]', L`Enchaînez vos agents`, L`Dans un flux, des agents se passent le travail sur un schéma que vous dessinez. Il part à l’arrivée d’un mail, d’une pull request ou à une heure, et vous demande avant d’envoyer.`, '', 1],
    ['home', 'nav.side [data-a="go:cx"]', L`Reliez vos applications`, L`Notion, Canva, Stripe et des dizaines d’autres, rangées par sujet. Bob demande avant d’envoyer ou de modifier, et à chaque fois pour l’argent.`, '', 1],
  ]],
  [L`Travailler avec Bob`, [
    ['home', '.say', L`Écrivez sans attendre`, L`Un message envoyé pendant que Bob répond attend son tour. Une autre IA le prépare déjà, sans rien modifier.`, 'tape'],
    ['home', '.say', L`Répondez d’une touche`, L`Quand Bob devine votre réponse, elle s’écrit en gris dans la saisie. Tab la prend, et vous l’envoyez si elle vous va.`, '', 1],
    ['home', '.say', L`Bob partage le travail`, L`Pour une grosse demande, il ouvre d’autres discussions, suit leur travail et réunit les résultats dans la vôtre.`, '', 1],
    ['home', '.say', L`Suivez le travail, étape par étape`, L`Quand l’IA annonce plusieurs étapes, leur liste s’affiche juste au-dessus : vert pour ce qui est fait, violet pour ce qui est en cours.`],
    ['home', 'button.plan[data-a="plan"]', L`Demandez d’abord un plan`, L`En mode plan, l’IA lit et propose sans rien changer. Vous corrigez son plan, puis vous lui dites de le faire.`],
    ...pont ? [['home', '[data-a="environ"]', L`Gardez votre dossier intact`, L`Dans un worktree, la discussion travaille sur sa propre branche. Votre dossier ouvert ne bouge pas.`], ['home', '[data-a="environ"], .ouv .lieu [data-a="lieux"]', L`Mettez vos clés au coffre`, L`Chaque dépôt a ses clés, chiffrées sur cet ordinateur. L’IA ne les lit pas et n’a pas le droit de les lire. Elles se trouvent ici, dans l’environnement.`, '', 1]] : [],
    ['home', '[data-a="tuiles"]', L`Suivez plusieurs discussions`, L`Affichez-les côte à côte, ou demandez la même chose à plusieurs IA et gardez la meilleure réponse.`],
    ['panneau', '#atd', L`Regardez ce que Bob change`, L`Ce panneau montre les fichiers, chaque modification et votre site en direct. Vous pouvez toujours revenir en arrière.`],
    ['panneau', '#atd .att', L`Fermez ce que vous voulez`, L`Chaque page et chaque document a son onglet, avec sa croix. « Rouvrir » le remet à sa place.`, '', 1],
    ['panneau', '.wbh [data-a="atterm"]', L`Ouvrez le terminal`, L`Vos commandes, sans quitter Bob. Si l’une échoue, il peut la corriger.`, 'sabre'],
    ['home', '[data-a="go:prs"]', L`Suivez vos pull requests`, L`Relisez-les et fusionnez-les ici, une fois GitHub relié. Les tickets sont juste à côté.`, 'court'],
    ['usage', '.sc :has(> [data-a="consovue:m:cout"])', L`Surveillez vos dépenses`, L`Le coût estimé de chaque IA, jour par jour, et ce qu’il reste vraiment de vos abonnements Claude et ChatGPT.`, '', 1],
  ]],
  [L`À votre façon`, [
    ['rg:versions', '.rwf .sc .cartes', L`Gardez la main`, L`Bob fait le courant sans demander, et s’arrête avant ce qui ne se rattrape pas. Vous pouvez choisir qu’il demande à chaque fois.`],
    ['rg:apparence', '.rwf .sc .cartes', L`Changez de décor`, L`Clair, sombre, et plusieurs thèmes. Le changement se voit tout de suite.`, 'tourne'],
    ...large ? [['rg:clavier', '.rwf .sc .rkh', L`Allez plus vite au clavier`, L`Cherchez une action, cliquez sur son raccourci et choisissez vos touches.`]] : [],
    ...pont ? [['rg:skills', '.rwf .sc .sous', L`Apprenez-lui vos méthodes`, L`Une skill dit à l’IA comment faire une tâche : vos étapes, votre style, vos règles. Tapez / dans un message pour en appeler une.`]] : [],
    ['rg:mcp', '.rwf .sc .rwc', L`Donnez-lui des outils`, L`Avec les serveurs MCP, Bob se sert de vos autres applications. Vous choisissez lesquelles.`],
    ...pont ? [['rg:nuit', '.rwf .sc .rwc', L`Dormez, Bob travaille`, L`Confiez un travail à une machine en ligne et fermez l’ordinateur. Le résultat vous attend au matin.`, 'dodo']] : [],
    ...pont && large ? [['rg:appareils', '.rwn section:has([data-a="rg:appareils"])', L`Voyez plus grand`, L`Téléphones simulés, machines à distance, partage de votre site : tout est dans ce groupe.`]] : [],
    ['rg:prive', large ? '.rwf .sc .sorties' : '.rwf .sc .sorties li', L`Sachez où vont vos données`, L`Cette page dit ce qui reste sur votre appareil et ce qui en sort.`],
    ['rg:propos', '.rwf .sc [data-a="visite:0"]', L`Un oubli ?`, L`La visite vous attend ici, dans Paramètres, À propos.`],
    ['home', '', L`À vous de jouer`, L`Ouvrez un dépôt, ou posez votre première question. Bob s’occupe du reste.`, 'joie'],
  ]],
];

/** o : pont, sur l'ordinateur ; regl(), les réglages de Working Bob ; aller(écran), y va et le dessine ; panneau(v), ouvre ou ferme celui de droite et rend son état d'avant ; garder(), enregistre ; peindre(), accorde les boutons de la fenêtre ; btn. */
export function visite(o) {
  let d = null, l = [], i = 0, ou = '', panneau = null;
  const vu = s => !s ? null : [...document.querySelectorAll(s)].find(e => e.getClientRects().length);
  /** L'endroit éclairé, sans ce qui dépasse de la partie qui défile. */
  const cadre = e => {
    const r = e.getBoundingClientRect(), s = e.parentElement.closest('.sc, .rwn')?.getBoundingClientRect(), W = innerWidth, H = innerHeight, m = 6;
    const x = Math.max(2, r.left - m), y = Math.max(2, r.top - m, s ? s.top : 0); return { x, y, w: Math.min(W - 2, r.right + m) - x, h: Math.min(H - 2, r.bottom + m, s ? s.bottom : H) - y };
  };
  const placer = () => {
    if (!d?.open) return;
    const e = vu(l[i][2]), W = innerWidth, H = innerHeight, r = e && cadre(e), c = d.getBoundingClientRect(), g = 14, k0 = [i, W, H, c.width, c.height, ...r ? [r.x, r.y, r.w, r.h] : []].join(); if (k0 === ou) return; ou = k0;
    const borne = (v, t, T) => Math.min(Math.max(g, v), Math.max(g, T - g - t));
    let X = (W - c.width) / 2, Y = (H - c.height) / 2;
    if (r) {
      const { x, y, w, h } = r, k = Math.max(0, Math.min(12, w / 2, h / 2));
      d.style.setProperty('--trou', `path(evenodd,"M0 0H${W}V${H}H0ZM${x + k} ${y}h${w - 2 * k}a${k} ${k} 0 0 1 ${k} ${k}v${h - 2 * k}a${k} ${k} 0 0 1 ${-k} ${k}h${2 * k - w}a${k} ${k} 0 0 1 ${-k} ${-k}v${2 * k - h}a${k} ${k} 0 0 1 ${k} ${-k}z")`);
      // En dessous, au-dessus, à gauche, à droite : le premier côté où elle tient. Sinon, dans le coin du bas.
      const mx = borne(x + w / 2 - c.width / 2, c.width, W), my = borne(y + h / 2 - c.height / 2, c.height, H);
      [X, Y] = [[mx, y + h + g], [mx, y - g - c.height], [x - g - c.width, my], [x + w + g, my]].find(([X, Y]) => X >= g && Y >= g && X + c.width <= W - g && Y + c.height <= H - g) || [W - g - c.width, H - g - c.height];
    } else d.style.setProperty('--trou', 'none');
    d.style.left = X + 'px'; d.style.top = Y + 'px';
  };
  // L'endroit montré peut bouger (police chargée, réponse qui arrive, fenêtre redimensionnée) : le cadre le suit.
  const suivre = () => { if (!d) return; placer(); requestAnimationFrame(suivre); };
  const ouvrir = v => { if (panneau === null) panneau = o.panneau(v); else o.panneau(v); };
  const rendre = () => { if (panneau !== null) o.panneau(panneau); panneau = null; };
  const fin = () => { if (!d) return; const x = d; d = null; removeEventListener('keydown', clavier, true); x.close(); x.remove(); o.regl().visite = GUIDE; rendre(); o.aller('home'); o.garder(); };
  const aller = n => {
    const avant = d && l[i]?.[1]; i = n; const [, ecran, s] = l[i];
    if (ecran !== avant) { if (ecran === 'panneau') { if (avant !== 'home') o.aller('home'); ouvrir(true); } else { if (avant === 'panneau') rendre(); if (!(avant === 'panneau' && ecran === 'home')) o.aller(ecran); } }
    const e = vu(s); if (e?.closest('.sc, .rwn')) e.scrollIntoView({ block: 'nearest' });
  };
  // Les flèches passent d'une étape à l'autre, Échap quitte. Rien n'arrive aux raccourcis de l'application.
  const clavier = e => {
    const n = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (e.key !== 'Escape' && !n) return;
    e.preventDefault(); e.stopPropagation(); if (!n) fin(); else if (l[i + n]) montrer(i + n);
  };
  const montrer = n => {
    if (!l[n]) return fin();
    aller(n);
    // La page d'un classeur ne montre le partage que si le serveur sait partager : sinon, l'étape est sautée.
    if (l[i][1].startsWith('cls:') && !vu(l[i][2])) { l.splice(i, 1); return montrer(Math.min(i, l.length - 1)); }
    const [chap, , , titre, texte, pose = ''] = l[i], der = i === l.length - 1;
    if (!d) {
      d = document.createElement('dialog'); d.className = 'vis'; d.setAttribute('aria-labelledby', 'vist');
      // Bob reste le même d'une étape à l'autre : il passe d'une pose à la suivante sans disparaître.
      d.innerHTML = `<div class="vish"><div class="visc">${bob()}<i class="kat" aria-hidden="true"></i></div><div class="visn"><b></b><span class="soft"></span></div></div><div class="visp" aria-hidden="true"><i></i></div><div class="vist" aria-live="polite"><h1 id="vist"></h1><p></p></div><div class="visb"></div>`;
      d.addEventListener('cancel', e => { e.preventDefault(); fin(); }); addEventListener('keydown', clavier, true); document.body.append(d);
    }
    const q = s => d.querySelector(s);
    q('.visn b').textContent = chap; q('.visn span').textContent = L`${i + 1} sur ${l.length}`; q('.visp i').style.width = (i + 1) / l.length * 100 + '%';
    q('h1').textContent = titre; q('p').textContent = texte;
    q('.visb').innerHTML = (der ? '' : o.btn('visitefin', L`Passer`, 'alt')) + '<span></span>' + (i ? `<button class="btn alt" data-a="visite:${i - 1}" aria-label="${L`Précédent`}" title="${L`Précédent`}">${ic('back')}</button>` : '') + o.btn('visite:' + (i + 1), der ? L`Commencer` : L`Suivant`);
    poser(q('canvas'), pose); q('.visc').dataset.pose = pose;
    ou = ''; if (d.open) placer(); else { d.showModal(); suivre(); } q('.visb .btn:not(.alt)').focus(); o.peindre();
  };
  const preparer = neuf => {
    o.aller('home');
    l = CHAPITRES({ pont: o.pont, large: innerWidth >= 900 }).flatMap(([c, e]) => e.map(x => [c, ...x])).filter(([, ecran, s]) => ecran === 'panneau' ? vu('.wbh [data-a="atd"]') : ecran.startsWith('cls:') ? o.classeur() : ecran !== 'home' || !s || vu(s));
    // Les nouveautés seules : ce qui a changé, entre un bonjour et une fin.
    if (neuf) l = [[L`Les nouveautés`, 'home', '', L`Voici ce qui change`, L`Je vous montre seulement les nouveautés. La visite entière reste dans Paramètres, À propos.`, 'salut'], ...l.filter(x => x[6]).map(x => [L`Les nouveautés`, ...x.slice(1)]), [L`Les nouveautés`, 'home', '', L`C’est tout pour les nouveautés`, L`Reprenez où vous en étiez. Bob s’occupe du reste.`, 'joie']];
  };
  return {
    visite(n) { if (!d) preparer(); montrer(+n || 0); },
    visiteneuf() { if (!d) preparer(true); montrer(0); },
    visitefin: fin,
  };
}
