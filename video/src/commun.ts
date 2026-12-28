import {useEffect, useState} from 'react';
import {continueRender, delayRender} from 'remotion';
import outfit from '../../docs/site/outfit.woff2';

// Les couleurs du site (docs/site/site.css).
export const MARQUE = '#1433ff';
export const NUIT = '#080a17';
export const ENCRE = '#0b0d1a';
export const PALE = '#c9d3ff';

export const melange = (a: number, b: number, t: number) => a + (b - a) * t;

// La vidéo attend la police Outfit avant de dessiner la première image.
export const usePolice = () => {
  const [attente] = useState(() => delayRender('Police Outfit'));
  useEffect(() => {
    const police = new FontFace('Outfit', `url(${outfit}) format("woff2")`, {weight: '600'});
    police.load().then(() => {
      document.fonts.add(police);
      continueRender(attente);
    });
  }, [attente]);
};
