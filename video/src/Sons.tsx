import {Audio, Sequence, getStaticFiles, interpolate, useVideoConfig} from 'remotion';
import {AVION, BLEU, DEMANDE_1, DEMANDE_2, DOCUMENT, ECRIRE, FIN_1, FIN_2, IPHONE, PRIVE, REPONSE_1, REPONSE_2, TOUCHE} from './temps';

// La musique et les bruitages, fabriqués avec ElevenLabs par sons.mjs dans public/sons/.
// Un son qui manque est simplement passé : la vidéo se fait quand même, sans lui.
// Chaque bruitage : son nom, l'image où il commence, son volume, et sa vitesse s'il faut le rendre plus aigu.
// Les volumes restent bas : la musique est calme, les bruitages ne font que souligner l'image, comme dans une publicité haut de gamme.
// GENERAL monte ou baisse tout d'un coup : à 1,5 la vidéo est à environ -17 LUFS, le niveau habituel des réseaux sociaux.
const GENERAL = 1.5;
// BRUITS règle tous les bruitages ensemble, sans toucher à la musique : 0,5 les met à la moitié des volumes de la liste.
const BRUITS = 0.5;
// Les sons graves et pleins (apparition, coupe, étoile) ont un volume plus petit : à hauteur égale ils paraissent bien plus forts.
const BRUITAGES: [string, number, number, number?][] = [
  ['apparition', 0, 0.14],
  ['glisse', IPHONE - 3, 0.34],
  ['touche', TOUCHE, 0.4],
  ['glisse', ECRIRE - 2, 0.18, 1.25],
  ['envoi', DEMANDE_1, 0.35],
  ['ecrit', REPONSE_1, 0.22],
  ['accord', FIN_1 + 3, 0.36],
  ['glisse', DOCUMENT - 2, 0.24, 1.15],
  ['envoi', DEMANDE_2, 0.35],
  ['ecrit', REPONSE_2, 0.22],
  ['accord', FIN_2 + 3, 0.36],
  ['coupe', AVION + 12, 0.17],
  ['cadenas', PRIVE + 2, 0.45],
  ['vague', BLEU - 22, 0.34],
  ['etoile', BLEU + 6, 0.24],
  ['touche', BLEU + 24, 0.3, 0.9],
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
            <Audio src={src} volume={GENERAL * BRUITS * volume} playbackRate={vitesse} />
          </Sequence>
        ) : null;
      })}
    </>
  );
};
