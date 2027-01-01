# Thanks Bob et Working Bob pour Windows et Linux

Deux applications sortent de ce dossier, installées côte à côte : Thanks Bob, et Working Bob (`workingbob.cjs`, lancé depuis le dossier avec `npm start -- --working`).

La version Mac est une application native, faite avec Xcode : voir [apple](../apple/LISEZMOI.md).

L'application embarque le dossier `docs` (la version web) dans une fenêtre Electron : une seule version à entretenir. L'IA tourne sur l'ordinateur, avec sa carte graphique quand elle le permet.

- `principal.js` : la fenêtre, les fichiers embarqués, les liens, les autorisations, les mises à jour.
- `pont.cjs` : la seule chose que la page peut demander à l'application (chercher une mise à jour, dire sa langue).
- `essai.js` : essai de la vraie application.
- `essai-maj.js` : essai de la mise à jour.
- `essai-wb.js`, `essai-code.js` et les autres `essai-*.js` : Working Bob, un sujet par fichier. La liste, avec ce que chacun couvre, est dans `CLAUDE.md`, « Avant d'envoyer ».

## Essayer

    cd bureau
    npm install
    npm start

## Deux applications

Ce dossier fabrique **Thanks Bob** (`npm run paquet`) et **Working Bob** (`npm run paquet:working`, réglé dans `workingbob.cjs`). Elles s'installent côte à côte, chacune avec son nom, son icône, son numéro de version et ses mises à jour, mais le code est le même.

- Elles partagent le même dossier de données : même compte, et une IA installée une fois sert aux deux. Chacune garde son écran et son apparence (`docs/js/stock.js`).
- Ouvertes ensemble, elles tournent dans un seul programme, avec une fenêtre chacune : deux programmes ne peuvent pas écrire dans le même dossier.
- Aucune ne se change en l'autre (demande du propriétaire) : ni interrupteur, ni thème « Working Bob », ni bouton. L'écran suit la fenêtre (`rester`, dans `docs/js/app.js`).
- Une publication porte les deux : `v2.4.4-wb3.0.0`. Celle dont le numéro n'a pas bougé y garde ses fichiers d'avant.
- En ligne, il n'y a que Thanks Bob (demande du propriétaire) : Working Bob ne s'ouvre jamais dans un navigateur (`permis`, dans `docs/js/terminal.js`).

Pour l'essayer sans installer : `npm start -- --working`.

## Publier une version

Changez `VERSION` (Thanks Bob) ou `VERSION_WB` (Working Bob) dans `docs/js/config.js`, et `V` dans `docs/sw.js`, puis réunissez avec `main` par une pull request. GitHub fabrique les trois paquets (Windows, Mac, Linux), les installe, leur pose une vraie question, puis les publie dans « Releases » si tout marche. Les liens du site mènent toujours à la dernière version. L'application propose la nouvelle version à l'ouverture, puis la télécharge, la vérifie, l'installe et se rouvre.

- **Windows et Linux** : `electron-updater` lit `latest.yml` et `latest-linux.yml`, publiés avec les paquets. Linux demande le mot de passe de l'ordinateur.
- **Mac** : Sparkle lit `appcast.xml`. L'image est signée avec la clé privée rangée dans le secret GitHub `SPARKLE_CLE` ; la clé publique est dans `apple/Mac-Info.plist`. Sans ce secret, les Mac installés ne voient pas la nouvelle version. Gardez une copie de la clé : perdue, il faut réinstaller l'application à la main une fois.

Pour faire essayer avant tout le monde : « Actions », « Application de bureau », « Run workflow », case « avant-première », sur `main` ou sur une branche. Seules les personnes qui ont choisi « Avant-première » dans les paramètres de Working Bob (« Maintenance ») la reçoivent ; le site garde la version stable.

## Avertissements à l'ouverture

L'application n'est pas signée. Pour qu'elle s'ouvre sans avertissement :

- **Mac** : compte développeur Apple, 99 $ par an, puis signature et notarisation.
- **Windows** : certificat de signature, ou Azure Artifact Signing, payants.

Les certificats se rangent dans les secrets de GitHub. Ne les mettez jamais dans ce dépôt.

## Connexions

Google et les autres services s'ouvrent dans le navigateur de la personne. Le site reçoit la réponse et l'envoie à l'application par un lien `thanksbob://`.
