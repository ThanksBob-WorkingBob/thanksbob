import {useEffect, useState} from 'react';
import {AbsoluteFill, Easing, Img, continueRender, delayRender, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
// Les images et la police viennent du site et de l'application, pour ne pas les avoir en double.
import bob from '../../docs/img/bob.webp';
import logo from '../../docs/site/img/logo.svg';
import iphone from '../../docs/site/img/iphone-accueil.webp';
import outfit from '../../docs/site/outfit.woff2';

const MARQUE = '#1433ff';
const NUIT = '#080a17';
const PALE = '#c9d3ff';

// Trois temps : Bob et le logo, puis l'iPhone et deux promesses, puis l'écran bleu avec le slogan.
const TEMPS_IPHONE = 42;
const TEMPS_BLEU = 108;

// Place de Bob devant l'iPhone : largeur, milieu et hauteur des pieds.
const BOB_PETIT = 360;
const BOB_X = 200;
const BOB_PIEDS = 1700;

const melange = (a: number, b: number, t: number) => a + (b - a) * t;

export const Presentation = () => {
  const image = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();

  // La vidéo attend la police avant de dessiner la première image.
  const [attente] = useState(() => delayRender('Police Outfit'));
  useEffect(() => {
    const police = new FontFace('Outfit', `url(${outfit}) format("woff2")`, {weight: '600'});
    police.load().then(() => {
      document.fonts.add(police);
      continueRender(attente);
    });
  }, [attente]);

  const ressort = (depart: number, amorti = 14, raideur = 120) =>
    spring({frame: image - depart, fps, config: {damping: amorti, stiffness: raideur}});

  const arrivee = ressort(2, 9, 140);          // Bob surgit, avec un petit rebond
  const versIphone = ressort(TEMPS_IPHONE, 16); // Bob et le logo laissent la place à l'iPhone
  // Le bleu de la marque recouvre tout en un tiers de seconde, sans rebond.
  const bleu = interpolate(image, [TEMPS_BLEU, TEMPS_BLEU + 10], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.in(Easing.quad)});

  // Bob : au centre d'abord, puis à gauche, devant l'iPhone qu'il montre du bras.
  // Rien d'important en bas ni au bord droit : TikTok et Instagram y posent leurs boutons et la légende.
  const bobLargeur = melange(780, BOB_PETIT, versIphone);
  const bobX = melange(width / 2, BOB_X, versIphone);
  const bobPieds = melange(1180, BOB_PIEDS, versIphone);
  const souffle = Math.sin(image / 7) * 0.014;
  const balance = Math.sin(image / 11) * 2.2;
  const saut = Math.max(0, Math.sin(((image - TEMPS_IPHONE) / 22) * Math.PI)) * (image > TEMPS_IPHONE && image < TEMPS_IPHONE + 22 ? 70 : 0);

  // Logo : sous Bob d'abord, puis en haut de l'écran.
  const logoEntree = ressort(12);
  const logoLargeur = melange(760, 400, versIphone);
  const logoY = melange(1330, 200, versIphone);

  const iphoneEntree = ressort(TEMPS_IPHONE + 4, 18, 110);
  const ligne = (depart: number) => {
    const e = ressort(depart, 13, 150);
    return {opacity: e, transform: `translateY(${melange(50, 0, e)}px)`};
  };

  const finLogo = ressort(TEMPS_BLEU + 8, 12, 130);
  const finSlogan = ressort(TEMPS_BLEU + 13, 14, 130);
  const finBouton = ressort(TEMPS_BLEU + 19, 11, 150);

  return (
    <AbsoluteFill style={{background: NUIT, fontFamily: 'Outfit, sans-serif', fontWeight: 600, color: '#fff'}}>
      {/* Halo bleu derrière Bob, comme sur l'image de partage du site */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at ${melange(50, 40, versIphone)}% ${melange(42, 66, versIphone)}%, #1f37c9 0%, #101a63 28%, ${NUIT} 62%)`,
          opacity: interpolate(image, [0, 14], [0, 1], {extrapolateRight: 'clamp'}),
        }}
      />

      <Img
        src={logo}
        style={{
          position: 'absolute',
          width: logoLargeur,
          left: (width - logoLargeur) / 2,
          top: logoY,
          opacity: logoEntree,
          transform: `translateY(${melange(40, 0, logoEntree)}px)`,
        }}
      />

      <div style={{position: 'absolute', top: 318, width, textAlign: 'center', fontSize: 96, lineHeight: 1.12, letterSpacing: '-0.025em'}}>
        <div style={ligne(TEMPS_IPHONE + 10)}>Gratuit.</div>
        <div style={{...ligne(TEMPS_IPHONE + 24), color: PALE}}>Même sans Internet.</div>
      </div>

      <Img
        src={iphone}
        style={{
          position: 'absolute',
          width: 600,
          left: 150,
          top: 650,
          transform: `translateY(${melange(1400, 0, iphoneEntree)}px) rotate(${melange(-5, 0, iphoneEntree)}deg)`,
          filter: 'drop-shadow(0 40px 80px rgba(0,0,0,.55))',
        }}
      />

      <Img
        src={bob}
        style={{
          position: 'absolute',
          width: bobLargeur,
          left: bobX - bobLargeur / 2,
          top: bobPieds - bobLargeur - saut,
          transformOrigin: '50% 96%',
          transform: `scale(${arrivee * (1 + souffle)}, ${arrivee * (1 - souffle)}) rotate(${balance}deg)`,
          filter: 'drop-shadow(0 30px 50px rgba(0,0,0,.45))',
        }}
      />

      {/* Écran bleu électrique : il s'ouvre en rond depuis Bob. Bob n'y est pas, il s'y perdrait. */}
      <AbsoluteFill
        style={{
          background: MARQUE,
          clipPath: `circle(${bleu * 2000}px at ${BOB_X + 16}px ${BOB_PIEDS - BOB_PETIT * 0.37}px)`,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Img src={logo} style={{width: 860, opacity: finLogo, transform: `scale(${melange(0.82, 1, finLogo)})`}} />
        <div
          style={{
            marginTop: 70,
            fontSize: 76,
            lineHeight: 1.1,
            letterSpacing: '-0.02em',
            textAlign: 'center',
            opacity: finSlogan,
            transform: `translateY(${melange(40, 0, finSlogan)}px)`,
          }}
        >
          L’IA open source,
          <br />
          pour tous
        </div>
        <div
          style={{
            marginTop: 90,
            padding: '30px 64px',
            borderRadius: 99,
            background: '#fff',
            color: MARQUE,
            fontSize: 50,
            opacity: Math.min(1, finBouton * 1.5),
            transform: `scale(${melange(0.7, 1, finBouton)})`,
          }}
        >
          Essayez-le gratuitement
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
