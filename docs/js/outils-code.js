// Ce qu'une IA branchée peut faire dans un projet : regarder, modifier, et lancer une commande si la personne l'accepte.
// Rien ici ne touche à la page. Consignes en anglais simple : ce sont des textes pour l'IA, pas pour la personne.
import { L } from './langue.js';
import { chemin, differences } from './depot.js';
import { secret } from './dossier.js';

const s = (props, req) => ({ type: 'object', properties: Object.fromEntries(Object.entries(props).map(([k, d]) => [k, { type: /^(debut|fin)$/.test(k) ? 'integer' : 'string', description: d }])), required: req, additionalProperties: false });
const LIRE = [
  { nom: 'lister', dit: 'List the files of the project whose path contains a text (empty text: all files).', schema: s({ texte: 'Part of a path, or an empty string.' }, ['texte']) },
  { nom: 'lire', dit: 'Read a file of the project. Read a file before changing it.', schema: s({ chemin: 'Path from the project root.', debut: 'First line, from 1 (optional).', fin: 'Last line (optional).' }, ['chemin']) },
];
const CHERCHER = { nom: 'chercher', dit: 'Search a text in all the files of the project (case-insensitive, not a regular expression). Returns path:line: text.', schema: s({ texte: 'Text to find.' }, ['texte']) };
const ECRIRE = [
  { nom: 'modifier', dit: 'Replace one passage of a file. "avant" must be copied exactly from the file and appear only once.', schema: s({ chemin: 'Path from the project root.', avant: 'Exact current passage.', apres: 'New passage.' }, ['chemin', 'avant', 'apres']) },
  { nom: 'ecrire', dit: 'Create a file, or replace a whole file. Give the full content.', schema: s({ chemin: 'Path from the project root.', contenu: 'Full content.' }, ['chemin', 'contenu']) },
  { nom: 'supprimer', dit: 'Delete one file of the project, only when the request needs it.', schema: s({ chemin: 'Path from the project root.' }, ['chemin']) },
];
const LANCER = { nom: 'lancer', dit: 'Run one shell command in the project folder, for example its tests. The person sees it and must accept it. Never use it to read secrets or to publish anything.', schema: { ...s({ commande: 'The command.' }, ['commande']), properties: { commande: { type: 'string', description: 'The command.' }, cles: { type: 'array', items: { type: 'string' }, description: 'Optional. Names of kept keys this command needs as environment variables (see cles_liste). The person is asked each time.' } } } };

/** `depot` : github.js ou dossier.js ; `e` : état du projet ; `gh` : le projet de la discussion ; `etape(genre, texte)` montre ce qui se passe. */
export function outilsCode({ depot, gh, e, direct, etape, lancer, chercher, ecrit }) {
  const avant = new Map(), ecrits = new Map(), connus = () => [...new Set([...e.tous.keys(), ...Object.keys(gh.ch)])].filter(p => gh.ch[p]?.h !== null);   // null : à supprimer
  const cible = p => { const c = chemin(p, connus()); if (!c) throw new Error('This path is not possible.'); if (secret(c)) throw new Error('This file may hold secrets: it is never shown to an AI.'); return c; };
  const poser = async (p, a, h) => {
    if (!avant.has(p)) avant.set(p, a); ecrits.set(p, h);
    const s = gh.ch[p] ? gh.ch[p].s : e.tous.get(p)?.sha || '';
    if (direct) { await depot.ecrire(gh, { [p]: { h, s } }, true); if (h === null) e.tous.delete(p); else e.tous.set(p, { path: p, sha: gh.av[p].s }); await ecrit?.(p); }
    else if (h === null && !s && gh.ch[p]) { delete gh.ch[p]; e.tous.delete(p); }   // créé dans cette discussion, jamais écrit
    else { const b = gh.ch[p] ? gh.ch[p].b : a; gh.ch[p] = { h, s, ...h !== null && typeof b === 'string' ? { b } : {} }; if (!e.tous.has(p)) e.tous.set(p, { path: p, sha: '' }); }
    const d = differences(a, h ?? '', 0); etape(h === null ? 'retire' : 'ecrit', p + (a === undefined ? '' : ` +${d.plus} −${d.moins}`));
    return direct ? 'Done, written on disk.' : 'Done. The change waits for the approval of the person: it is not on disk yet.';
  };
  const F = {
    lister({ texte }) { const l = connus().filter(p => p.toLowerCase().includes(texte.toLowerCase())); etape('liste', texte || L`Tous les fichiers`); return l.slice(0, 500).join('\n') + (l.length > 500 ? `\n… ${l.length - 500} more` : '') || 'No file.'; },
    async lire({ chemin: c, debut, fin }) {
      const p = cible(c), t = await depot.contenu(gh, e, p); if (t === undefined) throw new Error('This file does not exist.');
      etape('lu', p); const l = t.split('\n'), a = Math.max(1, debut | 0), r = l.slice(a - 1, fin > 0 ? fin : undefined).join('\n');
      return r.length > 60000 ? r.slice(0, 60000) + `\n[cut: ${l.length} lines in all, use debut and fin]` : r;
    },
    async chercher({ texte }) { etape('cherche', texte); return (await chercher(texte)).filter(x => !secret(x.p)).map(x => `${x.p}:${x.n}: ${x.t}`).join('\n') || 'Nothing found.'; },
    async modifier({ chemin: c, avant: x, apres }) {
      const p = cible(c), t = await depot.contenu(gh, e, p); if (t === undefined) throw new Error('This file does not exist.');
      const crlf = t.includes('\r\n'), f = y => crlf ? y.replace(/\r?\n/g, '\r\n') : y, k = f(x), i = k ? t.indexOf(k) : -1;
      if (i < 0) throw new Error('"avant" was not found. Read the file again and copy the passage exactly.');
      if (t.indexOf(k, i + 1) >= 0) throw new Error('"avant" appears several times. Give a longer passage.');
      return poser(p, t, t.slice(0, i) + f(apres) + t.slice(i + k.length));
    },
    async ecrire({ chemin: c, contenu }) { const p = cible(c), t = await depot.contenu(gh, e, p); return t === contenu ? 'Already the same.' : poser(p, t, contenu); },
    async supprimer({ chemin: c }) { const p = cible(c), t = await depot.contenu(gh, e, p); if (t === undefined) throw new Error('This file does not exist.'); return poser(p, t, null); },
    async lancer({ commande, cles }) {
      etape('lance', commande); const r = await lancer(commande, Array.isArray(cles) && cles.length ? cles : undefined);
      if (!r) return 'The person refused this command. Do not ask again.';
      return (Object.keys(gh.ch).length ? 'Warning: your changes are not on disk yet, this ran on the old files.\n' : '') + (r.fin === undefined ? 'Still running after two minutes.' : 'Exit code ' + r.fin) + '\n' + (r.t.length > 20000 ? '…' + r.t.slice(-20000) : r.t);
    },
  };
  return {
    outils: [...LIRE, ...chercher ? [CHERCHER] : [], ...ECRIRE, ...lancer ? [LANCER] : []], executer: (n, a) => F[n](a),
    /** Ce qui a changé pendant cette réponse, ligne par ligne. */
    async bilan() { const l = []; for (const [p, a] of avant) { let h = await depot.contenu(gh, e, p);
      // Une autre discussion a écrit dans le même fichier depuis : la carte ne compte que ce que celle-ci a changé.
      if (h !== (ecrits.get(p) ?? undefined) && depot.parBob?.(gh.local, p, e.tous.get(p)?.sha)) h = ecrits.get(p) ?? undefined;
      if (h !== a) l.push({ p, n: a === undefined, ...h === undefined ? { r: 1 } : {}, ...differences(a, h) }); } return l; },
  };
}
