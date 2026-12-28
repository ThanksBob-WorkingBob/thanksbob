import {Audio, Sequence, getStaticFiles, interpolate, useVideoConfig} from 'remotion';
import {AVION, BLEU, ECRANS, IPHONE, PRIVE, TOUCHES} from './temps';

// La musique et les bruitages, fabriqués avec ElevenLabs par sons.mjs dans public/sons/.
// Un son qui manque est simplement passé : la vidéo se fait quand même, sans lui.
// Chaque bruitage : son nom, l'image où il commence, son volume, et sa vitesse s'il faut le rendre plus aigu.
const BRUITAGES: [string, number, number, number?][] = [
  ['pop', 2, 0.9],
  ['coucou', 16, 0.8],
  ['glisse', IPHONE - 2, 0.55],
  // Les quatre boutons montent d'un ton à chaque fois.
  ['touche', TOUCHES[0], 0.8, 1],
  ['touche', TOUCHES[1], 0.8, 1.12],
  ['touche', TOUCHES[2], 0.8, 1.26],
  ['touche', TOUCHES[3], 0.8, 1.5],
  ['coupe', AVION + 14, 0.75],
  ['surprise', AVION + 20, 0.8],
  ['rire', AVION + 50, 0.8],
  ['cadenas', PRIVE, 0.85],
  ['glisse', ECRANS, 0.55],
  ['rire', ECRANS + 6, 0.6, 1.08],
  ['vague', BLEU - 8, 0.7],
  ['etoile', BLEU + 6, 0.8],
  ['pop', BLEU + 23, 0.7, 1.15],
];

export const Sons = () => {
  const {durationInFrames} = useVideoConfig();
  const fichiers = getStaticFiles();
  const son = (nom: string) => fichiers.find((f) => f.name === `sons/${nom}.mp3`)?.src ?? null;
  const musique = son('musique');
  return (
    <>
      {musique ? (
        <Audio
          src={musique}
          // La musique reste sous les bruitages et s'éteint sur la dernière demi-seconde.
          volume={(i) => 0.5 * interpolate(i, [0, 6, durationInFrames - 16, durationInFrames - 1], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}
        />
      ) : null}
      {BRUITAGES.map(([nom, image, volume, vitesse = 1], i) => {
        const src = son(nom);
        return src ? (
          <Sequence key={i} from={image} layout="none">
            <Audio src={src} volume={volume} playbackRate={vitesse} />
          </Sequence>
        ) : null;
      })}
    </>
  );
};
