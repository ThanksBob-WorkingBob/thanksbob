import type {CSSProperties, ReactNode} from 'react';
import {AbsoluteFill, Easing, Img, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import logo from '../../docs/site/img/logo.svg';
import iphone from '../../docs/site/img/iphone-accueil.webp';
import mac from '../../docs/site/img/mac-accueil.webp';
import {Bob} from './Bob';
import {ENCRE, MARQUE, NUIT, PALE, melange, usePolice} from './commun';
import {Sons} from './Sons';
import {AVION, BLEU, BOB, ECRANS, IPHONE, PRIVE, TOUCHES} from './temps';

const MOTS = ['répondre.', 'écrire.', 'expliquer.', 'traduire.'];
// Place des quatre boutons dans l'image de l'iPhone (892 × 1820).
const BOUTONS = [
  [85, 405],
  [460, 405],
  [85, 712],
  [460, 712],
];

const borne = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

export const Decouverte = () => {
  const image = useCurrentFrame();
  const {fps, width} = useVideoConfig();
  usePolice();

  const ressort = (depart: number, amorti = 14, raideur = 120) =>
    spring({frame: image - depart, fps, config: {damping: amorti, stiffness: raideur}});
  // Vaut 1 entre deux images, avec une montée et une descente de trois images.
  const entre = (debut: number, fin: number) => interpolate(image, [debut, debut + 3, fin - 3, fin], [0, 1, 1, 0], borne);
  // Un petit saut de Bob, haut de h, qui dure 18 images.
  const saut = (debut: number, h = 60) => (image > debut && image < debut + 18 ? Math.sin(((image - debut) / 18) * Math.PI) * h : 0);

  const t = image / fps;
  const versIphone = ressort(IPHONE - 4, 16);
  const versEcrans = ressort(ECRANS, 16);
  const bleu = interpolate(image, [BLEU, BLEU + 10], [0, 1], {...borne, easing: Easing.in(Easing.quad)});

  // Bob : au centre, puis à gauche devant l'iPhone, puis devant le Mac.
  // Rien d'important en bas ni au bord droit : TikTok et Instagram y posent leurs boutons et la légende.
  const bobLargeur = melange(melange(800, 380, versIphone), 400, versEcrans);
  const bobX = melange(melange(width / 2, 205, versIphone), 250, versEcrans);
  const bobPieds = melange(melange(1300, 1700, versIphone), 1600, versEcrans) - saut(IPHONE - 4, 70) - saut(AVION + 50) - saut(ECRANS + 6, 70) - saut(ECRANS + 30, 40);
  const arrivee = ressort(2, 9, 140);
  const souffle = Math.sin(t * 4.2) * 0.012;
  const salue = interpolate(image, [14, 22, 58, 70], [0, 1, 1, 0], borne);
  const tape = TOUCHES.reduce((s, d) => s + interpolate(image, [d - 3, d, d + 8], [0, 1, 0], borne), 0);
  const rire = Math.max(entre(AVION + 50, AVION + 88), entre(ECRANS + 6, ECRANS + 56));
  const bras = Math.sin(t * 1.4) * 0.05 + salue * Math.sin(t * 8) * 0.26 - tape * 0.22 + rire * Math.sin(t * 24) * 0.12;

  // L'iPhone : il monte, reste au centre, puis se range à droite devant le Mac.
  const iphoneEntree = ressort(IPHONE, 18, 110);
  const iphoneLargeur = melange(560, 300, versEcrans);
  const iphoneX = melange(260, 730, versEcrans);
  const iphoneY = melange(640, 930, versEcrans);
  const k = iphoneLargeur / 892;

  const macEntree = ressort(ECRANS + 2, 17, 110);

  // La pastille posée sur le coin de l'iPhone : le Wi-Fi qu'on coupe, puis le cadenas.
  const pastille = ressort(AVION + 4, 11, 150) * (1 - ressort(ECRANS - 6, 200, 200));
  const barre = interpolate(image, [AVION + 16, AVION + 28], [0, 1], {...borne, easing: Easing.out(Easing.cubic)});
  const cadenas = ressort(PRIVE + 2, 14, 140);
  const cadre = ressort(PRIVE + 8, 16, 110) * (1 - ressort(ECRANS - 6, 200, 200));

  const etoile = {x: bobX + 0.04 * bobLargeur, y: bobPieds - 0.36 * bobLargeur};

  return (
    <AbsoluteFill style={{background: NUIT, fontFamily: 'Outfit, sans-serif', fontWeight: 600, color: '#fff'}}>
      <Sons />

      {/* Halo bleu derrière Bob, comme sur l'image de partage du site */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at ${melange(50, 42, versIphone)}% ${melange(40, 64, versIphone)}%, #1f37c9 0%, #101a63 28%, ${NUIT} 62%)`,
          opacity: interpolate(image, [0, 14], [0, 1], borne),
        }}
      />

      <Img
        src={logo}
        style={{position: 'absolute', width: 340, left: (width - 340) / 2, top: 196, opacity: ressort(IPHONE + 4), transform: `translateY(${melange(-30, 0, ressort(IPHONE + 4))}px)`}}
      />

      {/* Scène 1 */}
      <Titre image={image} fps={fps} debut={BOB + 6} fin={IPHONE - 6} haut={262} taille={168}>
        Voici Bob.
      </Titre>
      <Titre image={image} fps={fps} debut={BOB + 26} fin={IPHONE - 6} haut={1385} taille={70} couleur={PALE}>
        Votre assistant IA gratuit.
      </Titre>

      {/* Scène 2 : un mot par bouton */}
      <Titre image={image} fps={fps} debut={IPHONE + 10} fin={AVION - 4} haut={318}>
        Bob sait
      </Titre>
      {MOTS.map((mot, i) => (
        <Titre key={mot} image={image} fps={fps} debut={TOUCHES[i]} fin={i < 3 ? TOUCHES[i + 1] - 4 : AVION - 4} haut={426} couleur={PALE} vif>
          {mot}
        </Titre>
      ))}

      {/* Scène 3 */}
      <Titre image={image} fps={fps} debut={AVION + 4} fin={PRIVE - 4} haut={318}>
        Il répond
      </Titre>
      <Titre image={image} fps={fps} debut={AVION + 18} fin={PRIVE - 4} haut={426} couleur={PALE}>
        même sans Internet.
      </Titre>

      {/* Scène 4 */}
      <Titre image={image} fps={fps} debut={PRIVE + 4} fin={ECRANS - 4} haut={318}>
        Tout reste
      </Titre>
      <Titre image={image} fps={fps} debut={PRIVE + 16} fin={ECRANS - 4} haut={426} couleur={PALE}>
        sur votre appareil.
      </Titre>

      {/* Scène 5 */}
      <Titre image={image} fps={fps} debut={ECRANS + 4} fin={BLEU + 4} haut={318}>
        Sur téléphone
      </Titre>
      <Titre image={image} fps={fps} debut={ECRANS + 16} fin={BLEU + 4} haut={426} couleur={PALE}>
        et sur ordinateur.
      </Titre>

      <Img
        src={mac}
        style={{
          position: 'absolute',
          width: 940,
          left: 30,
          top: 720,
          transform: `translateX(${melange(-1100, 0, macEntree)}px)`,
          filter: 'drop-shadow(0 40px 70px rgba(0,0,0,.55))',
        }}
      />

      {/* L'iPhone, avec ce qui se pose dessus */}
      <div
        style={{
          position: 'absolute',
          left: iphoneX,
          top: iphoneY,
          width: iphoneLargeur,
          transform: `translateY(${melange(1500, 0, iphoneEntree)}px) rotate(${melange(-5, 0, iphoneEntree)}deg)`,
        }}
      >
        {/* Le cadre clair qui protège l'iPhone, dans la scène 4 */}
        <div
          style={{
            position: 'absolute',
            inset: -26,
            borderRadius: 112,
            border: `7px solid ${PALE}`,
            opacity: cadre * 0.9,
            transform: `scale(${melange(1.12, 1, cadre)})`,
            boxShadow: `0 0 70px ${MARQUE}`,
          }}
        />
        <Img src={iphone} style={{display: 'block', width: '100%', filter: 'drop-shadow(0 40px 80px rgba(0,0,0,.55))'}} />
        {BOUTONS.map(([x, y], i) => {
          const allume = ressort(TOUCHES[i], 12, 170);
          const eteint = interpolate(image, [TOUCHES[i] + 20, TOUCHES[i] + 27], [1, 0], borne);
          const onde = interpolate(image, [TOUCHES[i], TOUCHES[i] + 16], [0, 1], borne);
          return (
            <div key={i} style={{position: 'absolute', left: x * k, top: y * k, width: 347 * k, height: 283 * k, opacity: eteint}}>
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: 44 * k,
                  background: `${MARQUE}24`,
                  boxShadow: `inset 0 0 0 ${7 * k * allume}px ${MARQUE}`,
                  opacity: Math.min(1, allume * 2),
                  transform: `scale(${melange(0.9, 1, allume)})`,
                }}
              />
              {/* L'onde du doigt qui touche le bouton */}
              <div
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  width: 120,
                  height: 120,
                  margin: -60,
                  borderRadius: 99,
                  background: MARQUE,
                  opacity: (1 - onde) * 0.35 * (image >= TOUCHES[i] ? 1 : 0),
                  transform: `scale(${melange(0.3, 2.2, onde)})`,
                }}
              />
            </div>
          );
        })}
        <div
          style={{
            position: 'absolute',
            right: -54,
            top: -40,
            width: 190,
            height: 190,
            borderRadius: 99,
            background: cadenas > 0.5 ? MARQUE : '#fff',
            boxShadow: '0 18px 40px rgba(0,0,0,.45)',
            display: 'grid',
            placeItems: 'center',
            transform: `scale(${pastille}) rotateY(${cadenas * 180}deg)`,
          }}
        >
          {cadenas > 0.5 ? <Cadenas /> : <Wifi barre={barre} />}
        </div>
      </div>

      <Bob
        largeur={bobLargeur}
        bras={bras}
        clin={Math.max(entre(60, 76), entre(PRIVE + 44, PRIVE + 60))}
        surprise={entre(AVION + 18, AVION + 48)}
        rire={rire}
        style={{
          left: bobX - 0.46 * bobLargeur,
          top: bobPieds - 0.95 * bobLargeur,
          transformOrigin: '46% 95%',
          transform: `scale(${arrivee * (1 + souffle)}, ${arrivee * (1 - souffle)}) rotate(${Math.sin(t * 2.7) * 1.8}deg)`,
          filter: 'drop-shadow(0 30px 50px rgba(0,0,0,.45))',
        }}
      />

      {/* Écran bleu électrique : il s'ouvre en rond depuis l'étoile de Bob. Bob n'y est pas, il s'y perdrait. */}
      <AbsoluteFill style={{background: MARQUE, clipPath: `circle(${bleu * 2100}px at ${etoile.x}px ${etoile.y}px)`, alignItems: 'center', justifyContent: 'center'}}>
        <Img src={logo} style={{width: 860, opacity: ressort(BLEU + 8, 12, 130), transform: `scale(${melange(0.82, 1, ressort(BLEU + 8, 12, 130))})`}} />
        <div
          style={{
            marginTop: 70,
            fontSize: 76,
            lineHeight: 1.1,
            letterSpacing: '-0.02em',
            textAlign: 'center',
            opacity: ressort(BLEU + 14, 14, 130),
            transform: `translateY(${melange(40, 0, ressort(BLEU + 14, 14, 130))}px)`,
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
            opacity: Math.min(1, ressort(BLEU + 24, 11, 150) * 1.5),
            transform: `scale(${melange(0.7, 1, ressort(BLEU + 24, 11, 150)) * (1 + Math.max(0, Math.sin((image - BLEU - 50) / 7)) * 0.035 * (image > BLEU + 50 ? 1 : 0))})`,
          }}
        >
          Essayez-le gratuitement
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// Une ligne de texte centrée, qui monte en arrivant et s'efface en repartant.
const Titre = ({
  image,
  fps,
  debut,
  fin,
  haut,
  taille = 96,
  couleur = '#fff',
  vif = false,
  children,
}: {
  image: number;
  fps: number;
  debut: number;
  fin: number;
  haut: number;
  taille?: number;
  couleur?: string;
  vif?: boolean;
  children: ReactNode;
}) => {
  if (image < debut || image > fin + 8) return null;
  const e = spring({frame: image - debut, fps, config: vif ? {damping: 12, stiffness: 220} : {damping: 13, stiffness: 150}});
  const s = interpolate(image, [fin, fin + (vif ? 4 : 8)], [0, 1], borne);
  const style: CSSProperties = {
    position: 'absolute',
    top: haut,
    left: 0,
    right: 0,
    textAlign: 'center',
    fontSize: taille,
    lineHeight: 1.12,
    letterSpacing: '-0.025em',
    color: couleur,
    opacity: Math.min(1, e * 1.4) * (1 - s),
    transform: `translateY(${melange(50, 0, e) - s * 36}px)`,
  };
  return <div style={style}>{children}</div>;
};

const Wifi = ({barre}: {barre: number}) => (
  <svg viewBox="0 0 24 24" width={116} height={116} fill="none" stroke={ENCRE} strokeWidth={2.1} strokeLinecap="round">
    <g opacity={melange(1, 0.35, barre)}>
      <path d="M2.6 9.2a13.4 13.4 0 0 1 18.8 0" />
      <path d="M5.7 12.4a9 9 0 0 1 12.6 0" />
      <path d="M8.8 15.6a4.6 4.6 0 0 1 6.4 0" />
      <circle cx={12} cy={18.9} r={1.3} fill={ENCRE} stroke="none" />
    </g>
    {/* La barre qui coupe le Wi-Fi, avec un liseré blanc pour la détacher */}
    <path d="M4.2 3.4L19.8 21" stroke="#fff" strokeWidth={5.2} strokeDasharray={24} strokeDashoffset={24 * (1 - barre)} />
    <path d="M4.2 3.4L19.8 21" strokeWidth={2.4} strokeDasharray={24} strokeDashoffset={24 * (1 - barre)} />
  </svg>
);

const Cadenas = () => (
  <svg viewBox="0 0 24 24" width={108} height={108} fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" style={{transform: 'rotateY(180deg)'}}>
    <path d="M8 10.5V7.6a4 4 0 0 1 8 0v2.9" />
    <rect x={4.8} y={10.5} width={14.4} height={10.2} rx={2.8} fill="#fff" stroke="none" />
    <circle cx={12} cy={15.6} r={1.5} fill={MARQUE} stroke="none" />
  </svg>
);
