import type {ReactNode} from 'react';
import {Img, interpolate, spring} from 'remotion';
import iphone from '../../docs/site/img/iphone-accueil.webp';
import {Bob} from './Bob';
import {ENCRE, MARQUE} from './commun';
import {DEMANDE_1, DEMANDE_2, DOCUMENT, ECRIRE, FIN_1, FIN_2, REPONSE_1, REPONSE_2, TOUCHE} from './temps';

// L'iPhone du site, avec l'écran de discussion de l'application redessiné par-dessus :
// mêmes bulles, mêmes boutons et mêmes textes que dans apple/ThanksBob/Ecrans/DiscussionVue.swift.
// Toutes les mesures sont celles de l'image de l'iPhone (892 × 1820, soit deux points d'image par point d'écran).
// Les textes de la discussion ont la taille « grande » des réglages de l'iPhone, pour rester lisibles dans la vidéo.
const FOND = '#f4f5fa';
const GRIS = '#8a8a93';
const POLICE = 'Inter, -apple-system, "SF Pro Text", "Helvetica Neue", Arial, sans-serif';
const borne = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

// Les réponses sont des exemples écrits pour la vidéo, dans le ton de l'application. Les mots entre étoiles sont en gras.
const DEMANDE_ECRIRE = 'Un message pour l’anniversaire de ma grand-mère';
const REPONSE_ECRIRE = 'Joyeux anniversaire, Mamie ! Merci pour tes gâteaux, tes histoires et tes câlins. Je t’embrasse très fort.';
const DEMANDE_LETTRE = 'Expliquez-moi « lettre.pdf »';
// La lettre est celle que l'application donne en exemple (Outil.swift).
const REPONSE_LETTRE = 'La caisse de retraite vous demande un justificatif de domicile, *avant* *le* *30* *janvier.* Votre pension continue d’être versée.';

export const Iphone = ({image, fps, largeur}: {image: number; fps: number; largeur: number}) => {
  const k = largeur / 892;
  const ressort = (depart: number, amorti = 18, raideur = 150) => spring({frame: image - depart, fps, config: {damping: amorti, stiffness: raideur}});
  const touche = ressort(TOUCHE, 12, 170);
  const onde = interpolate(image, [TOUCHE, TOUCHE + 16], [0, 1], borne);
  return (
    <div style={{width: largeur, height: 1820 * k}}>
      <div style={{position: 'absolute', width: 892, height: 1820, transformOrigin: '0 0', transform: `scale(${k})`, fontFamily: POLICE, fontWeight: 400, color: ENCRE, letterSpacing: 0}}>
        <Img src={iphone} style={{position: 'absolute', width: 892, maxWidth: 'none', filter: 'drop-shadow(0 50px 90px rgba(0,0,0,.55))'}} />

        {/* Le doigt touche « Écrire » sur l'accueil */}
        <div style={{position: 'absolute', left: 460, top: 405, width: 347, height: 283, opacity: image >= TOUCHE ? 1 : 0}}>
          <div style={{position: 'absolute', inset: 0, borderRadius: 44, background: `${MARQUE}24`, boxShadow: `inset 0 0 0 ${7 * touche}px ${MARQUE}`, transform: `scale(${0.9 + 0.1 * touche})`}} />
          <div style={{position: 'absolute', left: '50%', top: '50%', width: 150, height: 150, margin: -75, borderRadius: 99, background: MARQUE, opacity: (1 - onde) * 0.35, transform: `scale(${0.3 + 1.9 * onde})`}} />
        </div>

        {/* L'écran, sous la barre de l'heure : les discussions y glissent depuis la droite */}
        <div style={{position: 'absolute', left: 44, top: 150, width: 804, height: 1636, overflow: 'hidden', borderRadius: '0 0 106px 106px'}}>
          <Discussion
            image={image}
            fps={fps}
            ouverture={ECRIRE}
            titre="Écrire"
            demande={DEMANDE_ECRIRE}
            departDemande={DEMANDE_1}
            reponse={REPONSE_ECRIRE}
            debut={REPONSE_1}
            fin={FIN_1}
          />
          <Discussion
            image={image}
            fps={fps}
            ouverture={DOCUMENT}
            titre="Expliquer un document"
            demande={DEMANDE_LETTRE}
            departDemande={DEMANDE_2}
            reponse={REPONSE_LETTRE}
            debut={REPONSE_2}
            fin={FIN_2}
          />
        </div>
      </div>
    </div>
  );
};

const Discussion = ({
  image,
  fps,
  ouverture,
  titre,
  demande,
  departDemande,
  reponse,
  debut,
  fin,
}: {
  image: number;
  fps: number;
  ouverture: number;
  titre: string;
  demande: string;
  departDemande: number;
  reponse: string;
  debut: number;
  fin: number;
}) => {
  if (image < ouverture) return null;
  const glisse = spring({frame: image - ouverture, fps, config: {damping: 200, stiffness: 170}});
  const bulle = spring({frame: image - departDemande, fps, config: {damping: 13, stiffness: 190}});
  const mots = reponse.split(' ');
  const ecrits = Math.round(interpolate(image, [debut, fin], [0, mots.length], borne));
  const reflechit = image >= departDemande + 8 && image < debut;
  const fini = spring({frame: image - fin - 3, fps, config: {damping: 16, stiffness: 160}});
  return (
    <div style={{position: 'absolute', inset: 0, background: FOND, transform: `translateX(${(1 - glisse) * 804}px)`, boxShadow: '-20px 0 60px rgba(0,0,0,.12)'}}>
      {/* Barre du haut : retour, nom de l'outil, IA utilisée */}
      <div style={{position: 'absolute', left: 32, right: 32, top: 6, height: 88, display: 'flex', alignItems: 'center', gap: 12}}>
        <Verre largeur={88}>
          <svg viewBox="0 0 24 24" width={44} height={44} fill="none" stroke={ENCRE} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
            <path d="M14.5 5.5L8 12l6.5 6.5" />
          </svg>
        </Verre>
        <div style={{flex: 1, textAlign: 'center', fontSize: 32, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{titre}</div>
        <Verre>
          <span style={{fontSize: 28, fontWeight: 500, padding: '0 24px', whiteSpace: 'nowrap'}}>Ministral 3 3B</span>
        </Verre>
      </div>

      <div style={{position: 'absolute', left: 40, right: 40, top: 132}}>
        {/* La demande, dans sa bulle bleue à droite */}
        <div style={{display: 'flex', justifyContent: 'flex-end', paddingLeft: 96, opacity: image >= departDemande ? 1 : 0}}>
          <div
            style={{
              background: MARQUE,
              color: '#fff',
              fontSize: 38,
              lineHeight: 1.3,
              padding: '22px 32px',
              borderRadius: 44,
              transformOrigin: '100% 100%',
              transform: `translateY(${(1 - bulle) * 90}px) scale(${0.6 + 0.4 * bulle})`,
            }}
          >
            {demande}
          </div>
        </div>

        {/* Bob réfléchit, puis la réponse s'écrit mot après mot */}
        <div style={{marginTop: 36, opacity: image >= departDemande + 8 ? 1 : 0}}>
          <div style={{display: 'flex', alignItems: 'center', gap: 20}}>
            <div style={{position: 'relative', width: 152, height: 152, flex: 'none'}}>
              <Bob largeur={152} pense={image < fin ? 1 : 0} bras={Math.sin(image / 9) * 0.05} />
            </div>
            {reflechit ? <span style={{fontSize: 38}}>Je réfléchis…</span> : null}
          </div>
          <div style={{marginTop: 24, fontSize: 45, lineHeight: 1.28}}>
            {mots.map((mot, i) => {
              const gras = mot.startsWith('*');
              return (
                <span key={i} style={{opacity: i < ecrits ? 1 : 0, fontWeight: gras ? 700 : 400}}>
                  {mot.replaceAll('*', '')}{' '}
                </span>
              );
            })}
          </div>
          <div style={{marginTop: 28, display: 'flex', gap: 16, opacity: fini, transform: `translateY(${(1 - fini) * 16}px)`}}>
            <Bouton>
              <svg viewBox="0 0 24 24" width={34} height={34} fill="none" stroke={ENCRE} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 9.5h3l4.5-4v13l-4.5-4H4z" fill={ENCRE} />
                <path d="M15 9a4 4 0 0 1 0 6M17.8 6.5a8 8 0 0 1 0 11" />
              </svg>
              Écouter
            </Bouton>
            <Bouton>Plus court</Bouton>
            <Bouton>
              <svg viewBox="0 0 24 24" width={34} height={34} fill="none" stroke={ENCRE} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 15V3.5M8 7l4-4 4 4M6 11.5v7a1.5 1.5 0 0 0 1.5 1.5h9a1.5 1.5 0 0 0 1.5-1.5v-7" />
              </svg>
            </Bouton>
          </div>
        </div>
      </div>

      {/* Le champ de message, en bas */}
      <div style={{position: 'absolute', left: 32, right: 32, bottom: 78, display: 'flex', gap: 16, alignItems: 'center'}}>
        <div style={{flex: 1, height: 100, borderRadius: 52, background: '#fff', boxShadow: '0 4px 18px rgba(20,30,80,.08)', display: 'flex', alignItems: 'center', padding: '0 36px', fontSize: 34, color: '#b4b4bc'}}>Message</div>
        <div style={{width: 96, height: 96, borderRadius: 99, background: '#e3e3e9', display: 'grid', placeItems: 'center'}}>
          <svg viewBox="0 0 24 24" width={44} height={44} fill="none" stroke="#a4a4ad" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 19V5.5M6.5 11L12 5.5l5.5 5.5" />
          </svg>
        </div>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 28, textAlign: 'center', fontSize: 26, color: GRIS}}>L’IA peut se tromper.</div>
    </div>
  );
};

// Un bouton de verre de la barre du haut.
const Verre = ({largeur, children}: {largeur?: number; children: ReactNode}) => (
  <div style={{flex: 'none', width: largeur, height: 88, borderRadius: 44, background: '#fff', boxShadow: '0 4px 18px rgba(20,30,80,.10)', display: 'grid', placeItems: 'center'}}>{children}</div>
);

// Un bouton sous la réponse.
const Bouton = ({children}: {children: ReactNode}) => (
  <div style={{height: 74, borderRadius: 37, background: 'rgba(118,118,128,.14)', display: 'flex', alignItems: 'center', gap: 10, padding: '0 28px', fontSize: 33, fontWeight: 500}}>{children}</div>
);
