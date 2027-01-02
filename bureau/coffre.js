// Le coffre : toutes les clés de la personne, chiffrées par l'ordinateur (Windows, le trousseau du Mac, celui de Linux). Un seul fichier, `coffre.json`, dans les données de l'application.
// La page n'a jamais la clé : elle reçoit un numéro tiré au hasard (`wbcoffre_…`), le garde à la place, et l'envoie dans l'en-tête de ses demandes. L'ordinateur met la clé au moment du départ, seulement vers l'adresse liée à cette clé (`poserEntetes`, appelé par principal.js).
// Sans coffre sûr (un Linux sans trousseau), une clé ne vit que jusqu'à la fermeture : rien n'est écrit, et l'application le dit.
// Rien d'Electron ici : essayé seul (tests/coffre.test.mjs).
import { createHash, randomBytes } from 'node:crypto';
import { closeSync, existsSync, fsyncSync, openSync, readFileSync, renameSync, writeSync } from 'node:fs';
import { join } from 'node:path';

export const FICHIER = 'coffre.json', REF = /wbcoffre_[0-9a-f]{32}/;
const SEULE = /^wbcoffre_[0-9a-f]{32}$/, TOUTES = /wbcoffre_[0-9a-f]{32}/g;
export const estRef = t => typeof t === 'string' && SEULE.test(t);
const refus = m => { throw new Error(m); };
const ICI = /^(localhost|127\.0\.0\.1|\[::1\])$/;
/** L'origine exacte d'une adresse (https, hôte, port), ou '' si une clé ne peut pas y partir. `http` : permis aussi en clair, pour un serveur que la personne a elle-même écrit ainsi. */
export const origine = (u, http) => { let x; try { x = new URL(u); } catch { return ''; } return x.username || x.password || !x.hostname || x.protocol !== 'https:' && !(x.protocol === 'http:' && (http || ICI.test(x.hostname))) ? '' : x.origin; };
/** Un nom court pour un dossier, sans son chemin. */
export const empreinteDe = t => createHash('sha256').update(String(t)).digest('hex').slice(0, 16);
/** Le fichier est entier ou n'est pas : écrit à côté, poussé sur le disque, puis mis à sa place d'un seul geste. */
export const ecrireSur = (f, t) => { const d = openSync(f + '.part', 'w', 0o600); try { writeSync(d, t); fsyncSync(d); } finally { closeSync(d); } 
  // Sous Windows, un antivirus tient parfois le fichier un instant.
  for (let n = 0; ; n++) try { renameSync(f + '.part', f); return; } catch (e) { if (n > 8 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 40); } };

// ---------- Cacher une clé dans un texte ----------
const b64 = b => b.toString('base64'), sansFin = t => t.replace(/=+$/, '');
/** Les façons courantes d'écrire une clé : telle quelle, dans une adresse, en JSON, en base 64 (même au milieu d'un autre texte) et en hexadécimal. */
export function formes(v) {
  const l = new Set([v, encodeURIComponent(v), encodeURIComponent(v).replace(/%[0-9A-F]{2}/g, x => x.toLowerCase()), JSON.stringify(v).slice(1, -1)]), o = Buffer.from(v);
  for (let k = 0; k < 3; k++) {   // selon la place de la clé dans le texte encodé, ses lettres changent : trois cas
    const t = sansFin(b64(Buffer.concat([Buffer.alloc(k), o]))), m = t.slice(Math.ceil(k * 8 / 6), Math.floor((k + o.length) * 8 / 6)); if (m.length < 8) continue;
    l.add(m); l.add(m.replace(/\+/g, '-').replace(/\//g, '_')); l.add(encodeURIComponent(m));
  }
  if (o.length >= 6) { l.add(o.toString('hex')); l.add(o.toString('hex').toUpperCase()); }
  return [...l].sort((a, b) => b.length - a.length);
}
const echappe = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** `mot` : ce qui prend la place de la clé. Une clé coupée par des retours à la ligne (base 64 du terminal) est trouvée aussi. */
export function masque(valeurs, mot) {
  const f = [...new Set(valeurs.filter(v => v.length >= 6).flatMap(formes))].sort((a, b) => b.length - a.length).map(x => x.replace(/\s/g, '')).filter(x => x.length >= 6), r = f.length ? new RegExp(f.map(x => [...x].map(echappe).join('\\s*')).join('|'), 'g') : null;
  const tout = t => r && t ? t.replace(r, mot) : t;
  /** La fin d'un morceau qui pourrait être le début d'une clé : elle attend la suite. */
  const attend = t => { let i = t.length, serre = '', garde = t.length; const max = f[0]?.length || 0; while (i > 0 && serre.length < max - 1) { const c = t[--i]; if (/\s/.test(c)) continue; serre = c + serre; if (f.some(x => x.length > serre.length && x.startsWith(serre))) garde = i; } return garde; };
  return { tout, flux() { let reste = ''; return { suite(d) { if (!r) return d; const t = tout(reste + d), i = attend(t); reste = t.slice(i); return t.slice(0, i); }, fin() { const t = tout(reste); reste = ''; return t; } }; } };
}
const NOMCLE = /KEY|TOKEN|SECRET|PASS|PWD|CRED|AUTH|PRIVATE|CLE\b/i;

// ---------- Le coffre ----------
/** ou() : le dossier des données ; chiffre : { sur(), chiffrer(texte), lire(texte) } ; mot : ce qui se lit à la place d'une clé cachée. */
export function coffre({ ou, chiffre, mot = () => '[•••]' }) {
  const LIEU = () => join(ou(), FICHIER);
  let d = null, masques = null, neuves = new Map();   // neuves : clés données, pas encore rangées (numéro → { v, h, n })
  const clair = new Map();   // numéro → la clé, lue une fois : l'ordinateur ne la déchiffre pas à chaque demande
  const lireFichier = () => { const x = JSON.parse(readFileSync(LIEU(), 'utf8')); if (!x || typeof x !== 'object' || !x.f || typeof x.f !== 'object') refus('coffre'); return x; };
  const lire = () => {
    if (d) return d;
    if (!existsSync(LIEU())) return d = { v: 1, f: {}, laisse: {}, ici: {} };
    // Un fichier illisible n'est jamais écrasé : il est mis de côté.
    try { d = lireFichier(); } catch (e) { console.error('coffre', e.message); try { renameSync(LIEU(), LIEU().replace(/\.json$/, `-illisible-${Date.now()}.json`)); } catch {} d = { v: 1, f: {} }; }
    d.laisse ||= {}; d.ici ||= {}; return d;
  };
  const sur = () => { try { return !!chiffre.sur(); } catch { return false; } };
  const garder = () => { masques = null; const f = Object.fromEntries(Object.entries(lire().f).filter(([, x]) => !x.court)); ecrireSur(LIEU(), JSON.stringify({ ...d, f })); };
  const deRef = r => { for (const [p, x] of Object.entries(lire().f)) if (x.r === r) return [p, x]; return null; };
  const valeurDe = x => { if (clair.has(x.r)) return clair.get(x.r); if (!x.x || !sur()) return ''; try { const v = chiffre.lire(x.x); clair.set(x.r, v); masques = null; return v; } catch (e) { console.error('coffre : une clé ne se lit plus', e.message); return ''; } };
  const hotes = (h, http) => { const l = (Array.isArray(h) ? h : [h]).filter(Boolean).map(u => origine(u, http)); if (l.some(x => !x)) refus('coffreadresse'); return [...new Set(l)].slice(0, 12); };
  const bonne = v => typeof v === 'string' && v.length > 0 && v.length <= 16000 && !/[\0-\x08\x0b\x0c\x0e-\x1f]/.test(v);
  const c = {
    sur, origine,
    /** Une clé qui vient d'être donnée : gardée en mémoire, avec l'adresse où elle peut partir. Elle n'est rangée qu'une fois acceptée par le service (`ranger`). */
    essayer(v, { h = [], n = '', http = false } = {}) {
      if (!bonne(v) || REF.test(v)) refus('coffreforme'); const r = 'wbcoffre_' + randomBytes(16).toString('hex');
      neuves.set(r, { v, h: hotes(h, http), n: String(n).slice(0, 80) }); if (neuves.size > 300) neuves.delete(neuves.keys().next().value); masques = null; return r;
    },
    /** Range une clé à sa place. Elle est relue depuis le disque avant de dire oui : ce qui appelle peut alors effacer l'ancienne copie. `plus` : ce qui se montre d'elle (jamais sa valeur). */
    ranger(r, place, plus = {}) {
      if (typeof place !== 'string' || !/^[\w./@:-]{3,300}$/.test(place)) refus('coffreplace');
      const x = neuves.get(r); if (!x) { const la = deRef(r); if (la?.[0] === place) return { r, court: !!la[1].court }; refus('coffreabsente'); }
      const avant = lire().f[place], court = !sur(), y = { r, h: x.h, n: x.n, le: Date.now(), ...plus, ...court ? { court: 1 } : { x: chiffre.chiffrer(x.v) } };
      d.f[place] = y; clair.set(r, x.v);
      try {
        // Sans coffre sûr, rien de la clé ne va sur le disque ; ce qui y était à cette place s'en va quand même.
        if (!court || avant && !avant.court) garder();
        if (!court) { const la = lireFichier().f[place]; if (la?.r !== r || chiffre.lire(la.x) !== x.v) refus('coffre'); }
      } catch (e) { clair.delete(r); if (avant) d.f[place] = avant; else delete d.f[place]; try { garder(); } catch {} console.error('coffre', e.message); refus('coffre'); }
      if (avant) clair.delete(avant.r); neuves.delete(r); masques = null; return { r, court };
    },
    poser(v, place, { h, n, http, ...plus } = {}) { return c.ranger(c.essayer(v, { h, n, http }), place, plus); },
    /** Oublie une clé, ou toutes celles d'une place (« acces/1/ »). */
    retirer(place) { let n = 0; for (const [p, x] of Object.entries(lire().f)) if (p === place || place.endsWith('/') && p.startsWith(place)) { clair.delete(x.r); delete d.f[p]; n++; } if (n) garder(); return n; },
    oublierNeuve(r) { neuves.delete(r); masques = null; },
    /** Change ce qui se montre d'une clé. Son adresse ne change jamais ainsi : il faut la redonner. */
    noter(place, plus) { const x = lire().f[place]; if (x) { const { r, x: y, h, court, ...o } = plus; Object.assign(x, o); garder(); } },
    a: place => Object.hasOwn(lire().f, place),
    place: r => deRef(r)?.[0] || '',
    /** Parmi ces numéros, ceux dont la clé n'existe plus (une clé sans coffre sûr, après une fermeture). Une clé là mais illisible pour l'instant n'en fait pas partie. */
    perdues: l => (Array.isArray(l) ? l : []).filter(r => estRef(r) && !neuves.has(r) && !deRef(r)),
    /** Le numéro de la clé rangée à une place : la page a pu être coupée avant d'écrire le nouveau. */
    numero: place => lire().f[place]?.r || '',
    /** Les clés d'une place, sans leur valeur. */
    liste: (debut = '') => Object.entries(lire().f).filter(([p]) => p.startsWith(debut)).map(([place, { x, r, ...o }]) => ({ place, ...o })),
    /** La clé d'un numéro, si elle a le droit de partir vers cette adresse. Sinon ''. */
    ouvrir(r, u) { const x = neuves.get(r), y = x ? null : deRef(r)?.[1], o = origine(u, true); return o && (x || y)?.h.includes(o) ? x ? x.v : valeurDe(y) : ''; },
    /** La clé rangée à une place, pour l'ordinateur seulement (un programme, un serveur MCP). */
    valeur(place) { const x = lire().f[place]; return x ? valeurDe(x) : ''; },
    hotesDe: place => lire().f[place]?.h || [],
    /** Met les clés dans les en-têtes d'une demande de la page. Rend { h } s'il y en avait, { non } si l'une n'a pas le droit d'aller là, null s'il n'y en a pas. */
    poserEntetes(h, u) {
      let vu = false, non = false; const mettre = t => t.replace(TOUTES, r => { vu = true; const v = c.ouvrir(r, u); if (!v || /[\r\n]/.test(v)) non = true; return v; }), s = {};
      for (const [k, v] of Object.entries(h)) {
        if (typeof v !== 'string') { s[k] = v; continue; }
        const b = /^Basic\s+([\w+/=-]+)$/i.exec(v); if (b) { const t = Buffer.from(b[1], 'base64').toString('utf8'); s[k] = REF.test(t) ? 'Basic ' + b64(Buffer.from(mettre(t))) : v; } else s[k] = v.includes('wbcoffre_') ? mettre(v) : v;
      }
      return non ? { non: 1 } : vu ? { h: s } : null;
    },
    /** Le même numéro remplacé dans des valeurs données par la page (un formulaire, une forge), vers une adresse connue. */
    remplacer(t, u) { return typeof t === 'string' ? t.replace(TOUTES, r => c.ouvrir(r, u) || refus('coffreadresse')) : t; },
    masque() {
      if (masques) return masques; const l = [];
      for (const [p, x] of Object.entries(lire().f)) { const v = valeurDe(x); if (v && (!/^(mcp|cli)\//.test(p) || v.length >= 8 && NOMCLE.test(p.split('/').at(-1)))) l.push(v); }   // « production » ou « 1 », donné à un programme, n'est pas une clé
      for (const x of neuves.values()) l.push(x.v);
      return masques = masque(l, mot());
    },
    cacher: t => c.masque().tout(String(t ?? '')),
    // Ce que la personne a choisi : les clés laissées dans un fichier, les machines où les clés d'un dépôt servent.
    laisser(dep, noms) { const l = new Set([...lire().laisse[dep] || [], ...noms]); d.laisse[dep] = [...l].slice(0, 500); garder(); }, laissees: dep => lire().laisse[dep] || [],
    machine(dep, m, on) { if (on !== undefined) { (lire().ici[dep] ||= {})[m] = !!on; garder(); } return lire().ici[dep]?.[m]; },
  };
  return c;
}

/** Les fichiers où des clés étaient en clair avant la 7.3 : { numéro du serveur : { env } } et { outil : { NOM : valeur } }. Chaque clé est rangée et relue avant que le fichier change. Coupé au milieu, le reste se fait au lancement suivant. */
export function demenager(co, f, de) {
  if (!co.sur() || !existsSync(f)) return 0; let o; try { o = JSON.parse(readFileSync(f, 'utf8')); } catch { return 0; }
  let n = 0; for (const [g, env] of de(o)) for (const [k, v] of Object.entries(env || {})) if (typeof v === 'string' && v && !estRef(v)) { env[k] = co.poser(v, g + '/' + k, { n: k }).r; n++; }
  if (n) ecrireSur(f, JSON.stringify(o)); return n;
}
