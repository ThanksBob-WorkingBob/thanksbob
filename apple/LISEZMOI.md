# Working Bob pour Mac

Sur Mac, l'application est Working Bob (demande du propriétaire). Elle porte son numéro, `VERSION` (`docs/js/config.js`). Le projet Xcode, l'identifiant et le fichier publié gardent leur ancien nom : les Mac déjà installés se mettent à jour, et les boutons du site marchent.

L'application native, en Liquid Glass. L'IA tourne sur l'appareil avec [llama.cpp](https://github.com/ggml-org/llama.cpp) et sa puce graphique. L'IA de l'appareil n'envoie rien sur Internet. Les IA en ligne, la recherche sur Internet, le compte, la synchronisation et le partage d'un classeur envoient ce que décrit la page « Sachez où vont vos données » de l'application.

1. Installer Xcode 26 ou plus récent depuis l'App Store du Mac.
2. Ouvrir `ThanksBob.xcodeproj`. Xcode télécharge le moteur (80 Mo) la première fois.
3. En haut de la fenêtre, choisir « My Mac », puis appuyer sur ▶.

L'application demande macOS 26. La version iPhone et iPad, avec ses widgets, n'est plus ici (demande du propriétaire) : elle est dans le dépôt `thanksbob-appmob`.

- `Atelier/` : Working Bob sans écran (projets, Git, terminal, IA en ligne, classeurs, skills, prix, lecture des documents). Tout s'y essaie seul : `swift test --package-path Atelier`, sur Mac ou Linux.
- `ThanksBob/Code/` : les écrans et les actions de Working Bob. `Classeurs.swift`, `SkillsMac.swift` et `AgentsVue.swift` suivent `classeurs.js`, `skills.js` et `agents-wb.js` ; `PageAgents.swift`, `AgentsLance.swift`, `FillesMac.swift`, `PageFlux.swift` et `FluxMarche.swift` suivent `page-agents.js`, `agents-lance.js`, `filles.js`, `page-flux.js` et `flux-marche.js`, avec leur essai dans `EssaiAgents.swift` ; `CoffreMac.swift` et `ClesVue.swift` suivent `bureau/coffre*.js` et `cles-wb.js`, `ApplicationsMac.swift` et `ApplicationsVue.swift` suivent `outils-apps.js` et `page-applications.js`, avec leur essai dans `EssaiCoffre.swift` ; `EssaiCode.swift` est l'essai que GitHub lance, avec ses photos (`essai-code.sh`).
- `Service/` : le petit service qui touche aux dossiers et lance les commandes, à la place de l'application.
- `ThanksBob/Localizable.xcstrings` : les textes en six langues. `node outils/langues-mac.mjs` dit ce qui manque, `node outils/langues-mac.mjs ajoute` reprend les traductions de l'application PC et de `outils/mac.json`.
- `ThanksBob/Code/dessins.json` : les dessins des réglages, tirés de `docs/js/cartes.js` par `node outils/dessins-mac.mjs`. À refaire quand `cartes.js` change, un essai le vérifie.
- `ThanksBob/Code/applications.json` : les applications à relier, les services dont une clé se reconnaît et leurs logos, tirés de `docs/js/` par `node outils/applications-mac.mjs`. À refaire quand `connexions.js`, `catalogue-apps.js`, `cles-connues.js` ou un logo change, un essai le vérifie.
- `Moteur/` : le moteur d'IA et la façon de parler à chaque famille d'IA.
- `ThanksBob/Donnees/Modele.swift` : le catalogue, le même que celui de `docs/js/modeles.js`.
- `ThanksBob/Bob/` : la mascotte. Les images viennent de `bob3d/` et le dessin est le même que dans `docs/js/bob.js` : changer l'un, c'est changer l'autre.
- `ThanksBob/Essai.swift` : l'essai automatique que GitHub lance sur l'application installée.

GitHub fabrique le fichier `.dmg` et le publie : voir `bureau/LISEZMOI.md`.
