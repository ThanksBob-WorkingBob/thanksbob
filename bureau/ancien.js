// La reprise des données, une seule fois : Working Bob a maintenant son propre dossier (`Working Bob`), et il rangeait tout dans celui de l'application d'à côté (`Thanks Bob`).
// L'ancien dossier n'est jamais modifié : on y lit, on copie, rien n'y est déplacé ni effacé. La copie se fait à côté du nouveau dossier (`….reprise`), puis chaque chose
// prend sa place d'un seul geste ; le témoin (`reprise.json`) s'écrit en dernier. Une coupure laisse donc un dossier sans témoin, et tout recommence au lancement suivant.
// Rien ici ne dépend d'Electron : `tests/ancien.test.mjs` essaie chaque cas, `essai-ancien.js` l'application entière.
import { chmodSync, copyFileSync, existsSync, linkSync, lstatSync, mkdirSync, openSync, closeSync, readFileSync, readdirSync, readlinkSync, renameSync, rmSync, rmdirSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { hostname } from 'node:os';
import { join } from 'node:path';

export const TEMOIN = 'reprise.json', ENCOURS = 'reprise.encours';
/** Ce qui ne se copie pas : les caches (ils se refont), les verrous, ce qui ne vaut que pour une séance, les journaux et la place de la fenêtre de l'autre application.
 *  Ces noms ne comptent qu'au premier niveau du dossier et dans les profils du navigateur intégré (`Partitions/…`) : plus bas, ce sont les fichiers de la personne ou d'un dépôt, tous copiés. */
export const JAMAIS = new Set(['Cache', 'Code Cache', 'GPUCache', 'GPUPersistentCache', 'GrShaderCache', 'ShaderCache', 'DawnCache', 'DawnGraphiteCache', 'DawnWebGPUCache', 'GraphiteDawnCache', 'ScriptCache',
  'Crashpad', 'blob_storage', 'Session Storage', 'Shared Dictionary', 'DIPS', 'DIPS-wal', 'DIPS-journal', 'DevToolsActivePort', 'SingletonLock', 'SingletonCookie', 'SingletonSocket', 'lockfile',
  'journaux', 'logs', 'cli-images', 'cli-regles.json', 'cli-ultracode.json', 'fenetre.json', TEMOIN, ENCOURS, '.qui']);
/** Où sont les très gros fichiers (IA, voix, points de retour) : écrits une fois, jamais modifiés sur place. Ceux-là sont partagés par le disque (lien physique) au lieu d'être doublés. */
export const LOURDS = ['File System', 'Service Worker', 'points'], GROS = 1 << 20;
const FIXE = /^(MANIFEST|CURRENT|LOCK|LOG|index)|\.(log|ldb|json|txt|db|sqlite)(-journal|-wal)?$/i;   // ce qu'une application réécrit sur place : toujours une vraie copie
/** Ce que la personne a fait dans un dossier : ses discussions et ses réglages (la base de la page), ce qu'elle a accepté, ses dépôts. */
const SIENS = ['IndexedDB', 'accords.json', 'dossiers.json'];
export const habite = d => SIENS.some(n => existsSync(join(d, n)));
const lire = d => { try { const o = JSON.parse(readFileSync(join(d, TEMOIN), 'utf8')); return o && typeof o === 'object' ? o : {}; } catch { return null; } };
/** Écrit le témoin : à côté, puis renommé. */
export const noter = (d, o) => { mkdirSync(d, { recursive: true }); writeFileSync(join(d, TEMOIN + '.part'), JSON.stringify({ v: 1, ...o })); renameSync(join(d, TEMOIN + '.part'), join(d, TEMOIN)); };

/** Quelqu'un se sert-il de ce dossier ? Sans rien y écrire et sans prévenir l'application qui le tient : le verrou qu'Electron y pose (un lien sous Linux et Mac, un fichier tenu ouvert sous Windows). */
export function occupe(d) {
  if (process.platform === 'win32') { try { closeSync(openSync(join(d, 'lockfile'), 'r+')); return false; } catch (e) { return e.code !== 'ENOENT'; } }
  let l; try { l = readlinkSync(join(d, 'SingletonLock')); } catch { return false; }
  const i = l.lastIndexOf('-'), pid = +l.slice(i + 1); if (i < 0 || !(pid > 0)) return true;
  if (l.slice(0, i) !== hostname()) return true;   // tenu depuis une autre machine (dossier en réseau) : on n'y touche pas
  return vivant(pid);
}

/** Que faire au démarrage ? 'copier' : reprendre maintenant ; 'proposer' : la personne avait continué sans, on lui redemande ; 'rien'. */
export function prevoir(neuf, ancien) {
  if (!ancien || !existsSync(ancien) || !habite(ancien)) return 'rien';
  const t = lire(neuf), coupe = existsSync(join(neuf, ENCOURS));
  if (coupe) return 'copier';                                 // une installation coupée en route : on la refait
  if (t?.fait || t?.jamais) return 'rien';
  if (t?.demande) return 'copier';
  if (t?.attend) return 'proposer';
  return habite(neuf) ? 'rien' : 'copier';                    // déjà des données ici sans témoin : elles restent
}

const QUI = '.qui', vivant = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const tenu = tmp => { let pid = 0; try { pid = +readFileSync(join(tmp, QUI), 'utf8'); } catch {} return pid > 0 ? pid !== process.pid && vivant(pid) : Date.now() - statSync(tmp).mtimeMs < 5000; };
/** Sous Windows, un antivirus peut tenir un fichier un instant : on réessaie un peu avant d'abandonner. */
const renommer = (a, z) => { for (let i = 0; ; i++) try { return renameSync(a, z); } catch (e) { if (i >= 8 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 150); } };
const LIEN_REFUSE = ['EXDEV', 'EPERM', 'ENOTSUP', 'EOPNOTSUPP', 'EMLINK', 'ENOSYS', 'EACCES', 'UNKNOWN', 'EINVAL'];
/** Copie `ancien` dans `neuf`. o.lier : faux pour les essais (un disque qui ne sait pas partager). o.budget : ce qu'on accepte de doubler quand le disque ne sait pas partager un gros fichier ; au-delà, ce rangement-là n'est pas repris (o.sans le dit).
 *  Rend { fichiers, lies, octets, sans }. Lève une erreur si la copie n'a pas pu se faire : le nouveau dossier est alors tel qu'avant. */
export function reprendre(ancien, neuf, { budget = 512 * GROS, lier = true, date = new Date() } = {}) {
  const tmp = neuf + '.reprise', b = { fichiers: 0, lies: 0, octets: 0, double: 0, sans: [] };
  // Un seul à la fois : ce dossier provisoire sert de verrou, et dit qui le tient. S'il n'y a plus personne, c'est le reste d'une copie coupée : il est à nous, on le retire.
  try { mkdirSync(tmp); } catch (e) { if (e.code !== 'EEXIST') throw e; if (tenu(tmp)) throw Object.assign(new Error('une reprise est déjà en cours'), { code: 'ENCOURS' }); rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp); }
  writeFileSync(join(tmp, QUI), String(process.pid));
  const poses = [], mis = []; let cote = '';
  try {
    const copier = (de, vers, lourd, n) => {   // n : sur combien de niveaux les noms de `JAMAIS` comptent encore
      for (const x of readdirSync(de, { withFileTypes: true })) {
        if (n > 0 && JAMAIS.has(x.name)) continue;
        const a = join(de, x.name), z = join(vers, x.name);
        if (x.isSymbolicLink()) { try { symlinkSync(readlinkSync(a), z); } catch {} continue; }
        if (x.isDirectory()) { mkdirSync(z); copier(a, z, lourd, n - 1); try { chmodSync(z, statSync(a).mode & 0o777); } catch {} continue; }
        if (!x.isFile()) continue;
        const t = lstatSync(a).size;
        if (lourd && t >= GROS && !FIXE.test(x.name)) {
          if (lier) try { linkSync(a, z); b.fichiers++; b.lies++; continue; } catch (e) { if (!LIEN_REFUSE.includes(e.code)) throw e; }
          if ((b.double += t) > budget) throw Object.assign(new Error('trop lourd à doubler'), { code: 'LOURD' });
        }
        copyFileSync(a, z); b.fichiers++; b.octets += t;
      }
    };
    for (const x of readdirSync(ancien, { withFileTypes: true })) {
      if (JAMAIS.has(x.name) || x.name.endsWith('.part') || x.name.endsWith('.abime')) continue;
      const lourd = LOURDS.includes(x.name), a = join(ancien, x.name), z = join(tmp, x.name);
      if (!x.isDirectory()) { if (x.isFile()) { copyFileSync(a, z); b.fichiers++; b.octets += lstatSync(a).size; } continue; }
      mkdirSync(z);
      try { copier(a, z, lourd, x.name === 'Partitions' ? 2 : x.name === 'Service Worker' ? 1 : 0); } catch (e) { if (e.code !== 'LOURD') throw e; rmSync(z, { recursive: true, force: true }); b.sans.push(x.name); }
    }
    // Les chemins écrits en toutes lettres dans nos petits fichiers (la clé du serveur loué, les réglages des outils) suivent le dossier.
    const formes = d => [d, d.replace(/\\/g, '/'), JSON.stringify(d).slice(1, -1)], av = formes(ancien), ap = formes(neuf);
    const suivre = f => { try { if (statSync(f).size > GROS) return; const t = readFileSync(f, 'utf8'); let u = t; av.forEach((x, i) => { u = u.split(x).join(ap[i]); }); if (u !== t) { const m = statSync(f).mode; writeFileSync(f, u); chmodSync(f, m & 0o777); } } catch {} };
    for (const n of readdirSync(tmp)) if (n.endsWith('.json') && !['Preferences', 'Local State'].includes(n)) suivre(join(tmp, n));
    for (const n of ['ssh.conf', 'compte.json']) if (existsSync(join(tmp, 'serveur-loue', n))) suivre(join(tmp, 'serveur-loue', n));
    // Mise en place. Ce qui était déjà dans le nouveau dossier (la personne avait continué sans) est mis de côté, jamais effacé.
    mkdirSync(neuf, { recursive: true }); writeFileSync(join(neuf, ENCOURS), '');
    const ici = join(neuf, 'avant-reprise-' + date.toISOString().replace(/[:.]/g, '-'));
    for (const n of readdirSync(neuf)) if (!JAMAIS.has(n) && !n.startsWith('avant-reprise-') && !n.endsWith('.part')) { mkdirSync(ici, { recursive: true }); cote = ici; renommer(join(neuf, n), join(ici, n)); mis.push(n); }
    for (const n of readdirSync(tmp)) if (n !== QUI) { renommer(join(tmp, n), join(neuf, n)); poses.push(n); }
    const { double, ...dit } = b; noter(neuf, { fait: date.toISOString(), de: ancien, ...dit, ...cote ? { cote } : {} });
    rmSync(join(neuf, ENCOURS), { force: true }); rmSync(tmp, { recursive: true, force: true });
    return dit;
  } catch (e) {
    // Raté en route : ce qui venait d'être posé (nos copies) repart, ce qui avait été mis de côté revient. Le nouveau dossier est comme avant.
    let rendu = true; for (const n of poses) try { rmSync(join(neuf, n), { recursive: true, force: true }); } catch { rendu = false; }
    for (const n of mis) try { renommer(join(cote, n), join(neuf, n)); } catch { rendu = false; }
    if (cote) try { rmdirSync(cote); } catch {}
    if (rendu) rmSync(join(neuf, ENCOURS), { force: true });   // sinon la marque reste : le lancement suivant refait tout
    rmSync(tmp, { recursive: true, force: true }); throw e;
  }
}
