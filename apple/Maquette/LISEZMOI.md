# Working Bob pour iPhone : une proposition

Une maquette à toucher, pas l'application. Les travaux, les pull requests et les chiffres sont des exemples : rien n'est relié à un vrai projet, et rien ne sort du téléphone.

C’est Working Bob seul, une application à elle seule : on n’y trouve ni Thanks Bob ni de passage de l’un à l’autre. Le projet est à part de `ThanksBob.xcodeproj`, qui ne change pas : il lui emprunte seulement le dessin du logo Working Bob (`ThanksBob/Enseigne.swift`) et son icône.

## L'idée

Le téléphone ne remplace pas l'ordinateur. Il sert quand l'ordinateur est fermé, pour trois gestes : **suivre**, **décider**, **confier**. Le code s'écrit ailleurs : sur un serveur, ou en ligne.

- **Travaux** : « À décider », « En cours », « Terminé » replié. Chaque ligne dit son état en mots et porte son bouton.
- **Confier un travail** : toujours au-dessus des onglets. Une phrase, puis le projet, l'IA et le lieu, déjà remplis.
- **À relire** : ce que Bob a fait, les essais, puis les fichiers. « Garder » ouvre une pull request.
- **Projets** : pull requests et tickets. Ce qui demande un geste est en haut.
- **Réglages** : où Bob travaille, ce qu'il reste de l'abonnement, et cinq entrées.

## La voir

Les captures sont dans `captures/`. GitHub les refait à chaque envoi qui touche ce dossier (`.github/workflows/maquette.yml`).

Sur un Mac, avec Xcode 26 : ouvrir `WorkingBobMobile.xcodeproj`, choisir un iPhone en haut de la fenêtre, puis ▶. Sur un vrai iPhone, il faut d'abord choisir son compte Apple dans Signing & Capabilities.

## Ce qu'il faudrait pour en faire l'application

1. Le suivi GitHub marche déjà sans ordinateur : `docs/js/github.js` et `docs/js/suivi.js` parlent directement à GitHub.
2. Le travail de nuit passe aujourd'hui par l'ordinateur, en SSH. Pour le téléphone, le serveur doit recevoir une porte HTTPS, reliée par un code affiché sur l'ordinateur.
3. Les notifications et les accords à distance demandent un relais vers l'iPhone.
