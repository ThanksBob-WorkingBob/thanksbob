![Thanks Bob](logo/logo-sur-prune/principal.png)

# Thanks Bob

L'IA open source, pour tous.

**[Ouvrir l'application](https://mcofirty.github.io/thanksbob/)**

L'IA s'installe dans le navigateur et répond sur l'appareil, même sans Internet. Les discussions, les souvenirs et les documents restent sur l'appareil. On peut aussi relier son propre serveur compatible OpenAI (Ollama, vLLM, hébergeur) : les messages lui sont alors envoyés.

Dans l'application Apple, les réponses et l'installation des modèles sont encore simulées.

| Dossier | Contenu |
|---|---|
| `docs` | Application web |
| `apple` | Application iPhone, iPad et Mac (iOS 26, macOS 26) |
| `logo` | Logo, icônes et guide |

## Composants

| Rôle | Projet | Licence |
|---|---|---|
| Moteur d'IA | [wllama](https://github.com/ngxson/wllama) (llama.cpp) | MIT |
| Lecture des PDF | [PDF.js](https://github.com/mozilla/pdf.js) | Apache 2.0 |
| Lecture des photos | [Tesseract.js](https://github.com/naptha/tesseract.js) | Apache 2.0 |
| Modèles proposés | Qwen3.5, Ministral 3, Gemma 4, SmolLM3 | Apache 2.0 |

Essayer en local : `python3 -m http.server -d docs`, puis ouvrir `http://localhost:8000`.
