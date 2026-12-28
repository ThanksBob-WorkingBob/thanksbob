import {Audio, Sequence, getStaticFiles, interpolate, useVideoConfig} from 'remotion';
import {AVION, BLEU, DEMANDE_1, DEMANDE_2, DOCUMENT, ECRIRE, FIN_1, IPHONE, PRIVE, REPONSE_1, REPONSE_2, TOUCHE} from './temps';

// La musique et les bruitages, fabriqués avec ElevenLabs par sons.mjs dans public/sons/.
// Un son qui manque est simplement passé : la vidéo se fait quand même, sans lui.
// Chaque bruitage : son nom, l'image où il commence, son volume, et sa vitesse s'il faut le rendre plus aigu.
const BRUITAGES: [string, number, number, number?][] = [
  ['pop', 2, 0.8],
  ['coucou', 16, 0.75],
  ['glisse', IPHONE - 2, 0.5],
  ['touche', TOUCHE, 0.7],
  ['glisse', ECRIRE - 2, 0.3, 1.3],
  ['envoi', DEMANDE_1, 0.7],
  ['ecrit', REPONSE_1, 0.45],
  ['rire', FIN_1 + 4, 0.7],
  ['glisse', DOCUMENT - 2, 0.3, 1.3],
  ['papier', DOCUMENT + 4, 0.7],
  ['envoi', DEMANDE_2, 0.7],
  ['ecrit', REPONSE_2, 0.45],
  ['coupe', AVION + 12, 0.7],
  ['surprise', AVION + 18, 0.75],
  ['rire', AVION + 46, 0.6, 1.08],
  ['cadenas', PRIVE, 0.8],
  ['vague', BLEU - 8, 0.65],
  ['etoile', BLEU + 6, 0.75],
  ['pop', BLEU + 23, 0.6, 1.15],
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
          volume={(i) => 0.55 * interpolate(i, [0, 6, durationInFrames - 16, durationInFrames - 1], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}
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
