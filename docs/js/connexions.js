// Applications reliées : MCP (le standard utilisé par ChatGPT), Google et Microsoft.
// Le navigateur parle directement à chaque service, sans serveur intermédiaire.
import { HM, L, REGION, VERBES, enumerer, evoque, plat as net } from './langue.js';
import * as config from './config.js';
import { ranger } from './rangement.js';
import { PONT, pont } from './dossier.js';
import { donner, garder, lacher, origine } from './coffre.js';
import { accepter, apprendre, empreinte as marqueOutil, juger } from './confiance.js';
import { CATALOGUE } from './catalogue-apps.js';
import { appliquer, propres } from './regles-apps.js';

const G = 'https://www.googleapis.com/auth/', MS = 'https://graph.microsoft.com/';
export const SERVICES = [
  { id: 'gmail', n: 'Gmail', d: L`Lire et envoyer des mails`, type: 'google', genre: 'mail', scope: `${G}gmail.readonly ${G}gmail.compose` },
  { id: 'gagenda', n: L`Google Agenda`, d: L`Voir et ajouter des rendez-vous`, type: 'google', genre: 'agenda', scope: `${G}calendar.events` },
  { id: 'gdrive', n: 'Google Drive', d: L`Trouver et lire vos fichiers`, type: 'google', genre: 'fichiers', scope: `${G}drive.readonly` },
  { id: 'outlook', n: 'Outlook', d: L`Lire et envoyer des mails`, type: 'microsoft', genre: 'mail', scope: `${MS}Mail.Read ${MS}Mail.Send offline_access` },
  { id: 'oagenda', n: L`Calendrier Outlook`, d: L`Voir et ajouter des rendez-vous`, type: 'microsoft', genre: 'agenda', scope: `${MS}Calendars.ReadWrite offline_access` },
  { id: 'github', n: 'GitHub', d: L`Vos dépôts de code`, url: 'https://api.githubcopilot.com/mcp/' },
  { id: 'notion', n: 'Notion', d: L`Pages et notes`, url: 'https://mcp.notion.com/mcp', avec: ['google', 'apple', 'microsoft'] },
  { id: 'clickup', n: 'ClickUp', d: L`Tâches d’équipe`, url: 'https://mcp.clickup.com/mcp', avec: ['google'] },
  { id: 'linear', n: 'Linear', d: L`Suivi des tickets`, url: 'https://mcp.linear.app/mcp', avec: ['google'] },
  { id: 'fireflies', n: 'Fireflies', d: L`Comptes rendus de réunion`, url: 'https://api.fireflies.ai/mcp', avec: ['google', 'microsoft'] },
  { id: 'wix', n: 'Wix', d: L`Votre site Internet`, url: 'https://mcp.wix.com/mcp', avec: ['google', 'apple'] },
  { id: 'paypal', n: 'PayPal', d: L`Factures et paiements`, url: 'https://mcp.paypal.com/mcp' },
  { id: 'hf', n: 'Hugging Face', d: L`Modèles et outils d’IA`, url: 'https://huggingface.co/mcp?login', compte: 1, portee: 'openid profile read-mcp read-repos inference-api' },
  ...CATALOGUE,
];
/** Un compte relie toutes ses applications en une fois. */
export const COMPTES = { google: { n: 'Google', d: L`Gmail, Agenda et Drive` }, microsoft: { n: 'Microsoft', d: L`Outlook et son calendrier` } };
export const APPAREIL = { id: 'appareil', n: L`Cet appareil`, type: 'appareil' };

// ---------- Accès, séparés par profil ----------
const CLE = 'thanksbob-acces', ATTENTE = 'thanksbob-retour';
const lireTout = () => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch { return {}; } };
let qui = 1;
const acces = () => lireTout()[qui] || {};
// Sur l'ordinateur, `cle` et `suite` sont des numéros : les clés sont au coffre (coffre.js). Une clé que plus rien ne cite s'efface du coffre.
const noter = t => { const av = localStorage.getItem(CLE), ap = JSON.stringify(t); if (ranger(CLE, ap)) lacher(av, ap); };
const ecrire = (id, v, profil = qui) => { const t = lireTout(); t[profil] ||= {}; if (v) t[profil][id] = v; else delete t[profil][id]; noter(t); };
/** Les seules adresses où part la clé d'un service. */
const hotes = s => s.hotes || (s.type === 'google' ? ['https://gmail.googleapis.com', 'https://www.googleapis.com'] : s.type === 'microsoft' ? ['https://graph.microsoft.com'] : s.id === 'github' ? ['https://api.githubcopilot.com', 'https://api.github.com'] : s.url ? [origine(s.url)] : []);
/** Un compte Google ou Microsoft n'a qu'une clé pour toutes ses applications. */
const place = (s, p = qui) => `acces/${p}/${s.type || s.id}`;
export const profil = id => { qui = id; };
export const oublierProfil = id => { const t = lireTout(); delete t[id]; noter(t); };
export const toutOublier = () => { const av = localStorage.getItem(CLE); localStorage.removeItem(CLE); lacher(av); localStorage.removeItem(ATTENTE); sessions.clear(); cache.clear(); };
export const liste = () => [...SERVICES, ...Object.values(acces()).filter(a => a.perso).map(a => a.perso)];
/** Clé d'un service, donnée par la personne. */
export const cleDe = id => acces()[id]?.cle || '';
export const poserCle = async (id, cle, profil = qui, plus = {}) => { const s = SERVICES.find(x => x.id === id) || { id, n: id.replace('forge-', ''), ...plus }, r = hotes(s).length ? await garder(await donner(cle, hotes(s), s.n, s.http), place(s, profil), id) : cle; sessions.delete(profil + id); cache.delete(profil + id); ecrire(id, { cle: r }, profil); };
/** Confie la clé d'un service livré avec l'application, avant de l'essayer. */
export const confier = (id, cle) => { const s = SERVICES.find(x => x.id === id); return donner(cle, hotes(s), s.n); };
/** Les clés gardées ici, pour leur déménagement (coffre.js, `ouvrir`). Sans sa clé, une application se relie à nouveau. `forge(id)` : l'adresse d'un service de code. */
export function aDemenager(forge) {
  const l = new Map(); for (const [p, t] of Object.entries(lireTout())) for (const [id, a] of Object.entries(t || {})) {
    if (!a || a.perso?.local) continue; const s = a.perso || SERVICES.find(x => x.id === id) || { id, n: id.replace('forge-', ''), ...forge?.(id) };
    for (const [k, h, suf] of [['cle', hotes(s), ''], ['suite', [origine(a.jeton)], '/suite']]) {
      if (!a[k]) continue; const c = k + a[k], x = l.get(c) || { v: a[k], h: h.filter(Boolean), n: s.n, i: id, http: true, place: place(s, p) + suf, la: [], mettre(r) { const t = lireTout(); for (const [p, id] of this.la) if (t[p]?.[id]) { if (r) t[p][id][k] = r; else if (k === 'cle') delete t[p][id]; else delete t[p][id].suite; } noter(t); } }; x.la.push([p, id]); l.set(c, x);
    }
  } return [...l.values()].filter(x => x.h.length);
}
// `compte` : ce service répond aussi sans connexion, mais ce n'est pas être relié. Seul un accès avec une clé compte.
export const relie = id => { const a = acces()[id]; return !!a && !(!a.cle && SERVICES.find(s => s.id === id)?.compte); };
export const relies = () => liste().filter(s => relie(s.id));
export const service = id => id === 'appareil' ? APPAREIL : liste().find(s => s.id === id);

// ---------- Connexion (OAuth 2.1 avec PKCE) ----------
const b64 = o => btoa(String.fromCharCode(...new Uint8Array(o))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const alea = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const empreinte = async t => b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
// Les services renvoient vers une page web : dans une application, le site fait suivre la réponse à l'app (voir index.html).
const retour = () => config.BUREAU ? config.SITE : location.origin + location.pathname.replace(/index\.html$/, '');
const json = async (url, o = {}) => { const r = await fetch(url, { ...o, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
const sur = u => { const x = new URL(u); if (x.protocol !== 'https:' && !/^(localhost|127\.0\.0\.1)$/.test(x.hostname)) throw new Error('adresse'); return x.href; };
/** Échange un code ou un accès contre un jeton. Sur l'ordinateur, c'est lui qui le fait : la page ne reçoit que des numéros. */
const formulaire = (url, o, s) => PONT ? pont('coffrejeton', url, o, { h: hotes(s), n: s.n }) : json(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o) });

const partir = (url, params, garde) => {
  const etat = (config.BUREAU ? 'apple.' : '') + alea();
  ranger(ATTENTE, JSON.stringify({ ...garde, etat, profil: qui, le: Date.now() }));
  const u = new URL(sur(url));
  for (const [k, v] of Object.entries({ ...params, state: etat, redirect_uri: retour() })) if (v) u.searchParams.set(k, v);
  aller(u.href);
};
const aller = u => location.assign(u);

/** OpenRouter donne lui-même une clé après la connexion : rien à copier. */
export async function relierOpenRouter() {
  const verif = alea(), etat = (config.BUREAU ? 'apple.' : '') + alea();
  ranger(ATTENTE, JSON.stringify({ pro: 'openrouter', verif, etat, profil: qui, le: Date.now() }));
  aller(`https://openrouter.ai/auth?${new URLSearchParams({ callback_url: retour() + '?state=' + etat, code_challenge: await empreinte(verif), code_challenge_method: 'S256' })}`);
}
const essayer = async liste => { for (const u of liste) try { return await json(u); } catch {} return null; };
async function decouvrir(url, www) {
  const u = new URL(url), chemin = u.pathname.replace(/\/$/, '');
  const annonce = /resource_metadata="?([^",\s]+)/.exec(www || '')?.[1];
  const res = await essayer([annonce, `${u.origin}/.well-known/oauth-protected-resource${chemin}`, `${u.origin}/.well-known/oauth-protected-resource`].filter(Boolean).map(sur));
  const a = new URL(sur(res?.authorization_servers?.[0] || u.origin)), p = a.pathname.replace(/\/$/, '');
  const m = await essayer([`${a.origin}/.well-known/oauth-authorization-server${p}`, `${a.origin}${p}/.well-known/openid-configuration`, `${a.origin}/.well-known/oauth-authorization-server`]);
  if (!m?.authorization_endpoint || !m.token_endpoint) throw new Error('connexion');
  return { m, ressource: res?.resource || url, portee: /scope="([^"]+)"/.exec(www || '')?.[1] || res?.scopes_supported?.join(' ') };
}

export const identifiant = type => (type === 'google' ? config.GOOGLE || localStorage.getItem('thanksbob-google') : config.MICROSOFT || localStorage.getItem('thanksbob-microsoft')) || '';
export const donnerIdentifiant = (type, v) => ranger('thanksbob-' + type, v);

/** Relie d'un coup les applications d'un compte Google ou Microsoft. `encore` : simple renouvellement de l'accord. */
/** Un accès Google dure une heure. Au message suivant, une petite fenêtre le renouvelle sans rien demander, puis se ferme. À appeler pendant un clic : le navigateur bloque les fenêtres ouvertes seules. */
const BIS = 'thanksbob-bis', suites = new Map();
export function prolonger(s) {
  const a = s && acces()[s.id], k = qui + 'google';
  if (config.BUREAU || s?.type !== 'google' || !a?.fin || a.fin > Date.now() + 120000 || a.suite || suites.has(k)) return;
  const p = qui, ids = SERVICES.filter(x => x.type === 'google' && relie(x.id)), etat = 'bis.' + alea(), u = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  for (const [n, v] of Object.entries({ client_id: identifiant('google'), response_type: 'token', scope: [...new Set(ids.flatMap(x => x.scope.split(' ')))].join(' '), prompt: 'none', login_hint: a.mail, state: etat, redirect_uri: retour() })) if (v) u.searchParams.set(n, v);
  if (!window.open(u.href, 'thanksbob-bis', 'popup,width=420,height=480')) return;
  const fait = new Promise((ok, non) => {
    const fin = f => { clearTimeout(tt); window.removeEventListener('storage', vu); localStorage.removeItem(BIS); f(); };
    const vu = e => {
      if (e.key !== BIS || !e.newValue) return;
      const h = new URLSearchParams(e.newValue); if (h.get('state') !== etat) return;
      const t = h.get('access_token'); if (!t) return fin(() => non(new Error('reconnecter')));
      const n = { cle: t, fin: Date.now() + (+h.get('expires_in') || 3600) * 1000 - 60000, mail: a.mail };
      for (const x of ids) if (lireTout()[p]?.[x.id]) ecrire(x.id, n, p);
      fin(() => ok(t));
    }, tt = setTimeout(() => fin(() => non(new Error('reconnecter'))), 15000);
    window.addEventListener('storage', vu);
  });
  suites.set(k, fait); fait.catch(() => {}).finally(() => suites.delete(k));
}
/** L'adresse du compte Google relié, gardée ici : Google sait alors lequel prolonger quand il y en a plusieurs. */
async function adresseGoogle(t, l) {
  const o = { headers: { Authorization: 'Bearer ' + t } }, a = id => l.some(x => x.id === id);
  try { return a('gmail') ? (await json(GM + 'profile', o)).emailAddress : a('gdrive') ? (await json('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)', o)).user.emailAddress : ''; } catch (e) { console.warn(e.message); return ''; }
}
export async function relierCompte(type, encore) {
  const l = SERVICES.filter(x => x.type === type && (!encore || relie(x.id)));
  const ids = l.map(x => x.id), client = identifiant(type), scope = [...new Set(l.flatMap(x => x.scope.split(' ')))].join(' '), mail = l.map(x => acces()[x.id]?.mail).find(Boolean), choix = encore ? { login_hint: mail } : { prompt: 'select_account' };
  // Google n'accepte pas PKCE sans secret pour un site : jeton d'une heure, sans renouvellement.
  if (type === 'google') return partir('https://accounts.google.com/o/oauth2/v2/auth', { client_id: client, response_type: 'token', scope, ...choix }, { ids });
  const base = 'https://login.microsoftonline.com/common/oauth2/v2.0/', verif = alea();
  partir(base + 'authorize', { client_id: client, scope, ...choix, response_type: 'code', code_challenge: await empreinte(verif), code_challenge_method: 'S256' }, { ids, verif, client, jeton: base + 'token', portee: scope });
}

/** Relie un service. Renvoie true si c'est fait ; sinon la page part vers l'écran de connexion du service. */
export async function relier(s, cle) {
  const verif = alea(), defi = { response_type: 'code', code_challenge: await empreinte(verif), code_challenge_method: 'S256' };
  sur(s.url);
  const perso = s.perso ? s : undefined; if (cle) cle = await donner(cle, hotes(s), s.n, true);
  let r = await mcpBrut(s.url, cle, 'initialize', INIT, {});
  // Certains répondent sans compte, mais ferment leurs outils : la connexion se demande alors tout de suite.
  if (r.ok && !cle) { const d = await reponseMcp(r.clone()).catch(() => null), z = await mcpBrut(s.url, '', 'tools/list', {}, { id: r.headers.get('mcp-session-id'), v: d?.result?.protocolVersion }).catch(() => null); if (z?.status === 401) r = z; else z?.body?.cancel(); }
  if (r.ok) { r.body?.cancel(); if (cle) await garder(cle, place(s), s.id); ecrire(s.id, { cle, perso }); sessions.delete(qui + s.id); cache.delete(qui + s.id); return true; }
  if (r.status !== 401 || cle) throw new Error('HTTP ' + r.status);
  const { m, ressource, portee: tout } = await decouvrir(s.url, r.headers.get('www-authenticate')), portee = s.portee || tout;
  if (!m.registration_endpoint) throw new Error('inscription');
  const c = await json(sur(m.registration_endpoint), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_name: 'Working Bob', client_uri: retour(), redirect_uris: [retour()], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' }) });
  partir(m.authorization_endpoint, { client_id: c.client_id, scope: portee, resource: ressource, ...defi }, { id: s.id, perso, verif, client: c.client_id, jeton: sur(m.token_endpoint), ressource, emetteur: m.issuer });
  return false;
}

const range = (g, t) => ({ ...g.sans ? { sans: g.sans } : {}, ...g.conf ? { conf: g.conf } : {}, ...g.regles ? { regles: g.regles } : {}, perso: g.perso, client: g.client, jeton: g.jeton, ressource: g.ressource, portee: g.portee, cle: t.access_token, suite: t.refresh_token || g.suite, fin: t.expires_in ? Date.now() + t.expires_in * 1000 - 60000 : 0 });

/** À l'ouverture : termine une connexion en cours. Renvoie { nom } ou { erreur }, ou null. */
export async function terminer() {
  const p = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.slice(1));
  const o = k => p.get(k) || h.get(k);
  if (!o('state') || !(o('code') || o('access_token') || o('error'))) return null;
  history.replaceState(null, '', config.BUREAU ? location.pathname : retour());
  let g; try { g = JSON.parse(localStorage.getItem(ATTENTE)); } catch {}
  localStorage.removeItem(ATTENTE);
  if (!g || g.etat !== o('state') || Date.now() - g.le > 9e5 || g.emetteur && o('iss') && o('iss') !== g.emetteur) return { erreur: L`Connexion interrompue. Recommencez.` };
  qui = g.profil;
  if (g.pro) try {
    if (!o('code')) throw new Error(o('error'));
    const u = 'https://openrouter.ai/api/v1/auth/keys', corps = { code: o('code'), code_verifier: g.verif, code_challenge_method: 'S256' };
    const r = PONT ? { key: (await pont('coffrejeton', u, corps, { h: [origine(u)], n: 'OpenRouter', json: 1 })).access_token } : await json(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
    if (!r.key) throw new Error('cle');
    return { pro: g.pro, cle: r.key, p: g.profil };
  } catch (e) { console.error(e.message); return { pro: g.pro, erreur: L`La connexion n’a pas abouti. Recommencez.` }; }
  const l = g.ids ? SERVICES.filter(x => g.ids.includes(x.id)) : [g.perso || SERVICES.find(x => x.id === g.id)], s = g.ids ? COMPTES[l[0].type] : l[0];
  if (o('error')) return { erreur: L`${s.n} n’a pas été relié.` };
  try {
    const t = o('access_token') ? { access_token: o('access_token'), expires_in: +o('expires_in'), scope: o('scope') } : await formulaire(g.jeton, { grant_type: 'authorization_code', code: o('code'), redirect_uri: retour(), client_id: g.client, code_verifier: g.verif, ...g.ressource ? { resource: g.ressource } : {} }, l[0]);
    if (!t.access_token) throw new Error('jeton');
    // La personne peut refuser une partie des accès : seules les applications autorisées sont reliées.
    const court = x => x.replace(MS, '').toLowerCase(), recus = t.scope?.split(' ').map(court);
    const ok = g.ids && recus ? l.filter(x => x.scope.split(' ').every(y => y === 'offline_access' || recus.includes(court(y)))) : l;
    if (!ok.length) return { erreur: L`${s.n} n’a donné accès à aucune application.` };
    t.access_token = await garder(await donner(t.access_token, hotes(l[0]), s.n, true), place(l[0]), g.ids ? l[0].type : l[0].id); if (t.refresh_token) await garder(t.refresh_token, place(l[0]) + '/suite');
    const mail = l[0].type === 'google' ? await adresseGoogle(t.access_token, ok) : '';
    for (const x of ok) ecrire(x.id, { ...range(g, t), ...mail ? { mail } : {} });
    return { nom: enumerer(ok.map(x => x.n)), n: ok.length };
  } catch (e) { console.error(e); return { erreur: L`${s.n} n’a pas répondu. Recommencez.` }; }
}

/** Un serveur MCP lancé par une commande, sur cet ordinateur (bureau/machine.js). */
export const poserLocal = (id, n, cmd) => { const s = { id: 'x' + id, n, d: cmd, local: id, perso: 1 }; ecrire(s.id, { perso: s }); return s; };
// Ce qu'on sait des outils de chaque service, pour remarquer un outil nouveau ou changé (confiance.js). Gardé avec son accès : délier l'oublie.
const livre = s => SERVICES.some(x => x.id === s.id), noterConf = (s, conf) => { const a = acces()[s.id]; if (a) ecrire(s.id, { ...a, conf }); };
const connaitre = async (s, l) => { if (acces()[s.id] && !acces()[s.id].conf) noterConf(s, apprendre(null, await Promise.all(l.map(async o => [o, await marqueOutil(o)])))); };
/** La personne a accepté cet outil. `toujours` : il ne se demande plus, tant qu'il ne change pas. */
export const accepterOutil = (s, o, toujours) => { if (o.e) noterConf(s, accepter(acces()[s.id]?.conf, o.name, o.e, toujours)); };
/** Tous les outils d'un serveur, avec ceux que la personne a coupés : [{ name, titre, description, lecture, on }]. */
export async function tousOutils(s) { cache.delete(qui + s.id); const l = []; let c; do { const r = await mcp(s, 'tools/list', c ? { cursor: c } : {}); l.push(...r.tools); c = r.nextCursor; } while (c && l.length < 200); await connaitre(s, l); const sans = acces()[s.id]?.sans || [], su = acces()[s.id]?.conf; return Promise.all(l.map(async o => ({ name: o.name, titre: o.annotations?.title || o.title || o.name.replace(/[_-]+/g, ' '), description: (o.description || '').slice(0, 200), lecture: juger(o, { livre: livre(s), su, e: await marqueOutil(o) }).toujours, on: !sans.includes(o.name) }))); }
/** Ce que Bob peut faire dans cette application, choisi par la personne (regles-apps.js). */
export const reglesDe = id => propres(acces()[id]?.regles);
export function poserRegle(id, k, v) { const a = acces()[id]; if (a) ecrire(id, { ...a, regles: propres({ ...a.regles, [k]: v }) }); }
export function couperOutil(id, nom, on) { const a = acces()[id]; if (!a) return; const s = new Set(a.sans || []); on ? s.delete(nom) : s.add(nom); ecrire(id, { ...a, sans: [...s] }); }
export const delier = id => { sessions.delete(qui + id); cache.delete(qui + id); ecrire(id); };

const renouvellements = {};
async function cle(s, force) {
  if (s.libre) return '';
  const a = acces()[s.id];
  if (!a) throw new Error('reconnecter');
  if (!force && (!a.fin || a.fin > Date.now())) return a.cle;
  if (s.type === 'google' && suites.has(qui + 'google')) return suites.get(qui + 'google');
  if (!a.suite || !a.jeton) throw new Error('reconnecter');
  const p = qui;
  return renouvellements[p + s.id] ||= formulaire(a.jeton, { grant_type: 'refresh_token', refresh_token: a.suite, client_id: a.client, ...a.ressource ? { resource: a.ressource } : {}, ...a.portee ? { scope: a.portee } : {} }, s)
    .then(async t => { await garder(t.access_token, place(s, p), s.id); if (t.refresh_token) await garder(t.refresh_token, place(s, p) + '/suite'); const n = range(a, t); for (const [k, v] of Object.entries(lireTout()[p] || {})) if (k === s.id || v.suite === a.suite) ecrire(k, n, p); return n.cle; }, () => { throw new Error('reconnecter'); })
    .finally(() => delete renouvellements[p + s.id]);
}

// ---------- MCP ----------
const VERSION = '2025-06-18', INIT = { protocolVersion: VERSION, capabilities: {}, clientInfo: { name: 'Working Bob', version: '1.0' } };
const sessions = new Map();
let num = 1;
const mcpBrut = (url, jeton, method, params, ss, signal) => fetch(url, {
  method: 'POST', signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(60000)]) : AbortSignal.timeout(60000), redirect: 'error',
  headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...jeton ? { Authorization: 'Bearer ' + jeton } : {}, ...ss.id ? { 'Mcp-Session-Id': ss.id } : {}, ...ss.v ? { 'MCP-Protocol-Version': ss.v } : {} },
  body: JSON.stringify({ jsonrpc: '2.0', method, ...params ? { params } : {}, ...method.startsWith('notifications/') ? {} : { id: num++ } }),
});
const reponseMcp = async r => {
  if ((r.headers.get('content-type') || '').includes('event-stream')) {
    const l = r.body.pipeThrough(new TextDecoderStream()).getReader();
    let t = '';
    for (;;) {
      const { done, value } = await l.read();
      t += (value || '').replace(/\r/g, '');
      const blocs = t.split('\n\n');
      t = done ? '' : blocs.pop();
      for (const b of blocs) {
        const d = b.split('\n').filter(x => x.startsWith('data:')).map(x => x.slice(5).trim()).join('\n');
        if (!d) continue;
        const m = JSON.parse(d);
        if ('id' in m && ('result' in m || 'error' in m)) { l.cancel(); return m; }
      }
      if (done) throw new Error('reponse');
    }
  }
  return r.json();
};
export async function mcp(s, method, params, signal, essai = 0) {
  if (s.local) return pont('mcpdit', s.local, method, params);
  const k = qui + s.id, jeton = await cle(s, essai === 1);
  let ss = sessions.get(k);
  if (!ss) {
    const r = await mcpBrut(s.url, jeton, 'initialize', INIT, {}, signal);
    if (r.status === 401 && !essai) return mcp(s, method, params, signal, 1);
    if (!r.ok) throw new Error(r.status === 401 ? 'reconnecter' : 'HTTP ' + r.status);
    const d = await reponseMcp(r);
    if (d.error) throw new Error(d.error.message);
    ss = { id: r.headers.get('mcp-session-id'), v: d.result.protocolVersion };
    await mcpBrut(s.url, jeton, 'notifications/initialized', null, ss, signal);
    sessions.set(k, ss);
  }
  const r = await mcpBrut(s.url, jeton, method, params, ss, signal);
  if ((r.status === 401 || r.status === 404) && essai < 2) { sessions.delete(k); return mcp(s, method, params, signal, r.status === 401 ? essai + 1 : 2); }
  if (!r.ok) throw new Error(r.status === 401 ? 'reconnecter' : 'HTTP ' + r.status);
  const d = await reponseMcp(r);
  if (d.error) throw new Error(d.error.message);
  return d.result;
}

// ---------- Outils des mails et agendas ----------
const T = (d, req) => ({ type: 'string', description: d, req });
const outil = (name, titre, description, champs, lecture) => ({ name, titre, description, lecture, schema: { type: 'object', properties: Object.fromEntries(Object.entries(champs).map(([k, { req, ...v }]) => [k, v])), required: Object.keys(champs).filter(k => champs[k].req) } });
const ENVOI = { destinataire: T(L`Adresse mail`, 1), objet: T(L`Objet`, 1), texte: T(L`Texte complet du mail`, 1) };
const RDV = { titre: T(L`Titre`, 1), debut: T(L`Date et heure locales, format 2026-12-31T14:00`, 1), fin: T(L`Fin, même format`), lieu: T(L`Lieu`) };
const NATIFS = {
  mail: [
    outil('chercher_mails', L`Chercher des mails`, L`Liste les mails les plus récents, avec expéditeur, objet, date et début du texte. Sans recherche, donne les derniers reçus.`, { recherche: T(L`Mots ou nom à chercher, facultatif`) }, true),
    outil('lire_mail', L`Lire un mail`, L`Donne le texte complet d’un mail trouvé par chercher_mails.`, { id: T(L`Identifiant du mail`, 1) }, true),
    outil('envoyer_mail', L`Envoyer un mail`, L`Envoie un mail. L’utilisateur le relit et valide avant l’envoi.`, ENVOI),
  ],
  agenda: [
    outil('voir_agenda', L`Voir l’agenda`, L`Liste les rendez-vous entre deux dates.`, { du: T(L`Premier jour, format 2026-12-31`, 1), au: T(L`Dernier jour inclus, même format`, 1) }, true),
    outil('ajouter_rendez_vous', L`Ajouter un rendez-vous`, L`Ajoute un rendez-vous. L’utilisateur valide avant.`, RDV),
  ],
  fichiers: [
    outil('chercher_fichiers', L`Chercher des fichiers`, L`Liste les fichiers les plus récents du Drive. Sans recherche, donne les derniers modifiés.`, { recherche: T(L`Mots du nom ou du contenu, facultatif`) }, true),
    outil('lire_fichier', L`Lire un fichier`, L`Donne le texte d’un fichier trouvé par chercher_fichiers.`, { id: T(L`Identifiant du fichier`, 1) }, true),
  ],
  appareil: [
    outil('envoyer_mail', L`Préparer un mail`, L`Ouvre le mail prêt à envoyer dans l’application de mails.`, ENVOI),
    outil('ajouter_rendez_vous', L`Ajouter un rendez-vous`, L`Crée un rendez-vous à ouvrir dans le calendrier de l’appareil.`, RDV),
  ],
};

const appel = async (s, url, o = {}, signal, essai = 0, brut) => {
  const r = await fetch(url, { ...o, signal, headers: { Authorization: 'Bearer ' + await cle(s, essai === 1), ...o.body ? { 'Content-Type': 'application/json' } : {}, ...o.headers } });
  if (r.status === 401) { if (!essai && acces()[s.id]?.suite) return appel(s, url, o, signal, 1, brut); throw new Error('reconnecter'); }
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return brut ? r.blob() : r.status === 202 || r.status === 204 ? null : r.json();
};
const nuHtml = h => { const d = new DOMParser().parseFromString(h, 'text/html'); d.querySelectorAll('style,script,head').forEach(x => x.remove()); return d.body.textContent.replace(/[ \t\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim(); };
const quand = d => new Date(d).toLocaleString(REGION, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', ...HM() });
const jour = d => new Date(d + 'T12:00').toLocaleDateString(REGION, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const dateOk = t => { const d = new Date(t); if (isNaN(d)) throw new Error(L`Date illisible : ${t}`); return d; };
const finDe = a => a.fin ? dateOk(a.fin) : new Date(+dateOk(a.debut) + 36e5);
const adresse = t => { const m = /[^\s<>,;"']+@[^\s<>,;"']+\.[^\s<>,;"']+/.exec(t || ''); if (!m) throw new Error(L`Adresse mail manquante ou incomplète.`); return m[0]; };
const utf8 = t => { let s = ''; for (const o of new TextEncoder().encode(t)) s += String.fromCharCode(o); return btoa(s); };
const deB64 = t => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
const corps = p => { if (p.mimeType === 'text/plain' && p.body?.data) return deB64(p.body.data); const l = (p.parts || []).map(x => [x.mimeType, corps(x)]).filter(x => x[1]); const c = l.find(x => x[0] === 'text/plain') || l[0]; return c ? c[1] : p.mimeType === 'text/html' && p.body?.data ? nuHtml(deB64(p.body.data)) : ''; };
const GM = 'https://gmail.googleapis.com/gmail/v1/users/me/', GA = 'https://www.googleapis.com/calendar/v3/calendars/primary/events', GD = 'https://www.googleapis.com/drive/v3/files', MG = 'https://graph.microsoft.com/v1.0/me/';

const FAIRE = {
  gmail: {
    async chercher_mails(s, a, sg) {
      const l = (await appel(s, `${GM}messages?maxResults=8&q=${encodeURIComponent(a.recherche || 'in:inbox')}`, {}, sg)).messages || [];
      const d = await Promise.all(l.map(x => appel(s, `${GM}messages/${x.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`, {}, sg)));
      return d.map(m => { const h = n => m.payload.headers.find(x => x.name.toLowerCase() === n)?.value || ''; return `id ${m.id} | ${quand(+m.internalDate)} | ${h('from')} | ${h('subject')} | ${nuHtml(m.snippet)}`; }).join('\n') || L`Aucun mail trouvé.`;
    },
    async lire_mail(s, a, sg) { return corps((await appel(s, `${GM}messages/${encodeURIComponent(a.id)}?format=full`, {}, sg)).payload) || L`Ce mail ne contient pas de texte.`; },
    async envoyer_mail(s, a, sg) {
      const m = `To: ${adresse(a.destinataire)}\r\nSubject: =?UTF-8?B?${utf8(a.objet || '')}?=\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${utf8(a.texte || '').replace(/.{76}/g, '$&\r\n')}`;
      await appel(s, GM + 'messages/send', { method: 'POST', body: JSON.stringify({ raw: utf8(m).replace(/\+/g, '-').replace(/\//g, '_') }) }, sg);
      return L`Mail envoyé.`;
    },
  },
  gagenda: {
    async voir_agenda(s, a, sg) {
      const l = (await appel(s, `${GA}?singleEvents=true&orderBy=startTime&maxResults=40&timeMin=${encodeURIComponent(dateOk(a.du.slice(0, 10) + 'T00:00').toISOString())}&timeMax=${encodeURIComponent(dateOk((a.au || a.du).slice(0, 10) + 'T23:59:59').toISOString())}`, {}, sg)).items;
      return l.map(e => `${e.start.date ? jour(e.start.date) + L`, toute la journée` : quand(e.start.dateTime)} | ${e.summary || L`Sans titre`}${e.location ? ' | ' + e.location : ''}`).join('\n') || L`Aucun rendez-vous.`;
    },
    async ajouter_rendez_vous(s, a, sg) { await appel(s, GA, { method: 'POST', body: JSON.stringify({ summary: a.titre, location: a.lieu, start: { dateTime: dateOk(a.debut).toISOString() }, end: { dateTime: finDe(a).toISOString() } }) }, sg); return L`Rendez-vous ajouté.`; },
  },
  gdrive: {
    async chercher_fichiers(s, a, sg) {
      const t = (a.recherche || '').replace(/[\\']/g, ' ').trim(), q = `trashed = false and mimeType != 'application/vnd.google-apps.folder'${t ? ` and (name contains '${t}' or fullText contains '${t}')` : ''}`;
      const l = (await appel(s, `${GD}?pageSize=10&fields=files(id,name,mimeType,modifiedTime)${t ? '' : '&orderBy=modifiedTime%20desc'}&q=${encodeURIComponent(q)}`, {}, sg)).files;
      return l.map(f => L`id ${f.id} | ${f.name} | modifié le ${quand(f.modifiedTime)}`).join('\n') || L`Aucun fichier trouvé.`;
    },
    async lire_fichier(s, a, sg) {
      const u = GD + '/' + encodeURIComponent(a.id), f = await appel(s, u + '?fields=name,mimeType,size', {}, sg), g = f.mimeType.startsWith('application/vnd.google-apps.');
      if (!g && f.size > 2e7) throw new Error(L`Ce fichier est trop lourd.`);
      const b = await appel(s, g ? `${u}/export?mimeType=${/spreadsheet/.test(f.mimeType) ? 'text/csv' : 'text/plain'}` : u + '?alt=media', {}, sg, 0, true);
      if (g) return await b.text() || L`Ce fichier est vide.`;
      const { lire } = await import('./fichiers.js'), d = await lire(new File([b], f.name, { type: f.mimeType }), 1280, async () => { throw new Error('format'); }).catch(() => null);
      return d?.texte?.trim() || L`Ce format de fichier ne peut pas être lu.`;
    },
  },
  outlook: {
    async chercher_mails(s, a, sg) {
      const q = a.recherche ? `$search=${encodeURIComponent('"' + a.recherche.replace(/["\\]/g, ' ') + '"')}` : '$orderby=receivedDateTime%20desc';
      const l = (await appel(s, `${MG}${a.recherche ? '' : 'mailFolders/inbox/'}messages?$top=8&$select=id,subject,from,receivedDateTime,bodyPreview&${q}`, {}, sg)).value;
      return l.map(m => `id ${m.id} | ${quand(m.receivedDateTime)} | ${m.from?.emailAddress?.name || ''} <${m.from?.emailAddress?.address || ''}> | ${m.subject} | ${m.bodyPreview.slice(0, 160).replace(/\s+/g, ' ')}`).join('\n') || L`Aucun mail trouvé.`;
    },
    async lire_mail(s, a, sg) { const m = await appel(s, `${MG}messages/${encodeURIComponent(a.id)}?$select=body`, {}, sg); return m.body.contentType === 'html' ? nuHtml(m.body.content) : m.body.content; },
    async envoyer_mail(s, a, sg) { await appel(s, MG + 'sendMail', { method: 'POST', body: JSON.stringify({ message: { subject: a.objet, body: { contentType: 'Text', content: a.texte }, toRecipients: [{ emailAddress: { address: adresse(a.destinataire) } }] } }) }, sg); return L`Mail envoyé.`; },
  },
  oagenda: {
    async voir_agenda(s, a, sg) {
      const l = (await appel(s, `${MG}calendarView?$top=40&$orderby=start/dateTime&$select=subject,start,location,isAllDay&startDateTime=${encodeURIComponent(dateOk(a.du.slice(0, 10) + 'T00:00').toISOString())}&endDateTime=${encodeURIComponent(dateOk((a.au || a.du).slice(0, 10) + 'T23:59:59').toISOString())}`, {}, sg)).value;
      return l.map(e => `${e.isAllDay ? jour(e.start.dateTime.slice(0, 10)) + L`, toute la journée` : quand(e.start.dateTime + 'Z')} | ${e.subject || L`Sans titre`}${e.location?.displayName ? ' | ' + e.location.displayName : ''}`).join('\n') || L`Aucun rendez-vous.`;
    },
    async ajouter_rendez_vous(s, a, sg) { const d = x => ({ dateTime: x.toISOString().slice(0, 19), timeZone: 'UTC' }); await appel(s, MG + 'events', { method: 'POST', body: JSON.stringify({ subject: a.titre, location: { displayName: a.lieu || '' }, start: d(dateOk(a.debut)), end: d(finDe(a)) }) }, sg); return L`Rendez-vous ajouté.`; },
  },
  appareil: {
    async envoyer_mail(s, a) { ouvrir(`mailto:${encodeURIComponent(adresse(a.destinataire))}?subject=${encodeURIComponent(a.objet || '')}&body=${encodeURIComponent((a.texte || '').replace(/\r?\n/g, '\r\n'))}`); return L`Le mail est ouvert dans l’application de mails. L’utilisateur doit encore l’envoyer.`; },
    async ajouter_rendez_vous(s, a) {
      const d = x => x.toISOString().replace(/[-:]|\.\d+/g, ''), t = x => String(x).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
      const f = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Working Bob//FR', 'BEGIN:VEVENT', 'UID:' + alea(), 'DTSTAMP:' + d(new Date()), 'DTSTART:' + d(dateOk(a.debut)), 'DTEND:' + d(finDe(a)), 'SUMMARY:' + t(a.titre), ...a.lieu ? ['LOCATION:' + t(a.lieu)] : [], 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
      ouvrir(URL.createObjectURL(new Blob([f], { type: 'text/calendar' })), 'rendez-vous.ics');
      return L`Le fichier du rendez-vous est téléchargé. L’utilisateur doit l’ouvrir pour l’ajouter à son calendrier.`;
    },
  },
};
const ouvrir = (url, nom) => { const a = document.createElement('a'); a.href = url; if (nom) a.download = nom; a.click(); };

// ---------- Pour l'IA ----------
const simplifier = (x, n = 0) => { // schéma raccourci, pour les petits modèles
  if (!x || typeof x !== 'object' || n > 4) return { type: 'string' };
  const r = {};
  for (const k of ['type', 'enum', 'required', 'default']) if (k in x) r[k] = x[k];
  if (x.description) r.description = x.description.slice(0, 140);
  if (x.properties) r.properties = Object.fromEntries(Object.entries(x.properties).slice(0, 12).map(([k, v]) => [k, simplifier(v, n + 1)]));
  if (r.required && r.properties) r.required = r.required.filter(k => k in r.properties);
  if (x.items) r.items = simplifier(x.items, n + 1);
  if (!r.type) r.type = x.properties ? 'object' : 'string';
  return r;
};
const cache = new Map();
/** Outils d'un service, les plus utiles à la demande d'abord. */
export async function outils(s, demande, max, signal) {
  if (s.type) return NATIFS[s.genre || s.type];
  let l = cache.get(qui + s.id);
  if (!l) {
    l = [];
    let curseur;
    do { const r = await mcp(s, 'tools/list', curseur ? { cursor: curseur } : {}, signal); l.push(...r.tools); curseur = r.nextCursor; } while (curseur && l.length < 200);
    cache.set(qui + s.id, l); await connaitre(s, l);
  }
  const sans = acces()[s.id]?.sans; if (sans?.length) l = l.filter(o => !sans.includes(o.name));
  const mots = net(demande).split(/[^a-z0-9]+/).filter(x => x.length > 3);
  const note = o => { const t = net(o.name + ' ' + (o.description || '').slice(0, 400)); return mots.reduce((n, m) => n + (t.includes(m) ? 2 : 0) + (Object.entries(VERBES).some(([f, e]) => m.startsWith(f) && net(o.name).includes(e)) ? 4 : 0), /search|list|fetch|get/.test(o.name) ? 1.5 : 0); };
  const su = acces()[s.id]?.conf; return appliquer(await Promise.all(l.map(o => [note(o), o]).sort((a, b) => b[0] - a[0]).slice(0, max).map(async ([, o]) => { const e = await marqueOutil(o); return { name: o.name, titre: o.annotations?.title || o.title || o.name.replace(/[_-]+/g, ' '), description: (o.description || '').slice(0, 300), ...juger(o, { livre: livre(s), su, e }), e, schema: simplifier(o.inputSchema) }; })), acces()[s.id]?.regles);
}
export async function executer(s, nom, args, signal) {
  if (s.type) return FAIRE[s.id][nom](s, args, signal);
  const r = await mcp(s, 'tools/call', { name: nom, arguments: args }, signal);
  const t = (r.content || []).map(c => c.text || c.resource?.text || (c.type === 'resource_link' ? c.uri : '')).filter(Boolean).join('\n') || JSON.stringify(r.structuredContent || {});
  // Ce qu'un service répond va à une IA : une clé du coffre qui s'y trouverait est cachée.
  const sain = PONT ? await pont('coffrecacher', t) : t;
  if (r.isError) throw new Error(sain.slice(0, 400));
  return sain;
}

/** Les mails arrivés depuis `depuis`, sauf ceux de `vus` : [{ id, le, de, ob }]. Pour le départ d'un flux ; rien n'est marqué comme lu. */
export async function mails(id, depuis, mots = '', vus = [], signal) {
  const s = service(id), m = mots.replace(/["\\]/g, ' ').trim();
  if (id === 'outlook') return (await appel(s, `${MG}mailFolders/inbox/messages?$top=25&$select=id,subject,from,receivedDateTime,bodyPreview&$orderby=receivedDateTime%20desc${depuis ? `&$filter=${encodeURIComponent('receivedDateTime ge ' + new Date(depuis).toISOString())}` : ''}`, {}, signal)).value.filter(x => !vus.includes(x.id) && net(m).split(/\s+/).every(w => net(`${x.subject} ${x.from?.emailAddress?.address} ${x.from?.emailAddress?.name} ${x.bodyPreview}`).includes(w))).map(x => ({ id: x.id, le: Date.parse(x.receivedDateTime), de: `${x.from?.emailAddress?.name || ''} <${x.from?.emailAddress?.address || ''}>`, ob: x.subject || '' }));
  const l = ((await appel(s, `${GM}messages?maxResults=25&q=${encodeURIComponent(`in:inbox -from:me${depuis ? ' after:' + Math.floor(depuis / 1000) : ''} ${m}`.trim())}`, {}, signal)).messages || []).filter(x => !vus.includes(x.id));
  return Promise.all(l.map(async x => { const d = await appel(s, `${GM}messages/${x.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`, {}, signal), h = n => d.payload.headers.find(y => y.name.toLowerCase() === n)?.value || ''; return { id: x.id, le: +d.internalDate, de: h('from'), ob: h('subject') }; }));
}
export const texteMail = (id, m, signal) => FAIRE[id].lire_mail(service(id), { id: m }, signal);

// Choix du service d'après la demande.
/** Renvoie le service à utiliser, ou { manque: 'mail' | 'agenda' } si aucun n'est relié, ou null. */
export function choisir(texte) {
  const t = net(texte), e = evoque(texte), l = relies(), nomme = l.find(s => t.includes(net(s.n)));
  if (nomme) return nomme;
  const g = e.mail ? 'mail' : e.agenda ? 'agenda' : e.fichiers && l.some(x => x.genre === 'fichiers') ? 'fichiers' : '';
  if (!g) return null;
  const s = l.find(x => x.genre === g);
  if (s) return s;
  if (e.ordre) return APPAREIL;
  return e.mes ? { manque: g } : null;
}
