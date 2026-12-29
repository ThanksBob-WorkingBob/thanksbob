// Copies de travail (git worktree) : la même histoire Git, une autre branche, dans un dossier voisin. Bob peut y travailler sans toucher au dossier ouvert.
import { existsSync } from 'node:fs';
import { realpath } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

const refus = m => { throw new Error(m); };
export const NOM = /^[^\s~^:?*[\\\0-\x1f-][^\s~^:?*[\\\0-\x1f]{0,99}$/;
/** « git worktree list --porcelain -z » : [{ c : dossier, b : branche, ferme }]. */
export const lireCopies = t => t.split('\0\0').filter(Boolean).map(x => { const o = {}; for (const l of x.split('\0')) { const [k, ...v] = l.split(' '); if (k === 'worktree') o.c = v.join(' '); else if (k === 'branch') o.b = v.join(' ').replace('refs/heads/', ''); else if (k === 'prunable') o.perdu = 1; else if (k === 'locked') o.ferme = 1; } return o; }).filter(x => x.c);
/** Le dossier d'une nouvelle copie : à côté du projet, au nom de la branche. */
export const dossierCopie = (r, b) => join(dirname(r), basename(r) + '-' + b.replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 60));

/** git(dossier, args, options), aGit(id) : le dossier, s'il a l'accord de Git ; inscrire(dossier) : lui donne un numéro. */
export const copies = ({ git, aGit, inscrire, numero, oublier }) => ({
  async copies(id) {
    const r = await aGit(id), haut = (await git(r, ['rev-parse', '--show-toplevel'])).trim();
    return lireCopies(await git(r, ['worktree', 'list', '--porcelain', '-z'])).map((x, i) => ({ nom: basename(x.c), ou: x.c, b: x.b || '', principal: i === 0, ici: x.c === haut, perdu: !!x.perdu, id: numero(x.c) }));
  },
  async copieneuve(id, b, neuve) {
    const r = await aGit(id); if (typeof b !== 'string' || !NOM.test(b) || b.includes('..')) refus('nom');
    const haut = await realpath((await git(r, ['rev-parse', '--show-toplevel'])).trim()), d = dossierCopie(haut, b); if (existsSync(d)) refus('existe');
    await git(r, ['worktree', 'add', ...neuve ? ['-b', b, '--', d] : ['--', d, b]], { long: 1 });
    const c = await realpath(d); return { id: inscrire(c), nom: basename(c) };
  },
  /** Ouvre une copie déjà là : elle a la même histoire Git que le projet accepté. */
  async copieouvre(id, c) { const r = await aGit(id), l = lireCopies(await git(r, ['worktree', 'list', '--porcelain', '-z'])); if (!l.some(x => x.c === c) || !existsSync(c)) refus('absent'); const d = await realpath(c); return { id: inscrire(d), nom: basename(d) }; },
  /** Retire une copie. Git refuse s'il y reste des modifications : rien n'est perdu sans le dire. */
  async copieretire(id, c) {
    const r = await aGit(id), l = lireCopies(await git(r, ['worktree', 'list', '--porcelain', '-z'])), x = l.findIndex(x => x.c === c); if (x < 1) refus('absent');
    await git(l[0].c, l[x].perdu ? ['worktree', 'prune'] : ['worktree', 'remove', '--', c], { long: 1 }); const k = numero(c); if (k) oublier(k); return true;
  },
});
