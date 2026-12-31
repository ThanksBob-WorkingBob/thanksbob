# Thanks Bob : règles de travail

Chaque session de Claude Code lit ce fichier. Il dit comment travailler ici à plusieurs sans se gêner.

Le site https://thanksbob.app/ n'est plus ici (demande du propriétaire) : pages, traductions, images et publication sont dans le dépôt `mcofirty/thanksbob-site`, qui a ses propres consignes. N'en remettez rien dans ce dépôt, même en réunissant une branche plus ancienne (`docs/site/`, `outils/site/`).

## Une session, une branche

- N'envoyez rien sur `main` directement. Travaillez sur une branche, puis proposez une pull request : les essais y tournent avant la réunion.
- Avant de commencer, puis avant chaque envoi : `git fetch origin main` et `git merge origin/main`. Une branche qui attend coûte une réunion de plus chaque jour.
- En cas de conflit : `node outils/reunir.mjs`. Il réunit seul les lignes changées à deux endroits différents. Ce qui reste se règle à la main.
- Un changement qui touche tout le code (un mot renommé partout, tous les textes étiquetés) se fait seul, d'une traite, et se réunit le jour même. C'est lui qui cause le plus de conflits.

## Numéro de version

- Thanks Bob et Working Bob ont chacun leur numéro, et chacun avance de son côté (demande du propriétaire). Thanks Bob : `VERSION`. Working Bob : `VERSION_WB`. Les deux sont dans `docs/js/config.js`, et `V` (`docs/sw.js`) les reprend, un essai le vérifie. Le site a le sien, dans son dépôt.
- Les deux applications partagent leur code. Un changement fait avancer celle où il se voit ; s'il se voit dans les deux, les deux avancent. L'application Mac porte `VERSION_WB`, le même numéro que sur PC, avec exactement les mêmes fonctions (demande du propriétaire) : la mettre à niveau ne fait avancer aucun numéro. Un numéro ne redescend jamais : une application installée refuse une version plus basse.
- Les deux applications sont en **bêta** (demande du propriétaire). « (Beta) », entre parenthèses (demande du propriétaire), suit leur nom dans « À propos » (`BETA`, `docs/js/config.js`), sur les fichiers à télécharger, sans parenthèses car GitHub les retire (`WorkingBob-Beta-Windows-fr.exe`, `bureau/variantes.js`), sur les raccourcis (`bureau/package.json`, `bureau/workingbob.cjs`) et dans le titre des publications. Il n'est ni sur l'accueil, ni dans le numéro, ni dans `productName` (les réglages et les mises à jour en dépendent). Il ne s'enlève que si le propriétaire le demande.
- Un changement dans `docs/` ou `bureau/` fait avancer ces numéros. `apple/`, les essais, les outils et les notes n'en font avancer aucun.
- Il s'écrit A.B.C (demande du propriétaire). **A** : grand changement (application refaite, nouvelle application, façon de s'en servir qui change). **B** : nouvelle fonction. **C** : corrections seulement. Quand un chiffre monte de 1, ceux de droite reviennent à 0 : après 0.70.1, une fonction donne 0.71.0, une correction 0.70.2.
- Le numéro se choisit au moment de la réunion avec `main` : celui de `main`, avec A, B ou C augmenté de 1. C'est la session qui juge si le changement est grand, sans demander au propriétaire (sa décision) : elle dit pourquoi dans la pull request. Plusieurs B qui, ensemble, changent l'application valent un A. Deux contenus différents ne portent jamais le même numéro. Sur une pull request, `outils/version.mjs` les vérifie ; avant : `node outils/version.mjs origin/main`.

## Avant d'envoyer

    npm test                                    # règles, cohérence des fichiers, traductions
    npm run essai                               # l'application dans un vrai navigateur
    (cd bureau && xvfb-run -a node essai.js)    # si bureau/ ou le démarrage ont changé
    (cd bureau && xvfb-run -a node essai-code.js)    # si Working Bob a changé
    (cd bureau && xvfb-run -a node essai-voix.js)    # si la voix de Working Bob a changé
    (cd bureau && xvfb-run -a -s "-screen 0 1700x1000x24" node essai-parler.js)   # si la voix qui lit (ordinateur, téléchargée, service en ligne) a changé
    (cd bureau && xvfb-run -a -s "-screen 0 1700x1000x24" node essai-reglages.js)   # si ses réglages ont changé
    (cd bureau && xvfb-run -a -s "-screen 0 1700x1000x24" node essai-ensemble.js)   # si plusieurs dépôts, les discussions entre elles, le mode plan ou l'aperçu en direct ont changé
    (cd bureau && xvfb-run -a -s "-screen 0 1700x1000x24" node essai-editeur.js)   # si l'éditeur (complétion, modification sur place, erreurs) a changé
    (cd bureau && xvfb-run -a -s "-screen 0 1700x1000x24" node essai-agents.js)   # si les modes, la relecture par passage, les points de retour ou les agents en même temps ont changé
    (cd bureau && xvfb-run -a -s "-screen 0 1700x1000x24" node essai-navigateur.js)   # si le choix d'un élément, le dessin sur la page ou les captures de l'IA ont changé
    (cd bureau && xvfb-run -a -s "-screen 0 1700x1000x24" node essai-contexte.js)   # si la recherche par le sens, les documentations ou les règles du dépôt ont changé
    (cd bureau && xvfb-run -a -s "-screen 0 1700x1000x24" node essai-skills.js)   # si les skills (page, relecture, import, choix de Bob) ont changé
    (cd bureau && xvfb-run -a -s "-screen 0 1700x1000x24" node essai-cote.js)   # si les discussions côte à côte, la demande à plusieurs IA, la disposition ou la reprise de VS Code ont changé
    (cd bureau && xvfb-run -a -s "-screen 0 1700x1000x24" node essai-retours.js)   # si la suppression d’un fichier par l’IA, le choix entre plusieurs IA, les points de retour ou la reprise d’une réponse coupée ont changé
    (cd bureau && xvfb-run -a -s "-screen 0 1700x1000x24" node essai-abonnement.js)   # si le travail avec un abonnement (Claude Code, Codex) a changé
    (cd bureau && xvfb-run -a -s "-screen 0 1700x1000x24" node essai-messages.js)   # si les logos sous une réponse (copier, épingler, répondre, branche, question à part, date) ont changé
    (cd bureau && xvfb-run -a -s "-screen 0 1700x1000x24" node essai-attente.js)   # si la file d’attente des messages ou la deuxième IA qui prépare un message en attente a changé
    (cd bureau && xvfb-run -a -s "-screen 0 1700x1000x24" node essai-carte.js)   # si les cartes d’accord ont changé
    (cd bureau && xvfb-run -a -s "-screen 0 1700x1000x24" node essai-classeurs.js)   # si les classeurs, le menu de gauche, les collections, les worktrees d’un classeur ou le répartiteur ont changé
    (cd bureau && xvfb-run -a -s "-screen 0 1700x1000x24" node essai-partage.js)   # si le partage d’un classeur entre personnes a changé
    (cd bureau && xvfb-run -a -s "-screen 0 1700x1000x24" node essai-planifie.js)   # si les agents (proposés dans une discussion, lancés de partout, partis à l’heure) ont changé
    (cd bureau && xvfb-run -a node essai-wb.js)      # si le démarrage de l'une des deux applications a changé

`npm run essai` demande Playwright (`npm install`). Ne retirez pas un essai pour passer au vert : corrigez, ou dites ce qui ne passe pas.

## Où mettre les choses

- `docs/js/app.js` : démarrage, écrans, réponses. Les actions des boutons sont rangées par sujet dans `docs/js/actions-*.js` (compte, synchronisation, applications reliées, fichiers et voix, IA, profils). Une nouvelle action va dans le fichier de son sujet.
- Un dépôt n'est pas un classeur (demande du propriétaire). Une discussion de Working Bob tient un ou plusieurs dépôts GitHub (`docs/js/ensemble.js`, `docs/js/actions-fils.js`). Un classeur réunit des dépôts, des discussions, des instructions, des souvenirs et des fichiers (`docs/js/classeurs.js` : les données ; `docs/js/actions-classeurs.js` : le menu, la page, les boutons ; `docs/js/repartir.js` : le répartiteur). Une discussion y entre et en sort librement, avec « Annuler » : un classeur ne déplace jamais un fichier. Tout se supprime, se modifie et se déplace (demande du propriétaire) : discussion, classeur, collection, dépôt du menu. En supprimant ce qui contient autre chose, la personne choisit de garder ou non le contenu ; un classeur s'archive aussi (`k.ar`), avec ses discussions. Aucun de ces gestes ne touche à un fichier du disque. Rien n'a besoin d'autre chose pour exister (demande du propriétaire) : une discussion vit sans classeur, un classeur sans collection et sans discussion, une collection sans classeur ; une collection existe par elle-même (`p.cols`), même vide, et tient aussi des discussions sans classeur (`c.col`). Pour du code, écrivez « dépôt ».
- Chaque chose a un seul mot, et aucun mot ne sert à deux choses (demande du propriétaire). Les mots, validés par lui : « classeur », « collection » (ce qui réunit des classeurs et des discussions), « dépôt » (le code sur lequel on travaille), « dossier » (l'endroit du disque), « discussion » (jamais « session » ni « conversation »), « création » (ce que Bob écrit dans Thanks Bob), « worktree », « sauvegarde » (un double des données), « souvenirs » (ce que l'IA retient), « mémoire » (celle de l'ordinateur), « environnement » (la machine où l'IA travaille), « instructions » (jamais « consignes » ni « souhaits »), « groupe », « travail » (ce qu'on confie à une machine), « agent » (une demande qui repart seule ou quand on la lance ; « tâche planifiée » avant la 6.4.0), « répartiteur ». Le mot « projet » ne s'écrit plus dans les textes. Le tableau est dans `reports/apercu-projets.html`, point 4. Les noms du code (`S.at.projs`, `projetsgh`…) n'ont pas changé : ce sont des données gardées chez les personnes.
- Un classeur n'a aucune instruction tant que la personne n'en a pas donné (demande du propriétaire). Quand elle veut en écrire et que des discussions ont déjà eu lieu, l'IA en propose : chaque proposition se valide, se refuse ou se modifie.
- Le partage d'un classeur entre personnes (`docs/js/partage-classeur.js`, `docs/js/actions-partage.js`) est chiffré sur l'appareil ; la clé est dans l'invitation, jamais sur le serveur. Les droits sont dans la base (`supabase/migrations/20261231120000_partages.sql`, vérifiés par `essais/partages.sql`), pas dans l'application. Tant que `supabase/installer.sql` n'a pas été relancé, le partage n'apparaît pas.
- Un fichier ajouté à l'application s'ajoute aussi à `COQUILLE` dans `docs/sw.js`.
- Working Bob n'impose rien à l'IA (demande du propriétaire) : ni personnage, ni style, ni format. Il ne lui donne que des faits (date, langue, fichiers, outils, règles de sécurité) et les instructions écrites par la personne. Thanks Bob garde Bob.
- Une commande ou un outil demandé par l'IA attend l'accord de la personne dans une carte au-dessus de la saisie (demande du propriétaire, `docs/js/accord-carte.js`), pas dans une fenêtre de Windows. L'ordinateur garde la décision (`demanderIci`, `bureau/atelier.js`) et seul un vrai geste répond. Les accords rares et lourds (louer un serveur, ouvrir à Internet, piloter un appareil) gardent la fenêtre de l'ordinateur. Pour un outil de Claude Code qui n'est ni une lecture, ni une écriture, ni une commande, la carte propose « Ne plus demander » pour cet outil, jusqu'à la fermeture de l'application (demande du propriétaire) ; une commande et une écriture restent demandées.
- Un message écrit pendant que l'IA répond attend son tour, et une deuxième IA le prépare aussitôt (demande du propriétaire, `docs/js/attente.js`, `preparerFile` dans `docs/js/app.js`). Elle lit, cherche et réfléchit, sans rien modifier ni lancer, et ne fait jamais apparaître de carte d'accord (`muet`, `bureau/atelier.js`). Ses notes se voient sous le message qui attend, puis partent avec lui vers l'IA de la discussion, qui seule modifie les fichiers. C'est toujours ainsi, sans réglage (sa décision). C'est la même IA que celle de la discussion, ou celle que le mode Auto choisit. Sa copie de la discussion n'est ni gardée ni montrée dans le menu. Dans les textes, écrivez « une autre IA » : « agent » a déjà son sens.
- Aucune attente ne doit venir de Bob (demande du propriétaire) : on n'attend que l'IA, un serveur ou une application reliée. Une étape qui prépare quelque chose se fait pendant que la demande part, pas avant (exemple : le point de retour, `bureau/points.js`). Après un changement sur ce chemin, mesurez avec un gros dépôt.
- Textes : en français dans le code, entre L`…`. Leurs traductions sont dans `docs/js/langues/` ; `node outils/langues.mjs` dit ce qui manque.
- Les langues ne sont pas dans l'application PC (demande du propriétaire) : elle n'a que le français et télécharge les autres depuis sa version publiée (`bureau/langues.js`, fichiers `langue-en.js`…). Le site donne l'installeur de sa langue (`ThanksBob-Windows-en.exe`, `bureau/variantes.js`), et ouvre l'application web avec `?langue=en`.
- L'application est sur `app.thanksbob.app` (dossier `docs/`, adresse dans `docs/CNAME`), le site sur `thanksbob.app`. De l'application vers le site, écrivez l'adresse complète (`VITRINE`, `docs/js/config.js`).
- Le site reprend d'ici Bob (`docs/js/bob.js`, ses images), le logo (`docs/enseigne.css`, `docs/js/enseigne.js`), les logos et la liste des IA (`docs/js/modeles.js`). Après un changement de l'un d'eux, dites au propriétaire de lancer `npm run app` dans le dépôt du site. Les noms des fichiers et des versions publiées (`releases`) servent aux boutons de téléchargement du site : ne les changez pas sans le prévenir.
- La version Mac se fabrique à chaque version, avec Windows et Linux, au même numéro que Working Bob sur PC (demande du propriétaire, à partir de la 7.0.0), sur les Mac de GitHub (`.github/workflows/bureau.yml`, travail « mac »). Tant que le compte Apple Developer n'est pas payé, elle n'est ni signée ni validée par Apple : la première ouverture se confirme dans Réglages Système, « Confidentialité et sécurité ». Une nouveauté de Working Bob sur PC se porte aussi dans `apple/`.
- Sur Mac, l'application (`apple/`) est Working Bob seul, sans Thanks Bob ni bascule (demande du propriétaire). Le fichier publié garde son nom, `ThanksBob-Mac.dmg`, et l'identifiant ne change pas. Elle se fait dans Xcode, en Swift, et en Liquid Glass (demande du propriétaire) : `verre()` pour ce qui flotte, `cadre()` pour le contenu (`apple/ThanksBob/Code/Style.swift`), jamais de verre sur du verre.
- L'application iPhone et iPad n'est plus ici (demande du propriétaire) : elle est dans le dépôt `thanksbob-appmob`. `apple/` ne contient que la version Mac. N'en remettez rien, même en réunissant une branche plus ancienne.
- Sur l'ordinateur, Working Bob est une application à part, installée à côté de Thanks Bob (`bureau/workingbob.cjs`, `bureau/essai-wb.js`). Aucune des deux ne se change en l'autre. En ligne, il n'y a que Thanks Bob (demande du propriétaire) : l'application web n'ouvre jamais Working Bob, ni par un bouton, ni par un ancien réglage gardé (`permis`, `docs/js/terminal.js`). Les essais dans un navigateur ouvrent encore ses écrans, avec `essaiWorking` (`tests/e2e/essai.mjs`).
- Jamais de contour dans Working Bob (demande du propriétaire) : ni autour d'une carte, ni d'un bouton, ni d'un champ, ni d'un menu. Un bloc se voit à son fond (`--plat`), un menu à son ombre, le champ où l'on écrit à son fond plus clair. Seuls restent l'anneau du clavier sur un bouton et celui d'un choix sélectionné. La règle est à la fin de `docs/style.css`, `bureau/essai-planifie.js` la vérifie.
- Aucun script écrit dans une page HTML, aucun `onclick` : les pages n'acceptent que des fichiers de script.

## À ne pas faire

- Aucune clé secrète dans le dépôt : il est public.
- Pas de lien vers le dépôt ni de mention du code dans l'application. Les IA sont open source, pas l'application : n'ajoutez pas de licence libre.
- L'abonnement reste fermé (`ABONNEMENT = false`) tant que le propriétaire ne demande pas de l'ouvrir.
- La page des mentions légales du site n'est liée nulle part tant qu'elle contient « À COMPLÉTER ».
