# Working Bob pour Windows et Linux

La version Mac est une application native, faite avec Xcode : voir [apple](../apple/LISEZMOI.md).

L'application embarque le dossier `docs` (son écran) dans une fenêtre Electron. L'ordinateur, lui, est ici : les fichiers, les commandes, les accords, les mises à jour. L'IA tourne chez le service que la personne a relié, ou sur l'ordinateur, avec sa carte graphique quand elle le permet.

- `principal.js` : la fenêtre, les fichiers embarqués, les liens, les autorisations, les mises à jour.
- `pont.cjs` : la seule chose que la page peut demander à l'application.
- `atelier.js` et les fichiers qu'il réunit : ce que l'IA peut faire sur l'ordinateur, et ce qui se demande (`risque.js`).
- `essai.js` : essai de la vraie application (langues, page sûre, liens, retour d'une connexion, une vraie IA avec `IA=1`).
- `essai-maj.js` : essai de la mise à jour.
- `essai-wb.js`, `essai-code.js` et les autres `essai-*.js` : un sujet par fichier. La liste, avec ce que chacun couvre, est dans `CLAUDE.md`, « Avant d'envoyer ».

## Essayer

    cd bureau
    npm install
    npm start

## Fabriquer

`npm run paquet` fabrique l'installeur (`package.json`, partie `build`) : `WorkingBob-Windows.exe` ou `WorkingBob-Linux.deb`, avec la fiche que lisent les mises à jour (`workingbob.yml`, `workingbob-linux.yml`). `node variantes.js` en fait un par langue, pour les boutons du site.

## Les données, et l'application d'à côté

- Le dossier de données s'appelle `Thanks Bob` (`principal.js`). Il ne change pas : les réglages, les discussions et les IA installées y sont.
- L'application Thanks Bob (dépôt `thanksbob-appPC`), installée à côté, range les siennes dans le même dossier : même compte, et une IA installée une fois sert aux deux. Working Bob y garde son écran à part (`vue-working`, `docs/js/stock.js`, et `fenetre-working.json`).
- Deux programmes ne peuvent pas écrire dans le même dossier : une seule des deux applications tourne à la fois. Working Bob relancé ramène sa fenêtre ; si c'est l'autre application qu'on lance pendant qu'il tourne, il le dit (`second-instance`, `principal.js`).
- Le lien `thanksbob://` est demandé par les deux applications : l'ordinateur l'envoie à la dernière installée. Le retour d'une connexion peut donc arriver dans l'autre. À régler avec le dépôt de Thanks Bob (un lien par application), pas ici seulement.

## Publier une version

Changez `VERSION` dans `docs/js/config.js`, puis réunissez avec `main` par une pull request. GitHub fabrique les trois paquets (Windows, Mac, Linux), les installe, les essaie, puis les publie dans « Releases » si tout marche. Les liens du site mènent toujours à la dernière version. L'application propose la nouvelle version à l'ouverture, puis la télécharge, la vérifie, l'installe et se rouvre.

- **Windows et Linux** : `electron-updater` lit `workingbob.yml` et `workingbob-linux.yml`, publiés avec les paquets. Linux demande le mot de passe de l'ordinateur.
- **Mac** : Sparkle lit `appcast.xml`. L'image est signée avec la clé privée rangée dans le secret GitHub `SPARKLE_CLE` ; la clé publique est dans `apple/Mac-Info.plist`. Sans ce secret, les Mac installés ne voient pas la nouvelle version. Gardez une copie de la clé : perdue, il faut réinstaller l'application à la main une fois.
- **Le nom de la publication** garde sa forme, `v3.1.5-wb7.2.1` (`canal.js`) : les applications installées et le site la lisent. Seul le numéro après « wb » avance.
- **Passage** : les applications Thanks Bob déjà installées cherchent encore leur mise à jour dans la dernière publication de ce dépôt. Tant que Thanks Bob n'est pas publié depuis le sien, chaque publication reprend donc ses fichiers de la publication d'avant (`latest*.yml`, `ThanksBob-Windows…`, `ThanksBob-Linux…`), sans rien fabriquer : c'est le bloc « passage » de `.github/workflows/bureau.yml`, à retirer ensuite.

Pour faire essayer avant tout le monde : « Actions », « Application de bureau », « Run workflow », case « avant-première », sur `main` ou sur une branche. Seules les personnes qui ont choisi « Avant-première » dans les paramètres (« Maintenance ») la reçoivent ; le site garde la version stable.

## Avertissements à l'ouverture

L'application n'est pas signée. Pour qu'elle s'ouvre sans avertissement :

- **Mac** : compte développeur Apple, 99 $ par an, puis signature et notarisation.
- **Windows** : certificat de signature, ou Azure Artifact Signing, payants.

Les certificats se rangent dans les secrets de GitHub. Ne les mettez jamais dans ce dépôt.

## Connexions

Google et les autres services s'ouvrent dans le navigateur de la personne. L'adresse `SITE` (`HEBERGEMENT.md`) reçoit la réponse et l'envoie à l'application par un lien `thanksbob://`.
