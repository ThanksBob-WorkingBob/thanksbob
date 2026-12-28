import type {CSSProperties} from 'react';
import {Img} from 'remotion';
// Les mêmes couches que dans l'application (docs/js/bob.js) : le corps, le bras droit et les visages.
import corps from '../../docs/img/bob-corps.webp';
import pieces from '../../docs/img/bob-pieces.webp';
import visages from '../../docs/img/bob-visages.webp';

// Le carré du visage, et le fondu qui le mêle au pelage sur ses bords.
const FONDU =
  'linear-gradient(90deg, transparent 1.6%, #000 6.4%, #000 93.6%, transparent 98.4%), linear-gradient(180deg, transparent 3.1%, #000 7.8%, #000 92.2%, transparent 96.9%)';

const Visage = ({image, colonne, ligne, lignes, force, largeur}: {image: string; colonne: number; ligne: number; lignes: number; force: number; largeur: number}) => {
  if (force < 0.01) return null;
  const c = 0.32 * largeur;
  return (
    <div
      style={{
        position: 'absolute',
        left: 0.335 * largeur,
        top: 0.3 * largeur,
        width: c,
        height: c,
        overflow: 'hidden',
        opacity: force,
        maskImage: FONDU,
        maskComposite: 'intersect',
        WebkitMaskImage: FONDU,
        WebkitMaskComposite: 'source-in',
      }}
    >
      <Img src={image} style={{position: 'absolute', left: -colonne * c, top: -ligne * c, width: 2 * c, height: lignes * c, maxWidth: 'none'}} />
    </div>
  );
};

type Props = {
  largeur: number;
  // Angle du bras droit, comme dans l'application : 0 au repos, 1,75 quand il montre ce qui est en dessous.
  bras?: number;
  surprise?: number;
  clin?: number;
  pense?: number;
  rire?: number;
  style?: CSSProperties;
};

export const Bob = ({largeur, bras = 0, surprise = 0, clin = 0, pense = 0, rire = 0, style}: Props) => {
  const c = 0.32 * largeur;
  return (
    <div style={{position: 'absolute', width: largeur, height: largeur, ...style}}>
      <Img src={corps} style={{position: 'absolute', left: 0, top: -0.05 * largeur, width: 1.05 * largeur, height: 1.05 * largeur, maxWidth: 'none'}} />
      <Visage image={visages} colonne={1} ligne={0} lignes={2} force={surprise} largeur={largeur} />
      <Visage image={visages} colonne={0} ligne={1} lignes={2} force={clin} largeur={largeur} />
      <Visage image={visages} colonne={1} ligne={1} lignes={2} force={pense} largeur={largeur} />
      <Visage image={pieces} colonne={1} ligne={0} lignes={1} force={rire} largeur={largeur} />
      <div
        style={{
          position: 'absolute',
          left: 0.6 * largeur,
          top: 0.37 * largeur,
          width: c,
          height: c,
          overflow: 'hidden',
          // Comme dans l'application : la marge vide du bras est coupée, pour que le visage voisin ne déborde pas.
          clipPath: 'inset(6%)',
          transformOrigin: `${((0.7318 - 0.6) / 0.32) * 100}% ${((0.5573 - 0.37) / 0.32) * 100}%`,
          transform: `rotate(${bras}rad)`,
        }}
      >
        <Img src={pieces} style={{position: 'absolute', left: 0, top: 0, width: 2 * c, height: c, maxWidth: 'none'}} />
      </div>
    </div>
  );
};
