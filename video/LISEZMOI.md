# Vidéos

Les vidéos de Thanks Bob pour les réseaux sociaux, faites avec [Remotion](https://www.remotion.dev) : chaque vidéo est un fichier de code dans `src/`.

- `Presentation` : 5 secondes, sans son. Bob et le logo, puis l'iPhone avec « Gratuit. Même sans Internet. », puis l'écran bleu avec le slogan.
- `Decouverte` : 20 secondes, avec musique et bruitages. Bob salue, écrit un message d'anniversaire, explique un courrier, répond sans Internet et garde tout sur l'appareil, puis l'écran bleu avec le slogan. L'écran de discussion de l'application est redessiné dans l'iPhone (`src/Iphone.tsx`) ; les réponses de Bob y sont des exemples écrits pour la vidéo.

Les deux sont verticales (1080 × 1920), pour TikTok, Reels et Shorts. Les images et la police sont lues dans `docs/`, sans copie ici. Bob est animé avec les mêmes couches que dans l'application (`src/Bob.tsx`).

```bash
npm install
```

Voir et régler les vidéos dans le navigateur :

```bash
npm run apercu
```

Fabriquer les fichiers dans `sortie/` :

```bash
npm run rendu
```

```bash
npm run rendu-20s
```

## Musique et bruitages

`sons.mjs` les fabrique avec [ElevenLabs](https://elevenlabs.io) dans `public/sons/`, à partir des descriptions écrites en haut du fichier. Il faut une clé ElevenLabs, et la musique demande un abonnement payant.

```bash
ELEVENLABS_API_KEY=... npm run sons
```

Un son déjà fabriqué est gardé. Pour en refaire un seul, par exemple le rire :

```bash
ELEVENLABS_API_KEY=... npm run sons rire
```

Le moment et le volume de chaque son se règlent dans `src/Sons.tsx`. Tant qu'un son manque, la vidéo se fait sans lui.

Remotion est gratuit pour une personne seule ou une entreprise de trois personnes au plus ; au-delà, il faut une licence payante.
