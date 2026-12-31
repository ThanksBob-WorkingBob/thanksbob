// Points de retour : l'état des fichiers d'un dossier, gardé avant chaque demande faite à Bob. Rien n'est écrit dans le dossier de la personne ni dans son dépôt Git :
// les copies vont dans les données de l'application, rangées par Git lui-même (un dépôt à part, qui ne garde que ce qui change).
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const refus = m => { throw new Error(m); }, GARDES = 150, LOURD = 5e6;
// Les fichiers de clés et de mots de passe ne sont jamais copiés : revenir à un point ne les touche pas.
const SECRETS = ['.env', '.env.*', '!.env.example', '!.env.sample', '*.pem', '*.key', '*.p12', '*.pfx', '*.keystore', '*.jks', 'id_rsa*', 'id_dsa*', 'id_ecdsa*', 'id_ed25519*', '.npmrc', '.netrc', '.pypirc', '.git-credentials', 'credentials', 'credentials.json', 'secret.json', 'secrets.json', 'secret.y*ml', 'secrets.y*ml', 'secret.toml', 'secrets.toml'];
export const NUMERO = /^[0-9a-f]{40}$/;

/** ou() : les données de l'application ; racine(id) : le dossier ; liste(id) : ses fichiers ; caches : les dossiers jamais lus. */
export const points = ({ ou, racine, liste, caches }) => {
  const suite = new Map();   // un dossier, une chose à la fois
  const seul = (id, f) => { const p = (suite.get(id) || Promise.resolve()).then(f, f); suite.set(id, p.catch(() => {})); return p; };
  const G = id => join(ou(), 'points', id.replace(/[^\w-]/g, ''));
  const git = (id, r, args, long) => new Promise((ok, non) => execFile('git', ['-c', 'core.quotepath=off', '-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=' + join(G(id), 'rien'), '-c', 'core.autocrlf=false', '-c', 'core.safecrlf=false', '-c', 'core.longpaths=true', '-c', 'gc.auto=0', '-c', 'submodule.recurse=false', '-c', 'user.name=Bob', '-c', 'user.email=bob@localhost', '-c', 'commit.gpgsign=false', ...args],
    { cwd: r, maxBuffer: 5e7, timeout: long ? 120000 : 30000, windowsHide: true, env: { ...process.env, GIT_DIR: G(id), GIT_WORK_TREE: r, GIT_INDEX_FILE: join(G(id), 'index'), GIT_TERMINAL_PROMPT: '0', GIT_CONFIG_NOSYSTEM: '1' } }, (e, out) => e ? non(Object.assign(new Error('git'), { dit: String(e.message).slice(0, 300) })) : ok(out)));
  async function pret(id, r, l) {
    if (!existsSync(join(G(id), 'HEAD'))) { await mkdir(G(id), { recursive: true }); await git(id, r, ['init', '-q']); }
    await mkdir(join(G(id), 'info'), { recursive: true });
    const lourds = (l || (await liste(id)).l).filter(f => f.t > LOURD).slice(0, 2000).map(f => '/' + f.p.replace(/[\\*?[\]!# ]/g, '\\$&'));
    await writeFile(join(G(id), 'info', 'exclude'), [...[...caches].map(c => c + '/'), ...SECRETS, ...lourds].join('\n') + '\n');
    // Les fichiers sont gardés tels quels, sans les transformations demandées par le dépôt.
    await writeFile(join(G(id), 'info', 'attributes'), '* -text -filter -ident -working-tree-encoding -eol\n');
  }
  async function prendre(id, r, l) {
    // La première fois, tout le dépôt est à garder : en un seul fichier (`bigFileThreshold`), et non un par fichier du dépôt, ce que Windows écrit très lentement.
    const neuf = !existsSync(join(G(id), 'index')); await pret(id, r, l); await git(id, r, [...neuf ? ['-c', 'core.bigFileThreshold=1'] : [], 'add', '-A', '--ignore-errors', '--', '.'], 1).catch(e => { if (!/index/.test(e.dit)) return; throw e; });
    const arbre = (await git(id, r, ['write-tree'])).trim(), der = (await git(id, r, ['for-each-ref', '--sort=-refname', '--count=1', '--format=%(objectname) %(tree)', 'refs/points'])).trim().split(' ');
    if (der[1] === arbre) return der[0];
    const c = (await git(id, r, ['commit-tree', arbre, '-m', 'point'])).trim(); await git(id, r, ['update-ref', 'refs/points/' + String(Date.now()).padStart(15, '0'), c]); return c;
  }
  const ranger = async (id, r) => { const l = (await git(id, r, ['for-each-ref', '--sort=refname', '--format=%(refname)', 'refs/points'])).split('\n').filter(Boolean); if (l.length <= GARDES) return; for (const x of l.slice(0, l.length - GARDES + 40)) await git(id, r, ['update-ref', '-d', x]); await git(id, r, ['gc', '-q', '--prune=now'], 1); };
  const connu = async (id, r, c) => { if (typeof c !== 'string' || !NUMERO.test(c) || !existsSync(join(G(id), 'HEAD'))) refus('point'); await git(id, r, ['cat-file', '-e', c + '^{commit}']).catch(() => refus('point')); };
  const ecarts = async (id, r, a, b) => { const x = (await git(id, r, ['diff-tree', '-r', '-z', '--no-renames', '--name-status', a, b])).split('\0'), l = []; for (let i = 0; i + 1 < x.length; i += 2) l.push({ e: x[i], p: x[i + 1] }); return l; };
  return {
    /** Garde l'état du dossier. Rend son numéro, ou '' si Git manque ou si le dossier est trop gros. */
    point: id => seul(id, async () => { const r = await racine(id), { l, plein } = await liste(id); if (plein || l.length > 15000) return ''; try { const c = await prendre(id, r, l); ranger(id, r).catch(e => console.error(e.message)); return c; } catch (e) { console.error('point : ' + (e.dit || e.message)); return ''; } }),
    /** Un point se prend pendant que la demande part. Rien ne s'écrit et aucune commande ne se lance avant qu'il soit pris. */
    pointfini: async id => { await suite.get(id); },
    /** Ce que changerait un retour : [{ p, e }] ('A' : le fichier reviendrait, 'D' : il serait retiré, 'M' : il redeviendrait comme avant). */
    pointvoir: async (id, c) => { const r = await racine(id); return seul(id, async () => { await connu(id, r, c); return ecarts(id, r, await prendre(id, r), c); }); },
    /** Le texte d'un fichier à ce point, ou null s'il n'y était pas ou n'est pas du texte. */
    pointlire: async (id, c, p) => { const r = await racine(id); if (typeof p !== 'string' || !p || p.includes('\0')) refus('chemin'); return seul(id, async () => { await connu(id, r, c); const t = await git(id, r, ['cat-file', 'blob', c + ':' + p]).catch(() => null); return t === null || t.includes('\0') ? null : t; }); },
    /** Remet les fichiers comme à ce point. L'état d'avant est gardé : rend { avant, l }. */
    pointva: async (id, c) => { const r = await racine(id); return seul(id, async () => { await connu(id, r, c); const avant = await prendre(id, r), l = await ecarts(id, r, avant, c); if (l.length) await git(id, r, ['read-tree', '-u', '--reset', c], 1); return { avant, l }; }); },
  };
};
