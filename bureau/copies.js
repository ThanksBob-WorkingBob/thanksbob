// Copies de travail (git worktree) : la même histoire Git, une autre branche, dans un dossier voisin. Bob peut y travailler sans toucher au dossier ouvert.
import { constants, existsSync } from 'node:fs';
import { copyFile, cp, mkdir, readFile, realpath, rename, rm, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { sansCles } from './env.js';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';

const refus = m => { throw new Error(m); };
/** Où les dépendances d'un worktree se copient avant de prendre leur nom. Le dossier s'appelle `node_modules` : Git et les outils l'ignorent comme l'autre. */
export const ATTENTE = '.bob-prepare';
const suites = new Map(), files = new Map(), allers = new Map();
/** Où en sont les dépendances d'un worktree (son dossier) : '' (rien à copier), 'cours', 'fini' ou 'rate'. `fin` attend la fin. */
export const dependances = c => suites.get(c)?.e || '', fin = async c => (await suites.get(c)?.p) || '';
export const NOM = /^[^\s~^:?*[\\\0-\x1f-][^\s~^:?*[\\\0-\x1f]{0,99}$/;
/** « git worktree list --porcelain -z » : [{ c : dossier, b : branche, ferme }]. */
export const lireCopies = t => t.split('\0\0').filter(Boolean).map(x => { const o = {}; for (const l of x.split('\0')) { const [k, ...v] = l.split(' '); if (k === 'worktree') o.c = resolve(v.join(' ')); else if (k === 'branch') o.b = v.join(' ').replace('refs/heads/', ''); else if (k === 'prunable') o.perdu = 1; else if (k === 'locked') o.ferme = 1; } return o; }).filter(x => x.c);
/** Le dossier d'une nouvelle copie, au nom de la branche : à côté du projet, ou dans `ou` (Paramètres, Copies de travail). */
export const dossierCopie = (r, b, ou = '') => join(ou || dirname(r), basename(r) + '-' + b.replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 60));

/** Les copies à retirer. Une copie faite à la main, ouverte, avec des modifications ou touchée depuis moins d'un jour reste toujours.
 *  l : [{ id, le (dernière visite), sale, fusion }] ; o : { fils : numéros encore utilisés par une discussion, vides, fusion, jours }. */
export const aRetirer = (l, o, t = Date.now()) => l.filter(x => !x.sale && !x.ici && t - x.le > 864e5 && (o.vides && !o.fils.includes(x.id) || o.fusion && x.fusion || +o.jours > 0 && t - x.le > o.jours * 864e5));

/** git(dossier, args, options), aGit(id) : le dossier, s'il a l'accord de Git ; inscrire(dossier) : lui donne un numéro. */
export const copies = ({ git, aGit, inscrire, numero, oublier, dossiers, auCoffre = async () => [] }) => {
  /** La dernière version de la branche principale chez l'hébergeur, ou '' si le projet n'en a pas. */
  const distante = async r => {
    const b = (await git(r, ['branch', '--show-current'])).trim(), u = b && await git(r, ['rev-parse', '--abbrev-ref', b + '@{u}']).then(x => x.trim(), () => '');
    const base = u || await git(r, ['rev-parse', '--abbrev-ref', 'origin/HEAD']).then(x => x.trim(), () => ''); if (!base || base.startsWith('-') || !base.includes('/')) return '';
    await unSeul(r + '\0' + base.split('/')[0], () => git(r, ['fetch', '--quiet', base.split('/')[0]], { long: 1 })).catch(() => {}); return base;
  };
  /** La branche choisie pour commencer (réglage d'un classeur) : la version en ligne si elle existe, sinon celle de l'ordinateur. */
  const partirDe = async (r, b) => {
    if (!NOM.test(b) || b.includes('..')) refus('base'); const la = x => git(r, ['rev-parse', '--verify', '--quiet', x + '^{commit}']).then(y => !!y.trim(), () => false);
    await unSeul(r + '\0origin\0' + b, () => git(r, ['fetch', '--quiet', 'origin', '--', b], { long: 1 })).catch(() => {}); for (const [x, y] of [['refs/remotes/origin/' + b, 'origin/' + b], ['refs/heads/' + b, b]]) if (await la(x)) return y; return refus('base');
  };
  /** Ce que Git ne copie pas et qu'il faut pour travailler tout de suite : les fichiers de réglages, petits, avant de rendre la main ; les dépendances, lourdes, après (`suite`).
   *  Un environnement Python (`.venv`, `venv`) ne se copie pas : il garde les chemins du dépôt d'origine, et une installation faite dans le worktree irait dans le dépôt. */
  const preparer = async (de, vers) => {
    const l = ['.env', '.env.local'].filter(n => existsSync(join(de, n)) && !existsSync(join(vers, n))); if (!l.length) return;
    // Une clé mise au coffre ne se recopie pas en clair : le worktree a le même coffre que son dépôt. Si on ne sait pas lesquelles y sont, rien n'est copié.
    let noms; try { noms = await auCoffre(de); } catch (e) { return console.error('worktree : .env non copié', e.message); }
    for (const n of l) try { if (!noms.length) await copyFile(join(de, n), join(vers, n)); else await writeFile(join(vers, n), sansCles(await readFile(join(de, n), 'utf8'), noms), { flag: 'wx', mode: (await stat(join(de, n))).mode & 0o777 }); } catch {}
  };
  /** Les dépendances arrivent pendant que la demande part. Elles se copient à part (`ATTENTE`), puis prennent leur nom d'un seul geste : personne ne trouve un `node_modules` à moitié copié.
   *  Si quelqu'un en a installé entre-temps, les siennes restent. Les fichiers sont partagés par le disque quand il sait le faire. */
  const suite = (de, vers) => {
    const src = join(de, 'node_modules'), but = join(vers, 'node_modules'); if (!existsSync(src) || existsSync(but)) return;
    const tmp = join(vers, ATTENTE), part = join(tmp, 'node_modules'), t0 = Date.now(), vider = () => rm(tmp, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
    const poser = async (n = 0) => { try { await rename(part, but); } catch (e) { if (n < 5 && ['EPERM', 'EBUSY', 'EACCES'].includes(e.code) && !existsSync(but)) { await new Promise(f => setTimeout(f, 200 * (n + 1))); return poser(n + 1); } throw e; } };
    const p = (async () => {
      try {
        await rm(tmp, { recursive: true, force: true }); await mkdir(tmp, { recursive: true });
        await cp(src, part, { recursive: true, mode: constants.COPYFILE_FICLONE, verbatimSymlinks: true });
        if (!existsSync(join(vers, '.git'))) throw new Error('worktree retiré'); if (existsSync(but)) { await vider(); console.log(`worktree ${basename(vers)} : node_modules déjà installé, copie laissée`); return 'fini'; }
        await poser(); await vider(); console.log(`worktree ${basename(vers)} : node_modules copié en ${Date.now() - t0} ms`); return 'fini';
      } catch (e) { await vider(); console.error(`worktree ${basename(vers)} : node_modules non copié (${e.message})`); return 'rate'; }
    })();
    suites.set(vers, { e: 'cours', p }); p.then(e => { suites.set(vers, { e, p }); if (suites.size > 200) suites.delete(suites.keys().next().value); });
  };
  /** Deux « git worktree add » en même temps sur le même dépôt se disputent ses verrous : ils passent l'un après l'autre (c'est court). Tout le reste se fait en même temps. */
  const aLaSuite = (k, f) => { const p = (files.get(k) || Promise.resolve()).then(f, f); const q = p.catch(() => {}); files.set(k, q); q.then(() => { if (files.get(k) === q) files.delete(k); }); return p; };
  /** Plusieurs worktrees demandés ensemble : un seul aller chez l'hébergeur pour la même branche. */
  const unSeul = (k, f) => { let p = allers.get(k); if (!p) { p = f().finally(() => allers.delete(k)); allers.set(k, p); } return p; };
  return {
  async copies(id) {
    const r = await aGit(id), haut = resolve((await git(r, ['rev-parse', '--show-toplevel'])).trim());
    return lireCopies(await git(r, ['worktree', 'list', '--porcelain', '-z'])).map((x, i) => ({ nom: basename(x.c), ou: x.c, b: x.b || '', principal: i === 0, ici: x.c === haut, perdu: !!x.perdu, id: numero(x.c) }));
  },
  /** o : { ou : dossier choisi, distant : partir de la dernière version en ligne, vite : reprendre les fichiers de réglages, puis les dépendances une fois la main rendue }. */
  async copieneuve(id, b, neuve, o = {}) {
    const r = await aGit(id); if (typeof b !== 'string' || !NOM.test(b) || b.includes('..')) refus('nom');
    const haut = await realpath((await git(r, ['rev-parse', '--show-toplevel'])).trim()), ou = typeof o.ou === 'string' && o.ou.trim() ? resolve(o.ou.trim().replace(/^~(?=$|[\\/])/, homedir())) : '';
    if (ou) { if (!isAbsolute(o.ou.trim().replace(/^~(?=$|[\\/])/, homedir())) || dirname(ou) === ou) refus('chemin'); await mkdir(ou, { recursive: true }); }
    const base = neuve ? typeof o.base === 'string' && o.base ? await partirDe(r, o.base) : o.distant ? await distante(r) : '' : '';
    const commun = resolve(r, (await git(r, ['rev-parse', '--git-common-dir'])).trim()), d = dossierCopie(haut, b, ou);
    await aLaSuite(commun, async () => { if (existsSync(d)) refus('existe'); await git(r, ['worktree', 'add', ...neuve ? ['-b', b, ...base ? ['--no-track'] : [], '--', d, ...base ? [base] : []] : ['--', d, b]], { long: 1 }); });
    const c = await realpath(d); if (o.vite) { await preparer(haut, c); suite(haut, c); } return { id: inscrire(c, r), nom: basename(c) };
  },
  /** Les dépendances d'un worktree sont-elles arrivées ? '' : rien à copier, 'cours', 'fini', 'rate'. */
  async copiesuite(id) { return dependances(dossiers()[id]?.c || ''); },
  /** Ouvre une copie déjà là : elle a la même histoire Git que le projet accepté. */
  async copieouvre(id, c) { const r = await aGit(id), l = lireCopies(await git(r, ['worktree', 'list', '--porcelain', '-z'])); if (!l.some(x => x.c === resolve(c)) || !existsSync(c)) refus('absent'); const d = await realpath(c); return { id: inscrire(d), nom: basename(d) }; },
  /** Retire une copie. Git refuse s'il y reste des modifications : rien n'est perdu sans le dire. */
  async copieretire(id, c) {
    const r = await aGit(id), l = lireCopies(await git(r, ['worktree', 'list', '--porcelain', '-z'])), x = l.findIndex(x => x.c === resolve(c)); if (x < 1) refus('absent');
    await git(l[0].c, l[x].perdu ? ['worktree', 'prune'] : ['worktree', 'remove', '--', c], { long: 1 }); const k = numero(c); if (k) oublier(k); return true;
  },
  /** Le ménage choisi dans les paramètres. Seulement les copies créées par Working Bob, et jamais une copie qui contient un travail non enregistré. */
  async copiesmenage(o = {}) {
    const l = [];
    if (!Array.isArray(o.fils)) refus('nom');
    for (const [id, d] of Object.entries(dossiers())) {
      if (!d.de || !d.git || !existsSync(d.c)) continue;
      try {
        const sale = !!(await git(d.c, ['status', '--porcelain=v1'])).trim(), b = (await git(d.c, ['branch', '--show-current'])).trim(); let fusion = false;
        if (o.fusion && b) { const base = await git(d.c, ['rev-parse', '--verify', '--quiet', 'origin/HEAD']).then(x => x.trim(), () => git(d.de, ['rev-parse', 'HEAD']).then(x => x.trim())); fusion = await git(d.c, ['merge-base', '--is-ancestor', 'HEAD', base]).then(() => true, () => false); }
        l.push({ id, c: d.c, de: d.de, sale, fusion, ici: id === o.ici, le: Math.max(d.le || 0, (await stat(d.c)).mtimeMs) });
      } catch (e) { console.error(e.message); }
    }
    const faits = []; for (const x of aRetirer(l, o)) try { await git(x.de, ['worktree', 'remove', '--', x.c], { long: 1 }); oublier(x.id); faits.push(basename(x.c)); } catch (e) { console.error(e.message); }
    return { retires: faits, gardes: l.length - faits.length };
  },
};
};
