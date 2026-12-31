# Les fichiers du moteur

Ces fichiers viennent tels quels des paquets publiés sur npm. Les versions ci-dessous ont été retrouvées en comparant chaque fichier, octet pour octet, avec le paquet (décembre 2026).

| Fichier | Paquet npm | Version | Fichier dans le paquet |
|---|---|---|---|
| `wllama.js`, `wllama.wasm` | `@wllama/wllama` | 4.1.0 | `esm/index.min.js`, `esm/wasm/wllama.wasm` |
| `compat.wasm` | `@wllama/wllama-compat` | 4.1.0 | `wasm/wllama.wasm` |
| `pdf.js`, `pdf-worker.js` | `pdfjs-dist` | 6.5.438 | `legacy/build/pdf.min.mjs`, `legacy/build/pdf.worker.min.mjs` |
| `ocr/tesseract.js`, `ocr/worker.js` | `tesseract.js` | 7.0.0 | `dist/tesseract.esm.min.js`, `dist/worker.min.js`, sans la ligne de carte du code source |
| `ocr/tesseract-core-*.wasm.js` | `tesseract.js-core` | 7.0.0 | mêmes noms |
| `ocr/fra.traineddata.gz` | données du français pour Tesseract | origine non notée | |
| `zip.js` | `fflate` | 0.8.4 | `esm/browser.js` |
| `heic.js` | `libheif-js` | 1.23.7 | `libheif-wasm/libheif-bundle.mjs` |
| `ecoute/ort-wasm-simd-threaded.*`, `ecoute/ort.wasm.min.mjs` | `onnxruntime-web` | 1.31.0-dev.20260914-8d85527a0 | `dist/` (le second sans la ligne de carte du code source), la version demandée par `@huggingface/transformers` 4.3.2 |

Transformers.js lui-même (4.3.2) n'est pas dans le dépôt : `docs/js/ecoute.js` le télécharge chez jsDelivr au premier enregistrement, et le refuse si son empreinte a changé.

Parakeet TDT 0.6B v3 (NVIDIA, CC BY 4.0) n'est pas dans le dépôt non plus : `docs/js/parakeet.js` le télécharge chez Hugging Face (`istupakov/parakeet-tdt-0.6b-v3-onnx`, version figée) quand la personne le demande, et vérifie ses empreintes.

Les voix gratuites de Bob non plus : `docs/js/voix-locale.js` les télécharge chez Hugging Face quand la personne le demande, versions figées et empreintes dans `docs/js/voix-liste.js`. Français : Pocket TTS de Kyutai (`Vincweb/pocket-tts-french-onnx`, CC BY 4.0). Anglais : Phonon 31M de Gradium (`onnx-community/phonon-31m-en-ONNX`, Apache 2.0).

## Mettre un fichier à jour

1. Remplacez le fichier par celui du nouveau paquet, et corrigez la ligne du tableau.
2. Lancez `npm run empreintes`. Le relevé `empreintes.json` est refait, et le cache du moteur change de nom dans `docs/sw.js` : les appareils déjà installés reprennent alors les nouveaux fichiers.
3. Lancez `npm test` et `npm run essai`.
