import {Composition} from 'remotion';
import {Presentation} from './Presentation';

// Vidéo verticale pour TikTok, Reels et Shorts : 5 secondes à 30 images par seconde.
export const Racine = () => (
  <Composition id="Presentation" component={Presentation} width={1080} height={1920} fps={30} durationInFrames={150} />
);
