# Working Bob : ce qui existe déjà pour organiser le travail (état du code, `main` à 400e79a, Working Bob 6.1.1)

Méthode : lecture du code seulement (grep + lecture ciblée), aucun essai lancé, aucun fichier du dépôt modifié. Les « sources » sont des chemins du dépôt avec leurs lignes (liens relatifs à ce fichier de notes). Versions lues : `VERSION = '3.0.0'`, `VERSION_WB = '6.1.1'`, `BETA = 'Beta'` — [docs/js/config.js:3-6](../../docs/js/config.js). L'application Mac (`apple/`) n'a pas été lue.

Résumé en une ligne pour le rédacteur : **il n'existe aucun objet « projet »** dans les données. Ce qui en tient lieu aujourd'hui, ce sont (a) le **dépôt/dossier** d'une discussion (`c.gh`), qui sert de clé de regroupement dans le menu, (b) des **réglages par dossier local** (`S.at.projs[id]` : nom, icône, IA de départ, accès, consignes), (c) des **groupes de discussions** libres (`c.grp`, une simple chaîne), et (d) le mot « projet » employé dans ~110 textes pour dire tantôt « dépôt GitHub », tantôt « dossier local », tantôt « discussion de code créée par Bob ».

---

## 1. Modèle de données : que garde-t-on pour une discussion, où vit l'état, que contient `S.at.projs`, que rend `atl.lieux()` ?

### Takeaway
L'état est un seul objet `S` (données communes + `S.chats`) gardé dans IndexedDB ; une discussion est un objet plat `{ id, who, a, t, ms, ts, gh?, grp?, ep?, ar?, rp?, … }` et son rattachement à du code tient entièrement dans `c.gh` (premier dépôt) et `c.gh.plus` (dépôts ajoutés). `S.at` est le sac de réglages de Working Bob ; `S.at.projs` y range, **par identifiant de dossier local seulement**, cinq champs facultatifs `{ n, i, ia, acces, c }`.

### Cited Findings
- État initial : `{ v, step, cur, big, memOn, mem: [], theme, perso, srv, conv, nid, code, gpu, people: [{ id, n, r }], chats: [] }` — [docs/js/app.js:108](../../docs/js/app.js). `S.people` = profils (parent/enfant) ; chaque discussion et chaque souvenir porte `who` (id du profil).
- Création d'une discussion : `{ id: nid(), who: S.cur, a, t: '', ms: [] }` — [docs/js/app.js:1407](../../docs/js/app.js). `a` = l'outil (`'code'` pour tout ce que montre Working Bob sur PC ; autres : `ask`, `tr`, `arn`, `ach`, `rec`, `les`).
- Champs d'une discussion relevés dans le code (comptage grep sur app.js, actions-*.js, atelier.js…) : `id`, `who`, `a`, `t` (titre), `ms` (messages), `ts` (dernier message), `gh` (dépôt), `pr` (pull request suivie `{ d, n, e }`), `grp` (groupe), `ep` (épinglée), `ar` (1 archivée / 0 ressortie à la main), `rp` (reportée jusqu'à cette date), `rn` (nombre de reprises automatiques), `nv` (terminée, pas encore ouverte), `plan` (1 = plan, `'q'` = question), `mo` (IA de la discussion), `res` (résumé `{ n, t }` après compactage), `ctx` (mesure du contexte), `vs`/`vc` (versions d'une page HTML écrite par Bob), `app` (application reliée), `file` (suite d'étapes en attente), `cli`/`cliatt` (session Claude Code/Codex), `lot` (demande à plusieurs IA), `hook` (discussion d'un webhook), `oral`, `vif`, `u` (identifiant durable de synchronisation). Sources : [docs/js/app.js:1066-1075, 1113, 1129, 1263-1277, 1365-1392](../../docs/js/app.js), [docs/js/signes.js:42-73](../../docs/js/signes.js), [docs/js/plus-wb.js:64-67](../../docs/js/plus-wb.js), [docs/js/synchro.js:62-71](../../docs/js/synchro.js).
- **Pas de champ « tags/étiquettes » ni « favori »** sur une discussion : grep `étiquette|tag|favori` sans résultat dans app.js, outils-wb.js, fenetre.js, plus-wb.js, atelier.js. Les seuls « labels » sont ceux des PR/tickets GitHub ([docs/js/tri.js:4-11](../../docs/js/tri.js)).
- Un message peut être épinglé (`g.ep`) à l'intérieur d'une discussion, avec un bouton « Messages épinglés : n » — [docs/js/sous-reponse.js:32, 57-61](../../docs/js/sous-reponse.js). Un message porte aussi sa consommation `g.u` (tokens) — [docs/js/app.js:1239](../../docs/js/app.js).
- Dépôt d'une discussion : « Le premier dépôt est `c.gh`. Les autres sont dans `c.gh.plus`, de la même forme : `{ d, b, local, ch, av }` » — [docs/js/ensemble.js:4-6](../../docs/js/ensemble.js).
  - Dépôt GitHub en ligne : `c.gh = { d: 'proprietaire/depot', b: branche, ch: {} }` (pas de `local`) — [docs/js/actions-github.js:74](../../docs/js/actions-github.js).
  - Dossier de l'ordinateur : `c.gh = { d: nomDuDossier, local: id, b: '', ch: {} }` — [docs/js/atelier.js:668](../../docs/js/atelier.js). S'y ajoutent `br` (branche Git réelle, `''` = dossier sans Git) et `og` (dépôt d'origine GitHub) — [docs/js/atelier.js:81](../../docs/js/atelier.js) ; `copie` (1 = la discussion a sa copie de travail, 2 = la copie a échoué) — [docs/js/app.js:1318-1322](../../docs/js/app.js).
  - `ch` = fichiers modifiés qui attendent l'accord (compteur « à relire » : `aRelire`) — [docs/js/ensemble.js:8](../../docs/js/ensemble.js).
- `local` est un UUID donné par l'application de bureau à chaque dossier accepté ; la table est le fichier `dossiers.json` des données de l'application : `connus[id] = { c: chemin, git: bool, le: dernièreVisite, de?: dossierD'origineD'uneCopie }` — [bureau/atelier.js:32-35, 117-132](../../bureau/atelier.js). `recents()` rend au plus 12 dossiers encore présents `{ id, nom, ou }` triés par dernière visite — [bureau/atelier.js:211](../../bureau/atelier.js) ; `oublier(id)` retire l'entrée sans toucher aux fichiers — [bureau/atelier.js:244](../../bureau/atelier.js).
- Stockage : IndexedDB, base `thanksbob`, trois rangements « etat » (données communes + vue de l'onglet), « chats » (une entrée par discussion), « images » — [docs/js/stock.js:1-7, 29-36](../../docs/js/stock.js). Sur PC, Thanks Bob et Working Bob partagent les données et ne séparent que leur vue (`vue` / `vue-working`) — [docs/js/stock.js:8-10](../../docs/js/stock.js). `save()` = `stock.garder()` + `synchro.bientot()` — [docs/js/app.js:130](../../docs/js/app.js).
- `S.at` (« réglages propres au code ») : `regl = () => E.S.at ||= { d: true }` — [docs/js/atelier.js:48](../../docs/js/atelier.js) ; commentaire d'en-tête — [docs/js/fenetre.js:1-2](../../docs/js/fenetre.js). Clés structurées relevées : `projs`, `scripts` (par id de dossier), `taches`, `lieu`, `lieuplus`, `planneuf`, `tuiles`, `lims`, `nuit*`, `forges`, `distants`, `docs`, `compet`, `guides`, `revue`, plus ~150 réglages simples listés dans `REMIS` — [docs/js/fenetre.js:15-20](../../docs/js/fenetre.js). « Rétablir » remet ces réglages à zéro mais « les projets, les scripts et les panneaux ouverts restent » — [docs/js/fenetre.js:15](../../docs/js/fenetre.js), [docs/js/reglages.js:222-223](../../docs/js/reglages.js).
- **`S.at.projs[id]`** : écrit par `projok` avec seulement les champs remplis `{ n (nom, 60 car.), i (icône parmi 10), ia (IA de départ), acces ('demande' | 'direct'), c (consignes, 2000 car.) }` ; l'entrée est supprimée si tout est vide — [docs/js/plus-wb.js:169-180](../../docs/js/plus-wb.js). Le texte de la fenêtre dit : « Ce qui suit ne vaut que pour ce projet, sur cet ordinateur. » — [docs/js/plus-wb.js:172](../../docs/js/plus-wb.js).
- **`atl.lieux()`** : rend la liste dédoublonnée des endroits où travailler, `{ d, local?, b?, le }`, le plus récent d'abord : (1) le `gh` des discussions de code non vides du profil, (2) `S.at.lieu` (dernier choisi), (3) les dossiers récents de l'ordinateur ; un dossier absent de l'ordinateur est retiré — [docs/js/atelier.js:609-618](../../docs/js/atelier.js). `lieu()` = le premier, sauf si la personne a choisi « Sans dépôt » — [docs/js/atelier.js:620-624](../../docs/js/atelier.js). Le commentaire de `lieux()` les appelle « Projets de la personne ».
- Souvenirs (Mémoire) : `S.mem = [{ id, who, t, p? }]` où `p` est **l'id d'une discussion de code**, pas d'un dépôt — [docs/js/app.js:1391](../../docs/js/app.js), [docs/js/actions-profils.js:14](../../docs/js/actions-profils.js). Ils sont donnés à l'IA si `!x.p || x.p === c.id` — [docs/js/app.js:793](../../docs/js/app.js).

### Inferences
- Le « projet » implicite d'aujourd'hui est la **clé `c.gh.local || c.gh.d`** : c'est elle qui regroupe le menu (voir §2) et qui indexe `projs` et `scripts`. Un vrai objet projet devra soit reprendre cette clé, soit l'englober (un projet = plusieurs dépôts).
- `S.at.projs` n'a de sens que pour un dossier local : pour un dépôt GitHub en ligne, `c.gh.local` est `undefined`, donc ni consignes, ni IA de départ, ni accès par dépôt (les lectures se font toutes par `projs[c.gh.local]`).
- Une copie de travail reçoit **un nouvel id** (`inscrire(c, de)`) : la discussion qui travaille dans une copie a donc `gh.local` = id de la copie et `gh.d` = « depot · suffixe-de-branche » ([docs/js/atelier.js:482-485](../../docs/js/atelier.js)). Conséquence déduite du code (non vérifiée à l'écran) : les réglages `projs` du dossier d'origine ne s'appliquent pas à ses copies, et chaque copie forme son propre groupe dans le menu. Le lien d'origine (`de`) n'existe que côté bureau, dans `dossiers.json`.

### Gaps
- Aucune table, aucun identifiant ni aucune liste de « projets » au sens de conteneur (nom + plusieurs dépôts + discussions + réglages) : non trouvé.
- Le détail de chaque clé de `S.at` (≈150) n'a pas été vérifié une à une ; seule la liste `REMIS` et les clés structurées ont été relevées.

---

## 2. Menu de gauche et navigation : comment les discussions sont listées, groupées, cherchées, épinglées, archivées, reportées ?

### Takeaway
Le menu de Working Bob empile, dans cet ordre : **Épinglées → groupes nommés (`c.grp`) → « En cours » (facultatif) → un bloc par dépôt/dossier (ou « Sans dépôt »)**, avec recherche sur le titre et le nom du dépôt. Épingler, reporter, archiver, renommer, grouper, fenêtre à part, lien invité et supprimer existent tous ; il n'y a ni glisser-déposer, ni ordre manuel, ni sous-dossiers.

### Cited Findings
- Structure du menu (`coteWb`) : en-tête, champ « Rechercher une discussion », « Nouveau travail », « Ouvrir un dossier » (PC) ou « Dépôt GitHub » (navigateur), liste, puis en bas quatre lignes seulement : Pull requests, Tickets, Utilisation, Paramètres (« demande du propriétaire ») — [docs/js/app.js:322-325, 338](../../docs/js/app.js).
- Liste (`filsWb`) : discussions du profil, `a === 'code'` sur PC, non vides ; hors recherche, les archivées et les reportées sont cachées ; filtre = `(c.t + c.gh.d)` contient la recherche — [docs/js/app.js:343-344](../../docs/js/app.js). Rendu final : `Épinglées` + `groupes(...)` + `En cours` + un en-tête par clé de dépôt — [docs/js/app.js:351](../../docs/js/app.js).
- En-tête d'un bloc de dépôt : icône et nom pris dans `a.projs[k]` s'ils existent, sinon dernier segment de `gh.d`, sinon « Sans dépôt » ; un bouton crayon « Nouvelle discussion » rouvre le dossier (`atprojet:`) ou le dépôt GitHub (`ghouvre:`) — [docs/js/app.js:350](../../docs/js/app.js).
- Regroupement et ordre (`rangs`) : clé = `c.gh?.local || c.gh?.d || ''` (ou tout à plat si `aplat`) ; les blocs suivent le dernier message, ou le nom si `ordre === 'nom'` ; si `encours`, les discussions occupées, non lues ou avec fichiers à relire montent dans « En cours » — [docs/js/fenetre.js:35-45](../../docs/js/fenetre.js). Réglages correspondants, Paramètres › Général › « Menu de gauche » : « Regrouper par projet » (« Les discussions d'un même dossier restent ensemble »), « Ordre des projets » (Dernier message / Nom), « Section En cours » — [docs/js/fenetre.js:105-107](../../docs/js/fenetre.js).
- **Groupes de discussions** (déjà là, indépendants du dépôt) : `c.grp` = nom libre (40 car.). « Ranger dans un groupe » (choisir, créer, « Aucun groupe »), renommer un groupe, « Défaire le groupe » (« Les discussions restent, elles reprennent leur place dans le menu ») — [docs/js/outils-wb.js:177-184](../../docs/js/outils-wb.js). Affichés par ordre alphabétique avec un bouton « Modifier le groupe » — [docs/js/app.js:342](../../docs/js/app.js). Réglage « Couleur du groupe » : « Le haut d'une discussion prend une teinte propre à son groupe ou à son projet » — [docs/js/fenetre.js:245](../../docs/js/fenetre.js), teinte calculée sur `c.grp || c.gh?.d` — [docs/js/effets-wb.js:35, 119](../../docs/js/effets-wb.js).
- Ligne d'une discussion : logo de branche/PR à gauche, titre, état à droite (ou l'heure) ; lignes facultatives branche / IA / logo d'IA (`lignefil`, `lignefilplus`) — [docs/js/app.js:345-349](../../docs/js/app.js). États : En cours, Attend votre réponse, C'est bon, Pas bon, Attend votre accord, Plan à valider, Fichiers à relire, Arrêté par vous, Reprend plus tard, En file — [docs/js/signes.js:35, 42-52](../../docs/js/signes.js). Branches : Sans dépôt, Dossier sans Git, Branche, Copie à part, PR brouillon/ouverte/vérifications/prête/conflit/fusionnée/fermée — [docs/js/signes.js:36, 54](../../docs/js/signes.js).
- Menu d'une discussion (`filmenu`) : Épingler/Désépingler, Reporter, Archiver, Renommer, Ranger dans un groupe, Fenêtre à part, Lien invité, Supprimer — [docs/js/app.js:1585-1590](../../docs/js/app.js).
  - Épingler : `c.ep = 1`, confirmation facultative (`cepingle`) — [docs/js/app.js:1557-1561](../../docs/js/app.js).
  - Reporter : `c.rp = date` ; choix 1 h, 3 h, demain matin, lundi matin, moments personnalisés (`S.at.reports`), ou « Fin de la limite de <IA> » ; la discussion quitte le menu et revient à l'heure dite — [docs/js/reglages.js:224-229, 232](../../docs/js/reglages.js), [docs/js/taches.js:16-23](../../docs/js/taches.js), retour : [docs/js/atelier.js:465](../../docs/js/atelier.js).
  - Archiver : `c.ar = 1`, retrouvée dans Paramètres › Archives ; un nouveau message la ressort (`c.ar = 0`) — [docs/js/reglages.js:265-269](../../docs/js/reglages.js), [docs/js/app.js:1274](../../docs/js/app.js). Archivage automatique après 7/30/90 jours, sauf épinglées/en attente si demandé, et après fusion d'une PR — [docs/js/fenetre.js:34, 169-171](../../docs/js/fenetre.js). Page Archives (reportées + archivées, bouton « Remettre ») — [docs/js/fenetre.js:278-283](../../docs/js/fenetre.js).
  - Renommer : titre de 70 car. — [docs/js/reglages.js:230-231](../../docs/js/reglages.js). Supprimer : avec annulation par toast — [docs/js/app.js:1553-1556](../../docs/js/app.js).
  - Fenêtre à part et lien invité (copie lisible sans compte, tout dans l'adresse) — [docs/js/outils-wb.js:187-200](../../docs/js/outils-wb.js), [docs/js/partage.js:1-7](../../docs/js/partage.js).
- Discussions côte à côte : de 2 à 4 (`MAX = 4`), liste dans `S.at.tuiles`, une seule zone d'écriture — [docs/js/tuiles.js:1-15](../../docs/js/tuiles.js).
- Raccourcis du groupe « Discussions » : nouvelle discussion, « Nouvelle discussion sans dépôt » (clé `sansprojet`), rechercher une discussion, suivante/précédente, côte à côte, épingler, archiver, reporter, grouper, fenêtre à part, inviter, marquer non lue, refaire le titre, renommer, copier le numéro — [docs/js/raccourcis.js:29-30](../../docs/js/raccourcis.js).
- Page d'ouverture : au-dessus de la saisie, un bouton montre le lieu courant (libellé accessible « Changer de projet, actuel : … ») et ouvre la fenêtre « Où travailler ? » : jusqu'à 12 lieux, « Sans dépôt », « Ouvrir un dossier », « Dépôt GitHub » — [docs/js/app.js:516-520](../../docs/js/app.js), [docs/js/atelier.js:628-633](../../docs/js/atelier.js). Le nouveau travail part dans ce lieu, avec les dépôts ajoutés et le mode choisis d'avance — [docs/js/app.js:1409-1414](../../docs/js/app.js).

### Inferences
- La recherche du menu de Working Bob ne porte que sur le titre et le nom du dépôt, alors que celle de Thanks Bob cherche aussi dans le texte des messages (`dits`) — comparer [docs/js/app.js:344](../../docs/js/app.js) et [docs/js/app.js:353-361](../../docs/js/app.js).
- Les « groupes » sont la brique la plus proche d'un projet côté discussions (nom libre, plusieurs dépôts possibles), mais ils n'ont ni réglages, ni consignes, ni dépôts attachés, ni page à eux : c'est une étiquette unique par discussion.
- Une discussion groupée sort de son bloc de dépôt (`rangs` ne reçoit que `!c.ep && !c.grp`) : groupe et dépôt sont deux rangements exclusifs à l'écran.

### Gaps
- Non trouvé : réordonner à la main (glisser-déposer), replier un bloc, compteur par bloc, filtre par état, vue « tous les projets », déplacement d'une discussion d'un dépôt à un autre.

---

## 3. Dépôts : dossier local, dépôt GitHub, plusieurs dépôts par session, copies de travail, branches, enregistrement sur GitHub, points de retour

### Takeaway
Tout ce qui concerne le code d'**un dépôt** est déjà riche : ouverture d'un dossier (avec question de confiance Git), clonage, dépôt GitHub sans dossier local, jusqu'à 7 dépôts par session, worktrees par discussion avec ménage automatique, branches, proposition/enregistrement sur GitHub, suivi de PR, points de retour hors dépôt. Rien de tout cela n'est rattaché à un conteneur au-dessus du dépôt.

### Cited Findings
- Ouvrir un dossier : `atdossier` → `pont('choisir')` → `atprojet(id, nom)`, qui crée une discussion de code liée au dossier et, si `tirer`, fait un `git pull` prudent (« Projet mis à jour avec les dernières versions. ») — [docs/js/atelier.js:665-669](../../docs/js/atelier.js). Côté bureau, `accepter` refuse tout le disque ou le dossier personnel et demande « Faites-vous confiance à ce dossier ? » pour un dossier Git — [bureau/atelier.js:121-132](../../bureau/atelier.js). Dossier ouvert depuis un terminal : `duTerminal` — [docs/js/atelier.js:606-607](../../docs/js/atelier.js).
- Cloner : adresse Git quelconque, rangée dans le « Dossier de départ » ou par site (`clonehote`) — [docs/js/plus-wb.js:163-167](../../docs/js/plus-wb.js), [docs/js/fenetre.js:178-180](../../docs/js/fenetre.js).
- Dépôt GitHub : `projetsgh` liste `gh.projets()` (jusqu'à 300 dépôts, triés par dernier push) et `ghouvre(d, b)` crée la discussion — [docs/js/actions-github.js:63-74](../../docs/js/actions-github.js), [docs/js/github.js:20-24](../../docs/js/github.js).
- Plusieurs dépôts par session : fenêtre « Dépôts de cette session », premier dépôt + six de plus au maximum, puces sous la saisie, bouton « Dépôt » ; l'IA nomme les autres `@nom/chemin` ; « Une IA installée sur l'appareil ne voit que le premier » — [docs/js/actions-fils.js:19-42, 70](../../docs/js/actions-fils.js), [docs/js/ensemble.js:4-37](../../docs/js/ensemble.js). Le commentaire dit explicitement : « Rien à voir avec les « projets », une fonction à venir » — [docs/js/actions-fils.js:19](../../docs/js/actions-fils.js).
- Copies de travail (git worktree) : liste, création (dossier voisin ou `copou`, branche préfixée `prefixe`), ouverture, retrait ; « Des worktrees Git : une branche par discussion, sans toucher au dossier ouvert » — [docs/js/outils-wb.js:150-166](../../docs/js/outils-wb.js), [bureau/copies.js:1-45](../../bureau/copies.js). Réglages (emplacement, partir de la version en ligne, préparation rapide qui copie `node_modules`, `.venv`, `.env`) et ménage (copie d'une discussion supprimée, copies fusionnées, inactives depuis 7/30/90 jours) — [docs/js/plus-wb.js:71-82](../../docs/js/plus-wb.js), [bureau/copies.js:14-16, 47-60](../../bureau/copies.js).
- Copie automatique par discussion : réglage « Où travailler : Dans le dossier / Dans une copie neuve » (`lieudef`) — [docs/js/fenetre.js:177](../../docs/js/fenetre.js) ; au premier message, `enCopie` remplace `c.gh` par la copie — [docs/js/app.js:1316-1323, 1350](../../docs/js/app.js).
- Branches : dossier local (liste, création, lien vers les copies) — [docs/js/atelier.js:738-739](../../docs/js/atelier.js) ; dépôt GitHub (`ghbranche`) — [docs/js/actions-fils.js:56-62](../../docs/js/actions-fils.js).
- Enregistrer sur GitHub : fenêtre « Enregistrer sur GitHub ? » avec « Proposer » (pull request) ou « Enregistrer directement » ; rien ne part avant — [docs/js/actions-github.js:76-98](../../docs/js/actions-github.js). Suivi de la PR d'une session (`c.pr`, logos) — [docs/js/signes.js:57-73](../../docs/js/signes.js).
- Pages « Pull requests » et « Tickets » : tout ce qui est ouvert dans les dépôts GitHub de la personne, filtres, tri et vues enregistrées dans `S.suivi` ; autres services (GitLab, Bitbucket, Azure, Forgejo, Linear, Jira) — [docs/js/suivi.js:1-2](../../docs/js/suivi.js), [docs/js/forges.js:1-3](../../docs/js/forges.js), [docs/js/tri.js:4-16](../../docs/js/tri.js).
- Points de retour : état des fichiers gardé avant chaque demande, dans un dépôt Git à part sous les données de l'application (`points/<id>`), 150 gardés, jamais les fichiers de secrets — [bureau/points.js:1-49](../../bureau/points.js).
- « Environnement » d'une session : GitHub / Copie de travail / Cet ordinateur, avec dépôt, branche, dossier, machine — [docs/js/atelier.js:58, 733-737](../../docs/js/atelier.js). Environnements distants (SSH) : rubrique « Environnements distants » — [docs/js/fenetre.js:55](../../docs/js/fenetre.js), [docs/js/outils-wb.js:137](../../docs/js/outils-wb.js).
- Reprise d'autres outils : « Retrouver mes projets de Claude Code et Codex » (leurs dossiers et leurs discussions), en lecture seule — [docs/js/plus-wb.js:85, 93-94](../../docs/js/plus-wb.js), [bureau/reprises.js:1, 89-101](../../bureau/reprises.js) ; réglages de VS Code/Cursor — [docs/js/reprendre.js:1](../../docs/js/reprendre.js).

### Inferences
- Le plafond « un premier dépôt + six » est par **session** ; un projet multi-dépôts pourrait préremplir `c.gh.plus` (le mécanisme `S.at.lieuplus` le fait déjà pour le prochain travail — [docs/js/app.js:1412-1413](../../docs/js/app.js)).
- Le lien « copie → dossier d'origine » (`de`) n'est connu que du bureau ; pour qu'un projet retrouve toutes les discussions d'un même dépôt à travers ses copies, il faudra remonter cette origine côté application.

### Gaps
- Non trouvé : notion de dépôt « principal » d'un ensemble durable, modèles de projet, création d'un dépôt GitHub neuf depuis l'application, tableau de bord par dépôt.

---

## 4. Réglages déjà présents par dossier ou par dépôt

### Takeaway
Par **dossier local** : nom, icône, IA de départ, accès de Bob, consignes (`S.at.projs`), scripts (`S.at.scripts`). Par **dépôt** (lu dans ses fichiers) : règles pour IA et compétences. Par **discussion** : mode (agent/question/plan), IA, souvenirs. Tout le reste (documentations, compétences personnelles, guides de relecture, style des commits, budget) est **global**.

### Cited Findings
- « Régler ce projet » : Nom, Icône (10 choix), IA de départ, Accès de Bob (Comme partout / Demander / Écrire directement), Consignes (2000 car., exemple « ce projet s'écrit en TypeScript ») — [docs/js/plus-wb.js:169-180](../../docs/js/plus-wb.js). Accessible depuis Paramètres › Code › Projets (bouton « Régler » de chaque dossier récent) — [docs/js/plus-wb.js:89-95](../../docs/js/plus-wb.js) — et depuis la carte « Projet » du panneau Détails — [docs/js/atelier.js:777-782](../../docs/js/atelier.js).
- Les consignes sont ajoutées au message système : « Consignes de la personne pour ce projet : » + `S.at.projs[c.gh.local].c` — [docs/js/app.js:800, 809](../../docs/js/app.js).
- IA de départ par dossier, appliquée une fois à une nouvelle discussion : `a.projs?.[p]?.ia || a.iadef` — [docs/js/app.js:1399-1406](../../docs/js/app.js).
- Accès : `accesDe(id)` = celui du dossier s'il en a un, sinon le global `S.at.acces` ; le bouton de la session modifie le réglage du dossier s'il existe, sinon le global — [docs/js/atelier.js:626, 744-745](../../docs/js/atelier.js) ; libellés « Écrit directement » / « Demande avant d'écrire » — [docs/js/atelier.js:771](../../docs/js/atelier.js).
- Scripts par dossier : `S.at.scripts[proj.id]`, 12 au plus, en plus de ceux détectés dans le dossier — [docs/js/atelier.js:741-743, 780-781](../../docs/js/atelier.js).
- Règles du dépôt lues pour l'IA : `AGENTS.md`, `CLAUDE.md`, `.cursorrules`, `.github/copilot-instructions.md`, puis `.cursor/rules/*.mdc` ; coupées à 40 % du contexte (12 000 car. au plus) ; désactivables (`sansregles`) — [docs/js/ensemble.js:47-54](../../docs/js/ensemble.js), [docs/js/app.js:816-817](../../docs/js/app.js).
- Contexte en plus des fichiers : index du dépôt « par le sens » (calculé sur l'appareil), documentations choisies (`S.at.docs`, PC seulement), compétences personnelles (`S.at.compet`) et celles du dépôt (`.claude/skills`, `.cursor/skills`, `.agents/skills`) — [docs/js/contexte-code.js:1, 40-57](../../docs/js/contexte-code.js), [docs/js/indexe.js:1-3](../../docs/js/indexe.js), [docs/js/fenetre.js:145, 234](../../docs/js/fenetre.js).
- Mémoire : écran « Mémoire » avec « Pour toutes les discussions » puis un titre « Projet : ${c.t} » **par discussion de code** — [docs/js/app.js:569-572](../../docs/js/app.js).
- Mode par discussion : agent / question / plan (`c.plan`, `S.at.planneuf` avant la création) — [docs/js/actions-fils.js:43-51, 67-70](../../docs/js/actions-fils.js).
- Messages entre discussions : outils `discussions_lister`, `discussion_lire`, `discussion_ecrire`, 4 allers-retours au plus, accord facultatif, citation `@[Titre]` — [docs/js/ensemble.js:39-44, 66-83](../../docs/js/ensemble.js), [docs/js/actions-fils.js:72-110](../../docs/js/actions-fils.js). La liste donnée à l'IA porte sur **toutes** les autres discussions de code non archivées, « whatever their repository ».
- Globaux (dans `S.at`, pas par dossier) : consignes et guides de relecture, style des messages de version, préfixe de branche, méthode de fusion — [docs/js/fenetre.js:255-270](../../docs/js/fenetre.js). « Vos souhaits pour chaque projet » (`p.ncode`, par profil) — [docs/js/fenetre.js:158](../../docs/js/fenetre.js), [docs/js/reglages.js:27](../../docs/js/reglages.js).
- Autres fonctions de session (existantes, sans rattachement à un projet) : terminal, aperçu en direct, éditeur, plusieurs IA sur la même demande (chacune dans sa copie du dépôt) — [docs/js/atelier.js:250-258, 319](../../docs/js/atelier.js), [docs/js/concours.js:1](../../docs/js/concours.js).

### Inferences
- Les « consignes de projet » existent donc déjà, mais (1) seulement pour un dossier local, (2) seulement sur cet ordinateur (non synchronisées, voir §6), (3) sans héritage vers les copies de travail ni vers les dépôts ajoutés (`gh.plus`) : seule la clé du **premier** dépôt est lue.
- Les souvenirs « de projet » sont en réalité des souvenirs **de discussion** : une deuxième discussion sur le même dépôt ne les voit pas. Une mémoire de projet reste à faire.

### Gaps
- Non trouvé : réglages par dépôt GitHub en ligne ; documentations, compétences, serveurs MCP ou budget rattachés à un dossier ; fichiers ou notes de référence attachés à un ensemble de discussions.

---

## 5. Tous les emplois actuels de « projet » dans les textes et dans les noms du code

### Takeaway
Le mot est partout (376 occurrences hors traductions, dont 109 textes `L\`…\``) et désigne **quatre choses différentes** : un dépôt GitHub, un dossier de l'ordinateur, une discussion de code de Thanks Bob (« Nouveau projet »), ou le dépôt dans des consignes à l'IA. La règle « un dépôt n'est pas un projet » n'est appliquée que dans la voix, les dépôts ajoutés et quelques libellés récents (« Sans dépôt », « Ouvrir un dépôt GitHub »).

### Cited Findings
Comptage : `grep -rnoiE 'projets?'` sur `docs/js/*.js`, `bureau/*.js|cjs`, hors `docs/js/langues/` = 376 lignes ; app.js 49, atelier.js 38, bureau/essai-code.js 32, plus-wb.js 26, fenetre.js 21, suivi.js 18, bureau/atelier.js 16, actions-github.js 15.

**A. Là où la règle est déjà respectée (le mot est réservé)**
- « Un projet n'est pas un dépôt. Pour ouvrir du code, dites « dépôt ». » (réponse à l'ordre vocal) — [docs/js/actions-voix.js:41](../../docs/js/actions-voix.js) ; l'ordre est reconnu à part, `{ k: 'projet' }`, « le mot est gardé pour une fonction à venir » — [docs/js/ordres-voix.js:16, 28-30](../../docs/js/ordres-voix.js).
- « Dépôts de cette session », « Premier dépôt », « Ajouter un dépôt à cette session » — [docs/js/actions-fils.js:33, 70](../../docs/js/actions-fils.js).
- « Sans dépôt », « Ouvrir un dépôt GitHub », « Dépôt GitHub », « Commencer sans dépôt », « Nouvelle discussion sans dépôt » — [docs/js/app.js:338, 350, 518, 597](../../docs/js/app.js), [docs/js/atelier.js:631, 637](../../docs/js/atelier.js), [docs/js/raccourcis.js:29](../../docs/js/raccourcis.js).

**B. « Projet » = dépôt GitHub**
- [docs/js/actions-applications.js:20](../../docs/js/actions-applications.js) : bouton « Ouvrir un projet » sur la fiche GitHub (ouvre `projetsgh`).
- [docs/js/actions-github.js:17, 54, 66, 70, 81, 90](../../docs/js/actions-github.js) : « GitHub refuse l'accès à ce projet… », « …puis vos projets », « Je cherche vos projets… », « Rechercher un projet », « Aucun projet. Ajoutez-en à votre clé sur GitHub. », étiquette « Projet » de la fenêtre d'enregistrement, « Le projet ne change pas avant votre accord sur GitHub », « Le projet changera quand vous l'accepterez ». Le titre de la même fenêtre est pourtant « Ouvrir un dépôt GitHub » (ligne 65).
- [docs/js/suivi.js:63, 64, 90, 97, 121](../../docs/js/suivi.js) : « ${n} projets », « Aucune pull request dans vos projets », « Aucun ticket dans vos projets », étiquette « Projet », filtre « Projets » / « Tous les projets » ; [docs/js/tri.js:4-7](../../docs/js/tri.js) : mot-clé de recherche `projet:` (synonyme de `repo:`) ; [docs/js/forges.js:37](../../docs/js/forges.js).
- [docs/js/connexions.js:15](../../docs/js/connexions.js) : GitHub = « Vos projets de code ». [bureau/atelier.js:142](../../bureau/atelier.js) : « Thanks Bob pourra lire vos projets GitHub ».
- Noms de code : `gh.projets()` ([docs/js/github.js:20](../../docs/js/github.js)), action `projetsgh` ([docs/js/actions-github.js:63](../../docs/js/actions-github.js)), constante `PROJET` et fonctions `lireProjet`, `rangerProjet` ([docs/js/app.js:815, 820, 860](../../docs/js/app.js)), option `{ projet: !!c.gh }` du mode Auto ([docs/js/app.js:236-243](../../docs/js/app.js), [docs/js/auto.js:86-90, 154-168](../../docs/js/auto.js)), erreur `'projet'` ([docs/js/app.js:874, 1164](../../docs/js/app.js), [docs/js/pannes.js:14](../../docs/js/pannes.js)), `S.suivi.*.projet` ([docs/js/suivi.js:2](../../docs/js/suivi.js)).

**C. « Projet » = dossier de l'ordinateur**
- Paramètres : rubrique « Code › Projets » ([docs/js/fenetre.js:54](../../docs/js/fenetre.js)) dont la page liste « Ouvrir un dossier », « Cloner un dépôt », « Ouvrir un dépôt GitHub », « Récents », « Retirer un projet de cette liste n'efface aucun fichier », « Retrouver mes projets de Claude Code et Codex », « Aucun projet trouvé… » — [docs/js/plus-wb.js:89-94](../../docs/js/plus-wb.js).
- « Régler ce projet », « Ce qui suit ne vaut que pour ce projet, sur cet ordinateur », « ce projet s'écrit en TypeScript » — [docs/js/plus-wb.js:171-174](../../docs/js/plus-wb.js) ; carte « Projet » des Détails et son réglage d'affichage — [docs/js/atelier.js:781](../../docs/js/atelier.js), [docs/js/fenetre.js:132](../../docs/js/fenetre.js).
- Fenêtre « Projets » (« Bob lit et modifie un dossier de votre ordinateur. ») — [docs/js/atelier.js:635-638](../../docs/js/atelier.js).
- « Regrouper par projet », « Ordre des projets », « Nouveaux projets », « Mettre le projet à jour à l'ouverture », « Comme le projet », « Vos projets ne changent pas » — [docs/js/fenetre.js:105-106, 178, 200, 259, 263](../../docs/js/fenetre.js) ; « Vos projets, vos discussions et vos clés restent » — [docs/js/reglages.js:222](../../docs/js/reglages.js).
- « Fichiers du projet », « Rechercher dans le projet », « Les commandes se lancent dans le dossier du projet », « Une commande à garder sous la main pour ce projet », « Projet mis à jour… » — [docs/js/atelier.js:163, 206, 319, 669, 741](../../docs/js/atelier.js) ; « Chercher dans le projet » — [docs/js/raccourcis.js:26](../../docs/js/raccourcis.js).
- Copies : « à côté du projet », « fichiers de réglages du projet » — [docs/js/outils-wb.js:157](../../docs/js/outils-wb.js), [docs/js/plus-wb.js:74-76](../../docs/js/plus-wb.js).
- Tâches planifiées, suites d'étapes, travail de nuit : étiquette « Projet » du sélecteur de dossier (dont l'option vide s'appelle « Sans dépôt »), « Dans une copie de travail neuve, si un projet est choisi », « Confier un travail › Projet », « Ouvrez d'abord un dossier de projet », « Envoi du projet… » — [docs/js/reglages.js:239](../../docs/js/reglages.js), [docs/js/plus-wb.js:193](../../docs/js/plus-wb.js), [docs/js/nuit.js:55-62, 79-93, 111](../../docs/js/nuit.js) ; exemples de tâches « …ce projet… » — [docs/js/fenetre.js:27-29](../../docs/js/fenetre.js).
- Messages d'erreur et de confiance : [docs/js/dossier.js:7, 11, 17](../../docs/js/dossier.js), [bureau/atelier.js:128, 135, 151, 176, 490](../../bureau/atelier.js) ; divers : [docs/js/outils-wb.js:65, 137](../../docs/js/outils-wb.js), [docs/js/loue.js:49](../../docs/js/loue.js).
- Noms de code : `S.at.projs`, actions `atprojet`, `projregle`, `projico`, `projok`, variable `proj` (dossier ouvert) et accès `ouvrir.projet()`, icône `'projet'` ([docs/js/images.js:2](../../docs/js/images.js)) employée pour tout dossier local, drapeau `'projet'` des raccourcis (= « un dossier doit être ouvert », [docs/js/raccourcis.js:22-24](../../docs/js/raccourcis.js)), taille de panneau `projet` ([docs/js/tailles.js:13-19](../../docs/js/tailles.js)), `pont('autresprojets')`, dossier `sans-projet` ([bureau/atelier.js:395](../../bureau/atelier.js)).

**D. « Projet » = dépôt ou dossier, sans distinguer (lieu de travail)**
- « Changer de projet, actuel : … » (page d'ouverture) — [docs/js/app.js:518](../../docs/js/app.js).
- Visite guidée : « Choisissez votre projet », « Un dossier de votre ordinateur ou un projet GitHub. Sans projet, vous posez simplement une question. », « Elles se rangent toutes seules par projet », « Ouvrez un projet, ou posez votre première question. » — [docs/js/visite.js:12, 20, 35](../../docs/js/visite.js).
- Suggestions : « Expliquez-moi ce projet », « Explique ce projet » — [docs/js/app.js:597](../../docs/js/app.js), [docs/js/atelier.js:27](../../docs/js/atelier.js) ; « Je lis le projet… », « Projet trop long pour cette IA » — [docs/js/app.js:1163, 1359](../../docs/js/app.js).
- Textes envoyés à l'IA : « Consignes de la personne pour ce projet : », « À savoir sur la personne ou le projet… », « Tu aides sur un projet de code existant… », « Fichiers du projet ${c.gh.d} : », « Sers-toi des outils pour lire et modifier le projet ${c.gh.d}… » — [docs/js/app.js:800, 809, 811, 815, 831, 853](../../docs/js/app.js) ; « Relis les modifications de ce projet… » — [docs/js/atelier.js:368](../../docs/js/atelier.js).

**E. « Projet » = discussion de code écrite par Bob (héritage de Thanks Bob)**
- Menu « + » : ligne « Projet », feuille « Projet » (« Les applications et les pages que Bob écrit pour vous. »), qui liste les 6 dernières **discussions** `a === 'code'`, bouton « Nouveau projet » (= `new:code`) — [docs/js/actions-menu.js:23, 33-36](../../docs/js/actions-menu.js).
- Page « Code » des paramètres de Thanks Bob : « Vos souhaits pour chaque projet », titre « Projets » au-dessus de la liste des discussions de code (avec « n versions »), bouton « Nouveau projet » — [docs/js/reglages.js:174-177](../../docs/js/reglages.js) ; « Souhaits pour ses projets : » — [docs/js/reglages.js:27](../../docs/js/reglages.js).
- Mémoire : « Projet : ${c.t} » (titre d'une discussion) — [docs/js/app.js:571](../../docs/js/app.js) ; fichier téléchargé `projet.html` par défaut — [docs/js/app.js:1632](../../docs/js/app.js).

**F. Autres sens, sans rapport** : « projet Supabase » ([docs/js/config.js:13](../../docs/js/config.js), [docs/js/compte.js:160](../../docs/js/compte.js)), projet Scaleway ([bureau/hebergeur.js:131-142](../../bureau/hebergeur.js)), projets Azure DevOps ([docs/js/forges.js:64-66](../../docs/js/forges.js)), ClickUp « Tâches et projets », Linear « Suivi de projets » ([docs/js/connexions.js:17-18](../../docs/js/connexions.js)), mode Auto « tout un projet… » ([docs/js/auto.js:8-23](../../docs/js/auto.js)).

### Inferences
- Incohérences que la nouvelle fonction devra trancher : (1) la rubrique de paramètres « Projets » est en fait la liste des **dossiers récents** ; (2) « Régler ce projet » règle un **dossier** ; (3) le menu « + › Projet › Nouveau projet » crée une **discussion** ; (4) la visite guidée et la page d'ouverture disent « projet » pour le **lieu** (dossier ou dépôt) ; (5) un même écran mêle les deux mots (sélecteur « Projet » dont le vide est « Sans dépôt » ; fenêtre « Ouvrir un dépôt GitHub » qui dit « Je cherche vos projets… »).
- Renommer ces textes est « un changement qui touche tout le code » au sens de `CLAUDE.md` (à faire seul, d'une traite) et il touche les cinq fichiers de traduction (`docs/js/langues/de.js, en.js, es.js, ja.js, ko.js`) puisque les textes français servent de clés.
- Les noms internes (`projs`, `atprojet`, `projregle`, `gh.projets`) pourront rester ou être renommés ; s'ils restent, ils entreront en collision de sens avec le futur objet projet. `S.at.projs` est une donnée gardée chez les personnes : la renommer demande une reprise des anciennes données.

### Gaps
- Les textes des fichiers de traduction n'ont pas été relevés (exclus à la demande). Les 54 occurrences de `bureau/essai-*.js` sont surtout des commentaires et des noms de variables d'essai ; elles n'ont pas été détaillées une à une.

---

## 6. Synchronisation et comptes : qu'est-ce qui passe d'un appareil à l'autre, et qu'en serait-il d'un objet projet ?

### Takeaway
La synchronisation facultative (chiffrée de bout en bout, Supabase) emporte **les discussions sans dossier local, les souvenirs et huit réglages du profil** ; elle n'emporte **rien de `S.at`** : ni `projs` (noms, icônes, consignes), ni scripts, ni tâches planifiées, ni groupes de réglages. Les marques portées par la discussion elle-même (`grp`, `ep`, `ar`, `rp`, `gh` GitHub) voyagent, puisqu'elles sont dans l'objet discussion.

### Cited Findings
- « Ce qui est synchronisé : souvenirs, discussions et réglages de Bob. Jamais : clés, accès aux applications, IA installées, photos. » — [docs/js/synchro.js:1-2](../../docs/js/synchro.js).
- `extraire(S, p)` : `chats` = discussions du profil non vides **et `!c.gh?.local`** (« Une discussion sur un dossier de cet ordinateur reste ici : l'autre appareil n'a pas ces fichiers. ») ; chaque discussion part sans `id`, `who`, `oral`, et ses messages sans `im`, `imgs`, `u`, `ctx` ; `mem` = souvenirs sauf ceux d'une discussion locale ; `reglages` = `['n', 'lg', 'ton', 'tu', 'note', 'ncode', 'garde', 'wid']` — [docs/js/synchro.js:57, 62-71](../../docs/js/synchro.js).
- Fusion entre appareils : par identifiant durable `u`, discussion la plus longue si l'une continue l'autre, sinon les deux sont gardées — [docs/js/synchro.js:31-55](../../docs/js/synchro.js). Stockage : table `public.synchro`, une ligne par compte (`version`, `donnees` chiffrées) — [supabase/installer.sql:9-21](../../supabase/installer.sql).
- Activation : code de 20 caractères connu de la personne seule ; boutons dans Paramètres/Compte et « Plus › Appareils » — [docs/js/actions-synchro.js:8-33](../../docs/js/actions-synchro.js), [docs/js/app.js:134-169](../../docs/js/app.js), [docs/js/actions-menu.js:44, 54](../../docs/js/actions-menu.js).
- Entre deux onglets du même appareil, les discussions se réunissent message par message (`fondre`) — [docs/js/stock.js:45-60](../../docs/js/stock.js).
- Export « Télécharger mes données » : titre, outil, messages, versions, souvenirs ; **pas** de `gh`, `grp`, `ep`, ni de `S.at` — [docs/js/reglages.js:311-318](../../docs/js/reglages.js).
- En ligne il n'y a que Thanks Bob ; Working Bob n'existe que sur l'ordinateur — règle de `CLAUDE.md` (« Où mettre les choses »). L'application iPhone/iPad est dans un autre dépôt (`thanksbob-appmob`).

### Inferences
- Un objet projet rangé dans `S.at` (comme `projs`) resterait local à l'ordinateur ; pour qu'il suive la personne, il faudrait l'ajouter à ce que `extraire`/`poser` transportent (nouvelle liste, avec identifiant `u` et règle de fusion), ce qui change le format de la copie en ligne (`la.v > 1` lève « version », [docs/js/synchro.js:107](../../docs/js/synchro.js)).
- Un projet synchronisé devra distinguer ce qui est portable (nom, icône, consignes, dépôts GitHub `proprietaire/depot`, discussions en ligne) de ce qui ne l'est pas (id de dossier local, chemins, copies de travail, scripts) : l'id `local` est un UUID propre à un ordinateur.
- Le rattachement d'une discussion à un projet par une simple propriété de la discussion (comme `grp`) se synchroniserait sans rien changer, mais seulement pour les discussions sans dossier local.

### Gaps
- Non vérifié : ce que l'application mobile (autre dépôt) lit de la copie synchronisée, et si un champ inconnu y serait conservé.
- Non trouvé : partage d'un projet entre plusieurs personnes ou comptes (le seul partage est le lien invité d'une discussion et les tunnels).

---

## 7. Utilisation, coûts, budgets, travail planifié ou différé, et ce qu'un conteneur « projet » porterait naturellement

### Takeaway
La consommation est suivie **par profil, par jour et par IA** (plus les tokens de chaque message), avec une limite mensuelle unique ; rien n'est totalisé par dépôt, par groupe ni par discussion. Le travail automatique existe (tâches planifiées, suites d'étapes, travail de nuit, webhooks, reports, reprise après limite) et chaque élément vise **un dossier** `{ id, d }` choisi dans une liste.

### Cited Findings
- Journal : `p.conso[jour][IA] = [échanges, envoyés, relus, mis en cache, reçus, dollars, prix connu, estimé]`, 92 jours gardés, et `p.heures` pour 24 h — [docs/js/pro.js:277-287](../../docs/js/pro.js). Page « Utilisation » : coût, tokens, limite, jour par jour et IA par IA — [docs/js/conso.js:1, 79-81](../../docs/js/conso.js) ; la seule mention des discussions y est un **nombre** de discussions sur la période — [docs/js/conso.js:110](../../docs/js/conso.js).
- Limite du mois (`p.bud`, par profil) : Bob s'arrête avant d'envoyer une nouvelle demande — [docs/js/actions-conso.js:76-77](../../docs/js/actions-conso.js), contrôle `permis` — [docs/js/app.js:1178, 1190](../../docs/js/app.js).
- Utilisation totale des abonnements Claude Code/Codex et des comptes Anthropic/OpenAI, hors de Working Bob compris — [bureau/usage.js:1-3](../../bureau/usage.js).
- Contexte d'une discussion et résumé (« Résumer la discussion », automatique à 80 %) — [docs/js/actions-conso.js:60-65](../../docs/js/actions-conso.js).
- Tâches planifiées : `S.at.taches = [{ id, n, m, p: { id, d }, q, h, x, on, pr, der, cw }]`, tous les jours / en semaine / toutes les n heures, option « copie de travail neuve » ; une à la fois quand Bob est libre — [docs/js/taches.js:1-13](../../docs/js/taches.js), [docs/js/reglages.js:233-246](../../docs/js/reglages.js), [docs/js/atelier.js:462-480](../../docs/js/atelier.js).
- Suites d'étapes (fichiers de workflows avec variables `{{nom}}`, lancées sur un dossier choisi) — [docs/js/plus-wb.js:189-200](../../docs/js/plus-wb.js).
- Travail de nuit : `S.at.nuit = [{ id, n, m, o, p: { id, d }, … }]`, sur un serveur de la personne (SSH) ou chez Claude/ChatGPT en ligne — [docs/js/nuit.js:1-3, 77-90](../../docs/js/nuit.js), [bureau/serveur.js:1-3](../../bureau/serveur.js).
- Webhooks : chaque lien crée/alimente une discussion `{ hook: id }` — [docs/js/plus-wb.js:64-67](../../docs/js/plus-wb.js).
- Reprise automatique après une limite (3 essais à 1, 5, 15 min) et état « Reprend plus tard » — [docs/js/app.js:1263-1270](../../docs/js/app.js), [docs/js/signes.js:35, 44](../../docs/js/signes.js).
- Notifications (fin, échec, accord demandé ; « seulement quand Bob a besoin de vous ») — [docs/js/fenetre.js:100-104](../../docs/js/fenetre.js).

### Inferences
- Un coût par projet est calculable sans nouveau journal pour les IA à la demande, en sommant `g.u` des messages des discussions rattachées (les tokens par message sont déjà gardés), mais pas pour l'historique effacé ni pour ce que les abonnements consomment hors de Working Bob.
- Ce qu'un projet porterait naturellement et qui existe déjà en pièces : consignes, IA de départ, accès, scripts, tâches planifiées, travaux de nuit, vues de PR/tickets filtrées par dépôt, souvenirs, documentations et compétences, teinte, archivage.

### Gaps
- Non trouvé : budget par dépôt ou par groupe, objectifs/jalons, liste de tâches à faire (todo) propre à un ensemble de discussions, tableau d'avancement, échéances.

---

## 8. Essais qui couvrent ces zones (ce qu'une fonction « projets » toucherait)

### Takeaway
Les règles pures sont couvertes par `npm test` (`tests/*.test.mjs` + `essais/synchro.mjs` + `outils/langues.mjs`), les écrans par `npm run essai` (`tests/e2e/essai.mjs`) et par les essais Electron `bureau/essai-*.js`. Une fonction projets toucherait au minimum fenetre, signes, ensemble, reglages-wb, ordres-voix, cote, synchro, coherence/langues, essai.mjs, essai-code, essai-reglages et essai-ensemble.

### Cited Findings
- Commandes : `"test": "node --test \"tests/*.test.mjs\" && node essais/synchro.mjs && node outils/langues.mjs"`, `"essai": "node tests/e2e/essai.mjs"` — [package.json:10-11](../../package.json) ; liste complète des essais Electron et de leurs déclencheurs — [CLAUDE.md, « Avant d'envoyer »](../../CLAUDE.md).
- Ordre et regroupement du menu (`rangs`, `rangee`, archivage) : [tests/fenetre.test.mjs:11-20](../../tests/fenetre.test.mjs).
- États et logos d'une session (`etatDe`, `brancheDe`, PR) : `tests/signes.test.mjs`.
- Plusieurs dépôts, messages entre discussions, règles du dépôt (`tousGh`, `surnoms`, `reglesDuDepot`, `autresFils`) : `tests/ensemble.test.mjs`, `bureau/essai-ensemble.js`.
- Reports et tâches planifiées (`plusTard`, `reportee`, `prochain`, `dues`) : `tests/reglages-wb.test.mjs`.
- Ordre vocal « projet » (reconnu et refusé) : [tests/ordres-voix.test.mjs:23, 33-34](../../tests/ordres-voix.test.mjs).
- Groupes de discussions (créer, ranger, renommer) : [tests/e2e/essai.mjs:1129-1131](../../tests/e2e/essai.mjs).
- « Régler ce projet » (nom, consignes « TOURNESOL » retrouvées dans le message système, IA, icône, capture `projet.png`) : [bureau/essai-reglages.js:70-71](../../bureau/essai-reglages.js).
- Ouverture de dossier, lieux, épingler, archiver, tâches, copies : `bureau/essai-code.js` (678 lignes, 32 occurrences de « projet ») ; côte à côte et copies : `tests/cote.test.mjs`, `bureau/essai-cote.js` ; points de retour : `tests/points.test.mjs`, `bureau/essai-retours.js`, `bureau/essai-agents.js`.
- Copies de travail et reprise de Claude Code/Codex côté bureau : `tests/ordinateur.test.mjs`, `tests/machine.test.mjs` ; travail de nuit : `tests/serveur.test.mjs`.
- Synchronisation : `essais/synchro.mjs`, `tests/supabase.test.mjs`, et `tests/e2e/essai.mjs`.
- PR/tickets (`trier`, mot-clé `projet:`) : `tests/dictee.test.mjs` (dit l'en-tête de [docs/js/tri.js:1](../../docs/js/tri.js)).
- Cohérence des fichiers et traductions : `tests/coherence.test.mjs`, `outils/langues.mjs` ; un fichier ajouté doit entrer dans `COQUILLE` de `docs/sw.js`, et `V` y reprend les versions (règles de `CLAUDE.md`).

### Inferences
- Tout changement de texte contenant « projet » casse les essais qui cherchent ces textes à l'écran (essai-code, essai-reglages, essai.mjs) et demande les cinq traductions ; `node outils/langues.mjs` dit ce qui manque.
- Un changement dans `docs/` ou `bureau/` fait avancer `VERSION_WB` (et `VERSION` si Thanks Bob le voit) ; une nouvelle fonction = B, et « plusieurs B qui, ensemble, changent l'application valent un A » (`CLAUDE.md`).

### Gaps
- Les essais n'ont pas été lancés (consigne) : leur état actuel (vert ou non) n'est pas connu.
- Aucun essai ne porte sur un regroupement au-dessus du dépôt, puisqu'il n'existe pas. Aucun essai trouvé pour les libellés « Regrouper par projet » / « Ordre des projets » (grep sans résultat dans `tests/` et `bureau/essai-*.js`).
