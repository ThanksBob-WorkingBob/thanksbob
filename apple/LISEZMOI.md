# Thanks Bob pour Mac, iPhone et iPad

L'application native, en Liquid Glass. L'IA tourne sur l'appareil avec [llama.cpp](https://github.com/ggml-org/llama.cpp) et sa puce graphique. Rien n'est envoyé sur Internet, sauf le téléchargement de l'IA et, sur Mac, la recherche d'une nouvelle version.

1. Installer Xcode 26 ou plus récent depuis l'App Store du Mac.
2. Ouvrir `ThanksBob.xcodeproj`. Xcode télécharge le moteur (80 Mo) la première fois.
3. En haut de la fenêtre, choisir « My Mac » ou un iPhone, puis appuyer sur ▶.

Pour un vrai iPhone : ThanksBob > Signing & Capabilities > Team, puis choisir son compte Apple. Faire de même pour « Widget », juste en dessous. Les deux partagent le groupe `group.app.thanksbob.ThanksBob` : si Xcode dit que ce nom est déjà pris, en choisir un autre, le même dans `iPhone.entitlements` et `Partage/WidgetCree.swift`.

L'application demande iOS 26 ou macOS 26.

- `Moteur/` : le moteur d'IA et la façon de parler à chaque famille d'IA.
- `ThanksBob/Donnees/Modele.swift` : le catalogue, le même que celui de `docs/js/modeles.js`.
- `ThanksBob/Bob/` : la mascotte. Les images viennent de `bob3d/` et le dessin est le même que dans `docs/js/bob.js` : changer l'un, c'est changer l'autre.
- `Widget/` : les widgets de l'écran d'accueil de l'iPhone. `Partage/` : ce que l'application et ses widgets ont en commun. `Comprendre.swift` choisit la source à partir de la phrase, `Sources.swift` va la chercher, `Courrier.swift` lit la boîte mail.
- `ThanksBob/Essai.swift` : l'essai automatique que GitHub lance sur l'application installée.

GitHub fabrique le fichier `.dmg` et le publie : voir `bureau/LISEZMOI.md`.

## D'où viennent les informations des widgets

| Widget | Source | À savoir |
|---|---|---|
| Résultats sportifs | ESPN | Accès non officiel : il peut changer. Le rugby passe par les actualités. |
| Bourse et cryptos | Yahoo Finance | Accès non officiel : il peut changer. |
| Actualités | Google Actualités | Réservé à un usage personnel et non commercial : à remplacer avant de rendre l'application payante. |
| Météo | Open-Meteo | Gratuit pour un usage non commercial : abonnement à prendre avant de rendre l'application payante. |
| Mails | La boîte de la personne, en lecture seule (IMAP) | Mot de passe d'application pour Gmail, iCloud et Yahoo. Outlook et Hotmail : impossible. |
| Rendez-vous, rappels | Calendrier et Rappels de l'iPhone | Autorisation demandée à la création. |
| Recherche, texte | L'IA installée | Mis à jour seulement à l'ouverture de l'application. |
