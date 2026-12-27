// Eau économisée quand une IA installée répond à la place d'un centre de données. C'est une estimation :
// Mistral, avec Carbone 4 et l'ADEME, compte 45 mL d'eau pour une réponse de 400 jetons d'une grande IA en ligne (juillet 2025).
// Un jeton fait environ 4 caractères. L'eau liée à l'électricité de l'appareil n'est pas déduite.
export const SOURCE = 'https://mistral.ai/fr/news/our-contribution-to-a-global-environmental-standard-for-ai/';
const LITRES_PAR_CARACTERE = .045 / 400 / 4;
export const economiser = (p, texte) => { p.eau = (p.eau || 0) + texte.length * LITRES_PAR_CARACTERE; };

// Ordres de grandeur, en litres. Une piscine municipale : un bassin de 25 m.
export const ETAPES = [
  [.25, 'un verre d’eau', 'verres d’eau'], [1.5, 'une bouteille d’eau', 'bouteilles d’eau'], [10, 'un arrosoir', 'arrosoirs'],
  [60, 'une douche', 'douches'], [150, 'une baignoire', 'baignoires'], [1000, 'un jacuzzi', 'jacuzzis'],
  [3000, 'un camion de pompiers', 'camions de pompiers'], [40000, 'une piscine de jardin', 'piscines de jardin'],
  [500000, 'une piscine municipale', 'piscines municipales'], [2500000, 'une piscine olympique', 'piscines olympiques'],
];

const nombre = l => l.toLocaleString('fr-FR', { maximumFractionDigits: l < 10 ? 2 : l < 100 ? 1 : 0 });
export const litres = l => `${nombre(l)} litre${l < 2 ? '' : 's'}`;

/** Où en est la personne : son équivalent, la prochaine étape et l'avancement vers elle (0 à 1). */
export function bilan(l = 0) {
  const i = ETAPES.findLastIndex(e => l >= e[0]), e = ETAPES[i], suite = ETAPES[i + 1], n = e ? Math.floor(l / e[0]) : 0, bas = e?.[0] || 0;
  return { texte: !e ? '' : `L’équivalent ${n > 1 ? `de ${n} ${e[2]}` : `d’${e[1]}`}`, suite, part: suite ? (l - bas) / (suite[0] - bas) : 1 };
}
