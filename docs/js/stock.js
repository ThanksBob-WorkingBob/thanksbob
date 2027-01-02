// Garde les données sur l'appareil, dans la base du navigateur (IndexedDB) : bien plus de place que les 5 Mo
// d'avant, et une écriture par discussion modifiée au lieu de tout réécrire à chaque fois.
// Trois rangements : « etat » (les données communes, et la vue de cet onglet), « chats » (une discussion par
// entrée) et « images » (les photos jointes). Si la base du navigateur manque, tout reste comme avant.
const BASE = 'thanksbob', ANCIEN = 'thanksbob1', DELAI = 300;
// Ce qui décrit l'écran d'un onglet, pas les données : deux onglets ouverts ne se le disputent pas.
const VUE = ['v', 'conv', 'step', 'choix', 'tout', 'fini', 'apres', 'rg', 'ed', 'replie', 'cur', 'br', 'clo', 'clg', 'agv', 'ago', 'agl', 'age'];
// Dans l'application, l'écran de Working Bob est gardé sous « vue-working ». Ne changez pas ce nom : jusqu'à la 7.2.0, la base était commune avec l'application
// Thanks Bob, qui gardait le sien sous « vue », avec son apparence (theme, avant, logo). Les données reprises de ce temps-là (bureau/ancien.js) sont rangées ainsi.
const PC = globalThis.thanksbobBureau, CADRE = PC ? 'vue-working' : 'vue';
if (PC) VUE.push('theme', 'avant', 'logo');
const MOI = Math.random().toString(36).slice(2);

const SEUL = /[?&]fil=\d+/.test(globalThis.location?.search || '');   // fenêtre à part : sa vue n'est pas gardée
let db = null, canal = null, lire = () => null, minuterie = 0, enCours = null, dernier = 0;
let empreintes = new Map(), vuEtat = '', vuVue = '', alerte = () => {}, durable = false, vifs = () => [];
const ecoutes = [];

// Empreinte courte d'un texte : dit si une discussion a changé sans garder sa copie.
const empreinte = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return t.length + ':' + h; };
const attendre = r => new Promise((ok, non) => { r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error); });
const fini = t => new Promise((ok, non) => { t.oncomplete = () => ok(); t.onabort = t.onerror = () => non(t.error || new Error('abandon')); });
const partager = S => {
  const etat = {}, vue = {};
  for (const [k, v] of Object.entries(S)) if (k !== 'chats') (VUE.includes(k) ? vue : etat)[k] = v;
  return { etat, vue };
};

async function base() {
  if (!globalThis.indexedDB) throw new Error('absente');
  const r = indexedDB.open(BASE, 1);
  r.onupgradeneeded = () => { for (const n of ['etat', 'chats', 'images']) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n); };
  const d = await attendre(r);
  d.onversionchange = () => d.close();
  return d;
}
const toutLire = async () => {
  const t = db.transaction(['etat', 'chats']), e = t.objectStore('etat');
  const [etat, vue, chats] = await Promise.all([attendre(e.get('etat')), attendre(e.get(CADRE)), attendre(t.objectStore('chats').getAll())]);
  // Une entrée abîmée (ni objet, ni numéro) est laissée de côté : les autres discussions restent.
  const objet = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const bons = chats.filter(c => objet(c) && Number.isFinite(c.id)).sort((a, b) => a.id - b.id);
  return objet(etat) || bons.length ? { etat: objet(etat) ? etat : {}, vue: objet(vue) ? vue : {}, chats: bons } : null;
};
// Deux onglets sur la même discussion : leurs messages se réunissent, aucun n'écrase l'autre.
// Un message porte un numéro (`i`) depuis qu'il existe ; ceux d'avant se reconnaissent à leur contenu.
const clesMs = ms => { const n = new Map(); return ms.map(g => { if (g?.i) return 'i' + g.i; const t = JSON.stringify(g), k = (n.get(t) || 0) + 1; n.set(t, k); return k + '#' + t; }); };
/**
 * Réunit dans `mien` (la discussion de cette page, changée sur place) ce qu'un autre onglet a écrit (`leur`).
 * `vif` : une réponse s'écrit ici, elle reste la dernière avec sa question. Pour un même message, la version finie
 * l'emporte sur celle en cours (`nf`) ; sinon celle d'ici reste.
 */
export function fondre(mien, leur, vif = false) {
  if (!Array.isArray(leur?.ms) || !Array.isArray(mien?.ms)) return mien;
  const a = mien.ms, ka = clesMs(a), kb = clesMs(leur.ms), ici = new Map(ka.map((k, i) => [k, a[i]])), la = new Set(kb);
  const miens = new Set(vif ? a.slice(a.at(-2)?.me ? -2 : -1) : []);
  const r = leur.ms.map((g, i) => { const m = ici.get(kb[i]); return !m ? g : miens.has(m) ? null : m.nf && (!g.nf || String(g.t).length > String(m.t).length) ? g : m; }).filter(Boolean);
  r.push(...a.filter((g, i) => !la.has(ka[i]) && !miens.has(g)), ...miens);
  a.splice(0, a.length, ...r);
  return mien;
}
const noter = (etat, chats) => { vuEtat = empreinte(JSON.stringify(etat)); empreintes = new Map(chats.map(c => [c.id, empreinte(JSON.stringify(c))])); };

/**
 * Ouvre le rangement. `etat()` rend l'état à garder ; `plein()` est appelé quand l'appareil refuse d'écrire ;
 * `occupees()` rend les numéros des discussions dont la réponse s'écrit ici.
 * Rend l'état gardé ({ ...données, chats }), ou null à la première ouverture, et les photos (clé → Blob).
 */
export async function ouvrir(etat, plein, occupees = () => []) {
  lire = etat; alerte = plein; vifs = occupees;
  let S = null, images = new Map();
  try {
    db = await base();
    const g = await toutLire();
    if (g) { S = { ...g.etat, ...g.vue, chats: g.chats }; noter(g.etat, g.chats); vuVue = JSON.stringify(g.vue); }
    const t = db.transaction('images'), [cles, blobs] = await Promise.all([attendre(t.objectStore('images').getAllKeys()), attendre(t.objectStore('images').getAll())]);
    images = new Map(cles.map((k, i) => [k, blobs[i]]));
  } catch (e) { console.warn('stock', e); db = null; }
  // Données d'une version d'avant, gardées dans localStorage : elles passent dans la base, puis s'effacent d'ici.
  if (!S) try { const o = JSON.parse(localStorage.getItem(ANCIEN)); if (o?.people && !o.ailleurs) S = o; } catch {}
  try {
    canal = new BroadcastChannel(BASE);
    canal.onmessage = e => { if (e.data?.de !== MOI) for (const f of ecoutes) f(e.data); };
  } catch { canal = null; }
  for (const n of ['pagehide', 'visibilitychange']) addEventListener(n, () => { if (n === 'pagehide' || document.hidden) vider().catch(() => {}); });
  return { S, images };
}

/** Demande une écriture : elle part un instant plus tard, pour regrouper les changements. */
export const garder = () => { clearTimeout(minuterie); minuterie = setTimeout(() => vider().catch(() => {}), DELAI); };

/** Écrit tout de suite ce qui a changé. À attendre avant de quitter ou de recharger la page. */
export function vider(discussionsSeules = false) {
  if (!discussionsSeules) clearTimeout(minuterie);
  return enCours = (enCours || Promise.resolve()).catch(() => {}).then(() => ecrire(discussionsSeules));
}
async function ecrire(discussionsSeules) {
  // Dès qu'il y a des discussions à garder, on demande au navigateur de ne pas les effacer de lui-même quand la place manque.
  if (!durable && lire()?.chats?.some(c => c.ms?.length)) { durable = true; navigator.storage?.persist?.().catch(() => {}); }
  const S = lire();
  if (!S) return;
  const { etat, vue } = partager(S);
  // Assez pour retrouver le profil ouvert sans ouvrir la base (back office), et pour savoir que le reste est ailleurs.
  const resume = () => localStorage.setItem(ANCIEN, JSON.stringify({ ailleurs: 1, cur: S.cur, people: S.people.map(({ id, r }) => ({ id, r })) }));
  if (!db) {
    try { localStorage.setItem(ANCIEN, JSON.stringify(S)); } catch (e) { signaler(e); }
    return;
  }
  const tEtat = JSON.stringify(etat), tVue = JSON.stringify(vue), eEtat = empreinte(tEtat), change = [], vus = new Set();
  for (const c of S.chats) { vus.add(c.id); const e = empreinte(JSON.stringify(c)); if (empreintes.get(c.id) !== e) change.push([c, e]); }
  const partis = [...empreintes.keys()].filter(id => !vus.has(id));
  const aEtat = !discussionsSeules && eEtat !== vuEtat, aVue = !SEUL && !discussionsSeules && tVue !== vuVue;
  if (!aEtat && !aVue && !change.length && !partis.length) return;
  try {
    const t = db.transaction(['etat', 'chats'], 'readwrite'), e = t.objectStore('etat'), c = t.objectStore('chats');
    if (aEtat) e.put(etat, 'etat');
    if (aVue) e.put(vue, CADRE);
    for (const y of change) {
      // Un autre onglet a écrit cette discussion depuis la dernière lecture : ses messages sont repris avant d'écrire.
      const [x] = y, la = empreintes.has(x.id) ? await attendre(c.get(x.id)) : null;
      if (la && empreinte(JSON.stringify(la)) !== empreintes.get(x.id)) { fondre(x, la, vifs().includes(x.id)); y[1] = empreinte(JSON.stringify(x)); }
      c.put(x, x.id);
    }
    for (const id of partis) c.delete(id);
    await fini(t);
  } catch (e) { signaler(e); throw e; }
  const commun = aEtat || change.length || partis.length;
  if (aEtat) vuEtat = eEtat;
  if (aVue) vuVue = tVue;
  for (const [x, e] of change) empreintes.set(x.id, e);
  for (const id of partis) empreintes.delete(id);
  try { resume(); } catch {}
  // Les autres onglets relisent ; la vue d'un onglet ne les regarde pas.
  if (commun) canal?.postMessage({ de: MOI });
}
// L'appareil est plein : on le redit au plus une fois par minute, et rien n'est effacé.
const signaler = e => { console.error('stock', e); if (Date.now() - dernier > 60000) { dernier = Date.now(); alerte(); } };

/**
 * Un autre onglet a écrit : rend l'état à jour. Les discussions changées ici sont d'abord écrites, puis tout est
 * relu ; la discussion dont la réponse est en cours (`occupee`) et la vue de cet onglet restent celles d'ici.
 */
/** `occupees` : les discussions qui répondent ici ; leur version de cette page reste la bonne. */
export async function relire(S, occupees = []) {
  if (!db) return null;
  await vider(true);
  const g = await toutLire();
  if (!g) return null;
  const miennes = new Map(S.chats.filter(c => occupees.includes(c.id)).map(c => [c.id, c])), chats = g.chats.map(c => miennes.has(c.id) ? fondre(miennes.get(c.id), c, true) : c);
  for (const c of miennes.values()) if (!chats.includes(c)) chats.push(c);
  noter(g.etat, g.chats);
  return { ...g.etat, ...partager(S).vue, nid: Math.max(g.etat.nid || 0, S.nid || 0), chats };
}
/** `f()` est appelée quand un autre onglet a écrit. */
export const ailleurs = f => ecoutes.push(f);

export async function poserImage(cle, blob) {
  if (!db) return;
  try { const t = db.transaction('images', 'readwrite'); t.objectStore('images').put(blob, cle); await fini(t); } catch (e) { signaler(e); }
}
export async function lireImage(cle) {
  if (!db) return null;
  try { return await attendre(db.transaction('images').objectStore('images').get(cle)); } catch { return null; }
}
/** Efface les photos qui ne servent plus à aucune discussion. */
export async function trierImages(utiles) {
  if (!db) return;
  try {
    const t = db.transaction('images', 'readwrite'), s = t.objectStore('images');
    for (const k of await attendre(s.getAllKeys())) if (!utiles.has(k)) s.delete(k);
    await fini(t);
  } catch (e) { console.warn('stock', e); }
}
/** Tout effacer, photos comprises. */
export async function effacer() {
  empreintes = new Map(); vuEtat = vuVue = '';
  if (!db) return;
  try { const t = db.transaction(['etat', 'chats', 'images'], 'readwrite'); for (const n of ['etat', 'chats', 'images']) t.objectStore(n).clear(); await fini(t); } catch (e) { console.warn('stock', e); }
}
