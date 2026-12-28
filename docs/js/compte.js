// Compte et abonnement (Supabase). Une session par profil, jamais partagée entre les membres.
import { L, REGION, enumerer, traduit } from './langue.js';
import { SUPABASE as URL_, SUPABASE_CLE as CLE, PRIX as P1, PRIX_INTENSIF as P2, APPLE, BUREAU, SITE, ABONNEMENT, COMPTE_OBLIGATOIRE } from './config.js';
export const oblige = COMPTE_OBLIGATOIRE;
const euros = p => parseFloat(p.replace(',', '.')).toLocaleString(REGION, { style: 'currency', currency: 'EUR' });
export const PRIX = euros(P1), PRIX_INTENSIF = euros(P2);
const LIEU = 'thanksbob-compte';
let qui = 1, etat = null;                        // { email, actif, formule, fin, arret, part }
// Apple impose son propre paiement pour les abonnements : absent de l’app Apple tant qu’il n’est pas ajouté.
export const pret = () => !APPLE && !!(URL_ && CLE);
/** L'abonnement est en vente. */
export const vend = () => pret() && ABONNEMENT;
const lire = () => { try { return JSON.parse(localStorage.getItem(LIEU)) || {}; } catch { return {}; } };
const garder = (s, p = qui) => { const t = lire(); if (s) t[p] = s; else delete t[p]; localStorage.setItem(LIEU, JSON.stringify(t)); };
const session = () => lire()[qui];
export const etatCompte = () => etat;
export const connecte = () => !!session();
export const profil = id => { if (id !== qui) etat = null; qui = id; const s = session(); if (s?.vu) etat = s.vu; };
export const oublierProfil = id => garder(null, id);
export const toutOublier = () => { localStorage.removeItem(LIEU); localStorage.removeItem('thanksbob-lien'); etat = null; };

// La liste des grands modèles vient du relais : elle dit aussi chez qui ils tournent.
const LISTE = 'thanksbob-grands';
const M = x => ({ id: 'n-' + x.api, api: x.api, n: x.n, e: x.chez, t: traduit(x.t), vue: x.vue, chez: x.chez, formule: x.formule, nuage: 1, serveur: { url: URL_ + '/functions/v1/ia', jeton } });
let liste = (() => { try { return JSON.parse(localStorage.getItem(LISTE)) || []; } catch { return []; } })();
export const modeles = () => vend() && etat?.actif ? liste.filter(x => x.formule !== 'intensif' || etat.formule === 'intensif').map(M) : [];
/** Chez qui partent les messages des abonnés, pour le dire avant l'achat. */
export const hebergeurs = () => enumerer([...new Set(liste.flatMap(x => x.chez.split(', ou ')))], 1);
export async function catalogue() {
  if (!vend()) return;
  const r = await fetch(URL_ + '/functions/v1/ia', { headers: { apikey: CLE } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const l = (await r.json()).modeles;
  if (Array.isArray(l)) { liste = l.filter(x => x && typeof x.api === 'string' && typeof x.n === 'string').map(x => ({ api: x.api, n: x.n, t: String(x.t || ''), vue: !!x.vue, formule: x.formule === 'intensif' ? 'intensif' : 'simple', chez: String(x.chez || 'Thanks Bob') })); localStorage.setItem(LISTE, JSON.stringify(liste)); }
}

async function auth(chemin, corps, cle) {
  const r = await fetch(URL_ + '/auth/v1/' + chemin, { method: 'POST', headers: { apikey: CLE, 'Content-Type': 'application/json', ...cle ? { Authorization: 'Bearer ' + cle } : {} }, body: JSON.stringify(corps || {}) });
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + ((await r.json().catch(() => 0))?.error_code || ''));
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
const range = (s, p) => { const t = lire()[p]; garder({ cle: s.access_token, suite: s.refresh_token, fin: Date.now() + s.expires_in * 1000 - 60000, email: s.user?.email || t?.email, vu: t?.vu }, p); };
// Google, Apple ou Microsoft, s'ils sont activés dans Supabase. Supabase le dit lui-même.
const FOURN = 'thanksbob-fourn', ALLER = 'thanksbob-aller', NOMS = { google: 'Google', apple: 'Apple', azure: 'Microsoft' };
let fourn = (() => { try { return JSON.parse(localStorage.getItem(FOURN)) || []; } catch { return []; } })();
export const fournisseurs = () => fourn.map(id => ({ id, n: NOMS[id] }));
export async function reglages() {
  if (!pret()) return;
  const r = await fetch(URL_ + '/auth/v1/settings', { headers: { apikey: CLE } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const e = (await r.json()).external || {};
  fourn = Object.keys(NOMS).filter(k => e[k] === true); localStorage.setItem(FOURN, JSON.stringify(fourn));
}
const b64 = o => btoa(String.fromCharCode(...new Uint8Array(o))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
/** Part sur la page de connexion de Google, Apple ou Microsoft. Le retour se finit dans revenir(). */
export async function avec(id) {
  if (!NOMS[id]) throw new Error('fournisseur');
  const verif = b64(crypto.getRandomValues(new Uint8Array(48))), ici = BUREAU ? SITE + '?state=apple.compte' : location.origin + location.pathname;
  localStorage.setItem(ALLER, JSON.stringify({ verif, p: qui, le: Date.now() }));
  const u = new URL(URL_ + '/auth/v1/authorize');
  for (const [k, v] of Object.entries({ provider: id, redirect_to: ici, code_challenge: b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verif))), code_challenge_method: 's256' })) u.searchParams.set(k, v);
  location.assign(u.href);
}
/** À l'ouverture : termine une connexion commencée par avec(). Renvoie { ok }, { erreur } ou null. */
export async function revenir() {
  let g; try { g = JSON.parse(localStorage.getItem(ALLER)); } catch {}
  const p = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.slice(1)), brut = k => p.get(k) || h.get(k);
  // Application de bureau : « apple.compte » marque un retour du compte. Seule une connexion commencée ici est acceptée.
  const o = k => k === 'state' && BUREAU && brut(k) === 'apple.compte' ? null : brut(k);
  // Lien reçu par mail : Supabase renvoie ici avec la session, ou avec une erreur si le lien a expiré.
  if (!brut('state') && h.get('access_token') && h.get('refresh_token')) {
    history.replaceState(null, '', location.pathname);
    try {
      const r = await fetch(URL_ + '/auth/v1/user', { headers: { apikey: CLE, Authorization: 'Bearer ' + h.get('access_token') } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const user = await r.json(), p = qui, neuf = h.get('type') === 'signup';
      const garder = () => range({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token'), expires_in: +h.get('expires_in') || 3600, user }, p);
      // Un lien piégé pourrait ouvrir le compte de quelqu'un d'autre : sans demande faite ici, la personne confirme.
      let d; try { d = JSON.parse(localStorage.getItem(DEMANDE)); } catch {}
      localStorage.removeItem(DEMANDE);
      if (!d || d.email !== String(user.email).toLowerCase() || Date.now() - d.le > 36e5) return { confirmer: user.email, garder, p, neuf };
      garder(); return { ok: 1, p, neuf };
    } catch (e) { console.error(e); return { erreur: 1 }; }
  }
  if (!o('state') && !g && h.get('error_code')) { history.replaceState(null, '', location.pathname); return { erreur: 1, expire: /expired/.test(h.get('error_code')) }; }
  // Un retour avec « state » appartient à une application reliée, pas au compte.
  if (!g || o('state') || !(o('code') || o('error'))) return null;
  localStorage.removeItem(ALLER); history.replaceState(null, '', location.pathname);
  if (!o('code') || Date.now() - g.le > 9e5) return { erreur: 1 };
  try { range(await auth('token?grant_type=pkce', { auth_code: o('code'), code_verifier: g.verif }), g.p); return { ok: 1, p: g.p }; }
  catch (e) { console.error(e); return { erreur: 1 }; }
}
/** Envoie un code par mail. */
const DEMANDE = 'thanksbob-lien';
export const demander = (email, creer) => (localStorage.setItem(DEMANDE, JSON.stringify({ email: email.trim().toLowerCase(), le: Date.now() })), auth('otp?redirect_to=' + encodeURIComponent(BUREAU ? SITE : location.origin + location.pathname), { email, create_user: !!creer }));
export async function verifier(email, token) { range(await auth('verify', { type: 'email', email, token }), qui); await actualiser(); }
const enCours = {};
export async function jeton(force) {
  const p = qui, s = session();
  if (!s) throw new Error('compte');
  if (!force && s.fin > Date.now()) return s.cle;
  return enCours[p] ||= auth('token?grant_type=refresh_token', { refresh_token: s.suite }).then(n => { range(n, p); return n.access_token; }, e => {
    if (/HTTP 4(00|01|03)/.test(e.message)) { garder(null, p); if (p === qui) etat = null; throw new Error('compte'); }
    throw e;
  }).finally(() => delete enCours[p]);
}
const tables = async t => { const r = await fetch(URL_ + '/rest/v1/' + t, { headers: { apikey: CLE, Authorization: 'Bearer ' + await jeton() } }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };

// ---------- Copie chiffrée, pour synchroniser les appareils (voir synchro.js) ----------
/** Identifiant du compte, lu dans la session. */
export const compteId = async () => JSON.parse(atob((await jeton()).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub;
const copie = async (q, methode, corps) => {
  const r = await fetch(URL_ + '/rest/v1/synchro' + q, { method: methode, headers: { apikey: CLE, Authorization: 'Bearer ' + await jeton(), 'Content-Type': 'application/json', ...methode === 'PATCH' ? { Prefer: 'return=representation' } : {} }, body: corps && JSON.stringify(corps) });
  if (!r.ok && r.status !== 409) throw new Error('HTTP ' + r.status);
  return r;
};
export const distant = {
  lire: async () => (await (await copie('?select=version,donnees', 'GET')).json())[0] || null,
  version: async () => (await (await copie('?select=version', 'GET')).json())[0]?.version,
  /** Rend faux si un autre appareil a écrit entre-temps. */
  async ecrire(donnees, version) {
    if (!version) return (await copie('', 'POST', { version: 1, donnees })).status !== 409;
    return (await (await copie('?select=version&version=eq.' + version, 'PATCH', { version: version + 1, donnees })).json()).length > 0;
  },
};
/** Vrai si le projet Supabase a la table de synchronisation. */
export const synchroPrete = () => distant.version().then(() => true, e => { if (/HTTP 404/.test(e.message)) return false; throw e; });
const PLAFONDS = { simple: 1500000, intensif: 25000000 };
/** La formule à 49,99 € : IA plus fortes, réponses et documents plus longs avec les grands modèles. */
export const intensif = () => vend() && !!etat?.actif && etat.formule === 'intensif';
export async function actualiser() {
  if (!pret() || !session()) return etat = null;
  // Sans abonnement en vente, le compte existe seul : rien à lire dans la base.
  if (!vend()) { await jeton(); const s = session(), vu = { email: s.email, actif: false, abonne: false, part: 0 }; garder({ ...s, vu }); return etat = vu; }
  const p = qui, d = new Date(), m = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-01`;
  const [[a], [c]] = await Promise.all([tables(L`abonnements?select=statut,formule,fin,arret`), tables('consommation?select=cout&mois=eq.' + m), catalogue().catch(() => {})]);
  const s = lire()[p];
  if (!s) return etat = null;
  const vu = { email: s.email, actif: !!a && ['active', 'trialing'].includes(a.statut) && Date.parse(a.fin) + 864e5 > Date.now(), abonne: !!a && a.statut !== 'canceled', formule: a?.formule, fin: a?.fin, arret: a?.arret, part: Math.min(100, Math.round((c?.cout || 0) / (PLAFONDS[a?.formule] || PLAFONDS.simple) * 100)) };
  garder({ ...s, vu }, p);
  if (p === qui) etat = vu;
  return vu;
}
async function action(a, formule) {
  const r = await fetch(URL_ + '/functions/v1/abonnement', { method: 'POST', headers: { apikey: CLE, Authorization: 'Bearer ' + await jeton(), 'Content-Type': 'application/json' }, body: JSON.stringify({ action: a, formule }) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
export const abonner = async formule => { location.href = (await action('abonner', formule)).url; };
export const gerer = async () => { location.href = (await action('gerer')).url; };
/** Appelle une fonction de la base, avec la session de la personne. */
export async function rpc(nom, corps = {}) {
  const r = await fetch(URL_ + '/rest/v1/rpc/' + nom, { method: 'POST', headers: { apikey: CLE, Authorization: 'Bearer ' + await jeton(), 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
  const t = await r.text();
  if (!r.ok) { let m = ''; try { m = JSON.parse(t).message; } catch {} throw new Error('HTTP ' + r.status + ' ' + m); }
  return t ? JSON.parse(t) : null;
}
export const supprimer = async () => { await (vend() ? action('supprimer') : rpc('supprimer_mon_compte')); garder(null); etat = null; };
export const sortir = async () => { const s = session(); garder(null); etat = null; if (s) await auth('logout?scope=local', {}, s.cle).catch(() => {}); };
