// Les étapes du travail, annoncées par l'IA elle-même : une carte au-dessus de la saisie dès qu'il y en a plusieurs (demande du propriétaire).
// Claude Code et Codex tiennent leur liste eux-mêmes ; une IA à clé reçoit un outil pour la montrer, sans y être obligée.
// Rien ici ne touche à la page. Une étape : [texte, état]. États : 'v' à venir, 'c' en cours, 'f' faite, 'r' ratée, 'x' retirée (gardée pour son rang).
export const MAX_ETAPES = 30;
const ETAT = { pending: 'v', todo: 'v', in_progress: 'c', doing: 'c', completed: 'f', done: 'f', failed: 'r', cancelled: 'x', deleted: 'x' };
const net = t => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
const etat = e => ETAT[String(e ?? '')] || 'v';

/** L'outil donné à une IA à clé. Un fait, pas une demande : elle s'en sert si elle veut. */
export const OUTIL_ETAPES = { nom: 'etapes', dit: 'Shows the person the list of the steps of the work, with the state of each, above the place where they write. Each call replaces the whole list.',
  schema: { type: 'object', properties: { etapes: { type: 'array', description: 'All the steps, in order.', items: { type: 'object', properties: { texte: { type: 'string', description: 'The step, in a few words, in the language of the person.' }, etat: { type: 'string', enum: ['todo', 'doing', 'done', 'failed'] } }, required: ['texte', 'etat'], additionalProperties: false } } }, required: ['etapes'], additionalProperties: false } };

/** Une liste venue d'une IA, quelle que soit sa forme : [texte, état] ou { texte | content | text | subject, etat | status | completed }. */
export const deListe = l => (Array.isArray(l) ? l : []).map(x => Array.isArray(x) ? [net(x[0]), etat(x[1])] : [net(x?.texte ?? x?.content ?? x?.text ?? x?.subject), x?.completed === true ? 'f' : etat(x?.etat ?? x?.status)]).filter(x => x[0]).slice(0, MAX_ETAPES);

/** Un changement : ['tout', liste] remplace ; ['plus', texte] ajoute ; ['etat', rang depuis 1, état, texte] change une étape. Rend une nouvelle liste. */
export function avancer(l, op) {
  const [k, a, b, c] = Array.isArray(op) ? op : [];
  if (k === 'tout') return deListe(a);
  const r = (l || []).map(x => [...x]);
  if (k === 'plus') { const t = net(a); if (t && r.length < MAX_ETAPES) r.push([t, 'v']); }
  if (k === 'etat') { const x = r[(+a | 0) - 1]; if (x) { if (b) x[1] = etat(b); if (net(c)) x[0] = net(c); } }
  return r;
}
/** Ce qui se compte et se montre : les étapes retirées n'en sont plus. */
export const vues = l => (l || []).filter(x => x[1] !== 'x');
export const bilan = l => ({ n: vues(l).length, f: vues(l).filter(x => x[1] === 'f').length });
/** La réponse est finie : plus rien n'est « en cours ». Sur une panne, l'étape en cours a raté ; sinon elle reste à faire. */
export const finir = (l, panne) => (l || []).map(([t, e]) => [t, e === 'c' ? panne ? 'r' : 'v' : e]);
/** La carte ne sert que s'il y a plusieurs étapes, et tant que l'IA travaille ou qu'il en reste. */
export const aMontrer = (l, occupe) => vues(l).length > 1 && (!!occupe || vues(l).some(x => x[1] !== 'f'));

// Les signes, à gauche de chaque étape. `a` : l'étape en cours attend l'accord de la personne.
const svg = (c, d) => `<svg class="avs ${c}" viewBox="0 0 20 20" aria-hidden="true">${d}</svg>`;
const SIGNES = {
  f: svg('sg-vert', '<circle class="p" cx="10" cy="10" r="8"/><path class="t" d="M6.4 10.3l2.4 2.4 4.8-5"/>'),
  c: svg('c sg-violet', '<circle cx="10" cy="10" r="7.2" stroke-opacity=".28"/><path d="M10 2.8a7.2 7.2 0 0 1 7.2 7.2"/>'),
  v: svg('sg-gris', '<circle cx="10" cy="10" r="7.2" stroke-dasharray="2.6 3.05"/>'),
  r: svg('sg-rouge', '<circle class="p" cx="10" cy="10" r="8"/><path class="t" d="M7.2 7.2l5.6 5.6M12.8 7.2l-5.6 5.6"/>'),
  a: svg('sg-orange', '<circle class="p" cx="10" cy="10" r="8"/><path class="t" d="M8 6.8v6.4M12 6.8v6.4"/>'),
};
export const signe = e => SIGNES[e] || SIGNES.v;
export const TEINTE = { f: 'sg-vert', c: 'sg-violet', v: 'sg-gris', r: 'sg-rouge', a: 'sg-orange' };
