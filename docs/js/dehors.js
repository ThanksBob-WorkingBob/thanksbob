// L'utilisation totale, même hors de Bob (demande du propriétaire) : les limites des abonnements, les journaux de Claude Code et de Codex, les comptes entiers.
// L'ordinateur lit tout cela (bureau/usage.js). Ici : ce qu'on en garde le temps de la page, et comment ces chiffres se mêlent à ceux de Bob sans compter deux fois.
import { L } from './langue.js';
import * as pro from './pro.js';
import { PONT, pont } from './dossier.js';

const FRAIS = 3e5, CLI = ['claude', 'codex'];
export const COMPTES = ['anthropic', 'openai'];
const v = { le: 0, en: false, lims: {}, cli: null, comptes: {}, cles: [], credit: {}, panne: {} };
export const etat = () => v;

const poids = l => l[1] + l[2] + l[3] + l[4];
/** Un relevé d'ailleurs → les lignes du journal de Bob : [échanges, envoyés, relus, mis en cache, reçus, dollars, prix connu, estimé]. */
export const enJournal = (f, j) => Object.fromEntries(Object.entries(j || {}).map(([k, l]) => [k, Object.fromEntries(Object.entries(l).map(([ia, x]) => {
  if (f.startsWith('cli-')) return [f + '~' + ia, [...x, 0, 1, 0]];
  const id = (f === 'anthropic' ? /^claude/ : /^gpt-\d/).test(ia) ? ia : f + '~' + ia, d = pro.cout(ia, { i: x[1], c: x[2], w: x[3], o: x[4] }); return [id, [...x, d || 0, d === null ? 0 : 1, 0]];
}))]));
/** Le journal de Bob et un relevé plus large : pour chaque jour et chaque fournisseur, le plus complet des deux. Le relevé contient déjà ce que Bob a fait. */
export function fondre(bob, f, ailleurs, chezQui) {
  const r = { ...bob };
  for (const [k, l] of Object.entries(ailleurs)) {
    const ici = Object.entries(r[k] || {}), miens = ici.filter(([id]) => chezQui(id) === f), s = m => m.reduce((n, [, x]) => n + poids(x), 0);
    if (s(Object.entries(l)) >= s(miens)) r[k] = { ...Object.fromEntries(ici.filter(([id]) => chezQui(id) !== f)), ...l };
  }
  return r;
}
/** Le journal d'un profil, complété par tout ce qui est connu d'ailleurs. `sauf(f)` : ce que la personne ne veut pas compter. */
export function total(p, chezQui, sauf = () => false) {
  let conso = p.conso || {}, heures = p.heures || {};
  for (const [f, x] of [...CLI.map(k => ['cli-' + k, v.cli?.[k]]), ...COMPTES.map(f => [f, v.comptes[f]])]) if (x && !sauf(f)) { conso = fondre(conso, f, enJournal(f, x.j), chezQui); heures = fondre(heures, f, enJournal(f, x.h), chezQui); }
  return { ...p, conso, heures };
}

/** Relit tout, au plus une fois toutes les cinq minutes. `a` : les réglages de Working Bob ; `cmd(k)` : la commande de chaque outil ; `qui` : le profil. */
export async function lire({ a, cmd, qui, force, demander }, fini) {
  // Un compte relié, retiré ou changé : les chiffres d'avant ne disent plus tout.
  const relies = CLI.filter(k => a['cli' + k]), sig = JSON.stringify([relies.map(k => [k, cmd(k), a['clidir' + k] || '']), qui, ['openrouter', 'deepseek'].filter(f => pro.acces(qui, f))]);
  if (v.en || !force && sig === v.sig && Date.now() - v.le < FRAIS) return; v.en = true; if (sig !== v.sig) v.lims = {}; v.sig = sig;
  const taches = [], garder = (k, p, f) => taches.push(p.then(x => { f(x); delete v.panne[k]; }, e => { console.error(e.message); v.panne[k] = e.dit || true; }));
  if (PONT) {
    for (const k of relies) garder('lim' + k, pont('usagelimites', k, cmd(k), a['clidir' + k] || ''), x => { if (x || !v.lims[k]) v.lims[k] = x; });
    if (relies.length) garder('cli', pont('usagejournaux', Object.fromEntries(relies.map(k => [k, a['clidir' + k] || ''])), !!demander), x => { v.cli = x; });
    garder('cles', pont('usagecomptes').then(async l => { v.cles = l; await Promise.all(l.map(async f => { try { v.comptes[f] = await pont('usagecompte', f); delete v.panne[f]; } catch (e) { v.panne[f] = e.dit || true; } })); for (const f of COMPTES) if (!l.includes(f)) delete v.comptes[f]; }), () => {});
  }
  // OpenRouter et DeepSeek le disent avec la clé ordinaire.
  const demande = async (f, chemin) => { const r = await fetch(pro.PRO[f].url + chemin, { headers: { Authorization: 'Bearer ' + pro.acces(qui, f).cle }, signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
  for (const f of ['openrouter', 'deepseek']) if (!pro.acces(qui, f)) delete v.credit[f];
  if (pro.acces(qui, 'openrouter')) garder('openrouter', demande('openrouter', '/key'), ({ data: d }) => { v.credit.openrouter = { jour: +d.usage_daily || 0, mois: +d.usage_monthly || 0, reste: d.limit_remaining ?? null }; });
  if (pro.acces(qui, 'deepseek')) garder('deepseek', demande('deepseek', '/user/balance'), d => { v.credit.deepseek = { solde: (d.balance_infos || []).map(x => ({ n: +x.total_balance || 0, d: x.currency })) }; });
  await Promise.all(taches); v.le = Date.now(); v.en = false; fini();
}
export const perime = () => { v.le = 0; };
/** Ce que l'outil vient de dire de ses limites, après une réponse : vrai tout de suite, sans rien redemander. Une fenêtre absente de ce message garde son dernier chiffre. */
export function noterLims(k, x) { if (!x?.l?.length) return; const av = v.lims[k]; v.lims[k] = av ? { plan: x.plan || av.plan, l: [...x.l, ...av.l.filter(y => !x.l.some(z => z.k === y.k && z.n === y.n))] } : x; }

// ---------- La part d'une discussion ----------
/** Le nom d'une limite : « 5 heures », « Semaine »… */
export const duree = k => { const n = parseInt(k); return !k ? L`Limite` : k.endsWith('j') ? n === 7 ? L`Semaine` : n >= 28 && n <= 31 ? L`Mois` : L`${n} jours` : L`${n} heures`; };
const DUREE = k => { const m = /^(\d+)([hj])$/.exec(k || ''); return m ? +m[1] * (m[2] === 'h' ? 36e5 : 864e5) : 0; };
/** Ce que pèse un échange dans une limite : les tokens relus comptent peu, ceux de la réponse beaucoup, comme dans les prix des éditeurs. */
const pese = (i, c, w, o) => i + c * .1 + w * 1.25 + o * 5;
/** La part estimée d'une discussion dans une limite : ses réponses rapportées à tout ce qui est connu de la même période (Bob, et les journaux de l'outil quand ils sont lus). `l` : une limite { k, pc, fin }. null si rien n'est sûr. */
export function part(c, chats, k, l, maintenant = Date.now()) {
  const d = DUREE(l.k); if (!d || !l.fin || l.fin < maintenant) return null; const de = l.fin - d;
  const som = x => (x.ms || []).reduce((n, g) => n + (!g.me && g.u && String(g.u.id || '').startsWith('cli-' + k) && g.ts >= de ? pese(g.u.i, g.u.c, g.u.w, g.u.o) : 0), 0), moi = som(c); if (!moi) return null;
  const bob = chats.reduce((n, x) => n + som(x), 0), j = v.cli?.[k], pad = t => new Date(t).toLocaleDateString('sv'), h = d <= 864e5, carte = h ? j?.h : j?.j, min = h ? pad(de) + ' ' + String(new Date(de).getHours()).padStart(2, '0') : pad(de);
  const dehorsL = Object.entries(carte || {}).filter(([x]) => x >= min).reduce((n, [, y]) => n + Object.values(y).reduce((m, z) => m + pese(z[1], z[2], z[3], z[4]), 0), 0);
  return l.pc * moi / Math.max(bob, dehorsL, moi);
}
/** Ses parts à montrer : [nom de la limite, pourcentage estimé]. Une limite réservée à un modèle n'est pas comptée : on ne sait pas lequel elle vise. */
export const parts = (c, chats, k) => (v.lims[k]?.l || []).filter(l => !l.n).map(l => [duree(l.k), part(c, chats, k, l)]).filter(x => x[1] !== null);
