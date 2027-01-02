![Working Bob](logo/working-bob/nom-sur-clair.png)

# Working Bob

L'IA qui code avec vous.

[Télécharger pour ordinateur](https://thanksbob.app/#bureau) · [Voir le site](https://thanksbob.app/)

Working Bob est l'application pour développer avec des IA : elles travaillent sur vos dépôts, dans un worktree si vous le voulez, à plusieurs en même temps, et rien ne s'écrit ni ne se lance hors de l'accès que vous leur donnez. Il existe pour Windows, Linux et Mac. Les discussions, les souvenirs et les documents restent sur l'ordinateur ; les messages partent chez l'IA que vous avez reliée (votre compte, votre clé, votre serveur), ou restent sur l'appareil avec une IA installée.

L'application Thanks Bob a son propre dépôt, `thanksbob-appPC`. Le site https://thanksbob.app/ aussi : `thanksbob-site`.

| Dossier | Contenu |
|---|---|
| `bureau` | L'application pour Windows et Linux (x64 ; Linux : paquet `.deb`, pour Debian et Ubuntu) : l'ordinateur, les fichiers, les commandes, les mises à jour |
| `docs` | L'écran de l'application, embarqué dans `bureau` |
| `apple` | Working Bob pour Mac (macOS 26) |
| `docs/admin` | Back office des comptes |
| `supabase` | Comptes, abonnement et relais des grandes IA |
| `hebergement` | Votre propre serveur de grandes IA |
| `tests`, `outils` | Essais automatiques, petits outils |
| `logo`, `bob3d` | Logo, icônes, et Bob en 3D |

Pour l'essayer depuis le dossier : `cd bureau && npm ci && npm start`.

## Composants

| Rôle | Projet | Licence |
|---|---|---|
| Moteur d'IA | [wllama](https://github.com/ngxson/wllama) (llama.cpp) | MIT |
| Lecture des PDF | [PDF.js](https://github.com/mozilla/pdf.js) | Apache 2.0 |
| Lecture des photos | [Tesseract.js](https://github.com/naptha/tesseract.js) | Apache 2.0 |
| Modèles proposés | Qwen3.5, Qwen3-VL, Qwen2.5 Coder, Ministral 3, Gemma 4, SmolLM3, Luciole, MiniCPM5, Granite 4.1, Apertus, EuroLLM | Apache 2.0 |
| Modèle proposé | Phi-4 mini | MIT |

## Fichiers et applications

- Fichiers lus sur l'appareil : PDF, Word, Excel, PowerPoint, OpenDocument, EPUB, ZIP, mails (.eml), calendriers (.ics), photos (iPhone compris), audio et vidéo.
- Applications reliées directement, sans serveur intermédiaire : voir [CONNEXIONS.md](CONNEXIONS.md).
- Composants ajoutés : Transformers.js (Apache 2.0), ONNX Runtime Web (MIT), Whisper (Apache 2.0, téléchargé au premier enregistrement), fflate (MIT), libheif-js (LGPL 3.0, fichier séparé `docs/moteur/heic.js`, sources : https://github.com/catdad-experiments/libheif-js). Licences dans `docs/moteur/`.
- Comptes (Supabase : mail, Google, Apple), les mêmes que ceux de Thanks Bob : voir [COMPTES.md](COMPTES.md).
- Back office pour voir et gérer les comptes : voir [BACKOFFICE.md](BACKOFFICE.md).
- Abonnement facultatif aux grandes IA (Supabase, Stripe, OVHcloud) : voir [ABONNEMENT.md](ABONNEMENT.md). Code dans `supabase/`.
- Votre propre serveur pour ces grandes IA, et ce que l'application attend encore d'une adresse en ligne : voir [HEBERGEMENT.md](HEBERGEMENT.md). Fichiers dans `hebergement/`.
- Recherche sur Internet : l'appareil interroge directement Exa, ou Parallel si Exa ne répond pas, sans compte ni clé chez eux. Seuls les mots cherchés partent, sans adresse mail, lien ni long numéro. Leurs accès gratuits sont limités ; au-delà d'un usage léger, il faudra une clé derrière un serveur. Code dans `docs/js/web.js`.
- Polices : Outfit pour le logo et Atkinson Hyperlegible Next pour le texte, toutes deux sous licence OFL 1.1. Licences dans `logo/police/OFL.txt` et `docs/polices/OFL-atkinson.txt`.
- Logos des applications (`docs/img/apps/`) : marques de leurs propriétaires, affichées seulement pour les reconnaître.

## Langues

Français, anglais, espagnol, allemand, japonais et coréen. Les textes s'écrivent en français dans le code, puis se traduisent :

- écran de l'application et menus : L`texte` dans le code, traductions dans `docs/js/langues/`. `node outils/langues.mjs` dit ce qui manque.
- application Mac : `apple/ThanksBob/Localizable.xcstrings`.

## Droits

Les IA proposées sont open source : chacune indique son éditeur et sa licence dans l'application. L'application Working Bob, elle, ne l'est pas : elle n'est distribuée sous aucune licence libre et reste la propriété de ses auteurs, comme le nom, le logo et le personnage de Bob.

Les composants d'autres auteurs gardent leur licence : fichiers `LICENCE-*` de `docs/moteur`, et `OFL-*.txt` pour les polices.

## Travailler à plusieurs

Les règles sont dans `CLAUDE.md` : une branche par session, réunion avec `main` avant chaque envoi, numéro de version choisi à la réunion. `node outils/reunir.mjs` aide à régler les conflits.

## Essais

Il faut Node 22.18 ou plus récent.

    npm test            # règles du relais, mise en forme des réponses, cohérence des fichiers, synchronisation, traductions
    npm run essai       # les écrans de l'application dans un vrai navigateur, avec un serveur d'IA factice

`npm run essai` demande Playwright (`npm install`, puis `npx playwright install chromium`). Les deux tournent à chaque envoi sur GitHub (`.github/workflows/essais.yml`). Les essais de la vraie application sont dans `bureau/` (`essai*.js`, liste dans `CLAUDE.md`) et tournent dans `.github/workflows/bureau.yml`.
