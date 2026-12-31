// Les skills de cet ordinateur : celles créées ou importées dans Working Bob (rangées avec ses données), et celles de Claude Code et de Codex, lues là où elles sont.
// Rien d'ici ne se lance : l'application lit du texte. Un script joint ne part que par une commande, donc avec l'accord de la personne.
import { createHash, randomUUID } from 'node:crypto';
import { lstat, mkdir, readdir, readFile, realpath, rename, rm, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, join, sep } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { secret } from './cli.js';

const refus = m => { throw new Error(m); }, MAX = { fichiers: 200, total: 8e6, texte: 200000, skills: 200 }, NOM = /^[a-z0-9][a-z0-9-]{0,63}$/;
const net = p => { const l = String(p).replaceAll('\\', '/').split('/').filter(x => x && x !== '.'); if (!l.length || l.includes('..') || /^([a-z]:|\/)/i.test(p) || l.some(x => /[\0-\x1f:<>|?*"]|[. ]$/.test(x)) || p.length > 300) refus('chemin'); return l.join('/'); };
const inutile = p => /(^|\/)(\.git|node_modules|__MACOSX|\.DS_Store|__pycache__)(\/|$)/.test(p);

/** Les fichiers d'une archive ZIP : [[chemin, octets]]. Refuse un chemin qui sort du dossier et une archive qui gonfle trop. */
export function dezipper(b) {
  let f = -1; for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (b.readUInt32LE(i) === 0x06054b50) { f = i; break; } if (f < 0) refus('zip');
  const n = b.readUInt16LE(f + 10), l = []; let o = b.readUInt32LE(f + 16), total = 0; if (n > 5000) refus('gros');
  try {
    for (let i = 0; i < n; i++) {
      if (b.readUInt32LE(o) !== 0x02014b50) refus('zip'); const drapeau = b.readUInt16LE(o + 8), m = b.readUInt16LE(o + 10), serre = b.readUInt32LE(o + 20), t = b.readUInt32LE(o + 24), a = b.readUInt16LE(o + 28), x = b.readUInt16LE(o + 30), c = b.readUInt16LE(o + 32), mode = b.readUInt32LE(o + 38) >>> 16, loc = b.readUInt32LE(o + 42);
      const nom = b.toString('utf8', o + 46, o + 46 + a); o += 46 + a + x + c; if (/[\\/]$/.test(nom) || inutile(nom) || (mode & 0xf000) === 0xa000) continue;
      const p = net(nom); if (drapeau & 1 || ![0, 8].includes(m)) refus('zip'); if ((total += t) > MAX.total || l.length >= MAX.fichiers) refus('gros');
      const d = loc + 30 + b.readUInt16LE(loc + 26) + b.readUInt16LE(loc + 28), z = b.subarray(d, d + serre), r = m ? inflateRawSync(z, { maxOutputLength: MAX.total }) : Buffer.from(z); if (r.length !== t) refus('zip'); l.push([p, r]);
    }
  } catch (e) { if (['zip', 'gros', 'chemin'].includes(e.message)) throw e; refus('zip'); }
  return l;
}
/** Tous les fichiers d'un dossier, sans suivre de raccourci. */
async function dossierLu(d) {
  const l = []; let total = 0;
  const voir = async (x, p) => { for (const e of await readdir(x, { withFileTypes: true })) { const q = p + e.name; if (inutile(q)) continue; if (e.isDirectory()) await voir(join(x, e.name), q + '/'); else if (e.isFile()) { total += (await stat(join(x, e.name))).size; if (total > MAX.total || l.length >= MAX.fichiers) refus('gros'); l.push([q, await readFile(join(x, e.name))]); } } };
  await voir(d, ''); return l;
}
/** L'empreinte d'une skill entière : un fichier joint qui change la change aussi. */
export const marque = l => { const h = createHash('sha256'); for (const [p, b] of [...l].sort((x, y) => x[0] < y[0] ? -1 : 1)) h.update(p + '\0' + b.length + '\0').update(b); return h.digest('hex').slice(0, 24); };
const binaire = b => b.subarray(0, 4000).includes(0);
/** Une skill par SKILL.md trouvé : l'archive peut en contenir plusieurs, à n'importe quelle profondeur. */
export function decouper(l, defaut = '') {
  const t = l.filter(([p]) => /(^|\/)SKILL\.md$/i.test(p)).map(([p]) => p.slice(0, -8)).filter((r, i, a) => !a.some(x => x !== r && r.startsWith(x)));
  return t.map(r => ({ dossier: r.replace(/\/$/, '').split('/').at(-1) || defaut, f: l.filter(([p]) => p.startsWith(r)).map(([p, b]) => [/^SKILL\.md$/i.test(p.slice(r.length)) ? 'SKILL.md' : p.slice(r.length), b]) }));
}
const fiche = (src, dossier, f, ou) => ({ cle: `${src}:${dossier}`, src, dossier, t: f.find(x => x[0] === 'SKILL.md')[1].toString('utf8').slice(0, MAX.texte), h: marque(f), ou,
  f: f.filter(x => x[0] !== 'SKILL.md').map(([p, b]) => ({ p, n: b.length, x: binaire(b) || secret(p) ? undefined : b.toString('utf8').slice(0, 20000) })) });

/** ou() : les données de l'application. choisir(sorte) : le chemin choisi dans la fenêtre de l'ordinateur. jeter(d) : la corbeille. */
export const skills = ({ ou, maison, env = process.env, choisir, jeter, montrer }) => {
  const ICI = () => join(ou(), 'skills'), garde = new Map(), attente = new Map();
  const lieux = () => [['bob', ICI()], ['claude', join(env.CLAUDE_CONFIG_DIR || join(maison(), '.claude'), 'skills')], ['codex', join(env.CODEX_HOME || join(maison(), '.codex'), 'skills')], ['agents', join(maison(), '.agents', 'skills')]];
  const place = async cle => { const m = /^(bob|claude|codex|agents):([^\\/\0]{1,120})$/.exec(cle || ''); if (!m || /^\.+$/.test(m[2])) refus('absent'); const d = join(lieux().find(x => x[0] === m[1])[1], m[2]); if (!(await stat(d).catch(() => null))?.isDirectory()) refus('absent'); return d; };
  /** Le dernier changement et le poids de chaque fichier : un dossier qui n'a pas bougé n'est pas relu. */
  const trace = async d => { const l = []; const voir = async (x, p) => { for (const e of await readdir(x, { withFileTypes: true })) { if (inutile(p + e.name) || l.length > MAX.fichiers) continue; if (e.isDirectory()) await voir(join(x, e.name), p + e.name + '/'); else if (e.isFile()) { const s = await stat(join(x, e.name)); l.push(`${p}${e.name}|${s.size}|${s.mtimeMs}`); } } }; await voir(d, ''); return l.sort().join('\n'); };
  const poser = async (nom, f) => {
    if (!NOM.test(nom)) refus('nom'); const d = join(ICI(), nom), neuf = `${d}.${randomUUID()}.tmp`, vieux = `${neuf}.avant`;
    await mkdir(neuf, { recursive: true }); try { for (const [p, b] of f) { const x = join(neuf, ...net(p).split('/')); await mkdir(dirname(x), { recursive: true }); await writeFile(x, b); } const la = await lstat(d).catch(() => null); if (la) await rename(d, vieux); await rename(neuf, d); if (la) await rm(vieux, { recursive: true, force: true }); }
    catch (e) { await rename(vieux, d).catch(() => {}); await rm(neuf, { recursive: true, force: true }); throw e; }
    return fiche('bob', nom, await dossierLu(d), d);
  };
  return {
    /** Toutes les skills : { cle, src, dossier, t, h, ou, f }. */
    async skills() {
      const r = [], vus = new Set();
      for (const [src, base] of lieux()) for (const e of (await readdir(base, { withFileTypes: true }).catch(() => [])).sort((x, y) => x.name < y.name ? -1 : 1)) {
        if (e.name.startsWith('.') || /\.tmp(\.avant)?$/.test(e.name) || r.length >= MAX.skills) continue;
        try { const d = await realpath(join(base, e.name)); if (vus.has(d) || !(await stat(d)).isDirectory()) continue; const tr = await trace(d); if (!/^SKILL\.md\|/m.test(tr)) continue; vus.add(d); const k = src + d; let x = garde.get(k); if (x?.tr !== tr) { x = { tr, v: fiche(src, e.name, await dossierLu(d), join(base, e.name)) }; garde.set(k, x); } r.push(x.v); }
        catch (x) { if (x.message === 'gros') r.push({ cle: `${src}:${e.name}`, src, dossier: e.name, t: '', h: '', ou: join(base, e.name), f: [], gros: true }); else console.error('skill', e.name, x.message); }
      }
      return r;
    },
    /** Écrit le texte d'une skill de Working Bob. `avant` : son ancien nom, si elle en change ; ses fichiers joints la suivent. */
    async skillecrire(nom, t, avant) {
      if (typeof t !== 'string' || !t.trim() || t.length > MAX.texte || !NOM.test(nom || '')) refus('nom'); if (avant && !NOM.test(avant)) refus('nom');
      if (nom !== avant && await lstat(join(ICI(), nom)).catch(() => null)) refus('existe');
      const f = avant ? (await dossierLu(join(ICI(), avant))).filter(x => x[0] !== 'SKILL.md') : [], r = await poser(nom, [['SKILL.md', Buffer.from(t)], ...f]); if (avant && avant !== nom) await rm(join(ICI(), avant), { recursive: true, force: true }); return r;
    },
    /** Un fichier joint, pour l'IA ou pour la personne. */
    async skilllire(cle, p) { const d = await realpath(await place(cle)), x = net(p || ''); if (secret(x)) refus('chemin'); const f = await realpath(join(d, ...x.split('/'))).catch(() => refus('absent')); if (!f.startsWith(d + sep)) refus('chemin'); if ((await stat(f)).size > MAX.texte * 5) refus('gros'); const b = await readFile(f); if (binaire(b)) refus('binaire'); return b.toString('utf8').slice(0, MAX.texte); },
    async skilloter(cle) { if (!/^bob:/.test(cle || '')) refus('chemin'); await jeter(await place(cle)); return true; },
    async skillmontrer(cle) { await montrer(cle ? await place(cle) : (await mkdir(ICI(), { recursive: true }), ICI())); },
    /** Lit un dossier ou un ZIP choisi par la personne, sans rien installer. Rend ce qu'elle relit avant d'accepter. */
    async skillchoisir(sorte) {
      const c = await choisir(sorte === 'zip' ? 'zip' : 'dossier'); if (!c) return null; const s = await stat(c);
      let l; if (s.isFile()) { if (s.size > MAX.total) refus('gros'); l = dezipper(await readFile(c)); } else l = await dossierLu(c);
      const d = decouper(l, basename(c, s.isFile() ? extname(c) : '')); if (!d.length) refus('sansskill'); attente.clear();
      return d.slice(0, 50).map(x => { const id = randomUUID(); attente.set(id, x.f); return { id, ...fiche('neuf', x.dossier, x.f, '') }; });
    },
    /** Installe ce qui vient d'être relu. `remplace` : la personne a dit oui pour une skill du même nom. */
    async skillposer(id, nom, remplace) { const f = attente.get(id); if (!f) refus('absent'); if (!NOM.test(nom || '')) refus('nom'); if (!remplace && await lstat(join(ICI(), nom)).catch(() => null)) refus('existe'); const r = await poser(nom, f); attente.delete(id); return r; },
    /** Copie une skill de Claude Code ou de Codex dans Working Bob, pour la modifier sans toucher à l'originale. */
    async skillcopier(cle, nom) { if (!NOM.test(nom || '')) refus('nom'); if (await lstat(join(ICI(), nom)).catch(() => null)) refus('existe'); return poser(nom, await dossierLu(await realpath(await place(cle)))); },
  };
};
