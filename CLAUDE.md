# Thanks Bob : règles de travail

Chaque session de Claude Code lit ce fichier. Il dit comment travailler ici à plusieurs sans se gêner.

## Une session, une branche

- N'envoyez rien sur `main` directement. Travaillez sur une branche, puis proposez une pull request : les essais y tournent avant la réunion.
- Avant de commencer, puis avant chaque envoi : `git fetch origin main` et `git merge origin/main`. Une branche qui attend coûte une réunion de plus chaque jour.
- En cas de conflit : `node outils/reunir.mjs`. Il réunit seul les lignes changées à deux endroits différents. Ce qui reste se règle à la main.
- Un changement qui touche tout le code (un mot renommé partout, tous les textes étiquetés) se fait seul, d'une traite, et se réunit le jour même. C'est lui qui cause le plus de conflits.

## Numéro de version

- Thanks Bob, Working Bob et le site ont chacun leur numéro, et chacun avance de son côté (demande du propriétaire). Thanks Bob : `VERSION`. Working Bob : `VERSION_WB`. Les deux sont dans `docs/js/config.js`, et `V` (`docs/sw.js`) les reprend, un essai le vérifie. Site : `docs/site/version.json`.
- Les deux applications partagent leur code. Un changement fait avancer celle où il se voit ; s'il se voit dans les deux, les deux avancent. L'application Apple suit `VERSION`. Un numéro ne redescend jamais : une application installée refuse une version plus basse.
- Un changement dans `docs/site/` ou `outils/site/` ne fait avancer que le numéro du site ; un changement dans le reste de `docs/`, `bureau/` ou `apple/`, que ceux des applications. Les essais, les outils et les notes n'en font avancer aucun.
- Il s'écrit A.B.C (demande du propriétaire). **A** : grand changement (application refaite, nouvelle application, façon de s'en servir qui change). **B** : nouvelle fonction. **C** : corrections seulement. Quand un chiffre monte de 1, ceux de droite reviennent à 0 : après 0.70.1, une fonction donne 0.71.0, une correction 0.70.2.
- Le numéro se choisit au moment de la réunion avec `main` : celui de `main`, avec A, B ou C augmenté de 1. C'est la session qui juge si le changement est grand, sans demander au propriétaire (sa décision) : elle dit pourquoi dans la pull request. Plusieurs B qui, ensemble, changent l'application valent un A. Deux contenus différents ne portent jamais le même numéro. Sur une pull request, `outils/version.mjs` les vérifie ; avant : `node outils/version.mjs origin/main`.

## Avant d'envoyer

    npm test                                    # règles, cohérence des fichiers, traductions
    npm run essai                               # l'application dans un vrai navigateur
    (cd bureau && xvfb-run -a node essai.js)    # si bureau/ ou le démarrage ont changé
    (cd bureau && xvfb-run -a node essai-code.js)    # si Working Bob a changé
    (cd bureau && xvfb-run -a node essai-wb.js)      # si le démarrage de l'une des deux applications a changé

`npm run essai` demande Playwright (`npm install`). Ne retirez pas un essai pour passer au vert : corrigez, ou dites ce qui ne passe pas.

## Où mettre les choses

- `docs/js/app.js` : démarrage, écrans, réponses. Les actions des boutons sont rangées par sujet dans `docs/js/actions-*.js` (compte, synchronisation, applications reliées, fichiers et voix, IA, profils). Une nouvelle action va dans le fichier de son sujet.
- Un fichier ajouté à l'application s'ajoute aussi à `COQUILLE` dans `docs/sw.js`.
- Textes : en français dans le code, entre L`…`. Leurs traductions sont dans `docs/js/langues/` ; `node outils/langues.mjs` dit ce qui manque.
- Site : pages françaises dans `docs/site/`, traductions dans `outils/site/`. `node outils/site.mjs` refait les pages des autres langues ; `npm run site` remet la liste des IA à jour après un changement du catalogue. Les images du site montrent l'application Xcode, en Liquid Glass, dans un MacBook (demande du propriétaire) : la branche `claude/photos-mac` les refait dans les six langues (`apple/photos-site/`), à chaque envoi sur cette branche. N'y remettez pas de captures de l'application web.
- Deux adresses : l'application est sur `app.thanksbob.app` (ce dépôt, dossier `docs/`, adresse dans `docs/CNAME`), le site sur `thanksbob.app`. Le site reste écrit ici, dans `docs/site/` ; le dépôt `thanksbob-app` le prépare avec `outils/vitrine.mjs` et le publie, dans l'heure qui suit un changement sur `main`. Pour aller plus vite : dans ce dépôt, « Actions », « Site », « Run workflow ». Du site vers l'application, écrivez l'adresse complète. Deux fichiers de `docs/img/` et `docs/site/img/` ne portent pas le même nom : un essai le vérifie.
- La version Mac à installer est en pause (demande du propriétaire) tant que le compte Apple Developer n'est pas payé : elle ne se fabrique plus à chaque version, et ne se relance que si le propriétaire le demande. `.github/workflows/bureau.yml`, travail « mac », dit comment reprendre.
- Sur l'ordinateur, Working Bob est une application à part, installée à côté de Thanks Bob (`bureau/workingbob.cjs`, `bureau/essai-wb.js`). Aucune des deux ne se change en l'autre. L'application web, elle, passe de Thanks Bob à Working Bob et inversement, avec son interrupteur (choix du propriétaire).
- Aucun script écrit dans une page HTML, aucun `onclick` : les pages n'acceptent que des fichiers de script.

## À ne pas faire

- Aucune clé secrète dans le dépôt : il est public.
- Pas de lien vers le dépôt ni de mention du code dans le site ou l'application. Les IA sont open source, pas l'application : n'ajoutez pas de licence libre.
- L'abonnement reste fermé (`ABONNEMENT = false`) tant que le propriétaire ne demande pas de l'ouvrir.
- La page des mentions légales n'est liée nulle part tant qu'elle contient « À COMPLÉTER ».
