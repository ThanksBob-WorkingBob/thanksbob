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

- Working Bob a son propre dossier de données, `Working Bob` (`principal.js`), et donc son propre verrou : il tourne en même temps que l'application Thanks Bob (dépôt `thanksbob-appPC`), et aucune des deux ne lit les données de l'autre. Ce dossier ne change plus : les réglages, les discussions et les IA installées y sont.
- Jusqu'à la 7.2.0, tout était dans le dossier de Thanks Bob (`Thanks Bob`). Au premier lancement, Working Bob en **copie** le contenu, une seule fois (`ancien.js`, `tests/ancien.test.mjs`, `essai-ancien.js`). Rien n'est déplacé ni effacé dans l'ancien dossier.
  - La copie ne se fait que si personne ne se sert de l'ancien dossier. Working Bob regarde d'abord son verrou sans rien déranger, puis le prend le temps de la copie. Si Thanks Bob est ouvert, il le dit : « Réessayer » (après l'avoir fermé) ou « Continuer sans ». Qui a continué sans se voit proposer la reprise aux lancements suivants, dès que l'ancien dossier est libre ; ce qui a été fait entre-temps est alors mis de côté dans `avant-reprise-…`, jamais effacé.
  - Elle s'écrit à côté (`Working Bob.reprise`), puis chaque chose prend sa place d'un seul geste, et le témoin `reprise.json` s'écrit en dernier. Une coupure ne laisse donc jamais un dossier à moitié rempli pris pour bon : tout recommence au lancement suivant. En cas d'échec (disque plein…), l'application s'ouvre quand même et le dit.
  - Copié : la base de la page (discussions, réglages, clés), le stockage local, ce qui a été accepté (`accords.json`), les dépôts connus, les points de retour, les skills, les documentations, les langues, la session du navigateur intégré, `Local State` (la clé qui déchiffre ce que l'ordinateur garde chiffré). Pas copié : les caches, les verrous, les journaux, ce qui ne vaut que pour une séance.
  - Les très gros fichiers (IA et voix téléchargées, points de retour) ne sont pas doublés : le disque les partage entre les deux dossiers (lien physique), ce qui est immédiat et ne prend pas de place. Supprimer une IA dans une application ne la retire pas de l'autre. Si le disque ne sait pas le faire, on copie jusqu'à 512 Mo ; au-delà, ce rangement-là n'est pas repris, et l'application le dit (les IA se téléchargent à nouveau).
  - Les chemins écrits dans nos fichiers (la clé du serveur loué, `ssh.conf`) suivent le nouveau dossier. Les worktrees et les dépôts sont ailleurs sur le disque : ils ne bougent pas.
- Une IA ne lit ni le dossier de Working Bob, ni l'ancien (`atelier.js`).
- Le lien `thanksbob://` (retour d'une connexion) est demandé par les deux applications : l'ordinateur l'envoie à la dernière qui l'a demandé. Working Bob le redemande donc au moment d'ouvrir le navigateur (`dehors`, `principal.js`) : le retour revient à celle qui a commencé. Si l'autre application le redemande entre-temps, il peut encore s'y perdre : pour en finir, il faudra un lien par application, et que la page de retour (`SITE`, dans le dépôt de Thanks Bob) choisisse le bon.
- Essais : `WORKINGBOB_DONNEES` choisit le dossier, `WORKINGBOB_ANCIEN` l'ancien, `WORKINGBOB_ANCIEN_CHOIX` la réponse à la question de reprise.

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
