// Points de retour : l'état des fichiers d'un dossier, gardé avant chaque demande faite à Bob. Rien n'est écrit dans le dossier de la personne ni dans son dépôt Git :
// les copies vont dans les données de l'application, rangées par Git lui-même (un dépôt à part, qui ne garde que ce qui change).
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const refus = m => { throw new Error(m); }, GARDES = 150, LOURD = 5e6;
/** Au-delà, aucun point n'est pris : la personne le lit sous son message (`pointdit`). */
export const MAX = 15000;
// Les fichiers de clés et de mots de passe ne sont jamais copiés : revenir à un point ne les touche pas.
const SECRETS = ['.env', '.env.*', '!.env.example', '!.env.sample', '*.pem', '*.key', '*.p12', '*.pfx', '*.keystore', '*.jks', 'id_rsa*', 'id_dsa*', 'id_ecdsa*', 'id_ed25519*', '.npmrc', '.netrc', '.pypirc', '.git-credentials', 'credentials', 'credentials.json', 'secret.json', 'secrets.json', 'secret.y*ml', 'secrets.y*ml', 'secret.toml', 'secrets.toml'];
export const NUMERO = /^[0-9a-f]{40}$/;

/** Ce que Git a dit, sans ses conseils : c'est ce que le journal garde et ce que la personne lit. */
const ditDe = (e, err) => String(err || '').split('\n').map(x => x.trim()).filter(x => x && !/^hint:/.test(x)).join(' ').slice(0, 300) || (e.code === 'ENOENT' ? 'git' : String(e.message).split('\n')[0].slice(0, 120));

/** ou() : les données de l'application ; racine(id) : le dossier ; liste(id) : ses fichiers ; caches : les dossiers jamais lus ; vieux : l'âge où un verrou resté est retiré. */
export const points = ({ ou, racine, liste, caches, vieux = 120000, max = MAX }) => {
  const dits = new Map(), vides = new Map(), vivants = new Map();   // par dossier : pourquoi le dernier point n'a pas été pris, les dépôts du dossier sans rien de gardé, les commandes Git en cours
  const suite = new Map();   // un dossier, une chose à la fois
  const seul = (id, f) => { const p = (suite.get(id) || Promise.resolve()).then(f, f); suite.set(id, p.catch(() => {})); return p; };
  const G = id => join(ou(), 'points', id.replace(/[^\w-]/g, ''));
  const git = (id, r, args, long) => new Promise((ok, non) => execFile('git', ['-c', 'core.quotepath=off', '-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=' + join(G(id), 'rien'), '-c', 'core.autocrlf=false', '-c', 'core.safecrlf=false', '-c', 'core.longpaths=true', '-c', 'gc.auto=0', '-c', 'submodule.recurse=false', '-c', 'user.name=Bob', '-c', 'user.email=bob@localhost', '-c', 'commit.gpgsign=false', ...args],
    vivants.set(id, (vivants.get(id) || 0) + 1) && { cwd: r, maxBuffer: 5e7, timeout: long ? 120000 : 30000, windowsHide: true, env: { ...process.env, GIT_DIR: G(id), GIT_WORK_TREE: r, GIT_INDEX_FILE: join(G(id), 'index'), GIT_TERMINAL_PROMPT: '0', GIT_CONFIG_NOSYSTEM: '1', LANGUAGE: 'en' } }, (e, out, err) => { vivants.set(id, vivants.get(id) - 1); e ? non(Object.assign(new Error('git'), { dit: ditDe(e, err), code: e.code, lent: !!e.killed, err: String(err || '') })) : ok(out); }));
  // Un arrêt brutal laisse un verrou dans le dépôt des points, et Git refuse alors tout. Seuls ces fichiers-là sont regardés : jamais ceux du dépôt de la personne.
  const verrous = async id => { const g = G(id), l = ['index.lock', 'HEAD.lock', 'packed-refs.lock'].map(n => join(g, n)), v = []; for (const n of await readdir(join(g, 'refs', 'points')).catch(() => [])) if (n.endsWith('.lock')) l.push(join(g, 'refs', 'points', n)); for (const p of l) { const s = await stat(p).catch(() => null); if (s?.isFile()) v.push({ p, t: s.mtimeMs }); } return v; };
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
    // Git sort avec 1 quand quelques fichiers n'ont pas pu être lus : le point se prend sans eux, et le journal dit lesquels. Tout autre refus arrête le point.
    const neuf = !existsSync(join(G(id), 'index')); await pret(id, r, l); let sans = [];
    await git(id, r, [...neuf ? ['-c', 'core.bigFileThreshold=1'] : [], 'add', '-A', '--ignore-errors', '--', '.'], 1).catch(e => { if (e.code !== 1) throw e; sans = [...e.err.matchAll(/'(.+?)\/?' does not have a commit checked out/g)].map(m => m[1]); sans.dit = e.err.split('\n').filter(x => /^error:/.test(x)).join(' ').slice(0, 300); if (sans.dit !== vides.get(id)?.dit) console.error('point partiel : ' + (sans.dit || e.dit)); });
    vides.set(id, sans);
    const arbre = (await git(id, r, ['write-tree'])).trim(), der = (await git(id, r, ['for-each-ref', '--sort=-refname', '--count=1', '--format=%(objectname) %(tree)', 'refs/points'])).trim().split(' ');
    if (der[1] === arbre) return der[0];
    const c = (await git(id, r, ['commit-tree', arbre, '-m', 'point'])).trim(); await git(id, r, ['update-ref', 'refs/points/' + String(Date.now()).padStart(15, '0'), c]); return c;
  }
  /** Un verrou plus vieux que la plus longue de nos commandes, et aucune commande en cours : il est retiré, et le point se reprend une fois. */
  async function sur(id, r, l) {
    try { return await prendre(id, r, l); } catch (e) {
      const v = await verrous(id); if (!v.length) throw e;
      if (vivants.get(id) || v.some(x => Date.now() - x.t < vieux)) throw Object.assign(e, { verrou: 1 });
      for (const x of v) await rm(x.p, { force: true }); console.error('point : verrou resté, retiré (' + v.map(x => x.p).join(', ') + ') : ' + e.dit);
      return prendre(id, r, l);
    }
  }
  const rate = (id, c, e) => { const d = { c, ...c === 'gros' ? { n: max } : {}, ...e?.dit && c !== 'sansgit' ? { dit: e.dit } : {} }; dits.set(id, d); console.error('point non pris (' + ({ gros: 'plus de ' + max + ' fichiers', sansgit: 'Git est introuvable', verrou: 'verrou récent', lent: 'Git trop long', git: 'Git a refusé' })[c] + ') : ' + (e?.dit || id)); return ''; };
  const ranger = async (id, r) => { const l = (await git(id, r, ['for-each-ref', '--sort=refname', '--format=%(refname)', 'refs/points'])).split('\n').filter(Boolean); if (l.length <= GARDES) return; for (const x of l.slice(0, l.length - GARDES + 40)) await git(id, r, ['update-ref', '-d', x]); await git(id, r, ['gc', '-q', '--prune=now'], 1); };
  const connu = async (id, r, c) => { if (typeof c !== 'string' || !NUMERO.test(c) || !existsSync(join(G(id), 'HEAD'))) refus('point'); await git(id, r, ['cat-file', '-e', c + '^{commit}']).catch(() => refus('point')); };
  const ecarts = async (id, r, a, b) => { const x = (await git(id, r, ['diff-tree', '-r', '-z', '--no-renames', '--name-status', a, b])).split('\0'), l = []; for (let i = 0; i + 1 < x.length; i += 2) l.push({ e: x[i], p: x[i + 1] }); return l; };
  return {
    /** Garde l'état du dossier. Rend son numéro, ou '' s'il n'a pas pu être pris : `pointdit` dit alors pourquoi. */
    point: id => seul(id, async () => { const r = await racine(id), { l, plein } = await liste(id); if (plein || l.length > max) return rate(id, 'gros'); try { const c = await sur(id, r, l); dits.delete(id); ranger(id, r).catch(e => console.error('point, rangement : ' + (e.dit || e.message))); return c; } catch (e) { return rate(id, e.code === 'ENOENT' && existsSync(r) ? 'sansgit' : e.lent ? 'lent' : e.verrou ? 'verrou' : 'git', e); } }),
    /** Pourquoi le dernier point de ce dossier n'a pas été pris : { c : 'gros' | 'sansgit' | 'verrou' | 'lent' | 'git', n, dit }, ou null s'il l'a été. */
    pointdit: async id => { await suite.get(id); return dits.get(id) || null; },
    /** Ce qu'un point ne garde pas : { sous : les dépôts placés dans le dépôt (sous-modules compris), n : leur nombre, ignores : un .gitignore écarte des fichiers }. */
    pointlimites: async (id, c) => { const r = await racine(id); return seul(id, async () => { await connu(id, r, c); const l = (await git(id, r, ['ls-tree', '-r', '-z', c])).split('\0').filter(Boolean), sous = [...new Set([...l.filter(x => x.startsWith('160000 ')).map(x => x.slice(x.indexOf('\t') + 1)), ...vides.get(id) || []])]; return { sous: sous.slice(0, 8), n: sous.length, ignores: l.some(x => /(^|[\t/])\.gitignore$/.test(x)) }; }); },
    /** Un point se prend pendant que la demande part. Rien ne s'écrit et aucune commande ne se lance avant qu'il soit pris. */
    pointfini: async id => { await suite.get(id); },
    /** Ce que changerait un retour : [{ p, e }] ('A' : le fichier reviendrait, 'D' : il serait retiré, 'M' : il redeviendrait comme avant). */
    pointvoir: async (id, c) => { const r = await racine(id); return seul(id, async () => { await connu(id, r, c); return ecarts(id, r, await sur(id, r), c); }); },
    /** Le texte d'un fichier à ce point, ou null s'il n'y était pas ou n'est pas du texte. */
    pointlire: async (id, c, p) => { const r = await racine(id); if (typeof p !== 'string' || !p || p.includes('\0')) refus('chemin'); return seul(id, async () => { await connu(id, r, c); const t = await git(id, r, ['cat-file', 'blob', c + ':' + p]).catch(() => null); return t === null || t.includes('\0') ? null : t; }); },
    /** Remet les fichiers comme à ce point. L'état d'avant est gardé : rend { avant, l }. */
    pointva: async (id, c) => { const r = await racine(id); return seul(id, async () => { await connu(id, r, c); const avant = await sur(id, r), l = await ecarts(id, r, avant, c); if (l.length) await git(id, r, ['read-tree', '-u', '--reset', c], 1); return { avant, l }; }); },
  };
};
