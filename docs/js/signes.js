// Les petits logos à côté du nom d'une session de Working Bob : à gauche sa branche, à droite son état. Choix du propriétaire.
// Rien du navigateur ici : tests/signes.test.mjs s'en sert seul.
import { L } from './langue.js';
import { aRelire, tousGh } from './ensemble.js';

const g0 = '<circle cx="6" cy="5" r="2.500"/><circle cx="6" cy="19" r="2.500"/><path d="M6 7.500v9"/>', rond = '<circle cx="18" cy="19" r="2.500"/>';
const DESSINS = {
  // L'état. « ? », coche et « ! » n'ont pas de contour (demande du propriétaire).
  run: ['bleu', '<path d="M12 3a9 9 0 109 9"/><path d="M12 3a9 9 0 019 9" opacity=".28"/>'],
  quest: ['orange', '<g stroke-width="2.800"><path d="M7.500 8.500a4.500 4.500 0 116.700 3.900c-1.500.9-2.200 1.600-2.200 3.100M12 20v.01"/></g>'],
  ok: ['vert', '<path d="M4.500 12.800l5 5L19.500 7" stroke-width="2.800"/>'],
  rate: ['rouge', '<path d="M12 4v10M12 19.500v.01" stroke-width="3.200"/>'],
  cle: ['orange', '<circle cx="8" cy="16" r="4.500"/><path d="M11.300 12.700L20 4M16 8l3 3"/>'],
  plan: ['orange', '<path d="M3.500 6l1.700 1.700L8.500 4.500M3.500 13l1.700 1.700 3.300-3.200M12.500 6.500H21M12.500 13.500H21M12.500 20H18M4 20h4"/>'],
  oeil: ['orange', '<path d="M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'],
  stop: ['gris', '<circle cx="12" cy="12" r="9"/><rect x="9" y="9" width="6" height="6" rx=".6"/>'],
  lune: ['violet', '<path d="M20 14.500A8.500 8.500 0 119.500 4 7 7 0 0020 14.500z"/><path d="M15 4h5l-5 5h5"/>'],
  sable: ['gris', '<path d="M6 3h12M6 21h12M7.500 3v3.500c0 3 4.500 3.500 4.500 5.500s-4.500 2.500-4.500 5.500V21M16.500 3v3.500c0 3-4.500 3.500-4.500 5.500s4.500 2.500 4.500 5.500V21"/>'],
  // La branche et sa pull request, aux couleurs de GitHub (demande du propriétaire) : gris brouillon, vert ouverte ou prête, violet réunie, rouge fermée ou en conflit.
  bulle: ['gris', '<path d="M6 4h12a3 3 0 013 3v7a3 3 0 01-3 3h-6l-5 4v-4H6a3 3 0 01-3-3V7a3 3 0 013-3z"/>'],
  dossier: ['gris', '<path d="M3.500 7a2 2 0 012-2h4l2 2.500h7a2 2 0 012 2V17a2 2 0 01-2 2h-13a2 2 0 01-2-2z"/>'],
  branche: ['gris', '<circle cx="6" cy="5" r="2.500"/><circle cx="6" cy="19" r="2.500"/><circle cx="18" cy="7" r="2.500"/><path d="M6 7.500v9M18 9.500c0 4-4 5-12 5.500"/>'],
  copie: ['gris', '<rect x="8.500" y="8.500" width="12" height="12" rx="2.500"/><path d="M15.500 5.500v-.5A2 2 0 0013.500 3H5a2 2 0 00-2 2v8.500a2 2 0 002 2h.5M12.500 14.500h4M14.500 12.500v4"/>'],
  brouillon: ['gris', g0 + rond + '<path d="M18 5v.01M18 9v.01M18 13v.01" stroke-width="2.600"/>'],
  ouverte: ['vert', g0 + rond + '<path d="M18 16.500V9a3 3 0 00-3-3h-3M14.500 3L11.500 6l3 3"/>'],
  verif: ['orange', g0 + '<circle cx="16.500" cy="14" r="5"/><path d="M16.500 11.500V14l1.700 1.200"/>'],
  prete: ['vert', g0 + '<path d="M11 12.500l3.500 3.500 7-7.500"/>'],
  conflit: ['rouge', g0 + '<path d="M16.500 5v8.500M16.500 18.500v.01" stroke-width="2.600"/>'],
  fusion: ['violet', g0 + '<circle cx="18" cy="13" r="2.500"/><path d="M6 7.500c.5 4 4 5.500 9.500 5.500"/>'],
  fermee: ['rouge', g0 + rond + '<path d="M18 16.500V11M15.500 3l5 5M20.500 3l-5 5"/>'],
};
export const dessin = k => `<svg class="sg sg-${DESSINS[k][0]}${k === 'run' ? ' tourne' : ''}" viewBox="0 0 24 24" aria-hidden="true">${DESSINS[k][1]}</svg>`;

/** Dans le menu, l'état n'est qu'un point de couleur (demande du propriétaire) : violet, l'IA travaille ; orange, elle attend la personne ; vert, la réponse est prête ; rouge, raté. Arrêtée par la personne : rien à dire. `dit` : ce que lit un lecteur d'écran. Les couleurs sont dans menu.css. */
export const point = (k, dit = '') => k && k !== 'stop' ? `<i class="sig pt" data-k="${k}" ${dit}></i>` : '<i class="pt0"></i>';

/** Ce que veut dire chaque logo : [clé, nom, explication]. */
export const ETATS = () => [['run', L`En cours`, L`L’IA travaille.`], ['quest', L`Attend votre réponse`, L`L’IA vous a posé une question.`], ['ok', L`C’est bon`, L`Terminé, et vous ne l’avez pas encore ouvert.`], ['rate', L`Pas bon`, L`L’IA n’a pas pu finir.`], ['cle', L`Attend votre accord`, L`L’IA est arrêtée tant que vous ne cliquez pas.`], ['plan', L`Plan à valider`, L`Bob a proposé un plan. Rien n’est changé.`], ['oeil', L`Fichiers à relire`, L`Des changements attendent votre accord.`], ['stop', L`Arrêté par vous`, L`Vous avez appuyé sur Stop.`], ['lune', L`Reprend plus tard`, L`Limite de l’IA atteinte : Bob réessaie seul.`], ['sable', L`En file`, L`Attend que l’autre discussion ait fini.`]];
export const BRANCHES = () => [['bulle', L`Sans dépôt`, L`Une simple discussion.`], ['dossier', L`Dossier sans Git`, L`Pas de branche ici.`], ['branche', L`Branche`, L`Le travail est sur une branche.`], ['copie', L`Worktree`, L`La discussion a son propre worktree.`], ['brouillon', L`Pull request en brouillon`, L`Proposée, pas encore finie.`], ['ouverte', L`Pull request ouverte`, L`Proposée sur GitHub.`], ['verif', L`Vérifications`, L`Des essais tournent encore ou ne passent pas.`], ['prete', L`Prête à fusionner`, L`Tout est passé, sans conflit.`], ['conflit', L`En conflit`, L`Quelqu’un a changé les mêmes lignes.`], ['fusion', L`Fusionnée`, L`Le travail est dans la branche visée.`], ['fermee', L`Fermée sans fusion`, L`La proposition n’a pas été gardée.`]];

const JOURS3 = 3 * 864e5;
/** La réponse finit-elle par une question ? La mise en forme autour ne compte pas. */
export const demandeQuoi = t => /[?？]$/.test(String(t || '').trim().replace(/[\s*_`"»”)\]]+$/, ''));
/** L'état d'une session, ou '' au repos. `x` : occupe (celle qui répond), bloque (un accord est demandé), reprises (id → heure), file (celles qui attendent leur tour). */
export function etatDe(c, { occupe = 0, bloque = false, reprises = new Map(), file = [], la = Date.now() } = {}) {
  if (occupe === c.id) return bloque ? 'cle' : 'run';
  if (reprises.get(c.id) > la) return 'lune';
  if (file.includes(c.id)) return 'sable';
  const g = c.ms.at(-1); if (!g || g.me) return c.nv ? 'ok' : '';
  const recent = la - (c.ts || 0) < JOURS3;
  if (g.stop) { if (recent) return 'stop'; } else if (g.e) return 'rate';
  if (aRelire(c.gh)) return 'oeil';
  if (!g.e && !g.stop && g.m !== 'Bob' && recent) { if (c.plan === 1) return 'plan'; if (demandeQuoi(g.t)) return 'quest'; }
  return c.nv ? 'ok' : '';
}
/** Le logo de gauche : la pull request si elle est connue, sinon la branche. */
export const brancheDe = c => !c.gh ? 'bulle' : c.pr?.e in DESSINS ? c.pr.e : c.gh.copie === 1 ? 'copie' : c.gh.local && c.gh.br === '' ? 'dossier' : 'branche';

// ---------- La pull request d'une session ----------
export const finie = pr => pr?.e === 'fusion' || pr?.e === 'fermee';
/** Une réponse de GitHub, réduite à l'état qui se montre. GitHub calcule le conflit après coup : `unknown` reste « ouverte ». */
export const etatPr = x => x.merged || x.merged_at ? 'fusion' : x.state === 'closed' ? 'fermee' : x.mergeable === false || x.mergeable_state === 'dirty' ? 'conflit' : x.draft ? 'brouillon' : x.mergeable_state === 'unstable' ? 'verif' : x.mergeable_state === 'clean' ? 'prete' : 'ouverte';
/** La dernière pull request dont l'adresse est dans la session, si elle est d'un de ses dépôts : [dépôt, numéro]. */
export function prCitee(c) {
  const miens = new Set(tousGh(c.gh).flatMap(g => [!g.local && g.d, g.og]).filter(Boolean).map(d => d.toLowerCase())); if (!miens.size) return null;
  for (const g of [...c.ms].reverse()) if (!g.me && !g.de) for (const m of [...String(g.t).matchAll(/https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/(\d+)/g)].reverse()) if (miens.has(m[1].toLowerCase())) return [m[1], +m[2]];
  return null;
}
/** Combien de pull requests de ses dépôts la discussion cite en tout. */
export function nbPr(c) {
  const miens = new Set(tousGh(c.gh).flatMap(g => [!g.local && g.d, g.og]).filter(Boolean).map(d => d.toLowerCase())), vues = new Set(c.pr ? [`${c.pr.d}#${c.pr.n}`.toLowerCase()] : []);
  if (miens.size) for (const g of c.ms) if (!g.me && !g.de) for (const m of String(g.t).matchAll(/https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/(\d+)/g)) if (miens.has(m[1].toLowerCase())) vues.add(`${m[1]}#${m[2]}`.toLowerCase());
  return vues.size;
}
/** Demande à GitHub où en est la pull request de cette session. `gh` : demande(d, n), demandeDe(d, branche). Rend vrai si le logo change. */
export async function suivrePr(c, gh) {
  const avant = JSON.stringify(c.pr), g = c.gh, cite = prCitee(c); let d, n;
  if (g.local && g.og && g.br && !/^(main|master)$/.test(g.br)) { n = (await gh.demandeDe(g.og, g.br))?.number; if (n) d = g.og; }
  if (!n && cite) [d, n] = cite;
  if (!n) { if (c.pr) delete c.pr; return avant !== undefined; }
  if (c.pr?.d === d && c.pr.n === n && finie(c.pr) && c.pr.e === 'fusion') return false;   // une fusion ne se défait pas
  c.pr = { d, n, e: etatPr(await gh.demande(d, n)) }; return JSON.stringify(c.pr) !== avant;
}
