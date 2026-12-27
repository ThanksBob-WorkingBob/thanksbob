# Thanks Bob pour iPhone, iPad et Mac

L'application Apple affiche la version web de Thanks Bob (dossier `docs`) dans une fenêtre native. Elle n'a donc ni écrans ni catalogue d'IA à elle : ce qui change sur le web change ici aussi.

Ce que l'application ajoute à la page (`ThanksBob/Pont.swift`) :

- la connexion à Google, Notion et aux autres services s'ouvre dans le navigateur du système, puis revient dans l'application ;
- les notifications quand une réponse est prête ;
- le micro pour la dictée, le choix d'un fichier sur Mac, le rangement d'un fichier téléchargé ;
- un lien vers un autre site s'ouvre dans le navigateur.

Les comptes Thanks Bob n'apparaissent pas encore dans l'application Apple.

## Lancer

1. Installer Xcode 26 ou plus récent depuis l'App Store du Mac.
2. Ouvrir `ThanksBob.xcodeproj`.
3. En haut de la fenêtre, choisir « My Mac » ou un iPhone, puis appuyer sur ▶.

Pour un vrai iPhone : ThanksBob > Signing & Capabilities > Team, puis choisir son compte Apple.

L'application demande iOS 26 ou macOS 26. Au premier lancement, il faut Internet : la page se télécharge, puis se garde sur l'appareil.

## Changer d'adresse

L'adresse du site est écrite à trois endroits, qui doivent rester d'accord (un essai le vérifie) : `Site` dans `ThanksBob/Pont.swift`, `WKAppBoundDomains` dans `Info.plist`, et `SITE` dans `docs/js/config.js`.

## À vérifier sur un vrai appareil

GitHub compile l'application à chaque envoi, mais ne l'essaie pas. Avant de publier, vérifiez sur un iPhone et sur un Mac : l'installation d'une IA et une réponse, le fonctionnement sans Internet après un premier lancement, la connexion à une application reliée, la dictée, et « Télécharger mes données ».
