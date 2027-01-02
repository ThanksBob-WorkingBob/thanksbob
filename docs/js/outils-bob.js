// Les outils de Working Bob donnés à Claude Code et à Codex : les mêmes que ceux d'une IA à clé (demande du propriétaire : aucune différence d'une IA à l'autre).
// L'ordinateur les leur sert (bureau/passerelle.js) ; ils s'exécutent ici, dans la page, avec les mêmes demandes d'accord.
import { OUTILS_FILS } from './ensemble.js';
import { interdit } from './regles.js';
import { clesIa } from './cles-ia.js';

const couper = (t, n) => String(t ?? '').slice(0, n);
const MONTRER = { nom: 'montrer', lecture: 1, dit: 'Open a page, a document or an image of the working folder next to the discussion, so that the person sees it. Nothing is published.', schema: { type: 'object', properties: { chemin: { type: 'string', description: 'Its path in the folder, for example index.html.' } }, required: ['chemin'], additionalProperties: false } };
const LECTURE = /^(chercher_sens|relations|documentation|classeur_fichier|discussions_lister|discussion_lire)$/;
/** Leur terminal n'a aucune clé : une commande qui en a besoin passe par Working Bob, qui demande à chaque fois et cache la clé dans ce qui revient. Une IA à clé a la même chose dans son outil « lancer ». */
const AVEC_CLES = { nom: 'lancer_avec_cles', dit: 'Run a command in the folder of the repository with kept keys as environment variables (see cles_liste). Your own terminal does not hold them. The person is asked each time, and the keys are hidden in the output.', schema: { type: 'object', properties: { commande: { type: 'string', description: 'The command.' }, cles: { type: 'array', items: { type: 'string' }, description: 'The names of the keys it needs.' } }, required: ['commande', 'cles'], additionalProperties: false } };
/** Le nom d'un outil d'une application reliée, tel que Claude Code et Codex l'acceptent. */
export const nomApp = (id, n) => ('app_' + String(id) + '_' + n).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/_+$/, '').slice(0, 48);

/** Ce dont la fabrique a besoin : `atl`, `cls`, `cx`, et des fonctions parce que app.js les remplace en route : `relais()`, `demander(sv, outil, args, fil)`. */
export function outilsBob({ atl, cls, cx, relais, filles, lans, apps, demander, regles }) {
  /** `c` : la discussion ; `g` : sa réponse ; `d` : la demande ; `x` : l'IA ; `sv` : l'application choisie pour ce message. Rend { outils, executer } ; `executer` rend { t, im, lg, rate }. */
  return async ({ c, g, d, x, sv, etape, signal }) => {
    const lit = !!(d.plan || c.prepa), muet = !!c.prepa, l = [], F = new Map(), mettre = (o, f) => { const nom = o.nom; if (F.has(nom) || interdit(c.rg, nom) || lit && !LECTURE.test(nom) && !o.lecture) return; l.push({ nom, dit: o.dit, schema: o.schema, ...o.lecture || LECTURE.test(nom) ? { lecture: 1 } : {} }); F.set(nom, f); };
    const loc = c.gh?.local, ajouter = (s, garde = () => true) => { for (const o of s?.outils || []) if (garde(o)) mettre(o, q => s.executer(o.nom, q)); };
    if (loc && !d.de) ajouter(atl().ctx?.outilsCli?.(c, c.gh, etape, signal));
    ajouter(cls.outils(c, etape));
    if (!d.de && !muet && atl().montrer0) mettre(MONTRER, async q => { const e = loc || c.esp; if (!e) throw new Error('There is no file yet.'); etape('page', q.chemin); await atl().montrer0(e, String(q.chemin), c.id); g.mo = 1; return 'Shown to the person.'; });
    if (!d.de && !lit) ajouter(atl().outils?.outilsIa(etape, c.id));
    // Les clés de ce dépôt, ou de cette discussion : s'en servir sans les voir (cles-ia.js).
    if (!d.de && !d.plan && !c.lot?.seul) {
      const k = await clesIa({ ou: loc ? { id: loc } : c.gh?.d ? { d: c.gh.d } : { fil: String(c.id) }, acces: atl().niveau(loc || '', c), muet, etape, signal }); ajouter(k && { outils: k.outils.map(o => o.nom === 'cles_liste' ? { ...o, lecture: 1 } : o), executer: k.executer });
      if (k && loc && !muet) mettre(AVEC_CLES, async q => { etape('lance', String(q.commande)); const r = await atl().lancer(String(q.commande || ''), 1, loc, c.id, signal, atl().niveau(loc, c), regles?.(c), Array.isArray(q.cles) ? q.cles : []); return !r ? 'The person refused this command. Do not ask again.' : (r.fin === undefined ? 'Still running after two minutes.' : 'Exit code ' + r.fin) + '\n' + r.t.slice(-20000); });
    }
    const r = relais(); if (r.visibles(c, x).length) { const f = r.outil(c, x, etape); for (const o of OUTILS_FILS) mettre(o, q => f(o.nom, q)); }
    if (filles?.()?.peut(c, d)) mettre(filles().outil, q => { const t = (Array.isArray(q.travaux) ? q.travaux : []).map(x => x?.titre).join(', ').slice(0, 200); etape('confie', t); return lans().etape(c, 'confie', t, e => filles().confier(c, g, q, { signal, etape: e })); });
    const ap = d.de ? null : apps?.({ c, g, d, etape, signal, lit }); if (ap) for (const o of ap.outils) mettre(o, q => ap.executer(o.nom, q));
    if (sv && !muet) for (const o of await cx.outils(sv, d.t, 24, signal)) mettre({ nom: nomApp(sv.id, o.name), dit: `[${sv.n}] ${o.description || o.titre}`, schema: o.schema, lecture: o.lecture }, async q => {
      if (!o.lecture && !await demander(sv, o, q, c.id)) return 'The person refused. Do not try again.';
      const t = await cx.executer(sv, o.name, q, signal); etape('app', `${sv.n} : ${o.titre}`); return couper(t, 60000);
    });
    return { outils: l, async executer(n, q) { const f = F.get(n); if (!f) return { t: 'Unknown tool.', rate: 1 }; try { const v = await f(q || {}); return v?.im ? v : { t: String(v ?? '') }; } catch (e) { if (e.name === 'AbortError') throw e; console.error(e.message); if (e.message === 'reconnecter') return { t: 'The access of the person to this application has expired. Tell them to connect it again in Applications.', rate: 1 }; return { t: String(e.message || e).slice(0, 2000), rate: 1 }; } } };
  };
}
