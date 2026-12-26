// Recherche sur Internet, directement depuis l'appareil. Seuls les mots cherchés partent :
// ni la discussion, ni les documents. Exa d'abord, Parallel s'il ne répond pas. Sans compte ni clé.
import { mcp } from './connexions.js';

const MOTEURS = [
  { id: 'web-exa', n: 'Exa', url: 'https://mcp.exa.ai/mcp', libre: 1, outil: 'web_search_exa', args: (q, but) => ({ query: q, numResults: 6, objective: but }), lire: t => t.split(/\n+---\n+(?=Title: )/).map(b => ({ t: /^Title: (.*)$/m.exec(b)?.[1], u: /^URL: (.*)$/m.exec(b)?.[1], d: /^Published: (\d{4}-\d\d-\d\d)/m.exec(b)?.[1], x: b.split(/^(?:Highlights|Text):\s*$/m)[1] || '' })) },
  { id: 'web-parallel', n: 'Parallel', url: 'https://search.parallel.ai/mcp', libre: 1, outil: 'web_search', args: (q, but) => ({ objective: but, search_queries: [q.slice(0, 120)] }), lire: t => JSON.parse(t).results.map(r => ({ t: r.title, u: r.url, d: /^\d{4}-\d\d-\d\d/.exec(r.publish_date || '')?.[0], x: (r.excerpts || []).join('\n') })) },
];
const net = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’]/g, "'");
const FRAIS = /\b(meteo|temps fait-il|actualites?|nouvelles du|prix|tarifs?|combien (coute|valent|vaut)|(pas|moins) chere?s?|(meilleure?s?|quel(le)?s?) .{0,40}(acheter|choisir|marque|modele)|meilleure?s? .{2,}(20\d\d|euros?|€|qualite|marche)|comparatif|comparaison|benchmark|compare[rz]?|avis sur|test de|horaires?|ouverte?s? (le|ce|a)|derniere?s? (nouvelle|version|modele)|en ce moment|cette semaine|score du|resultat du|(sur|dans) (internet|le web|google)|202[6-9]|203\d)\b/;
/** La question demande-t-elle une information récente ? */
export const utile = t => { const n = net(t); return FRAIS.test(n) || /\d ?(€|euros?)/.test(n) && /\b(moins de|a|pour|budget|sous|entre|autour)\b/.test(n) || /\b(quel(le)?s? est le |les? |la )?meilleure?s? (?!facon|maniere|ami|moyen|solution|voeux)/.test(n); };

/** Est-ce un choix de produit ? */
export const achat = t => /\b(compar\w*|benchmark|meilleure?s?|acheter|choisir|avis sur|(pas|moins) chere?s?)\b/.test(net(t));

/** Mots envoyés : jamais d'adresse mail, de lien ni de long numéro. Une question courte reprend la précédente. */
export function mots(t, avant) {
  const p = x => x.replace(/\S+@\S+/g, ' ').replace(/https?:\/\/\S+/g, ' ').replace(/\b[A-Z]{2}\d{2}(?: ?[\dA-Z]{4}){3,}[ \dA-Z]*/g, ' ').replace(/\+?\d(?:[ .-]?\d){7,}/g, ' ').replace(/[«»"\s]+/g, ' ').trim();
  const q = p(t);
  return (avant && !(utile(t) && q.split(' ').length > 6) ? p(avant).slice(0, 110) + ', ' + q : q).slice(0, 220);
}
const texte = x => x.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\s*\n\.\.\.\n\s*/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim();
const site = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.hostname.replace(/^www\./, '') : ''; } catch { return ''; } };

const deja = new Map();
/** Renvoie { n: moteur, s: [{ t, u, h, d, x }] }. */
export async function chercher(q, achat, signal) {
  if (deja.has(q) && Date.now() - deja.get(q).le < 6e5) return deja.get(q);
  const but = `${q}. ${achat ? 'Comparatifs et tests récents en français, avec noms des modèles, prix en euros, points forts et points faibles.' : 'Pages récentes et fiables, de préférence en français, avec la réponse précise.'}`;
  let raison;
  for (const m of MOTEURS) {
    try {
      const r = await mcp(m, 'tools/call', { name: m.outil, arguments: m.args(q, but) }, AbortSignal.any([signal, AbortSignal.timeout(20000)]));
      const t = (r.content || []).map(c => c.text || '').join('\n');
      if (r.isError) throw new Error(t.slice(0, 200));
      const vus = new Set(), s = m.lire(t).map(x => ({ ...x, h: site(x.u), x: texte(x.x || '') })).filter(x => x.h && x.x && !vus.has(x.h) && vus.add(x.h)).slice(0, 5);
      if (!s.length) throw new Error('vide');
      const z = { n: m.n, s, le: Date.now() };
      if (deja.size > 20) deja.clear();
      deja.set(q, z);
      return z;
    } catch (e) { signal.throwIfAborted(); console.warn('recherche', m.n, e.message); raison = e; }
  }
  throw new Error(raison?.message === 'vide' ? 'web vide' : 'web');
}
/** Extraits donnés à l'IA, dans la place disponible. */
export function extraits(s, place) {
  let reste = place, t = '';
  s.forEach((x, i) => {
    const n = Math.floor(reste / (s.length - i)), b = `[${i + 1}] ${x.h}${x.d ? ', ' + x.d.split('-').reverse().join('/') : ''} : ${(x.t || '').slice(0, 90)}\n${x.x}`.slice(0, n);
    reste -= b.length; t += b + '\n\n';
  });
  return t;
}
