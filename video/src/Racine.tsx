import {Composition} from 'remotion';
import {Decouverte} from './Decouverte';
import {Presentation} from './Presentation';

// Vidéos verticales pour TikTok, Reels et Shorts, à 30 images par seconde.
export const Racine = () => (
  <>
    <Composition id="Presentation" component={Presentation} width={1080} height={1920} fps={30} durationInFrames={150} />
    <Composition id="Decouverte" component={Decouverte} width={1080} height={1920} fps={30} durationInFrames={600} />
  </>
);
