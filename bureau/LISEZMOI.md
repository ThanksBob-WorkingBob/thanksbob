# Thanks Bob pour Windows et Linux

La version Mac est une application native, faite avec Xcode : voir [apple](../apple/LISEZMOI.md).

L'application embarque le dossier `docs` (la version web) dans une fenêtre Electron : une seule version à entretenir. L'IA tourne sur l'ordinateur, avec sa carte graphique quand elle le permet.

- `principal.js` : la fenêtre, les fichiers embarqués, les liens, les autorisations, les mises à jour.
- `pont.cjs` : la seule chose que la page peut demander à l'application (chercher une mise à jour).
- `essai.js` : essai de la vraie application.

## Essayer

    cd bureau
    npm install
    npm start

## Publier une version

Changez `VERSION` dans `docs/js/config.js` et envoyez sur `main`. GitHub fabrique les trois paquets (Windows, Mac, Linux), les installe, leur pose une vraie question, puis les publie dans « Releases » si tout marche. Les liens du site mènent toujours à la dernière version. L'application prévient quand une nouvelle version existe ; la personne la télécharge elle-même.

## Avertissements à l'ouverture

L'application n'est pas signée. Pour qu'elle s'ouvre sans avertissement :

- **Mac** : compte développeur Apple, 99 $ par an, puis signature et notarisation.
- **Windows** : certificat de signature, ou Azure Artifact Signing, payants.

Les certificats se rangent dans les secrets de GitHub. Ne les mettez jamais dans ce dépôt.

## Connexions

Google et les autres services s'ouvrent dans le navigateur de la personne. Le site reçoit la réponse et l'envoie à l'application par un lien `thanksbob://`.
