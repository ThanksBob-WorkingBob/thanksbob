// Les outils qui laissent une IA se servir d'une clé sans la voir, pour les IA à clé. Le travail se fait sur l'ordinateur (bureau/cles-outils.js) : la page ne fait que passer la demande et montrer l'étape.
import { PONT, pont } from './dossier.js';

/** Dit une fois à Claude Code et à Codex, qui n'ont pas encore ces outils : un fait, rien à faire. */
export const FAIT = '[Working Bob, security fact: keys and passwords are kept encrypted by this computer. No AI reads, asks for or shows a key in this application, and files of keys are refused.]';
let lus = null, n = 0;
/** `ou` : { id : dossier } ou { d : dépôt GitHub } ou { fil } ; `acces` : l'accès de Bob ; `muet` : une IA qui prépare un message en attente, sans rien demander à la personne. */
export async function clesIa({ ou, acces, muet, etape, signal }) {
  if (!PONT) return null; try { lus ||= await pont('cleoutils'); } catch (e) { console.error(e.message); return null; }
  const noms = new Set(lus.outils.map(x => x.nom));
  return {
    outils: muet ? lus.outils.filter(x => x.nom === 'cles_liste') : lus.outils, dit: lus.regle, sait: x => noms.has(x),
    async executer(nom, a) {
      const k = Date.now() + '-' + ++n, arret = () => pont('clearret', k).catch(() => {}); let hote = ''; try { hote = new URL(a.adresse).host; } catch {}
      // Une demande de clé a déjà sa carte : seul l'usage d'une clé est une étape.
      if (nom === 'cle_appeler') etape('cle', `${String(a.methode || 'GET').toUpperCase()} ${hote}`.slice(0, 120)); signal?.addEventListener('abort', arret);
      try { const r = await pont('cleoutil', nom, a, { ou, acces, muet, k }); signal?.throwIfAborted(); if (r.e === 'arret') throw Object.assign(new Error('arret'), { name: 'AbortError' }); if (r.e) throw new Error(r.e); return r.t; } finally { signal?.removeEventListener('abort', arret); }
    },
  };
}
