// Un classeur partagé entre plusieurs personnes : ce qui part, ce qui revient, qui peut quoi. Rien de la page ici (actions-partage.js).
// Tout est chiffré sur l'appareil. La clé est dans l'invitation, que la personne donne elle-même : le serveur ne la reçoit jamais.
// Partent : nom, icône, couleur, instructions, souvenirs du classeur, dépôts GitHub, textes des fichiers de référence, et les discussions partagées une à une (c.pt).
// Restent : dossiers de l'ordinateur, images, réglages, coûts, documents joints aux messages.
// k.pt : { id, cle, droit : 'proprio' | 'modifier' | 'lire', v : version, base, membres, err }
import { chiffrer, dechiffrer, empreinte, fusion, fusionClasseur, nouveauCode, reperes } from './synchro.js';

const hexa = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(x => x.toString(16).padStart(2, '0')).join('');
/** Le texte à donner à la personne invitée. `jeton` : ce que le serveur garde (une empreinte). */
export async function invitation(pt) { const mot = nouveauCode(); return { texte: `${pt.id}.${pt.cle}.${mot}`, jeton: await hexa(mot) }; }
export async function lireInvitation(t) {
  const m = /([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.((?:[2-9A-HJ-NP-Z]{5}-){3}[2-9A-HJ-NP-Z]{5})\.((?:[2-9A-HJ-NP-Z]{5}-){3}[2-9A-HJ-NP-Z]{5})/.exec(String(t).replace(/\s/g, ''));
  return m && { id: m[1], cle: m[2], jeton: await hexa(m[3]) };
}
export const nomChiffre = (n, pt) => chiffrer({ n: String(n).slice(0, 60) }, pt.cle, pt.id);

/** Un message, réduit à ce que tout le monde peut lire. `par` : qui l'a écrit. */
const message = g => ({ ...g.me ? { me: 1, par: g.par } : { m: g.m, ...g.e ? { e: g.e } : {} }, t: g.t });
/** Ce qui part. `textes` : numéro du fichier → son texte. `nom` : celui de la personne, noté une fois sur ses messages. */
export function extrait(S, k, nom, textes = new Map()) {
  const mem = S.mem.filter(m => m.cl === k.u && m.who === k.who), f = (k.f || []).filter(x => !x.im && textes.has(x.id)), chats = S.chats.filter(c => c.cl === k.u && c.pt && c.ms.length);
  for (const x of [...mem, ...f, ...chats]) x.u ||= crypto.randomUUID(); for (const c of chats) for (const g of c.ms) if (g.me) g.par ||= nom;
  return JSON.parse(JSON.stringify({
    v: 1, cls: [{ u: k.u, n: k.n, i: k.i, k: k.k, gh: k.gh.filter(g => !g.local).map(g => ({ d: g.d, b: g.b || undefined })), c: k.c }],
    mem: mem.map(m => ({ u: m.u, t: m.t })), f: f.map(x => ({ u: x.u, n: x.n, t: textes.get(x.id) })),
    chats: chats.map(c => ({ u: c.u, a: c.a, t: c.t, ts: c.ts, ms: c.ms.map(message) })),
  }));
}
const marques = d => ({ ...reperes(d), ...Object.fromEntries(d.f.map(x => [x.u, empreinte(x)])) }), memes = (a, b) => { const x = marques(a), y = marques(b), k = Object.keys(x); return k.length === Object.keys(y).length && k.every(z => x[z] === y[z]); };
/** Réunit ce qui est ici et ce qui est chez les autres. Une personne qui lit seulement reçoit, et garde pour elle ce qu'elle ajoute à une discussion. */
export function reunir(base, ici, la, droit) {
  const lit = droit === 'lire', un = (x, y) => { const { m, ...r } = fusionClasseur(x, y); return base[x.u] ? r : { ...r, n: y.n, i: y.i, k: y.k }; };   // premier échange : le nom est celui des autres
  return { v: 1, cls: lit ? la.cls : fusion(base, ici.cls, la.cls, undefined, un), mem: lit ? la.mem : fusion(base, ici.mem, la.mem, undefined, x => x), f: lit ? la.f : fusion(base, ici.f, la.f, undefined, x => x), chats: fusion(base, ici.chats, la.chats) };
}
/** Remet le résultat dans le classeur. Rend { bouge, regles : les instructions ont changé, garder : [[fichier, texte]] à écrire }. */
export function poser(S, k, r, nom, textes = new Map()) {
  const avant = extrait(S, k, nom, textes), y = r.cls[0], res = { bouge: !memes(avant, r), regles: JSON.stringify(k.c) !== JSON.stringify(y.c || []), garder: [] }; if (!res.bouge) return { ...res, regles: false };
  k.n = y.n; k.c = y.c || []; for (const x of ['i', 'k']) if (y[x]) k[x] = y[x];
  k.gh = [...k.gh.filter(g => g.local || y.gh.some(z => z.d === g.d)), ...y.gh.filter(z => !k.gh.some(g => !g.local && g.d === z.d))].slice(0, 7);
  const la = new Set(r.mem.map(m => m.u)); S.mem = S.mem.filter(m => m.cl !== k.u || la.has(m.u)); for (const z of r.mem) { const m = S.mem.find(m => m.u === z.u && m.cl === k.u); if (m) m.t = z.t; else S.mem.push({ id: S.nid++, who: k.who, cl: k.u, u: z.u, t: z.t }); }
  const lf = new Set(r.f.map(x => x.u)); k.f = (k.f || []).filter(x => x.im || !textes.has(x.id) || lf.has(x.u)); for (const z of r.f) if (!k.f.some(x => x.u === z.u)) { const x = { id: S.nid++, u: z.u, n: z.n, t: z.t.length }; k.f.push(x); res.garder.push([x, z.t]); }
  const vus = new Set(r.chats.map(c => c.u)), ici = new Map(avant.chats.map(c => [c.u, c]));
  for (const c of S.chats) if (c.cl === k.u && c.pt && c.u && !vus.has(c.u)) delete c.pt;   // plus partagée : chacun garde la sienne
  for (const { _, ...z } of r.chats) {
    if (_) continue; const c = S.chats.find(c => c.u === z.u && c.who === k.who), x = ici.get(z.u);
    if (c && x && empreinte(x) === empreinte(z)) continue;
    if (c && x && x.ms.length <= z.ms.length && x.ms.every((m, i) => empreinte(m) === empreinte(z.ms[i]))) { c.ms.push(...z.ms.slice(x.ms.length)); c.t = z.t; c.ts = Math.max(c.ts || 0, z.ts || 0); continue; }
    if (c) { c.u = crypto.randomUUID(); delete c.pt; }                                       // continuée des deux côtés : les deux restent
    S.chats.push({ id: S.nid++, who: k.who, cl: k.u, pt: 1, ...z });
  }
  return res;
}

/**
 * Un échange complet pour un classeur. distant : { lire(id, version), ecrire(id, version, donnees) }. `lire` et `garder` : le texte d'un fichier d'ici.
 * Rend { bouge, regles }, ou null s'il faut attendre. Lève « sorti » quand la personne n'a plus accès, « gros » au-delà de la place permise.
 */
export async function echangerClasseur({ S, k, nom, distant, lire, garder, libre = () => true }) {
  const pt = k.pt; for (let essai = 0; essai < 4; essai++) {
    const l = await distant.lire(pt.id, 0); if (!l) throw new Error('sorti');
    const la = await dechiffrer(l.donnees, pt.cle, pt.id); if (la.v > 1) throw new Error('version');
    const membres = await Promise.all((l.membres || []).map(async m => ({ u: m.u, droit: m.droit, ...m.moi ? { moi: 1 } : {}, n: await dechiffrer(m.nom, pt.cle, pt.id).then(x => String(x.n).slice(0, 60), () => '?') })));
    const textes = new Map(); for (const f of k.f || []) if (!f.im) { const t = await lire(f); if (typeof t === 'string' && t) textes.set(f.id, t); }
    if (!libre() || k.pt !== pt) return null;
    // À partir d'ici, tout se fait d'un trait. Le numéro du classeur est le même pour tous.
    pt.droit = l.droit; pt.membres = membres; la.cls[0].u = k.u;
    const ici = extrait(S(), k, nom, textes), r = reunir(pt.base || {}, ici, la, l.droit), x = poser(S(), k, r, nom, textes); for (const [f, t] of x.garder) { textes.set(f.id, t); await garder(f, t); }
    const d = extrait(S(), k, nom, textes);
    if (l.droit === 'lire' || memes(d, la)) { pt.base = marques(la); pt.v = l.version; delete pt.err; return x; }
    const z = await chiffrer(d, pt.cle, pt.id); if (z.length > 4e6) throw new Error('gros');
    if (!await distant.ecrire(pt.id, l.version, z)) { pt.base = marques(la); continue; }   // une autre personne vient d'écrire
    pt.base = marques(d); pt.v = l.version + 1; delete pt.err; return x;
  }
  throw new Error('occupe');
}
/** Vrai si quelque chose d'ici n'est pas encore parti. Les fichiers comptent par leur numéro : leur texte ne change pas. */
export function changeClasseur(S, k, nom) {
  const b = k.pt.base; if (!b) return true; if (k.pt.droit === 'lire') return false; const d = extrait(S, k, nom), m = marques(d), f = (k.f || []).filter(x => !x.im);
  return f.some(x => !x.u || !b[x.u]) || Object.entries(m).some(([u, e]) => b[u] !== e) || Object.keys(b).length !== Object.keys(m).length + f.length;
}
