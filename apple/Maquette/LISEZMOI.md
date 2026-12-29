# Working Bob pour iPhone : une proposition

Une maquette à toucher, pas l'application. Les travaux, les pull requests et les chiffres sont des exemples : rien n'est relié à un vrai projet, et rien ne sort du téléphone.

C’est Working Bob seul, une application à elle seule : on n’y trouve ni Thanks Bob ni de passage de l’un à l’autre. Le projet est à part de `ThanksBob.xcodeproj`, qui ne change pas : il lui emprunte seulement le dessin du logo Working Bob (`ThanksBob/Enseigne.swift`) et son icône.

## L'idée

Un outil de développeur, dans la poche. Le téléphone ne remplace pas l'ordinateur : il sert quand l'ordinateur est fermé. Le code s'écrit ailleurs (sur un serveur, ou en ligne) ; le téléphone suit les sessions, répond à Bob, relit le diff et s'occupe des pull requests.

On y parle comme dans un terminal : projet, branche, commande, diff, vérifications. Les couleurs sont celles de Graphite, le thème de départ de Working Bob.

- **Sessions** : toutes les sessions, tous projets confondus. Chaque ligne montre le projet, la branche, l'IA, la machine, et ce qui se passe : la commande qui attend un accord, la dernière ligne du terminal, ou le compte des lignes changées. Un accord se donne sans ouvrir la session.
- **Une session** : ce que Bob a lu, écrit et lancé, avec la sortie des commandes. En bas, de quoi lui répondre ou l'arrêter. Une commande peut être acceptée une fois, ou pour toujours dans le projet.
- **Diff** : fichier par fichier, avec les numéros de ligne et les couleurs du code. Toucher une ligne la commente pour Bob. « Ouvrir la pull request » en bas.
- **GitHub** : pull requests et tickets. Une pull request montre chaque vérification, et la sortie de celle qui a raté ; « Corriger avec Bob » ouvre une session sur sa branche.
- **Nouvelle session** : le bouton rond à droite des onglets. La demande, puis le projet, la branche de départ, l'IA et la machine. « Plan d'abord » : Bob n'écrit qu'après un accord.
- **Usage** : ce qu'il reste de chaque abonnement, par session de 5 h et par semaine, le coût du serveur, et ce que chaque session a pris.
- **Réglages** : les machines, les commandes toujours acceptées, les choix de départ.

## La voir

Les captures sont dans `captures/`. GitHub les refait à chaque envoi qui touche ce dossier (`.github/workflows/maquette.yml`).

Sur un Mac, avec Xcode 26 : ouvrir `WorkingBobMobile.xcodeproj`, choisir un iPhone en haut de la fenêtre, puis ▶. Sur un vrai iPhone, il faut d'abord choisir son compte Apple dans Signing & Capabilities.

## Ce qu'il faudrait pour en faire l'application

1. Le suivi GitHub marche déjà sans ordinateur : `docs/js/github.js` et `docs/js/suivi.js` parlent directement à GitHub.
2. Le travail de nuit passe aujourd'hui par l'ordinateur, en SSH. Pour le téléphone, le serveur doit recevoir une porte HTTPS, reliée par un code affiché sur l'ordinateur.
3. Les notifications et les accords à distance demandent un relais vers l'iPhone.
