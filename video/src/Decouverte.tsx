import type {CSSProperties, ReactNode} from 'react';
import {AbsoluteFill, Easing, Img, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import logo from '../../docs/site/img/logo.svg';
import {Bob} from './Bob';
import {ENCRE, MARQUE, NUIT, PALE, melange, usePolice} from './commun';
import {Iphone} from './Iphone';
import {Sons} from './Sons';
import {AVION, BLEU, BOB, DEMANDE_2, DOCUMENT, FIN_1, FIN_2, IPHONE, PRIVE} from './temps';

const borne = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

// Place de l'iPhone : assez grand pour qu'on lise la discussion. Son bas sort de l'image.
const IPHONE_LARGEUR = 720;
const IPHONE_X = 180;
const IPHONE_Y = 612;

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
  const bleu = interpolate(image, [BLEU, BLEU + 10], [0, 1], {...borne, easing: Easing.in(Easing.quad)});

  // Bob : au centre, puis en bas à gauche devant l'iPhone.
  // Rien d'important tout en bas ni au bord droit : TikTok et Instagram y posent leurs boutons et la légende.
  const bobLargeur = melange(800, 330, versIphone);
  const bobX = melange(width / 2, 175, versIphone);
  const bobPieds = melange(1300, 1760, versIphone) - saut(IPHONE - 4, 70) - saut(FIN_1 + 4, 40) - saut(FIN_2 + 4, 40) - saut(AVION + 46, 40);
  const arrivee = ressort(2, 9, 140);
  const souffle = Math.sin(t * 4.2) * 0.012;
  const salue = interpolate(image, [14, 22, 58, 70], [0, 1, 1, 0], borne);
  const rire = Math.max(entre(FIN_1 + 4, FIN_1 + 26), entre(AVION + 46, AVION + 80));
  const bras = Math.sin(t * 1.4) * 0.05 + salue * Math.sin(t * 8) * 0.26 + rire * Math.sin(t * 24) * 0.12;

  const iphoneEntree = ressort(IPHONE, 18, 110);

  // La lettre : elle arrive par le haut à droite et se glisse dans la discussion.
  const lettre = interpolate(image, [DOCUMENT + 4, DEMANDE_2], [0, 1], {...borne, easing: Easing.inOut(Easing.cubic)});

  // Sur le coin de l'iPhone : l'étiquette « Gratuit », puis le Wi-Fi qu'on coupe, puis le cadenas.
  const etiquette = ressort(IPHONE + 16, 10, 150) * (1 - ressort(AVION - 8, 200, 220));
  const pastille = ressort(AVION + 4, 11, 150);
  const barre = interpolate(image, [AVION + 14, AVION + 26], [0, 1], {...borne, easing: Easing.out(Easing.cubic)});
  const cadenas = ressort(PRIVE + 2, 14, 140);
  const cadre = ressort(PRIVE + 8, 16, 110);

  const etoile = {x: bobX + 0.04 * bobLargeur, y: bobPieds - 0.36 * bobLargeur};

  return (
    <AbsoluteFill style={{background: NUIT, fontFamily: 'Outfit, sans-serif', fontWeight: 600, color: '#fff'}}>
      <Sons />

      {/* Halo bleu derrière Bob, comme sur l'image de partage du site */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 50% ${melange(40, 62, versIphone)}%, #1f37c9 0%, #101a63 30%, ${NUIT} 66%)`,
          opacity: interpolate(image, [0, 14], [0, 1], borne),
        }}
      />

      <Img
        src={logo}
        style={{position: 'absolute', width: 340, left: (width - 340) / 2, top: 196, opacity: ressort(IPHONE + 4), transform: `translateY(${melange(-30, 0, ressort(IPHONE + 4))}px)`}}
      />

      {/* 1. Bob salue */}
      <Titre image={image} fps={fps} debut={BOB + 6} fin={IPHONE - 6} haut={262} taille={168}>
        Voici Bob.
      </Titre>
      <Titre image={image} fps={fps} debut={BOB + 26} fin={IPHONE - 6} haut={1385} taille={70} couleur={PALE}>
        Votre assistant IA <span style={{color: '#fff'}}>gratuit.</span>
      </Titre>

      {/* 2. Bob écrit un message */}
      <Titre image={image} fps={fps} debut={IPHONE + 8} fin={DOCUMENT - 4} haut={318}>
        Il écrit
      </Titre>
      <Titre image={image} fps={fps} debut={IPHONE + 18} fin={DOCUMENT - 4} haut={426} couleur={PALE}>
        pour vous.
      </Titre>

      {/* 3. Bob explique un courrier */}
      <Titre image={image} fps={fps} debut={DOCUMENT + 2} fin={AVION - 4} haut={318}>
        Il explique
      </Titre>
      <Titre image={image} fps={fps} debut={DOCUMENT + 12} fin={AVION - 4} haut={426} couleur={PALE}>
        vos courriers.
      </Titre>

      {/* 4. Sans Internet, et tout reste sur l'appareil */}
      <Titre image={image} fps={fps} debut={AVION + 2} fin={PRIVE - 4} haut={318}>
        Il répond
      </Titre>
      <Titre image={image} fps={fps} debut={AVION + 12} fin={PRIVE - 4} haut={426} couleur={PALE}>
        même sans Internet.
      </Titre>
      <Titre image={image} fps={fps} debut={PRIVE + 2} fin={BLEU + 4} haut={318}>
        Tout reste
      </Titre>
      <Titre image={image} fps={fps} debut={PRIVE + 12} fin={BLEU + 4} haut={426} couleur={PALE}>
        sur votre appareil.
      </Titre>

      {/* L'iPhone, avec ce qui se pose sur son coin */}
      <div
        style={{
          position: 'absolute',
          left: IPHONE_X,
          top: IPHONE_Y,
          width: IPHONE_LARGEUR,
          transform: `translateY(${melange(1500, 0, iphoneEntree)}px) rotate(${melange(-5, 0, iphoneEntree)}deg)`,
        }}
      >
        {/* Le cadre clair qui protège l'iPhone, quand tout reste sur l'appareil */}
        <div
          style={{
            position: 'absolute',
            inset: -26,
            height: 1600,
            borderRadius: 140,
            border: `7px solid ${PALE}`,
            opacity: cadre * 0.9,
            transform: `scale(${melange(1.1, 1, cadre)})`,
            boxShadow: `0 0 70px ${MARQUE}`,
          }}
        />
        <Iphone image={image} fps={fps} largeur={IPHONE_LARGEUR} />
        <div
          style={{
            position: 'absolute',
            right: -84,
            top: 4,
            padding: '16px 42px 18px',
            borderRadius: 99,
            background: '#fff',
            color: MARQUE,
            fontSize: 62,
            letterSpacing: '-0.02em',
            boxShadow: '0 18px 40px rgba(0,0,0,.45)',
            transform: `scale(${etiquette}) rotate(${8 + Math.sin(t * 2.2) * 2}deg)`,
          }}
        >
          Gratuit
        </div>
        <div
          style={{
            position: 'absolute',
            right: -54,
            top: -8,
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

      {/* La lettre d'exemple de l'application */}
      {lettre > 0 && lettre < 1 ? (
        <div
          style={{
            position: 'absolute',
            left: melange(1010, 560, lettre),
            top: melange(380, 720, lettre),
            width: 330,
            height: 440,
            borderRadius: 14,
            background: '#fff',
            boxShadow: '0 30px 60px rgba(0,0,0,.45)',
            padding: '34px 30px',
            color: ENCRE,
            fontSize: 21,
            lineHeight: 1.25,
            transformOrigin: '70% 40%',
            transform: `rotate(${melange(16, -4, lettre)}deg) scale(${interpolate(lettre, [0, 0.7, 1], [1, 0.9, 0.25])})`,
            opacity: interpolate(lettre, [0, 0.12, 0.82, 1], [0, 1, 1, 0]),
          }}
        >
          Caisse de retraite
          <div style={{fontSize: 15, color: '#8a8a93', marginTop: 4}}>Le 6 janvier 2027</div>
          {[100, 92, 96, 70, 0, 98, 88, 94, 60].map((l, i) => (
            <div key={i} style={{height: 9, width: `${l}%`, marginTop: i === 0 ? 34 : 15, borderRadius: 9, background: '#d9dbe6'}} />
          ))}
        </div>
      ) : null}

      <Bob
        largeur={bobLargeur}
        bras={bras}
        clin={Math.max(entre(60, 76), entre(FIN_2 + 6, FIN_2 + 22))}
        surprise={entre(AVION + 16, AVION + 44)}
        rire={rire}
        style={{
          left: bobX - 0.46 * bobLargeur,
          top: bobPieds - 0.95 * bobLargeur,
          transformOrigin: '46% 95%',
          transform: `scale(${arrivee * (1 + souffle)}, ${arrivee * (1 - souffle)}) rotate(${Math.sin(t * 2.7) * 1.8}deg)`,
          filter: 'drop-shadow(0 30px 50px rgba(0,0,0,.45))',
        }}
      />

      {/* 5. Écran bleu électrique : il s'ouvre en rond depuis l'étoile de Bob. Bob n'y est pas, il s'y perdrait. */}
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
            padding: '34px 72px',
            borderRadius: 99,
            background: '#fff',
            color: MARQUE,
            fontSize: 56,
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
  children,
}: {
  image: number;
  fps: number;
  debut: number;
  fin: number;
  haut: number;
  taille?: number;
  couleur?: string;
  children: ReactNode;
}) => {
  if (image < debut || image > fin + 8) return null;
  const e = spring({frame: image - debut, fps, config: {damping: 13, stiffness: 150}});
  const s = interpolate(image, [fin, fin + 8], [0, 1], borne);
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
