// Un dossier de l'ordinateur, vu comme un projet : mêmes fonctions que github.js. L'application de bureau fait le travail (bureau/atelier.js).
import { L } from './langue.js';
import { classer, lisibles, reunir } from './depot.js';

export const PONT = !!globalThis.thanksbobBureau?.atelier;
const DIRE = () => ({
  absent: L`Ce dossier n’est pas sur cet ordinateur, ou il a été déplacé.`, large: L`Choisissez le dossier d’un dépôt, pas tout le disque ni tout votre dossier personnel.`, chemin: L`Ce nom de fichier n’est pas possible.`,
  mcp: L`Ce serveur MCP n’a pas répondu.`, tunnel: L`Le partage n’a pas pu s’ouvrir.`, machine: L`L’appareil n’a pas répondu.`, reseau: L`Pas de réponse. Vérifiez votre connexion.`, commande: L`Cette commande n’est pas possible.`,
  existe: L`Un fichier porte déjà ce nom.`, git: L`Git n’a pas pu le faire.`, nom: L`Ce nom n’est pas possible.`, adresse: L`Cette adresse de serveur n’est pas possible. Écrivez-la comme ceci : bob@203.0.113.10`, sansssh: L`Le programme SSH n’est pas installé sur cet ordinateur.`,
  cle: L`Le serveur refuse votre clé SSH. Ajoutez la clé de cet ordinateur chez votre hébergeur, puis réessayez.`, empreinte: L`Ce serveur n’est plus le même que la dernière fois. Vérifiez auprès de votre hébergeur avant de continuer.`,
  injoignable: L`Le serveur ne répond pas. Vérifiez son adresse, son port, et qu’il est allumé.`, serveur: L`Le serveur n’a pas pu le faire.`, gros: L`Ce dépôt est trop lourd pour être envoyé.`,
  hebforme: L`La clé d’accès commence par SCW, et la clé secrète est une suite de lettres et de chiffres avec des tirets. Copiez les deux depuis Scaleway.`, hebcle: L`Scaleway refuse cette clé. Vérifiez-la, ou créez-en une autre.`,
  hebdroit: L`Cette clé n’a pas le droit de le faire, ou votre compte Scaleway n’est pas encore validé.`, hebreseau: L`Scaleway ne répond pas. Vérifiez votre connexion et réessayez.`, hebquota: L`Votre compte Scaleway ne permet pas ce serveur pour l’instant. Un compte tout neuf doit d’abord être validé chez eux.`,
  hebstock: L`Ce serveur n’est plus disponible. Choisissez-en un autre.`, hebabsent: L`Ce serveur n’existe plus chez Scaleway.`, hebdeja: L`Vous louez déjà un serveur depuis cet ordinateur.`, heboccupe: L`Un instant : Scaleway termine la demande d’avant.`, hebattend: L`Le serveur change d’état. Réessayez dans une minute.`,
  hebreste: L`Le serveur est supprimé, mais un disque ou une adresse reste chez Scaleway et peut être facturé. Réessayez, ou supprimez-le depuis leur site.`, heberreur: L`Scaleway n’a pas pu le faire.`,
  compteforme: L`Ce n’est pas une clé d’administration. Chez Anthropic, elle commence par sk-ant-admin ; chez OpenAI, par sk-admin.`, comptecle: L`Le fournisseur refuse cette clé d’administration.`, comptepanne: L`Le fournisseur ne donne pas ces chiffres pour l’instant.`,
  coffre: L`La clé n’a pas pu être gardée. Réessayez.`, coffreforme: L`Cette clé n’a pas la bonne forme.`, coffreplace: L`Ce nom n’est pas possible.`, coffreabsente: L`Cette clé n’existe plus. Donnez-la à nouveau.`, coffreadresse: L`L’adresse doit commencer par https://.`, coffrejeton: L`Le service n’a pas répondu. Recommencez.`, clenom: L`Écrivez le nom avec des lettres, des chiffres et des _, sans commencer par un chiffre.`, cleabsente: L`Cette clé n’existe plus. Donnez-la à nouveau.`, cleeteinte: L`Les clés de ce dépôt sont éteintes sur cet ordinateur.`,
  sousdossier: L`Ouvrez le dossier principal, celui qui contient tout le dépôt Git.`, trop: L`Trop de commandes tournent déjà. Arrêtez-en une.`, ecriture: L`L’ordinateur refuse d’écrire dans ce dossier. Rien n’a changé.`,
});
/** Demande quelque chose à l'application. Une erreur porte `dit`, une phrase à montrer. */
export async function pont(f, ...a) {
  const r = PONT ? await thanksbobBureau.atelier(f, ...a) : { e: 'absent' };
  if (r.e) throw Object.assign(new Error(r.e), { dit: (DIRE()[r.e] || (/^[\w.-]{1,40}$/.test(r.e) ? L`L’ordinateur n’a pas pu le faire (${r.e}). Réessayez ; le journal en dit plus dans Paramètres, Diagnostics.` : L`L’ordinateur n’a pas pu le faire. Réessayez ; le journal en dit plus dans Paramètres, Diagnostics.`)) + (r.dit ? '\n' + r.dit : '') });   // sans phrase prévue, le code de l'erreur sert de cause
  return r.r;
}
// Clés et mots de passe : jamais montrés à une IA, même demandés.
export const secret = p => /(^|\/)(\.env(\.(?!example|sample)[^/]*)?|[^/]*\.(pem|key|p12|pfx|keystore|jks)|id_(rsa|dsa|ecdsa|ed25519)[^/]*|\.(npmrc|netrc|pypirc|git-credentials)|credentials(\.json)?|secrets?\.(json|ya?ml|toml))$/i.test(p);

export async function etat(gh) {
  const { l } = await pont('liste', gh.local), f = l.map(x => ({ path: x.p, type: 'blob', size: x.t, sha: '', le: x.m }));
  return { tete: 'local', base: '', fichiers: lisibles(f).filter(x => !secret(x.p)), tous: new Map(f.map(x => [x.path, x])) };
}
export async function lire(gh, e, demande, deja) {
  const ch = gh.ch || {}, l = [], textes = {}; let poids = 0;
  for (const f of classer(e.fichiers, demande, deja)) { if (l.length >= 400 || (poids += f.t) > 4e6) break; l.push(f); }
  for (const x of await pont('lire', gh.local, l.map(f => f.p))) if (x.h !== undefined) textes[x.p] = x.h;
  for (const [p, x] of Object.entries(ch)) { const i = l.findIndex(f => f.p === p); if (x.h === null) { delete textes[p]; if (i >= 0) l.splice(i, 1); continue; } textes[p] = x.h; if (i < 0) l.push({ p, t: x.h.length }); }
  return { l: classer(l, demande, deja, textes), textes };
}
/** Texte d'un fichier, ou undefined s'il n'existe pas. Son empreinte est notée pour ne rien écraser plus tard. */
export async function contenu(gh, e, p) {
  if (gh.ch?.[p]) return gh.ch[p].h ?? undefined;
  const [x] = await pont('lire', gh.local, [p]);
  if (x.e === 'absent') return undefined;
  if (x.e) throw new Error(x.e);
  e.tous.set(p, { ...e.tous.get(p), path: p, sha: x.s });
  return x.h;
}
/** Écrit des modifications dans le dossier : { p: { h, s } }. `gh.av` garde de quoi revenir en arrière. */
export async function ecrire(gh, ch, suite) {
  const l = Object.entries(ch).map(([p, x]) => ({ p, h: x.h, s: x.s || '' })); let r = await pont('ecrire', gh.local, l);
  // Un fichier a changé depuis la proposition (`b` : le texte d'où elle est partie) : si les passages ne se touchent pas, les deux se réunissent. Sinon rien n'est écrit.
  if (r.change) { const lus = await pont('lire', gh.local, r.change); if (lus.every(x => { const c = ch[x.p], m = typeof c?.h === 'string' && typeof c.b === 'string' && typeof x.h === 'string' ? reunir(c.b, x.h, c.h) : null; if (m !== null) Object.assign(l.find(y => y.p === x.p), { h: m, s: x.s }); return m !== null; })) r = await pont('ecrire', gh.local, l); }
  if (r.change) throw Object.assign(new Error('change'), { dit: L`${r.change.join(', ')} a changé entre-temps. Annulez, puis redemandez la modification.` });
  const av = suite && gh.av || {};
  for (const x of r.avant) { av[x.p] = { h: x.p in av ? av[x.p].h : x.h, s: x.s }; deBob.set(gh.local + '\n' + x.p, x.s); }
  gh.av = av;
}
/** Ce que Bob vient d'écrire dans chaque fichier : l'éditeur dit qui a changé un fichier pendant la frappe. */
const deBob = new Map();
export const parBob = (id, p, s) => !!s && deBob.get(id + '\n' + p) === s;
export async function revenir(gh) { const av = gh.av; await ecrire(gh, av); gh.av = null; }
