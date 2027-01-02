// Synchronisation facultative entre les appareils d'un même compte. Tout est chiffré ici, avec un code que Supabase ne reçoit jamais.
// Ce qui est synchronisé : souvenirs, discussions, classeurs (nom, instructions, souvenirs, dépôts GitHub) et réglages de Bob. Jamais : clés, accès aux applications, IA installées, photos.

// ---------- Code et chiffrement ----------
const LETTRES = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', txt = new TextEncoder();
/** 20 caractères tirés au hasard (100 bits), sans I, O, 0 ni 1. */
export const nouveauCode = () => [...crypto.getRandomValues(new Uint8Array(20))].map(x => LETTRES[x & 31]).join('').replace(/.{5}(?=.)/g, '$&-');
export const lireCode = t => { const c = String(t).toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 20 && [...c].every(x => LETTRES.includes(x)) ? c.replace(/.{5}(?=.)/g, '$&-') : ''; };
const cle = async (code, id) => crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: txt.encode(id), info: txt.encode('thanksbob-synchro-1') }, await crypto.subtle.importKey('raw', txt.encode(code.replace(/-/g, '')), 'HKDF', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
const passer = async (o, flux) => new Uint8Array(await new Response(new Blob([o]).stream().pipeThrough(flux)).arrayBuffer());
export async function chiffrer(o, code, id) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), z = await passer(txt.encode(JSON.stringify(o)), new CompressionStream('gzip'));
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: txt.encode(id) }, await cle(code, id), z));
  let s = ''; for (const l of [iv, c]) for (let i = 0; i < l.length; i += 32768) s += String.fromCharCode(...l.subarray(i, i + 32768));
  return btoa(s);
}
/** Lève « code » si le code n'est pas le bon. */
export async function dechiffrer(t, code, id) {
  const b = Uint8Array.from(atob(t), x => x.charCodeAt(0)); let z;
  try { z = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: txt.encode(id) }, await cle(code, id), b.subarray(12)); } catch { throw new Error('code'); }
  return JSON.parse(new TextDecoder().decode(await passer(z, new DecompressionStream('gzip'))));
}

// ---------- Fusion ----------
const stable = x => Array.isArray(x) ? '[' + x.map(y => stable(y ?? null)).join() + ']' : x && typeof x === 'object' ? '{' + Object.keys(x).filter(k => x[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + stable(x[k])).join() + '}' : JSON.stringify(x);
const hache = (t, g) => { let a = 0xdeadbeef ^ g, b = 0x41c6ce57 ^ g; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909); return (b >>> 0).toString(36) + (a >>> 0).toString(36); };
const nue = ({ u, ...x }) => stable(x);
export const empreinte = x => { const t = nue(x); return hache(t, 1) + hache(t, 2); };
const debute = (a, b) => a.length <= b.length && a.every((x, i) => stable(x) === stable(b[i]));

/**
 * Réunit deux listes à partir de ce qui était commun la dernière fois (base : identifiant → empreinte).
 * Effacé d'un côté et intact de l'autre : effacé. Effacé d'un côté mais modifié de l'autre : gardé.
 * Modifié des deux côtés : la discussion la plus longue si l'une continue l'autre, sinon les deux.
 */
export function fusion(base, ici, la, id = () => crypto.randomUUID(), deux = null) {
  const L = new Map(la.map(x => [x.u, x])), vus = new Set(), r = [], memes = new Map(la.map(x => [nue(x), x]));
  for (const x of ici) {
    const y = L.get(x.u), b = base[x.u];
    if (!y) {
      if (b && b === empreinte(x)) continue;                       // effacé ailleurs
      const z = !b && !deux && memes.get(nue(x));                           // déjà là sous un autre identifiant (premier branchement)
      if (z && !vus.has(z.u) && !ici.some(k => k.u === z.u)) { vus.add(z.u); r.push({ ...z, _: x.u }); } else r.push(x);
      continue;
    }
    vus.add(x.u);
    const hx = empreinte(x), hy = empreinte(y);
    if (hx === hy || hy === b) r.push(x);
    else if (hx === b) r.push(y);
    else if (x.ms && y.ms) r.push(...debute(y.ms, x.ms) ? [x] : debute(x.ms, y.ms) ? [y] : [y, { ...x, u: id(), _: x.u }]);
    else if (deux) r.push(deux(x, y));                             // classeur changé des deux côtés : rien ne se perd
    else r.push(x);                                                // souvenir corrigé des deux côtés : celui d'ici
  }
  for (const y of la) if (!vus.has(y.u) && base[y.u] !== empreinte(y)) r.push(y);
  return r;
}
export const fusionReglages = (base, ici, la) => { const r = {}; for (const k of REGLAGES) { const v = base && stable(ici[k] ?? null) !== stable(base[k] ?? null) || !(k in la) ? ici[k] : la[k]; if (v !== undefined) r[k] = v; } return r; };
/** Un classeur changé sur deux appareils : le nom d'ici, et les instructions, dépôts et souvenirs des deux. */
export const fusionClasseur = (x, y) => { const unir = (a = [], b = [], k = stable) => [...a, ...b.filter(z => !a.some(w => k(w) === k(z)))]; return { ...y, ...x, gh: unir(x.gh, y.gh, z => z.d), c: unir(x.c, y.c), m: unir(x.m, y.m, z => z.u), ...x.ref || y.ref ? { ref: unir(x.ref, y.ref) } : {} }; };
/** Les classeurs que cet appareil ne suit pas : leurs numéros. */
const refuses = (S, p) => new Set((S.clnon || []).filter(k => k.who === p.id).map(k => k.u));
const REGLAGES = ['n', 'lg', 'ton', 'tu', 'note', 'ncode', 'garde', 'wid', 'cols'];   // cols : les collections, qui existent même vides

// ---------- Entre l'application et ce qui voyage ----------
const defaut = p => ['Moi', 'Me', 'Yo', 'Ich', '自分', '나'].includes(p.n) ? undefined : p.n;
/** Extrait les données d'une personne. Donne au passage un identifiant durable à ce qui n'en a pas. */
export function extraire(S, p) {
  // Une discussion sur un dossier de cet ordinateur reste ici : l'autre appareil n'a pas ces fichiers.
  const chats = S.chats.filter(c => c.who === p.id && c.ms.length && !c.gh?.local), non = refuses(S, p), cls = (S.cls || []).filter(k => k.who === p.id && !non.has(k.u)), mem = S.mem.filter(m => m.who === p.id && !m.cl && !S.chats.some(c => c.id === m.p && c.gh?.local));
  for (const x of [...chats, ...mem]) x.u ||= crypto.randomUUID();
  const g = Object.fromEntries(REGLAGES.map(k => [k, k === 'n' ? defaut(p) : p[k]]).filter(x => x[1] !== undefined));
  return JSON.parse(JSON.stringify({
    reglages: g,
    chats: chats.map(({ id, who, oral, lan, par, ...c }) => ({ ...c, ms: c.ms.map(({ im, imgs, u, ctx, ...m }) => m) })),
    mem: mem.map(m => ({ u: m.u, t: m.t, pu: m.p ? S.chats.find(c => c.id === m.p)?.u || m.pu : undefined })),
    // Un dossier d'ici, un fichier de référence, l'IA de départ et l'accès restent sur l'appareil. Les souvenirs d'un classeur voyagent avec lui.
    cls: cls.map(k => ({ u: k.u, n: k.n, i: k.i, k: k.k, gh: k.gh.filter(g => !g.local).map(g => ({ d: g.d, b: g.b || undefined })), c: k.c, ref: k.ref, sansmem: k.sansmem, col: k.col, pt: k.pt && { id: k.pt.id, cle: k.pt.cle }, m: S.mem.filter(m => m.who === p.id && m.cl === k.u).map(m => ({ u: m.u ||= crypto.randomUUID(), t: m.t })) })),
  }));
}
/** Remet le résultat dans l'application, sans toucher à ce qui n'a pas changé. Rend vrai si quelque chose a bougé. */
export function poser(S, p, d) {
  let bouge = false;
  const range = (cle, l, faire) => {
    const avant = new Map(S[cle].filter(x => x.who === p.id && x.u).map(x => [x.u, x])), autres = S[cle].filter(x => x.who !== p.id || !x.u);
    const cedes = new Set(l.map(z => z._).filter(Boolean)); // la discussion ouverte reste celle d'ici
    const suite = l.map(({ _, ...y }) => { const x = avant.get(y.u) || avant.get(_); return faire(x, y, { id: x && (_ || !cedes.has(y.u)) ? x.id : S.nid++, who: p.id }); });
    if (suite.length !== avant.size || suite.some((x, i) => avant.get(x.u) !== x)) bouge = true;
    S[cle] = [...autres, ...suite];
  };
  const pris = new Set(), neuf = b => pris.has(b.id) ? { ...b, id: S.nid++ } : (pris.add(b.id), b);
  const moi = new Map(extraire(S, p).chats.map(c => [c.u, empreinte(c)]));
  range('chats', [...d.chats].sort((a, b) => (a.ts || 0) - (b.ts || 0)), (x, y, b) => {
    if (x && x.u === y.u && moi.get(x.u) === empreinte(y)) { pris.add(x.id); return x; }
    // Un lancement d'agent et la discussion mère ne valent que sur cet appareil : ils y restent.
    return { ...y, ...x?.lan ? { lan: x.lan } : {}, ...x?.par ? { par: x.par } : {}, ...neuf(b), ms: y.ms.map((m, i) => x?.ms[i]?.im && x.ms[i].t === m.t ? { ...m, im: x.ms[i].im, ...x.ms[i].imgs ? { imgs: x.ms[i].imgs } : {} } : m) };
  });
  pris.clear();
  const num = new Map(S.chats.filter(c => c.who === p.id && c.u).map(c => [c.u, c.id]));
  const memCl = S.mem.filter(m => m.cl); S.mem = S.mem.filter(m => !m.cl);
  range('mem', d.mem, (x, y, b) => { const q = y.pu ? num.get(y.pu) || -1 : undefined; if (x && x.u === y.u && x.t === y.t && (x.p || undefined) === q) { pris.add(x.id); return x; } return { ...neuf(b), u: y.u, t: y.t, ...q ? { p: q, pu: y.pu } : {} }; }); S.mem.push(...memCl);
  if (d.cls) {
    const la = new Map(d.cls.map(k => [k.u, k])), partis = (S.cls || []).filter(k => k.who === p.id && !la.has(k.u) && !refuses(S, p).has(k.u)), siens = new Map(extraire(S, p).cls.map(k => [k.u, empreinte(k)]));
    if (partis.length) { bouge = true; const non = new Set(partis.map(k => k.u)); S.cls = S.cls.filter(k => !non.has(k.u)); S.mem = S.mem.filter(m => !non.has(m.cl)); for (const c of S.chats) if (non.has(c.cl)) delete c.cl; }
    for (const { m, ...y } of d.cls) {
      if (siens.get(y.u) === empreinte({ ...y, m })) continue; bouge = true; let k = (S.cls ||= []).find(k => k.u === y.u && k.who === p.id); if (!k) S.cls.push(k = { id: S.nid++, u: y.u, who: p.id, gh: [] });
      const gh = [...k.gh.filter(g => g.local || y.gh.some(z => z.d === g.d)), ...y.gh.filter(z => !k.gh.some(g => !g.local && g.d === z.d))].slice(0, 7);
      for (const x of ['n', 'i', 'k', 'c', 'ref', 'sansmem', 'col']) if (y[x] === undefined) delete k[x]; else k[x] = y[x]; k.gh = gh; k.c ||= []; if (!y.pt) delete k.pt; else if (k.pt?.id !== y.pt.id) k.pt = { ...y.pt, droit: 'lire' };
      const la2 = new Map(m.map(z => [z.u, z.t])); S.mem = S.mem.filter(z => !(z.cl === k.u && z.who === p.id && !la2.has(z.u))); for (const z of m) { const a = S.mem.find(w => w.u === z.u && w.cl === k.u); if (a) a.t = z.t; else S.mem.push({ id: S.nid++, who: p.id, cl: k.u, u: z.u, t: z.t }); }
    }
  }
  for (const k of REGLAGES) { const v = d.reglages[k]; if (v === undefined || stable(p[k] ?? null) === stable(v)) continue; p[k] = v; bouge = true; }
  return bouge;
}
export const reperes = d => Object.fromEntries([...d.chats, ...d.mem, ...d.cls || []].map(({ _, ...x }) => [x.u, empreinte(x)]));

/** Vrai si l'appareil a du nouveau à envoyer. */
export const change = (S, p) => { const d = extraire(S, p); return stable(d.reglages) !== stable(p.sy.reglages ?? null) || stable(reperes(d)) !== stable(p.sy.base ?? null); };

/** Un échange complet. distant : { lire, ecrire }. Rend vrai si l'appareil a reçu du nouveau. */
export async function echanger({ S, p, id, distant, libre, garder }) {
  for (let essai = 0; essai < 4; essai++) {
    const l = await distant.lire(), code = p().sy?.code;
    if (!code) return null;
    if (l && !l.donnees && p().sy.le) throw new Error('arret');    // copie supprimée depuis un autre appareil
    const la = l?.donnees ? await dechiffrer(l.donnees, code, id) : { reglages: {}, chats: [], mem: [], cls: [] };
    if (la.v > 1) throw new Error('version');
    if (!libre() || p().sy?.code !== code) return null;                                     // la personne écrit ou l'IA répond : plus tard
    // À partir d'ici et jusqu'à garder(), rien d'autre ne peut modifier les données : tout se fait d'un trait.
    // Si la copie en ligne a disparu, l'appareil la refait : son absence n'efface rien.
    const q = p(), etat = S(), ici = extraire(etat, q), b = l?.donnees && q.sy.base || {};
    // Ce que cet appareil ne suit pas repart tel quel : les autres le gardent. Une version d'avant ne connaît pas les classeurs : ceux d'ici restent.
    const non = refuses(etat, q), passe = { chats: la.chats.filter(c => non.has(c.cl)), cls: (la.cls || []).filter(k => non.has(k.u)) }; la.chats = la.chats.filter(c => !non.has(c.cl));
    const cls = la.cls ? fusion(b, ici.cls, la.cls.filter(k => !non.has(k.u)), undefined, fusionClasseur) : ici.cls;
    const r = { v: 1, cls, reglages: fusionReglages(l?.donnees && q.sy.reglages, ici.reglages, la.reglages), chats: fusion(b, ici.chats, la.chats), mem: fusion(b, ici.mem, la.mem) };
    const bouge = poser(etat, q, r), d = { v: 1, ...extraire(etat, q) }, pareil = l?.donnees && la.cls && stable({ ...d, chats: [], mem: [], cls: [] }) === stable({ ...la, chats: [], mem: [], cls: [] }) && stable(reperes(d)) === stable(reperes({ ...la, cls: la.cls.filter(k => !non.has(k.u)) }));
    if (!garder()) throw new Error('plein');
    if (!pareil && !await distant.ecrire(await chiffrer({ ...d, chats: [...d.chats, ...passe.chats], cls: [...d.cls, ...passe.cls] }, code, id), l?.version)) continue; // un autre appareil vient d'écrire
    if (q.sy?.code === code) { q.sy.base = reperes(d); q.sy.reglages = d.reglages; q.sy.version = pareil ? l.version : (l?.version || 0) + 1; q.sy.le = Date.now(); garder(); }
    return bouge;
  }
  throw new Error('occupe');
}
