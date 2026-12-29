# Working Bob pour iPhone : une proposition

Une maquette à toucher, pas l'application. Les travaux, les pull requests et les chiffres sont des exemples : rien n'est relié à un vrai projet, et rien ne sort du téléphone.

C’est Working Bob seul, une application à elle seule : on n’y trouve ni Thanks Bob ni de passage de l’un à l’autre. Le projet est à part de `ThanksBob.xcodeproj`, qui ne change pas : il lui emprunte seulement le dessin du logo Working Bob (`ThanksBob/Enseigne.swift`) et son icône.

## L'idée

Un outil de développeur, dans la poche. Le téléphone ne remplace pas l'ordinateur : il sert quand l'ordinateur est fermé. Le code s'écrit ailleurs (sur un serveur, ou en ligne) ; le téléphone suit les sessions, répond à Bob, relit le diff et s'occupe des pull requests.

On y parle comme dans un terminal : projet, branche, commande, diff, vérifications. Les couleurs sont celles de Graphite, le thème de départ de Working Bob.

Les boutons suivent les règles de l'application PC (`docs/style.css`, « Finitions de Working Bob »), réunies dans `Forme` (`Sources/Style.swift`) : aucun bouton ovale ni rond, des carrés aux coins arrondis en courbe continue ; 36 points de haut, 38 pour une icône, 40 pour l'envoi ; un seul bouton fort par écran. Seuls les interrupteurs restent ovales. La zone à toucher, elle, fait au moins 44 points, invisible. Ce qui flotte au-dessus de la page (barres, boutons à icône, champ de réponse) est en Liquid Glass, dans cette même forme (`verre()`) ; les barres sont dessinées ici, parce que celles du système sont rondes. Le contenu, lui, reste en fonds pleins.

La base est celle des applications de ce genre : une liste de sessions, les pull requests, les réglages, et un bouton « nouvelle session » à part, sous le pouce. Ce qui est fait pour être mieux, et pourquoi :

- **La liste répond à « qu'est-ce qui m'attend ? »** Les sessions sont rangées en « À vous », « En cours » et « Terminées » repliées. Chaque ligne dit son état en mots et porte le geste qui la débloque : un accord se donne sans ouvrir la session.
- **Un travail tient sur une ligne, de la demande à la fusion.** Une session qui a ouvert une pull request reste dans la liste avec l'état de celle-ci. Si une vérification rate, « Corriger avec Bob » relance la même session : on ne cherche pas le même travail dans deux listes.
- **Où ça tourne et ce qu'il reste, en une ligne** en haut de l'accueil. Le détail (limites par session de 5 h et par semaine, rythme, coût du serveur) s'ouvre au toucher : il n'a pas besoin d'un onglet.
- **Ce qu'il reste se lit là où l'on choisit l'IA**, dans « Nouvelle session ». « Auto » dit laquelle il prendra et pourquoi.
- **Un accord éclairé.** La carte montre la commande, la raison de Bob et ce qu'elle touche (réseau, fichiers). On peut l'accepter une fois, ou pour toujours dans le projet.
- **Un diff lisible sur un petit écran.** Chaque fichier commence par une phrase de Bob sur ce qui change. Toucher une ligne la commente.
- **Une vérification ratée montre sa sortie**, sans quitter l'application.
- **Peu de réglages** : les machines, les commandes toujours acceptées, les choix de départ, le compte.

## La voir

Les captures sont dans `captures/`. GitHub les refait à chaque envoi qui touche ce dossier (`.github/workflows/maquette.yml`).

Sur un Mac, avec Xcode 26 : ouvrir `WorkingBobMobile.xcodeproj`, choisir un iPhone en haut de la fenêtre, puis ▶. Sur un vrai iPhone, il faut d'abord choisir son compte Apple dans Signing & Capabilities.

## Ce qu'il faudrait pour en faire l'application

1. Le suivi GitHub marche déjà sans ordinateur : `docs/js/github.js` et `docs/js/suivi.js` parlent directement à GitHub.
2. Le travail de nuit passe aujourd'hui par l'ordinateur, en SSH. Pour le téléphone, le serveur doit recevoir une porte HTTPS, reliée par un code affiché sur l'ordinateur.
3. Les notifications et les accords à distance demandent un relais vers l'iPhone.
