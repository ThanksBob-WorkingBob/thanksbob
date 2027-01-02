// GitHub : lire un projet et y enregistrer des modifications. Le navigateur parle directement à GitHub, sans serveur à nous.
import { cleDe } from './connexions.js';
import { classer, lisibles } from './depot.js';

export const API = 'https://api.github.com';
/** Page de GitHub où la personne choisit ses projets et obtient sa clé, déjà remplie. */
export const PAGE_CLE = 'https://github.com/settings/personal-access-tokens/new?' + new URLSearchParams({ name: 'Working Bob', expires_in: '366', contents: 'write', pull_requests: 'write', issues: 'read' });

export async function api(chemin, o = {}, cle = cleDe('github')) {
  if (!cle) throw new Error('reconnecter');
  const r = await fetch(API + chemin, { method: o.method || 'GET', cache: 'no-store', signal: o.signal ? AbortSignal.any([o.signal, AbortSignal.timeout(30000)]) : AbortSignal.timeout(30000), headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + cle }, body: o.body && JSON.stringify(o.body) });
  if (r.ok) return r.status === 204 ? null : r.json();
  if (r.status === 401) throw new Error('reconnecter');
  const e = new Error('HTTP ' + r.status); e.status = r.status; e.limite = r.status === 429 || r.headers.get('x-ratelimit-remaining') === '0';
  throw e;
}
/** Vérifie une clé. Rend le nom du compte. */
export const verifier = async cle => (await api('/user', {}, cle)).login;

export async function projets() {
  const l = [];
  for (let i = 1; i < 4; i++) { const p = await api(`/user/repos?sort=pushed&per_page=100&page=${i}`); l.push(...p); if (p.length < 100) break; }
  return l.map(d => ({ d: d.full_name, prive: d.private, b: d.default_branch }));
}

/** Le nom du compte relié. */
export const moi = async () => (await api('/user')).login;
/** Pull requests ou tickets : les 100 derniers qui répondent à la demande. */
/** Les branches d'un projet, cent au plus. */
export const branches = async d => (await api(`${chem(d)}/branches?per_page=100`)).map(b => b.name);
export const chercher = q => api('/search/issues?' + new URLSearchParams({ q, sort: 'updated', order: 'desc', per_page: 100 }));
/** Une pull request entière : lignes ajoutées, conflit. */
/** La dernière pull request partie d'une branche du dépôt, ou rien. */
export const demandeDe = async (d, b) => (await api(`${chem(d)}/pulls?state=all&per_page=1&head=${encodeURIComponent(d.split('/')[0] + ':' + b)}`))[0];
export const demande = (d, n) => api(`${chem(d)}/pulls/${n}`);
/** Les pull requests ouvertes d'un dépôt, les plus récentes d'abord : leur numéro et leur date. Et les fichiers que l'une d'elles change. */
export const ouvertes = async d => (await api(`${chem(d)}/pulls?state=open&sort=created&direction=desc&per_page=100`)).map(x => ({ n: x.number, cree: Date.parse(x.created_at) }));
export const fichiersDe = (d, n) => api(`${chem(d)}/pulls/${n}/files?per_page=100`);

/** Fusionne une pull request, avec la méthode choisie dans les paramètres : merge, squash ou rebase. */
/** `net` : retire du message les lignes ajoutées par les IA pour se nommer. Seule la fusion en une version réécrit ce message. */
export const fusionner = async (d, n, m, net) => {
  let dit = {}; if (net && m === 'squash') { const l = await api(`${chem(d)}/pulls/${n}/commits?per_page=100`); dit = { commit_message: l.length > 1 ? l.map(x => '* ' + net(x.commit.message)).join('\n\n') : net(l[0]?.commit.message || '').split('\n').slice(1).join('\n').trim() }; }
  return api(`${chem(d)}/pulls/${n}/merge`, { method: 'PUT', body: { merge_method: m || 'merge', ...dit } });
};

const chem = d => '/repos/' + d.split('/').map(encodeURIComponent).join('/'), ref = b => b.split('/').map(encodeURIComponent).join('/');
/** Dernier état du projet : { tete, base, fichiers, tous }. */
export async function etat(gh, signal) {
  let c;
  try { c = await api(`${chem(gh.d)}/git/ref/heads/${ref(gh.b)}`, { signal }); }
  catch (e) { if (e.status === 409 || e.status === 404 && (await api(chem(gh.d), { signal })).size === 0) return { tete: '', base: '', fichiers: [], tous: new Map() }; throw e; }
  const tete = c.object.sha, k = await api(`${chem(gh.d)}/git/commits/${tete}`, { signal }), a = await api(`${chem(gh.d)}/git/trees/${k.tree.sha}?recursive=1`, { signal });
  return { tete, base: k.tree.sha, fichiers: lisibles(a.tree), tous: new Map(a.tree.filter(f => f.type === 'blob').map(f => [f.path, f])) };
}

// Un contenu ne change jamais pour une même empreinte : il n'est lu qu'une fois.
const lus = new Map();
async function texte(gh, sha, signal) {
  if (lus.has(sha)) return lus.get(sha);
  const b = await api(`${chem(gh.d)}/git/blobs/${sha}`, { signal });
  const o = Uint8Array.from(atob(b.content.replace(/\s/g, '')), c => c.charCodeAt(0));
  let t; try { t = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(o); } catch { t = null; }   // pas du texte
  if (t?.includes('\0')) t = null;
  if (lus.size > 400) lus.clear();
  lus.set(sha, t); return t;
}
/** Lit les fichiers les plus prometteurs, puis les classe selon leur contenu. Les modifications en attente passent avant. */
export async function lire(gh, e, demande, deja, signal) {
  const ch = gh.ch || {}, l = classer(e.fichiers, demande, deja).slice(0, 40), textes = {};
  let i = 0, poids = 0;
  await Promise.all(Array.from({ length: 6 }, async () => { while (i < l.length) { const f = l[i++]; if (i > 5 && (poids += f.t) > 500000) continue; const t = await texte(gh, f.s, signal); if (t !== null) textes[f.p] = t; } }));
  for (const [p, x] of Object.entries(ch)) { const i = l.findIndex(f => f.p === p); if (x.h === null) { delete textes[p]; if (i >= 0) l.splice(i, 1); continue; } textes[p] = x.h; if (i < 0) l.push({ p, t: x.h.length }); }
  return { l: classer(l, demande, deja, textes), textes };
}
/** Texte d'un fichier précis, ou undefined s'il n'existe pas encore. */
export async function contenu(gh, e, p, signal) {
  if (gh.ch?.[p]) return gh.ch[p].h ?? undefined;   // null : à supprimer
  const f = e.tous.get(p);
  if (!f) return undefined;
  const t = await texte(gh, f.sha, signal);
  if (t === null) throw new Error('binaire');
  return t;
}

/** Enregistre les modifications : une proposition à relire, ou directement. Rend l'adresse à montrer. */
export async function envoyer(gh, message, direct) {
  const e = await etat(gh), l = Object.entries(gh.ch), c = chem(gh.d);
  // Quelqu'un d'autre a changé un de ces fichiers : rien n'est écrasé.
  const change = l.filter(([p, x]) => (e.tous.get(p)?.sha || '') !== (x.s || '')).map(x => x[0]);
  if (change.length) { const r = new Error('change'); r.fichiers = change; throw r; }
  if (!e.tete) { // projet encore vide : GitHub demande un premier fichier
    const o = x => { let s = ''; for (const b of new TextEncoder().encode(x)) s += String.fromCharCode(b); return btoa(s); };
    let r; for (const [p, x] of l) if (x.h !== null) r = await api(`${c}/contents/${ref(p)}`, { method: 'PUT', body: { message, content: o(x.h), branch: gh.b } });
    return { url: r.commit.html_url, direct: 1 };
  }
  const a = await api(c + '/git/trees', { method: 'POST', body: { base_tree: e.base, tree: l.map(([p, x]) => ({ path: p, mode: e.tous.get(p)?.mode || '100644', type: 'blob', ...x.h === null ? { sha: null } : { content: x.h } })) } });
  const k = await api(c + '/git/commits', { method: 'POST', body: { message, tree: a.sha, parents: [e.tete] } });
  if (direct) { await api(`${c}/git/refs/heads/${ref(gh.b)}`, { method: 'PATCH', body: { sha: k.sha, force: false } }); return { url: k.html_url, direct: 1 }; }
  const b = 'bob-' + new Date().toISOString().slice(0, 16).replace(/\D/g, '') + '-' + k.sha.slice(0, 4);
  await api(c + '/git/refs', { method: 'POST', body: { ref: 'refs/heads/' + b, sha: k.sha } });
  const p = await api(c + '/pulls', { method: 'POST', body: { title: message, head: b, base: gh.b } });
  return { url: p.html_url };
}
