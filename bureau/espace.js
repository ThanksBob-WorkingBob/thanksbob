// L'espace de travail d'une discussion sans dépôt : un dossier à elle, dans les données de Working Bob. Claude Code et Codex y écrivent leurs pages, leurs documents et leurs images,
// qui s'ouvrent aussitôt dans l'application. La personne enregistre ensuite ce qu'elle veut où elle veut. Rien d'ici ne touche à un autre dossier sans sa réponse dans une fenêtre de l'ordinateur.
import { existsSync } from 'node:fs';
import { copyFile, cp, mkdir, readdir, stat } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';

const FIL = /^[\w-]{1,40}$/, refus = m => { throw new Error(m); };
/** Un nom de dossier possible partout, tiré d'un titre. */
export const nomDossier = t => String(t ?? '').replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '').slice(0, 60) || 'Working Bob';
/** Le même nom, suivi d'un numéro s'il est déjà pris. */
export const libre = (d, n, pris = existsSync) => { const e = extname(n), b = basename(n, e); let f = join(d, n); for (let i = 2; pris(f); i++) f = join(d, `${b} ${i}${e}`); return f; };
/** Ce qui est neuf ou changé entre deux listes de fichiers : [{ p, n : nouveau }]. Les fichiers cachés n'y sont pas. */
export const changes = (avant, apres) => { const m = new Map(avant.map(x => [x.p, x.t + ' ' + x.m])); return apres.filter(x => !/(^|\/)\./.test(x.p) && m.get(x.p) !== x.t + ' ' + x.m).map(x => ({ p: x.p, t: x.t, ...m.has(x.p) ? {} : { n: 1 } })); };

export function espaces({ ou, inscrire, racine, place, choisirFichier, choisirDossier, jeter, telechargements }) {
  const base = () => join(ou(), 'travail');
  return {
    /** Le numéro du dossier de travail de cette discussion, créé au besoin. */
    async espace(fil) { if (!FIL.test(String(fil ?? ''))) refus('chemin'); const d = join(base(), String(fil)); await mkdir(d, { recursive: true }); return inscrire(d, String(fil)); },
    /** Un fichier de la discussion, enregistré là où la personne le dit. Rend son nouveau nom, null si elle renonce. */
    async enregistrersous(id, p) { const f = await place(await racine(id), p), d = await choisirFichier(join(telechargements(), basename(f))); if (!d) return null; await copyFile(f, d); return basename(d); },
    /** Tous les fichiers de la discussion, dans un dossier neuf à son nom. Rien n'y est remplacé. */
    async enregistrertout(id, titre) { const r = await racine(id), d = await choisirDossier(); if (!d) return null; const v = libre(d, nomDossier(titre)); await cp(r, v, { recursive: true, errorOnExist: true, force: false, filter: x => !/(^|[\\/])(node_modules|\.git)$/.test(x) }); return v; },
    /** Au démarrage : les dossiers de discussions supprimées depuis plus d'un jour vont à la corbeille de l'ordinateur, où ils se retrouvent encore. */
    async espacesranges(gardes) {
      if (!Array.isArray(gardes)) refus('chemin'); const g = new Set(gardes.map(String)); let n = 0;
      for (const x of await readdir(base(), { withFileTypes: true }).catch(() => [])) { if (!x.isDirectory() || g.has(x.name)) continue; const d = join(base(), x.name), s = await stat(d).catch(() => null); if (!s || Date.now() - s.mtimeMs < 864e5) continue; await jeter(d).then(() => n++, e => console.error(e.message)); }
      return n;
    },
  };
}
