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
/** La session attend encore le code de l'application d'authentification : elle ne sert à rien d'autre d'ici là. */
export const attend = () => !!session()?.attend;
export const connecte = () => !!session() && !attend();
/** Vrai si la double authentification est activée, d'après la dernière réponse de Supabase. */
export const deuxActive = () => !!session()?.deux;
export const profil = id => { if (id !== qui) etat = null; qui = id; const s = session(); if (s?.vu) etat = s.vu; };
export const oublierProfil = id => garder(null, id);
export const toutOublier = () => { localStorage.removeItem(LIEU); localStorage.removeItem(DEMANDE); etat = null; };

// La liste des grands modèles vient du relais : elle dit aussi chez qui ils tournent.
const LISTE = 'thanksbob-grands', PLAFOND = 'thanksbob-plafonds';
// Plafond du mois de chaque formule, en millionièmes d'euro : le relais le dit (PLAFOND_EUROS et PLAFOND_INTENSIF_EUROS,
// voir ABONNEMENT.md). Sans réponse de sa part, 1,50 € et 25 €.
const plafonds = (() => { let p = {}; try { p = JSON.parse(localStorage.getItem(PLAFOND)) || {}; } catch {} return { simple: +p.simple || 1500000, intensif: +p.intensif || 25000000 }; })();
const M = x => ({ id: 'n-' + x.api, api: x.api, n: x.n, e: x.chez, t: traduit(x.t), vue: x.vue, chez: x.chez, formule: x.formule, nuage: 1, serveur: { url: URL_ + '/functions/v1/ia', jeton } });
let liste = (() => { try { return JSON.parse(localStorage.getItem(LISTE)) || []; } catch { return []; } })();
export const modeles = () => vend() && etat?.actif ? liste.filter(x => x.formule !== 'intensif' || etat.formule === 'intensif').map(M) : [];
/** Chez qui partent les messages des abonnés, pour le dire avant l'achat. */
export const hebergeurs = () => enumerer([...new Set(liste.flatMap(x => x.chez.split(', ou ')))], 1);
export async function catalogue() {
  if (!vend()) return;
  const r = await fetch(URL_ + '/functions/v1/ia', { headers: { apikey: CLE } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json(), l = j.modeles;
  if (j.plafonds?.simple > 0 && j.plafonds.intensif > 0) { plafonds.simple = +j.plafonds.simple; plafonds.intensif = +j.plafonds.intensif; localStorage.setItem(PLAFOND, JSON.stringify(plafonds)); }
  if (Array.isArray(l)) { liste = l.filter(x => x && typeof x.api === 'string' && typeof x.n === 'string').map(x => ({ api: x.api, n: x.n, t: String(x.t || ''), vue: !!x.vue, formule: x.formule === 'intensif' ? 'intensif' : 'simple', chez: String(x.chez || 'Thanks Bob') })); localStorage.setItem(LISTE, JSON.stringify(liste)); }
}

async function auth(chemin, corps, cle) {
  const r = await fetch(URL_ + '/auth/v1/' + chemin, { method: 'POST', headers: { apikey: CLE, 'Content-Type': 'application/json', ...cle ? { Authorization: 'Bearer ' + cle } : {} }, body: JSON.stringify(corps || {}) });
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + ((await r.json().catch(() => 0))?.error_code || ''));
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
const aalDe = cle => { try { return JSON.parse(atob(cle.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).aal || 'aal1'; } catch { return 'aal1'; } };
// Supabase rend les applications d'authentification avec la personne. Activées, mais code pas encore donné : la session attend.
const range = (s, p) => { const t = lire()[p], deux = s.user ? !!s.user.factors?.some(f => f.status === 'verified') : !!t?.deux; garder({ cle: s.access_token, suite: s.refresh_token, fin: Date.now() + s.expires_in * 1000 - 60000, email: s.user?.email || t?.email, vu: t?.vu, ...deux ? { deux: 1, ...aalDe(s.access_token) === 'aal2' ? {} : { attend: 1 } } : {} }, p); };
// Google, Apple ou Microsoft, s'ils sont activés dans Supabase. Supabase le dit lui-même.
const GITHUB = 'thanksbob-gh', FOURN = 'thanksbob-fourn', ALLER = 'thanksbob-aller', DEMANDE = 'thanksbob-lien', NOMS = { google: 'Google', apple: 'Apple', azure: 'Microsoft' };
let fourn = (() => { try { return JSON.parse(localStorage.getItem(FOURN)) || []; } catch { return []; } })();
export const fournisseurs = () => fourn.map(id => ({ id, n: NOMS[id] }));
export async function reglages() {
  if (!pret()) return;
  const r = await fetch(URL_ + '/auth/v1/settings', { headers: { apikey: CLE } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const e = (await r.json()).external || {};
  localStorage.setItem(GITHUB, e.github === true ? 1 : '');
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
/** Vrai si GitHub est ouvert dans Supabase (CONNEXIONS.md). */
export const github = () => !!localStorage.getItem(GITHUB) && connecte();
/** Part sur la page de GitHub pour donner accès aux projets. La session du compte Thanks Bob ne change pas. */
export async function avecGithub() {
  const verif = b64(crypto.getRandomValues(new Uint8Array(48))), moi = await auth2('user'), deja = moi.identities?.some(i => i.provider === 'github');
  const q = new URLSearchParams({ provider: 'github', scopes: 'repo', redirect_to: BUREAU ? SITE + '?state=apple.compte' : location.origin + location.pathname, code_challenge: b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verif))), code_challenge_method: 's256' });
  // GitHub s'ajoute au compte ouvert ici. Déjà ajouté : une nouvelle connexion suffit, elle ramène au même compte.
  const url = deja ? URL_ + '/auth/v1/authorize?' + q : (await auth2('user/identities/authorize?skip_http_redirect=true&' + q)).url;
  localStorage.setItem(ALLER, JSON.stringify({ verif, p: qui, le: Date.now(), github: moi.id }));
  location.assign(url);
}
/** À l'ouverture : termine une connexion commencée par avec(). Renvoie { ok }, { erreur } ou null. */
export async function revenir() {
  let g; try { g = JSON.parse(localStorage.getItem(ALLER)); } catch {}
  const p = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.slice(1)), brut = k => p.get(k) || h.get(k);
  // Application de bureau : « apple.compte » marque un retour du compte. Seule une connexion commencée ici est acceptée.
  const o = k => k === 'state' && BUREAU && brut(k) === 'apple.compte' ? null : brut(k);
  // Lien reçu par mail : Supabase renvoie ici avec la session, ou avec une erreur si le lien a expiré.
  // Si aucun code n'a été demandé depuis ce navigateur, pour cette adresse, il y a moins d'une heure, la personne confirme
  // d'abord l'adresse : un lien préparé par quelqu'un d'autre la connecterait à un compte qui n'est pas le sien.
  if (!brut('state') && h.get('access_token') && h.get('refresh_token')) {
    history.replaceState(null, '', location.pathname);
    try {
      const r = await fetch(URL_ + '/auth/v1/user', { headers: { apikey: CLE, Authorization: 'Bearer ' + h.get('access_token') } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const user = await r.json(), neuf = h.get('type') === 'signup';
      let d; try { d = JSON.parse(localStorage.getItem(DEMANDE)); } catch {}
      localStorage.removeItem(DEMANDE);
      const ici = d && d.email === String(user.email || '').toLowerCase() && Date.now() - d.le < 36e5, p = ici && d.p || qui;
      const garder = () => range({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token'), expires_in: +h.get('expires_in') || 3600, user }, p);
      if (!ici) return { confirmer: user.email, garder, p, neuf };
      garder(); return { ok: 1, p, neuf };
    } catch (e) { console.error(e); return { erreur: 1 }; }
  }
  if (!o('state') && !g && h.get('error_code')) { history.replaceState(null, '', location.pathname); return { erreur: 1, expire: /expired/.test(h.get('error_code')) }; }
  // Un retour avec « state » appartient à une application reliée, pas au compte.
  if (!g || o('state') || !(o('code') || o('error'))) return null;
  localStorage.removeItem(ALLER); history.replaceState(null, '', location.pathname);
  if (!o('code') || Date.now() - g.le > 9e5) return { erreur: 1 };
  if (g.github) try {
    const t = await auth('token?grant_type=pkce', { auth_code: o('code'), code_verifier: g.verif });
    // Cette session de passage est refermée : seul l'accès à GitHub est gardé, sur cet appareil.
    auth('logout?scope=local', {}, t.access_token).catch(() => {});
    if (t.user?.id !== g.github || !t.provider_token) throw new Error('github');
    return { github: t.provider_token, p: g.p };
  } catch (e) { console.error(e); return { erreur: 1 }; }
  try { range(await auth('token?grant_type=pkce', { auth_code: o('code'), code_verifier: g.verif }), g.p); return { ok: 1, p: g.p }; }
  catch (e) { console.error(e); return { erreur: 1 }; }
}
/** Envoie un code par mail. À une adresse nouvelle, il crée aussi le compte. */
export function demander(email, creer = true) {
  localStorage.setItem(DEMANDE, JSON.stringify({ email: email.trim().toLowerCase(), p: qui, le: Date.now() }));
  return auth('otp?redirect_to=' + encodeURIComponent(BUREAU ? SITE : location.origin + location.pathname), { email, create_user: !!creer });
}
export async function verifier(email, token) { range(await auth('verify', { type: 'email', email, token }), qui); localStorage.removeItem(DEMANDE); await actualiser(); }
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
/** La formule à 49,99 € : IA plus fortes, réponses et documents plus longs avec les grands modèles. */
export const intensif = () => vend() && !!etat?.actif && etat.formule === 'intensif';
export async function actualiser() {
  if (!pret() || !connecte()) return etat = null;
  // Sans abonnement en vente, le compte existe seul : rien à lire dans la base.
  if (!vend()) { await jeton(); const s = session(), vu = { email: s.email, actif: false, abonne: false, part: 0 }; garder({ ...s, vu }); return etat = vu; }
  const p = qui, d = new Date(), m = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-01`;
  const [[a], [c]] = await Promise.all([tables(L`abonnements?select=statut,formule,fin,arret`), tables('consommation?select=cout&mois=eq.' + m), catalogue().catch(() => {})]);
  const s = lire()[p];
  if (!s) return etat = null;
  const vu = { email: s.email, actif: !!a && ['active', 'trialing'].includes(a.statut) && Date.parse(a.fin) + 864e5 > Date.now(), abonne: !!a && a.statut !== 'canceled', formule: a?.formule, fin: a?.fin, arret: a?.arret, part: Math.min(100, Math.round((c?.cout || 0) / (plafonds[a?.formule] || plafonds.simple) * 100)) };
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

// ---------- Validation en deux étapes ----------
const auth2 = async (chemin, corps, methode = corps ? 'POST' : 'GET') => {
  const r = await fetch(URL_ + '/auth/v1/' + chemin, { method: methode, headers: { apikey: CLE, Authorization: 'Bearer ' + await jeton(), 'Content-Type': 'application/json' }, ...corps ? { body: JSON.stringify(corps) } : {} });
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + ((await r.json().catch(() => 0))?.error_code || ''));
  return r.status === 204 ? null : r.json();
};
/** Niveau de la session : 'aal2' une fois le code de l'application d'authentification donné. */
export const niveau = () => aalDe(session()?.cle || '');
/** Applications d'authentification du compte : { id, status } ; status vaut 'verified' une fois activée. */
export const facteurs = async () => { const l = ((await auth2('user')).factors || []).filter(f => f.factor_type === 'totp'); marquer(l.some(f => f.status === 'verified')); return l; };
const marquer = deux => { const s = session(); if (s && !!s.deux !== deux) { const { deux: _, attend: __, ...r } = s; garder(deux ? { ...r, deux: 1, ...niveau() === 'aal2' ? {} : { attend: 1 } } : r); } };
/** Commence l'activation : rend { id, totp: { qr_code, secret } } à montrer à la personne. */
export async function ajouterFacteur() {
  for (const f of await facteurs()) if (f.status !== 'verified') await auth2('factors/' + f.id, null, 'DELETE').catch(() => {});   // essais abandonnés
  return auth2('factors', { factor_type: 'totp', friendly_name: 'Thanks Bob ' + Date.now() });
}
/** Vérifie un code à 6 chiffres. La session passe alors au niveau 'aal2'. */
export async function validerFacteur(id, code) {
  const p = qui, d = await auth2('factors/' + id + '/challenge', {});
  const s = await auth2('factors/' + id + '/verify', { challenge_id: d.id, code }); range({ ...s, user: { ...s.user, factors: [{ status: 'verified' }] } }, p);
}
export const retirerFacteur = async id => { await auth2('factors/' + id, null, 'DELETE'); marquer(false); };

// ---------- Mot de passe ----------
/** Se connecter avec le mot de passe choisi. Le compte doit exister : il se crée avec un code reçu par mail. */
export async function parMotDePasse(email, password) { range(await auth('token?grant_type=password', { email, password }), qui); await actualiser(); }
/** Choisit ou change le mot de passe. Supabase peut demander un code envoyé par mail (`nonce`) si la connexion est ancienne. */
export const changerMotDePasse = (password, nonce) => auth2('user', { password, ...nonce ? { nonce } : {} }, 'PUT');
export const codeMotDePasse = () => auth2('reauthenticate');

export const supprimer = async () => { await (vend() ? action('supprimer') : rpc('supprimer_mon_compte')); garder(null); etat = null; };
export const sortir = async () => { const s = session(); garder(null); etat = null; if (s) await auth('logout?scope=local', {}, s.cle).catch(() => {}); };
