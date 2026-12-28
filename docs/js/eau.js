// Eau économisée quand une IA installée répond à la place d'un centre de données. C'est une estimation :
// Mistral, avec Carbone 4 et l'ADEME, compte 45 mL d'eau pour une réponse de 400 jetons d'une grande IA en ligne (juillet 2025).
// Un jeton fait environ 4 caractères. L'eau liée à l'électricité de l'appareil n'est pas déduite.
import { L, LANGUE, REGION } from './langue.js';
export const SOURCE = `https://mistral.ai/${LANGUE === 'fr' ? 'fr/' : ''}news/our-contribution-to-a-global-environmental-standard-for-ai/`;
const LITRES_PAR_CARACTERE = .045 / 400 / 4;
export const economiser = (p, texte) => { p.eau = (p.eau || 0) + texte.length * LITRES_PAR_CARACTERE; };

// Ordres de grandeur, en litres. Une piscine municipale : un bassin de 25 m.
export const ETAPES = [
  [.25, L`un verre d’eau`, L`verres d’eau`], [1.5, L`une bouteille d’eau`, L`bouteilles d’eau`], [10, L`un arrosoir`, L`arrosoirs`],
  [60, L`une douche`, L`douches`], [150, L`une baignoire`, L`baignoires`], [1000, L`un jacuzzi`, L`jacuzzis`],
  [3000, L`un camion de pompiers`, L`camions de pompiers`], [40000, L`une piscine de jardin`, L`piscines de jardin`],
  [500000, L`une piscine municipale`, L`piscines municipales`], [2500000, L`une piscine olympique`, L`piscines olympiques`],
];

const nombre = l => l.toLocaleString(REGION, { maximumFractionDigits: l < 10 ? 2 : l < 100 ? 1 : 0 });
export const litres = l => l < 2 ? L`${nombre(l)} litre` : L`${nombre(l)} litres`;

/** Où en est la personne : son équivalent, la prochaine étape et l'avancement vers elle (0 à 1). */
export function bilan(l = 0) {
  const i = ETAPES.findLastIndex(e => l >= e[0]), e = ETAPES[i], suite = ETAPES[i + 1], n = e ? Math.floor(l / e[0]) : 0, bas = e?.[0] || 0;
  return { texte: !e ? '' : n > 1 ? L`L’équivalent de ${n} ${e[2]}` : L`L’équivalent d’${e[1]}`, suite, part: suite ? (l - bas) / (suite[0] - bas) : 1 };
}
