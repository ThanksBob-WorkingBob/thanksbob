# Thanks Bob pour iPhone, iPad et Mac

1. Installer Xcode 26 ou plus récent depuis l'App Store du Mac.
2. Ouvrir `ThanksBob.xcodeproj`.
3. En haut de la fenêtre, choisir « My Mac » ou un iPhone, puis appuyer sur ▶.

Pour un vrai iPhone : ThanksBob > Signing & Capabilities > Team, puis choisir son compte Apple.

L'application demande iOS 26 ou macOS 26.

## Comment elle marche

Xcode copie le dossier `docs` (la version web) dans l'app : une seule version à entretenir. Pour mettre l'app à jour, il suffit de la recompiler.

- `Fichiers.swift` donne à la page les fichiers embarqués : l'app s'ouvre sans Internet.
- `PageWeb.swift` fait le lien avec le système : connexion aux applications, liens, enregistrement de fichiers, micro et appareil photo.

L'abonnement n'apparaît pas dans l'app Apple : Apple impose son propre paiement, à ajouter avant.
