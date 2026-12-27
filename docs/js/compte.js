// Compte et abonnement (Supabase). Une session par profil, jamais partagée entre les membres.
import { SUPABASE as URL_, SUPABASE_CLE as CLE, PRIX, APPLE } from './config.js';
export { PRIX };
const LIEU = 'thanksbob-compte';
let qui = 1, etat = null;                        // { email, actif, fin, arret, part }
// Apple impose son propre paiement pour les abonnements : absent de l’app Apple tant qu’il n’est pas ajouté.
export const pret = () => !APPLE && !!(URL_ && CLE);
const lire = () => { try { return JSON.parse(localStorage.getItem(LIEU)) || {}; } catch { return {}; } };
const garder = (s, p = qui) => { const t = lire(); if (s) t[p] = s; else delete t[p]; localStorage.setItem(LIEU, JSON.stringify(t)); };
const session = () => lire()[qui];
export const etatCompte = () => etat;
export const connecte = () => !!session();
export const profil = id => { if (id !== qui) etat = null; qui = id; const s = session(); if (s?.vu) etat = s.vu; };
export const oublierProfil = id => garder(null, id);
export const toutOublier = () => { localStorage.removeItem(LIEU); etat = null; };

const M = (api, n, t, vue) => ({ id: 'n-' + api, api, n, e: 'OVHcloud', t, vue, nuage: 1, serveur: { url: URL_ + '/functions/v1/ia', jeton } });
const MODELES = [
  M('gpt-oss-120b', 'GPT-OSS 120B', 'Rapide, pour tous les jours'),
  M('DeepSeek-V4.1-Flash-1017', 'DeepSeek V4.1 Flash', 'Très capable, lit les photos', 1),
  M('Qwen3.5-397B-A17B', 'Qwen 3.5 397B', 'Demandes difficiles, lit les photos', 1),
];
export const modeles = () => pret() && etat?.actif ? MODELES : [];

async function auth(chemin, corps, cle) {
  const r = await fetch(URL_ + '/auth/v1/' + chemin, { method: 'POST', headers: { apikey: CLE, 'Content-Type': 'application/json', ...cle ? { Authorization: 'Bearer ' + cle } : {} }, body: JSON.stringify(corps || {}) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
const range = (s, p) => { const t = lire()[p]; garder({ cle: s.access_token, suite: s.refresh_token, fin: Date.now() + s.expires_in * 1000 - 60000, email: s.user?.email || t?.email, vu: t?.vu }, p); };
/** Envoie un code par mail. */
export const demander = email => auth('otp', { email, create_user: true });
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
const PLAFOND = 1500000;
export async function actualiser() {
  if (!pret() || !session()) return etat = null;
  const p = qui, d = new Date(), m = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-01`;
  const [[a], [c]] = await Promise.all([tables('abonnements?select=statut,fin,arret'), tables('consommation?select=cout&mois=eq.' + m)]);
  const s = lire()[p];
  if (!s) return etat = null;
  const vu = { email: s.email, actif: !!a && ['active', 'trialing'].includes(a.statut) && Date.parse(a.fin) + 864e5 > Date.now(), abonne: !!a && a.statut !== 'canceled', fin: a?.fin, arret: a?.arret, part: Math.min(100, Math.round((c?.cout || 0) / PLAFOND * 100)) };
  garder({ ...s, vu }, p);
  if (p === qui) etat = vu;
  return vu;
}
async function action(a) {
  const r = await fetch(URL_ + '/functions/v1/abonnement', { method: 'POST', headers: { apikey: CLE, Authorization: 'Bearer ' + await jeton(), 'Content-Type': 'application/json' }, body: JSON.stringify({ action: a }) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
export const abonner = async () => { location.href = (await action('abonner')).url; };
export const gerer = async () => { location.href = (await action('gerer')).url; };
export const supprimer = async () => { await action('supprimer'); garder(null); etat = null; };
export const sortir = async () => { const s = session(); garder(null); etat = null; if (s) await auth('logout?scope=local', {}, s.cle).catch(() => {}); };
