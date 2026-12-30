# Working Bob pour Mac

Sur Mac, l'application est Working Bob, sans Thanks Bob (demande du propriétaire). Elle suit donc `VERSION_WB`. Le projet Xcode, l'identifiant et le fichier publié gardent leur ancien nom : les Mac déjà installés se mettent à jour, et les boutons du site marchent.

L'application native, en Liquid Glass. L'IA tourne sur l'appareil avec [llama.cpp](https://github.com/ggml-org/llama.cpp) et sa puce graphique. Rien n'est envoyé sur Internet, sauf le téléchargement de l'IA et la recherche d'une nouvelle version.

1. Installer Xcode 26 ou plus récent depuis l'App Store du Mac.
2. Ouvrir `ThanksBob.xcodeproj`. Xcode télécharge le moteur (80 Mo) la première fois.
3. En haut de la fenêtre, choisir « My Mac », puis appuyer sur ▶.

L'application demande macOS 26. La version iPhone et iPad, avec ses widgets, n'est plus ici (demande du propriétaire) : elle est dans le dépôt `thanksbob-appmob`.

- `Moteur/` : le moteur d'IA et la façon de parler à chaque famille d'IA.
- `ThanksBob/Donnees/Modele.swift` : le catalogue, le même que celui de `docs/js/modeles.js`.
- `ThanksBob/Bob/` : la mascotte. Les images viennent de `bob3d/` et le dessin est le même que dans `docs/js/bob.js` : changer l'un, c'est changer l'autre.
- `ThanksBob/Essai.swift` : l'essai automatique que GitHub lance sur l'application installée.

GitHub fabrique le fichier `.dmg` et le publie : voir `bureau/LISEZMOI.md`.
