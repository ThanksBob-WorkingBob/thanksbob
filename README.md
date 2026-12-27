![Thanks Bob](logo/logo-sur-prune/principal.png)

# Thanks Bob

L'IA open source, pour tous.

**[Ouvrir l'application](https://mcofirty.github.io/thanksbob/)** · [Voir le site](https://mcofirty.github.io/thanksbob/site/)

L'IA s'installe dans le navigateur et répond sur l'appareil, même sans Internet. Les discussions, les souvenirs et les documents restent sur l'appareil. On peut aussi relier son propre serveur compatible OpenAI (Ollama, vLLM, hébergeur) : les messages lui sont alors envoyés.

L'application Apple (dossier `apple`) affiche cette même application web dans une fenêtre native. Elle est compilée par GitHub, pas encore essayée sur un vrai appareil ni publiée.

| Dossier | Contenu |
|---|---|
| `docs` | Application web |
| `docs/site` | Site vitrine |
| `docs/admin` | Back office des comptes |
| `supabase` | Comptes, abonnement et relais des grandes IA |
| `hebergement` | Votre propre serveur de grandes IA |
| `tests`, `outils` | Essais automatiques, petits outils |
| `apple` | Application iPhone, iPad et Mac (iOS 26, macOS 26), qui affiche l'application web |
| `logo` | Logo, icônes et guide |

## Composants

| Rôle | Projet | Licence |
|---|---|---|
| Moteur d'IA | [wllama](https://github.com/ngxson/wllama) (llama.cpp) | MIT |
| Lecture des PDF | [PDF.js](https://github.com/mozilla/pdf.js) | Apache 2.0 |
| Lecture des photos | [Tesseract.js](https://github.com/naptha/tesseract.js) | Apache 2.0 |
| Modèles proposés | Qwen3.5, Ministral 3, Gemma 4, SmolLM3 | Apache 2.0 |

Essayer en local : `python3 -m http.server -d docs`, puis ouvrir `http://localhost:8000`.

## Fichiers et applications

- Fichiers lus sur l'appareil : PDF, Word, Excel, PowerPoint, OpenDocument, EPUB, ZIP, mails (.eml), calendriers (.ics), photos (iPhone compris), audio et vidéo.
- Applications reliées directement depuis le navigateur, sans serveur intermédiaire : voir [CONNEXIONS.md](CONNEXIONS.md).
- Composants ajoutés : Transformers.js (Apache 2.0), ONNX Runtime Web (MIT), Whisper (Apache 2.0, téléchargé au premier enregistrement), fflate (MIT), libheif-js (LGPL 3.0, fichier séparé `docs/moteur/heic.js`, sources : https://github.com/catdad-experiments/libheif-js). Licences dans `docs/moteur/`.
- Comptes Thanks Bob (Supabase : mail, Google, Apple) : voir [COMPTES.md](COMPTES.md).
- Back office pour voir et gérer les comptes : voir [BACKOFFICE.md](BACKOFFICE.md).
- Abonnement facultatif aux grandes IA (Supabase, Stripe, OVHcloud) : voir [ABONNEMENT.md](ABONNEMENT.md). Code dans `supabase/`.
- Votre propre serveur pour ces grandes IA : voir [HEBERGEMENT.md](HEBERGEMENT.md). Fichiers dans `hebergement/`.
- Recherche sur Internet et comparaison de produits : l'appareil interroge directement Exa, ou Parallel si Exa ne répond pas, sans compte ni clé chez eux. Dans l'application, elle demande un compte Thanks Bob quand les comptes sont activés ([COMPTES.md](COMPTES.md)). Seuls les mots cherchés partent, sans adresse mail, lien ni long numéro. Leurs accès gratuits sont limités ; au-delà d'un usage léger, il faudra une clé derrière un serveur. Code dans `docs/js/web.js`.
- Polices : Outfit pour les titres du site et le logo, Atkinson Hyperlegible Next pour le texte, toutes deux sous licence OFL 1.1. Licences dans `docs/site/OFL-outfit.txt` et `docs/polices/OFL-atkinson.txt`.
- Logos des applications (`docs/img/apps/`) : marques de leurs propriétaires, affichées seulement pour les reconnaître.

## Droits

Les IA proposées sont open source (licence Apache 2.0). L'application Thanks Bob, elle, ne l'est pas : son code est public pour que chacun puisse le lire et vérifier ce qu'elle fait, mais il n'est distribué sous aucune licence libre. Il reste la propriété de ses auteurs, comme le nom, le logo et le personnage de Bob.

Les composants d'autres auteurs gardent leur licence : fichiers `LICENCE-*` de `docs/moteur`, et `OFL-*.txt` pour les polices.

## Essais

Il faut Node 22 ou plus récent.

    npm test            # règles du relais, mise en forme des réponses, profil enfant, cohérence des fichiers
    npm run essai       # l'application dans un vrai navigateur, avec un serveur d'IA factice

`npm run essai` demande Playwright (`npm install`, puis `npx playwright install chromium`). Les deux tournent à chaque envoi sur GitHub (`.github/workflows/essais.yml`).

Après un changement du catalogue (`docs/js/modeles.js`), `npm run site` remet à jour la liste des IA du site. Après l'ajout d'un fichier à l'application, ajoutez-le à `COQUILLE` dans `docs/sw.js` : un essai le rappelle.
