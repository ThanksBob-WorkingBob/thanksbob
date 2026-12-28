import {Audio, Sequence, getStaticFiles, interpolate, useVideoConfig} from 'remotion';
import {AVION, BLEU, DEMANDE_1, DEMANDE_2, DOCUMENT, ECRIRE, FIN_1, IPHONE, PRIVE, REPONSE_1, REPONSE_2, TOUCHE} from './temps';

// La musique et les bruitages, fabriqués avec ElevenLabs par sons.mjs dans public/sons/.
// Un son qui manque est simplement passé : la vidéo se fait quand même, sans lui.
// Chaque bruitage : son nom, l'image où il commence, son volume, et sa vitesse s'il faut le rendre plus aigu.
// Les volumes restent bas : la musique est calme, les bruitages ne font que souligner l'image.
// GENERAL monte ou baisse tout d'un coup : à 1,35 la vidéo est à environ -16 LUFS, le niveau habituel des réseaux sociaux.
const GENERAL = 1.35;
const BRUITAGES: [string, number, number, number?][] = [
  ['pop', 2, 0.4],
  ['coucou', 16, 0.45],
  ['glisse', IPHONE - 2, 0.35],
  ['touche', TOUCHE, 0.4],
  ['glisse', ECRIRE - 2, 0.2, 1.3],
  ['envoi', DEMANDE_1, 0.4],
  ['ecrit', REPONSE_1, 0.25],
  ['rire', FIN_1 + 4, 0.4],
  ['glisse', DOCUMENT - 2, 0.2, 1.3],
  ['papier', DOCUMENT + 4, 0.4],
  ['envoi', DEMANDE_2, 0.4],
  ['ecrit', REPONSE_2, 0.25],
  ['coupe', AVION + 12, 0.4],
  ['surprise', AVION + 18, 0.45],
  ['rire', AVION + 46, 0.35, 1.08],
  ['cadenas', PRIVE, 0.5],
  ['vague', BLEU - 8, 0.45],
  ['etoile', BLEU + 6, 0.5],
  ['pop', BLEU + 23, 0.35, 1.15],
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
          // La musique reste sous les bruitages et s'éteint doucement sur la dernière seconde et demie.
          volume={(i) => GENERAL * 0.6 * interpolate(i, [0, 4, durationInFrames - 44, durationInFrames - 2], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}
        />
      ) : null}
      {BRUITAGES.map(([nom, image, volume, vitesse = 1], i) => {
        const src = son(nom);
        return src ? (
          <Sequence key={i} from={image} layout="none">
            <Audio src={src} volume={GENERAL * volume} playbackRate={vitesse} />
          </Sequence>
        ) : null;
      })}
    </>
  );
};
