// Remet d'aplomb ce qui est relu sur l'appareil. Une valeur inattendue (copie abîmée, version d'avant, autre onglet)
// ne doit jamais empêcher d'ouvrir : chaque morceau abîmé est réparé ou retiré, tout le reste est gardé. Rien ici ne lève d'erreur.
const obj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const txt = (x, d = '') => typeof x === 'string' ? x : typeof x === 'number' && Number.isFinite(x) ? String(x) : d;
const nombre = x => typeof x === 'number' && Number.isFinite(x);
/** Garde `o[k]` s'il a le bon type, sinon le retire. Rend vrai s'il a fallu retirer. */
const trier = (o, k, bon) => { if (o[k] === undefined || bon(o[k])) return false; delete o[k]; return true; };
const TEXTES = x => typeof x === 'string';

/** Les tokens d'un profil : { jour: { IA: [8 nombres] } }. Une ligne abîmée fausserait toutes les suivantes. */
const journal = j => {
  if (!obj(j)) return null;
  for (const [k, l] of Object.entries(j)) {
    if (!obj(l)) { delete j[k]; continue; }
    for (const [id, v] of Object.entries(l)) if (!Array.isArray(v) || v.length < 8 || !v.slice(0, 6).every(nombre)) delete l[id];
  }
  return j;
};
const profil = (p, nom) => {
  p.n = txt(p.n).trim() || nom;
  if (p.r !== 'enfant') p.r = 'parent';
  for (const k of ['model', 'lg', 'ton', 'note', 'ncode']) trier(p, k, TEXTES);
  for (const k of ['lent', 'allow', 'wid', 'fav']) if (!trier(p, k, Array.isArray)) { if (p[k]) p[k] = p[k].filter(TEXTES); }
  for (const k of ['nivn', 'eff', 'fautes', 'sy']) trier(p, k, obj);
  if (Array.isArray(p.niv)) p.niv = { ...p.niv };
  if (!trier(p, 'niv', obj) && p.niv) for (const k of Object.keys(p.niv)) if (typeof p.niv[k] !== 'string') delete p.niv[k];
  trier(p, 'mis', m => obj(m) && typeof m.cle === 'string' && Array.isArray(m.l));
  if (p.mis) p.mis.l = p.mis.l.filter(TEXTES);
  trier(p, 'bud', nombre);
  for (const k of ['conso', 'heures']) if (p[k] !== undefined && !journal(p[k])) delete p[k];
  return p;
};
const message = g => {
  if (!obj(g)) return null;
  g.t = txt(g.t);
  for (const k of ['f', 'd', 'w', 'm', 'im', 'so', 'pq']) trier(g, k, TEXTES);
  for (const k of ['ims', 'et', 'gh', 'lu', 'o', 'lot', 'qs']) trier(g, k, Array.isArray);
  if (g.ims) g.ims = g.ims.filter(x => Array.isArray(x) && typeof x[0] === 'string');
  trier(g, 'u', u => obj(u) && ['i', 'c', 'w', 'o'].every(k => nombre(u[k])));
  trier(g, 'au', a => obj(a) && nombre(a.n));
  trier(g, 'r', r => obj(r) && (r.s === undefined || Array.isArray(r.s)));
  return g;
};
const discussion = (c, outils, qui, vus) => {
  if (!obj(c) || !nombre(c.id) || vus.has(c.id)) return null;
  vus.add(c.id);
  c.ms = (Array.isArray(c.ms) ? c.ms : []).map(message).filter(Boolean);
  if (outils.length && !outils.includes(c.a)) c.a = 'ask';
  c.t = txt(c.t);
  if (!nombre(c.ts)) c.ts = 0;
  if (!qui.includes(c.who)) c.who = qui[0];
  trier(c, 'vs', l => Array.isArray(l) && l.every(v => obj(v) && typeof v.h === 'string'));
  if (!c.vs) { delete c.vc; for (const g of c.ms) delete g.v; } else { if (!c.vs[c.vc]) c.vc = c.vs.length - 1; for (const g of c.ms) if (g.v !== undefined && !c.vs[g.v]) delete g.v; }
  for (const k of ['gh', 'ctx', 'res', 'lot']) trier(c, k, obj);
  trier(c, 'file', Array.isArray);
  return c;
};

/**
 * Rend l'état réparé (le même objet), ou null s'il n'y a rien à garder. `outils` : les outils connus (une discussion
 * d'un outil inconnu devient une question) ; `nom` : le nom donné à un profil qui n'en a plus.
 */
export function reparer(S, { outils = [], nom = 'Moi' } = {}) {
  try {
    if (!obj(S)) return null;
    let n = 0;
    const people = (Array.isArray(S.people) ? S.people : []).filter(obj);
    for (const p of people) { if (!nombre(p.id) || people.some(q => q !== p && q.id === p.id && people.indexOf(q) < people.indexOf(p))) p.id = Math.max(0, ...people.map(q => nombre(q.id) ? q.id : 0)) + ++n; profil(p, nom); }
    if (!people.length) people.push({ id: 1, n: nom, r: 'parent' });
    S.people = people;
    const qui = people.map(p => p.id);
    if (!qui.includes(S.cur)) S.cur = qui[0];
    const vus = new Set();
    S.chats = (Array.isArray(S.chats) ? S.chats : []).map(c => discussion(c, outils, qui, vus)).filter(Boolean);
    S.mem = (Array.isArray(S.mem) ? S.mem : []).filter(m => obj(m) && typeof m.t === 'string' && m.t);
    S.perso = (Array.isArray(S.perso) ? S.perso : []).filter(x => obj(x) && typeof x.id === 'string' && typeof x.n === 'string' && x.n && typeof x.url === 'string' && /^https?:/.test(x.url)).map(x => (x.e = txt(x.e) || '?', x));
    if (!obj(S.srv) || typeof S.srv.url !== 'string' || !S.srv.url) S.srv = null;
    else { S.srv.l = (Array.isArray(S.srv.l) ? S.srv.l : []).filter(x => typeof x === 'string' && x); if (typeof S.srv.cle !== 'string') S.srv.cle = ''; }
    for (const k of ['v', 'theme', 'ca', 'cb', 'rg', 'apres', 'dic']) trier(S, k, TEXTES);
    for (const k of ['nid', 'step']) trier(S, k, nombre);
    for (const k of ['at', 'br']) trier(S, k, obj);
    if (S.br && typeof S.br.t !== 'string') delete S.br;
    trier(S, 'essais', obj);
    if (S.conv != null && !S.chats.some(c => c.id === S.conv)) S.conv = null;
    return S;
  } catch (e) { console.error('reparer', e); return null; }
}

/** Les clés de la personne (pro.js) : { profil: { fournisseur: { cle, l: [{ id, n }] } } }. Une liste d'IA abîmée devient une liste saine. */
export function reparerCles(t) {
  const r = {};
  if (!obj(t)) return r;
  for (const [qui, l] of Object.entries(t)) {
    if (!obj(l)) continue;
    r[qui] = {};
    for (const [f, a] of Object.entries(l)) if (obj(a)) r[qui][f] = { ...a, l: (Array.isArray(a.l) ? a.l : []).filter(m => obj(m) && typeof m.id === 'string' && m.id).map(m => ({ ...m, n: txt(m.n) || m.id })) };
  }
  return r;
}
