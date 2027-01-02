// IA branchées avec la clé de la personne : Claude, GPT, et celles qui parlent comme GPT (`url`) : Gemini, Mistral, Grok, DeepSeek, Groq, OpenRouter.
// La clé reste sur cet appareil : ni dans la synchronisation, ni dans une sauvegarde. Elle ne part que chez son fournisseur.
import { HM, L, REGION } from './langue.js';
import { ranger } from './rangement.js';
import { lacher, origine, poserApres } from './coffre.js';
import { reparerCles } from './reparer.js';
import { evenement } from './flux.js';
import { voit, vueDite } from './photo.js';

export const PRO = {
  anthropic: { n: 'Anthropic', f: 'Claude', cles: 'https://platform.claude.com/settings/keys', facture: 'https://platform.claude.com/usage', forme: /^sk-ant-[\w-]{20,}$/ },
  openai: { n: 'OpenAI', f: 'GPT', cles: 'https://platform.openai.com/api-keys', facture: 'https://platform.openai.com/usage', forme: /^sk-(?!ant-|or-)[\w-]{20,}$/ },
  google: { n: 'Google', f: 'Gemini', cles: 'https://aistudio.google.com/apikey', facture: 'https://aistudio.google.com/usage', forme: /^[\w.-]{30,}$/, url: 'https://generativelanguage.googleapis.com/v1beta/openai' },
  mistral: { n: 'Mistral', f: 'Mistral', cles: 'https://console.mistral.ai/api-keys', facture: 'https://admin.mistral.ai', forme: /^(?!sk-|gsk_|xai-)[\w-]{20,}$/, url: 'https://api.mistral.ai/v1' },
  xai: { n: 'xAI', f: 'Grok', cles: 'https://console.x.ai', facture: 'https://console.x.ai', forme: /^xai-[\w-]{20,}$/, url: 'https://api.x.ai/v1' },
  deepseek: { n: 'DeepSeek', f: 'DeepSeek', cles: 'https://platform.deepseek.com/api_keys', facture: 'https://platform.deepseek.com/usage', forme: /^sk-(?!ant-|or-|proj-)[\w-]{20,}$/, url: 'https://api.deepseek.com' },
  groq: { n: 'Groq', f: 'Groq', cles: 'https://console.groq.com/keys', facture: 'https://console.groq.com', forme: /^gsk_\w{20,}$/, url: 'https://api.groq.com/openai/v1' },
  openrouter: { n: 'OpenRouter', f: 'OpenRouter', cles: 'https://openrouter.ai/keys', facture: 'https://openrouter.ai/activity', forme: /^sk-or-[\w-]{20,}$/, url: 'https://openrouter.ai/api/v1' },
};
// Dollars pour un million de tokens : [envoyés, relus en mémoire cache, mis en cache, reçus]. Relevé chez les fournisseurs le 28 décembre 2026.
// Une IA de ces autres fournisseurs s'appelle « fournisseur~nom ». DeepSeek : prix des heures pleines. Gemini Flash : prix du 1er janvier 2027. Mistral et Groq : prix non relevés, donc dits inconnus.
export const RELEVE = '2026-12-28';
const PRIX = {
  'claude-fable-5-2': [8, .2, 10, 40], 'claude-fable-5-1': [10, .25, 12.5, 50], 'claude-fable-5': [10, 1, 12.5, 50],
  'claude-opus-5-6': [4, .2, 5, 20], 'claude-opus-5-5': [4, .2, 5, 20], 'claude-opus-5': [5, .5, 6.25, 25], 'claude-opus-4-8': [5, .5, 6.25, 25], 'claude-opus-4-7': [5, .5, 6.25, 25], 'claude-opus-4-6': [5, .5, 6.25, 25],
  'claude-sonnet-5-6': [2, .1, 2.5, 10], 'claude-sonnet-5-5': [2, .1, 2.5, 10], 'claude-sonnet-5': [2, .2, 2.5, 10], 'claude-sonnet-4-6': [3, .3, 3.75, 15],
  'claude-haiku-5-5': [.1, .01, .125, .5], 'claude-haiku-4-5': [1, .1, 1.25, 5],
  'gpt-6.3-astra': [8, .4, 10, 40], 'gpt-6.2-astra': [8, .4, 10, 40], 'gpt-6-astra': [10, 1, 12.5, 50], 'gpt-6.2-sol': [2, .1, 2.5, 10], 'gpt-6.1-sol': [2, .1, 2.5, 10], 'gpt-6-sol': [2, .2, 2.5, 10],
  'gpt-6.1-terra': [1, .05, 1.25, 5], 'gpt-6-luna': [.1, .01, .125, .5], 'gpt-5.6-sol': [5, .5, 6.25, 30], 'gpt-5.6-terra': [2, .2, 2.5, 12], 'gpt-5.6-luna': [.2, .02, .25, 1.2], 'gpt-5.5': [5, .5, 5, 30], 'gpt-5.4': [2.5, .25, 2.5, 15], 'gpt-5.4-mini': [.75, .075, .75, 4.5],
  'google~gemini-4-carbon': [4, .2, 4, 20], 'google~gemini-4-neon': [3, .15, 3, 15], 'google~gemini-4-hydrogen': [1.5, .075, 1.5, 7.5], 'google~gemini-helium': [1.5, .075, 1.5, 7.5], 'google~gemini-3.8-flash': [1.5, .15, 1.5, 7.5], 'google~gemini-3.6-flash': [1.5, .15, 1.5, 7.5], 'google~gemini-3.5-flash-lite': [.3, .03, .3, 2.5], 'google~gemini-3.1-flash-lite': [.25, .025, .25, 1.5],
  'xai~grok-4.7': [2, .5, 2, 6], 'deepseek~deepseek-flash': [.3, .006, .3, 1.2], 'deepseek~deepseek-v4-flash': [.3, .006, .3, 1.2], 'deepseek~deepseek-v4-pro': [1.32, .044, 1.32, 3.96],
};
const sansDate = id => id.replace(/-20\d{6}$|-20\d\d-\d\d-\d\d$/, '');
const DITS = new Map();   // prix donnés par OpenRouter avec sa liste
export const prix = id => PRIX[sansDate(id || '')] || DITS.get(id);
/** Coût estimé en dollars, ou null si le prix n'est pas connu. u : { i: envoyés hors cache, c: relus, w: mis en cache, o: reçus }. */
export function cout(id, u) {
  if (u.d >= 0) return u.d;   // OpenRouter dit ce que la réponse a coûté
  const p = prix(id); if (!p) return null;
  const long = u.i + u.c + u.w, [e, s] = /^gpt/.test(id) && !/mini/.test(id) && long > 272000 ? [2, 1.5] : /haiku-5-5/.test(id) && long > 100000 ? [5, 5] : [1, 1];
  return ((u.i * p[0] + u.c * p[1] + u.w * p[2]) * e + u.o * p[3] * s) / 1e6;
}

// Sur l'ordinateur, `cle` est un numéro : la clé est au coffre (coffre.js).
const COFFRE = 'thanksbob-cles';
const ecrire = t => { const av = localStorage.getItem(COFFRE), ap = JSON.stringify(t); if (ranger(COFFRE, ap)) lacher(av, ap); };
export const oublier = qui => { const t = lireCles(); delete t[qui]; ecrire(t); };
export const toutOublier = () => { const av = localStorage.getItem(COFFRE); localStorage.removeItem(COFFRE); lacher(av); };
const lireCles = () => { try { return reparerCles(JSON.parse(localStorage.getItem(COFFRE))); } catch { return {}; } };
export const acces = (qui, f) => lireCles()[qui]?.[f];
export function poser(qui, f, v) { const t = lireCles(); t[qui] ||= {}; if (v) t[qui][f] = v; else delete t[qui][f]; ecrire(t); }
/** La seule adresse où part la clé d'un fournisseur, pour ses IA comme pour ses voix. */
export const hote = f => ({ anthropic: 'https://api.anthropic.com', openai: 'https://api.openai.com', elevenlabs: 'https://api.elevenlabs.io' })[f] || origine(PRO[f]?.url);
const place = (qui, f) => `ia/${qui}/${f}`, nom = f => PRO[f]?.n || (f === 'elevenlabs' ? 'ElevenLabs' : f);
/** Essaie une clé (`essai` en reçoit le numéro et lève une erreur si elle ne va pas), la met au coffre, puis note ce que rend `faire`. */
export async function relier(qui, f, cle, essai, faire) { const [r, x] = await poserApres(cle, [hote(f)], nom(f), place(qui, f), essai, { i: f }); poser(qui, f, faire(r, x)); return x; }
/** Les clés gardées ici, pour leur déménagement (coffre.js, `ouvrir`). */
export const aDemenager = () => Object.entries(lireCles()).flatMap(([q, l]) => Object.entries(l).filter(([, a]) => a?.cle).map(([f, a]) => ({ v: a.cle, h: [hote(f)], n: nom(f), i: f, place: place(q, f), mettre: r => poser(q, f, r ? { ...acces(q, f), cle: r } : null) })));
/** Les IA branchées par ce profil, prêtes à être choisies. */
/** À qui est cette clé, d'après sa forme. Une clé n'est jamais essayée chez un autre fournisseur que le sien. */
export const deviner = c => /^sk-ant-[\w-]{20,}$/.test(c) ? 'anthropic' : /^sk-or-[\w-]{20,}$/.test(c) ? 'openrouter' : /^gsk_\w{20,}$/.test(c) ? 'groq' : /^xai-[\w-]{20,}$/.test(c) ? 'xai' : /^(AIza|AQ\.)[\w.-]{30,}$/.test(c) ? 'google'
  : /^sk-[0-9a-f]{32}$/.test(c) ? 'deepseek' : /^sk-[\w-]{20,}$/.test(c) ? 'openai' : /^(github_pat_|gh[a-z]_)\w{20,}$/.test(c) ? 'github' : /^[A-Za-z0-9]{32}$/.test(c) ? 'mistral' : '';
export const modeles = qui => Object.keys(PRO).flatMap(f => { const a = acces(qui, f); return a ? a.l.map(m => (m.p && DITS.set(m.id, m.p), { id: 'p-' + encodeURIComponent(m.id), api: m.id, n: m.n, e: PRO[f].n, t: L`Avec votre clé`, vue: m.v === undefined ? voit(m.id) : !!m.v, chez: PRO[f].n, pro: f, qui, fenetre: m.c, mien: 1, serveur: { url: '', cle: '' } })) : []; });

let sdk = null;
/** Une longue limite se dit tout de suite. Sinon, l'outil de Claude attend en silence jusqu'à sa fin, parfois des heures. */
const sansAttente = async (u, o) => { const r = await fetch(u, o); if (r.status !== 429 || !(+r.headers.get('retry-after') > 60)) return r; const h = new Headers(r.headers); h.set('x-should-retry', 'false'); return new Response(r.body, { status: 429, statusText: r.statusText, headers: h }); };
const claude = async cle => { sdk ||= import('../atelier/claude.js'); const { Anthropic } = await sdk.catch(e => { sdk = null; throw e; }); return new Anthropic({ apiKey: cle, dangerouslyAllowBrowser: true, maxRetries: 2, fetch: sansAttente }); };
const openai = async (cle, chemin, o = {}, base = 'https://api.openai.com/v1') => {
  const r = await fetch(base + chemin, { ...o, headers: { Authorization: 'Bearer ' + cle, ...o.body ? { 'Content-Type': 'application/json' } : {} } });
  if (r.ok) return r;
  const j = await r.json().catch(() => null), m = [j].flat()[0]; throw Object.assign(new Error(m?.error?.message || (typeof m?.error === 'string' ? m.error : typeof m?.message === 'string' ? m.message : '') || 'HTTP ' + r.status), { status: r.status, code: m?.error?.code, headers: r.headers });
};

/** Vérifie une clé et rend les IA qu'elle ouvre, la plus récente d'abord. */
export async function verifier(f, cle) {
  let l = [];
  if (f === 'anthropic') { for await (const m of (await claude(cle)).models.list({ limit: 100 })) l.push({ id: m.id, n: m.display_name || m.id, c: m.max_input_tokens || 200000 }); l = l.filter(m => /^claude-/.test(m.id)); }
  else if (PRO[f].url) l = await listeAutre(f, cle);
  else {
    l = (await (await openai(cle, '/models', { signal: AbortSignal.timeout(20000) })).json()).data.filter(m => PRIX[m.id]).sort((a, b) => Object.keys(PRIX).indexOf(a.id) - Object.keys(PRIX).indexOf(b.id))
      .map(m => ({ id: m.id, n: m.id.replace(/^gpt-([\d.]+)-?(.*)$/, (_, v, s) => `GPT-${v}${s ? ' ' + s[0].toUpperCase() + s.slice(1) : ''}`), c: /^gpt-6/.test(m.id) ? 1050000 : 272000 }));
  }
  return l.slice(0, f === 'openrouter' ? 400 : 24);
}
const beau = id => id.split('/').at(-1).split('-').map(x => /^(gpt|oss|glm|\d+b)$/i.test(x) ? x.toUpperCase() : x[0].toUpperCase() + x.slice(1)).join(' ').replace(/Deepseek/, 'DeepSeek').replace(/GPT OSS/, 'GPT-OSS');
/** `v` : cette IA voit les images, quand la liste de son fournisseur le dit. Sinon, son nom le dit (photo.js, `voit`). */
const oeil = m => { const v = vueDite(m); return v === undefined ? {} : { v }; };
const version = id => parseFloat(/\d+(\.\d+)?/.exec(id)?.[0] || 0);
/** Les IA des autres fournisseurs, sans celles qui ne discutent pas (images, voix, tri). */
async function listeAutre(f, cle) {
  const signal = AbortSignal.timeout(20000), nom = id => f + '~' + id, pasLa = /embed|image|banana|tts|audio|live|voice|voxtral|whisper|orpheus|guard|moderation|ocr|robotics|computer|video|transcri|translate/i;
  if (f === 'google') {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000', { signal, headers: { 'x-goog-api-key': cle } }), j = await r.json().catch(() => null);
    // Google répond 400 à une clé fausse.
    if (!r.ok) throw Object.assign(new Error(j?.error?.message || 'HTTP ' + r.status), { status: /api key/i.test(j?.error?.message) ? 401 : r.status });
    return (j.models || []).map(m => ({ ...m, id: m.name.replace('models/', '') })).filter(m => /^gemini-/.test(m.id) && !pasLa.test(m.id) && !/-latest$|-\d{3}$|customtools/.test(m.id) && m.supportedGenerationMethods?.includes('generateContent'))
      .map(m => ({ id: nom(m.id), n: m.displayName || beau(m.id), c: m.inputTokenLimit || 200000 })).sort((a, b) => !!PRIX[b.id] - !!PRIX[a.id] || version(b.id) - version(a.id));
  }
  let l = (await (await openai(cle, f === 'openrouter' ? '/models/user' : '/models', { signal }, PRO[f].url)).json()).data || [];
  if (f === 'openrouter') return l.filter(m => m.supported_parameters?.includes('tools') && !/:batch$/.test(m.id) && !pasLa.test(m.id)).map(m => {
    const p = m.pricing || {}, x = [p.prompt, p.input_cache_read || p.prompt, p.input_cache_write || p.prompt, p.completion].map(v => +(v * 1e6).toFixed(6));
    return { id: nom(m.id), n: (m.name || m.id).replace(/^[^:]+: /, ''), c: m.context_length || 128000, ...oeil(m), ...x.every(v => v >= 0) ? { p: x } : {} };
  });
  if (f === 'mistral') {   // la même IA porte plusieurs noms : on garde le plus stable
    const g = new Map(); for (const m of l) if (m.capabilities?.completion_chat && m.capabilities.function_calling) { const k = [m.id, ...m.aliases || []].sort().join(), o = g.get(k), v = x => (/-latest$/.test(x.id) ? 0 : 100) + x.id.length; if (!o || v(m) < v(o)) g.set(k, m); }
    l = [...g.values()].sort((a, b) => /^mistral-5/.test(b.id) - /^mistral-5/.test(a.id) || /-latest$/.test(b.id) - /-latest$/.test(a.id));
  }
  if (f === 'xai') l.sort((a, b) => version(b.id) - version(a.id));
  return l.filter(m => !pasLa.test(m.id) && m.active !== false).map(m => ({ id: nom(m.id), n: beau(m.id.replace(/-latest$/, '')), c: m.max_context_length || m.context_window || m.context_length || 128000, ...oeil(m) }));
}
export const conseillee = l => l.find(m => m.id === 'claude-opus-5-6') || l.find(m => /^gpt-[\d.]+-sol$|^google~gemini-4-hydrogen$|^mistral~mistral-5-flash$/.test(m.id)) || l[0];

/** Ce qui n'a pas marché, dit simplement. Le message du fournisseur est montré quand il explique quelque chose. */
export function panne(e, f) {
  const n = PRO[f].n, m = String(e?.error?.error?.message || e?.message || '');
  if (e.message === 'refus') return L`${n} a refusé de répondre à cette demande.`;
  if (e.message === 'coupe') return L`La réponse était trop longue : elle s’est arrêtée avant la fin. Demandez un changement plus petit.`;
  if (e.message === 'budget') return L`Votre limite de dépense est atteinte. Changez-la dans Paramètres, Utilisation.`;
  if (e.status === 401) return L`${n} a refusé votre clé. Reliez-la à nouveau.`;
  if (e.status === 402 || /credit balance|insufficient_quota|exceeded your current quota/i.test(m + e.code)) return L`Votre compte ${n} n’a plus de crédit. Ajoutez-en sur son site.`;
  if (e.fin) return L`Votre limite chez ${n} se termine ${new Date(e.fin).toLocaleString(REGION, { weekday: 'long', ...HM() })}.`;
  if (e.status === 429) return L`${n} reçoit trop de demandes de votre compte. Attendez une minute.`;
  // « overloaded » peut arriver au milieu d'une réponse, sans numéro d'erreur : ce n'est pas la connexion.
  if (e.status >= 500 || !e.status && /overload|server_error|unavailable/i.test(m + e.code + (e.error?.error?.type || e.error?.type || ''))) return L`${n} est surchargé. Réessayez dans un instant.`;
  if (e.coupee) return L`La réponse de ${n} s’est interrompue avant la fin.`;
  if (e.status) return L`${n} a refusé la demande : ${m.replace(/^\d+ /, '').slice(0, 300)}`;
  return L`${n} ne répond pas. Vérifiez votre connexion.`;
}

/** Taille d'un envoi, en signes, pour estimer ses tokens : une image compte pour environ 1 600 tokens, pas pour la longueur de son code. */
const pese = fil => { let n = 0; const t = JSON.stringify(fil, (k, v) => typeof v === 'string' && v.length > 2000 && (k === 'data' || v.startsWith('data:')) ? (n += 5600, '') : v); return t.length + n; };
const b64 = async b => { const o = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < o.length; i += 32768) s += String.fromCharCode(...o.subarray(i, i + 32768)); return btoa(s); };
const EFFORT = /claude-(fable|mythos)-5|claude-opus-(5|4-[678])|claude-sonnet-(5|4-6)|claude-haiku-5/, SECOURS = /claude-fable-5-[12]|claude-opus-5|claude-sonnet-5-[56]/, NOUVELLES = /claude-fable-5|claude-opus-5-[56]|claude-sonnet-5-[56]/;
const compte = u => ({ i: u?.input_tokens || 0, c: u?.cache_read_input_tokens || 0, w: u?.cache_creation_input_tokens || 0, o: u?.output_tokens || 0 });
const valide = (o, a) => a && typeof a === 'object' && (o.schema?.required || []).every(k => a[k] !== undefined && (o.schema.properties?.[k]?.type !== 'string' || typeof a[k] === 'string'));

/** Niveaux de réflexion qu'une IA accepte, et celui choisi par la personne. */
export const efforts = api => /^gpt-/.test(api) ? ['low', 'medium', 'high', 'xhigh', ...api.startsWith('gpt-6.3-astra') ? ['max'] : []] : !EFFORT.test(api) ? [] : /-4-6/.test(api) ? ['low', 'medium', 'high', 'max'] : ['low', 'medium', 'high', 'xhigh', 'max'];
/** Avec un abonnement, l'outil a déjà son réglage : rien n'est choisi tant que la personne ne choisit pas. */
export const effort = (p, x) => { const c = p.eff?.[cleEffort(x)]; return x && effortsDe(x).includes(c) ? c : x?.cli ? '' : 'medium'; };
export const cleEffort = x => x?.cli ? x.id : x?.api;
/** Les niveaux d'une IA, reliée par une clé ou par un abonnement. */
export const effortsDe = x => x?.pro ? efforts(x.api) : x?.cli ? x.eff || efforts(x.mo || (x.cli === 'claude' ? 'claude-opus-5-6' : 'gpt-6.2-sol')) : [];
/** Ultracode : Claude Code partage le travail entre plusieurs Claude. Les petits Claude ne savent pas le faire. */
export const ultra = x => x?.cli === 'claude' && !/haiku/.test(x.mo || '');

// Les IA de chaque abonnement. Codex donne sa vraie liste (bureau/cli.js, modelesCodex) ; sans elle, celles qu'on connaît.
const LISTES = 'thanksbob-cli-ia'; let vues = null;
const lues = () => { if (!vues) try { vues = JSON.parse(localStorage.getItem(LISTES)); if (!vues || typeof vues !== 'object') vues = {}; for (const k of Object.keys(vues)) if (!Array.isArray(vues[k]) || !vues[k].every(m => m && typeof m.id === 'string' && typeof m.n === 'string')) delete vues[k]; } catch { vues = {}; } return vues; };
export function retenirCli(k, l) { if (Array.isArray(l) && l.length) { lues()[k] = l; ranger(LISTES, JSON.stringify(vues)); } }
const connus = {}, nomModele = id => id.startsWith('gpt') ? id.replace(/^gpt-([\d.]+)-?/, 'GPT-$1 ').replace(/ \w/, x => x.toUpperCase()).trim() : beau(id).replace(/(\d) (?=\d)/, '$1.');
/** Le nom d'une IA d'abonnement, d'après ce que l'outil a dit : « claude-haiku-5-5 » → « Claude Haiku 5.5 ». */
export const nomCli = (k, id) => modelesCli(k).find(m => m.id === id || m.id === sansDate(id))?.n || nomModele(sansDate(id));
export const modelesCli = k => lues()[k] || (connus[k] ||= Object.keys(PRIX).filter(id => id.startsWith(k === 'claude' ? 'claude-' : 'gpt-')).map(id => ({ id, n: nomModele(id) })));

/** Un échange avec Claude. `fil` ne fait que s'allonger : les réflexions déjà reçues restent valables. */
async function tourClaude({ cle, api, systeme, fil, outils, max, effort, signal, texte, note }) {
  const c = await claude(cle);
  const betas = [...SECOURS.test(api) ? ['server-side-fallback-2026-07-01'] : [], ...NOUVELLES.test(api) ? ['thinking-display-updates-2026-08-18'] : []];
  const flux = c.beta.messages.stream({
    model: api, max_tokens: max, cache_control: { type: 'ephemeral' }, system: systeme, messages: fil,
    ...outils.length ? { tools: outils.map(o => ({ name: o.nom, description: o.dit, input_schema: o.schema })) } : {},
    ...EFFORT.test(api) ? { output_config: { effort } } : {}, ...SECOURS.test(api) ? { fallbacks: 'default' } : {}, ...NOUVELLES.test(api) ? { thinking: { type: 'adaptive', display: 'updates' } } : {}, ...betas.length ? { betas } : {},
  }, { signal });
  flux.on('text', (d, t) => texte(t));
  flux.on('contentBlock', b => { if (b.type === 'thinking' && b.thinking?.trim()) note(b.thinking.trim()); });
  let m; try { m = await flux.finalMessage(); } catch (e) { const v = flux.currentMessage; if (v?.usage) e.u = { ...compte(v.usage), o: Math.max(v.usage.output_tokens || 0, Math.ceil(JSON.stringify(v.content).length / 3.5)) }; throw e; }
  fil.push({ role: 'assistant', content: m.content });
  return {
    texte: m.content.filter(b => b.type === 'text').map(b => b.text).join(''), appels: m.stop_reason === 'tool_use' ? m.content.filter(b => b.type === 'tool_use').map(b => ({ id: b.id, nom: b.name, args: b.input })) : [],
    suite: m.stop_reason === 'pause_turn', fin: m.stop_reason === 'refusal' ? 'refus' : /max_tokens|context_window/.test(m.stop_reason) ? 'coupe' : '',
    par: m.model, u: compte(m.usage),
    rendre: l => fil.push({ role: 'user', content: l.map(r => ({ type: 'tool_result', tool_use_id: r.id, content: r.im ? [{ type: 'image', source: { type: 'base64', media_type: r.im.k, data: r.im.d } }, { type: 'text', text: r.t }] : r.t, ...r.e ? { is_error: true } : {} })) }),
  };
}
/** Un échange avec GPT. `store: false` : OpenAI ne garde pas la discussion pour la reprendre. */
async function tourGPT({ cle, api, systeme, fil, outils, max, effort, signal, texte }) {
  const r = await openai(cle, '/responses', { method: 'POST', signal, body: JSON.stringify({
    model: api, instructions: systeme, input: fil, max_output_tokens: max, reasoning: { effort }, store: false, include: ['reasoning.encrypted_content'], stream: true,
    ...outils.length ? { tools: outils.map(o => ({ type: 'function', name: o.nom, description: o.dit, parameters: o.schema, strict: false })) } : {},
  }) });
  const l = r.body.pipeThrough(new TextDecoderStream()).getReader(); let reste = '', t = '', fin = null;
  try { for (;;) {
    const { done, value } = await l.read(); if (done) break;
    const x = (reste + value).split('\n'); reste = x.pop();
    for (const y of x) {
      if (!y.startsWith('data:') || y.includes('[DONE]')) continue;
      const e = evenement(y); if (!e) continue;
      if (e.type === 'response.output_text.delta' && typeof e.delta === 'string') texte(t += e.delta);
      else if (/^response\.(completed|incomplete)$/.test(e.type)) fin = e.response;
      else if (e.type === 'response.failed' || e.type === 'error') throw Object.assign(new Error(e.response?.error?.message || e.message || 'HTTP 500'), { status: 500, code: e.response?.error?.code || e.code });
    }
  }
  if (!fin) throw Object.assign(new Error('fetch'), { coupee: !!t }); }
  catch (e) { e.u = { i: Math.ceil((systeme.length + pese(fil)) / 3.5), c: 0, w: 0, o: Math.ceil(t.length / 3.5) }; throw e; }
  if (!Array.isArray(fin.output)) fin.output = [];
  fil.push(...fin.output);
  const u = fin.usage || {}, c = u.input_tokens_details?.cached_tokens || 0, refus = fin.output.some(o => o.content?.some?.(b => b.type === 'refusal'));
  return {
    texte: t, appels: fin.status === 'completed' ? fin.output.filter(o => o.type === 'function_call').map(o => { let args = null; try { args = JSON.parse(o.arguments); } catch {} return { id: o.call_id, nom: o.name, args }; }) : [],
    fin: refus && !t ? 'refus' : fin.status === 'incomplete' ? 'coupe' : '', par: fin.model || api, u: { i: Math.max(0, (u.input_tokens || 0) - c), c, w: 0, o: u.output_tokens || 0 },
    rendre: a => fil.push(...a.map(x => ({ type: 'function_call_output', call_id: x.id, output: x.im ? [{ type: 'input_image', image_url: `data:${x.im.k};base64,${x.im.d}` }, { type: 'input_text', text: x.t }] : x.t }))),
  };
}

/** Un échange avec une IA qui parle comme GPT. Ce qu'elle ajoute à ses appels (signatures, réflexions) lui est rendu tel quel : elle en a besoin pour continuer. */
async function tourAutre({ f, cle, api, systeme, fil, outils, signal, texte }) {
  const r = await openai(cle, '/chat/completions', { method: 'POST', signal, body: JSON.stringify({
    model: api.slice(f.length + 1), messages: [{ role: 'system', content: systeme }, ...fil], stream: true, ...f === 'mistral' ? {} : { stream_options: { include_usage: true } }, ...f === 'openrouter' ? { usage: { include: true } } : {},
    ...outils.length ? { tools: outils.map(o => ({ type: 'function', function: { name: o.nom, description: o.dit, parameters: o.schema } })), tool_choice: 'auto' } : {},
  }) }, PRO[f].url);
  const l = r.body.pipeThrough(new TextDecoderStream()).getReader(), appels = [], places = {}, plus = {}; let reste = '', t = '', u = null, fin = '';
  const propre = x => x.replace(/^\s*<think>[\s\S]*?(<\/think>\s*|$)/, '');
  try { for (;;) {
    const { done, value } = await l.read(), x = (reste + (value || '')).split('\n'); reste = done ? '' : x.pop();
    for (const y of x) {
      if (!y.startsWith('data:') || y.includes('[DONE]')) continue;
      const e = evenement(y); if (!e) continue;
      const c = e.choices?.[0], d = c?.delta || {}, z = Array.isArray(d.content) ? d.content.map(b => b?.type === 'text' ? b.text : '').join('') : typeof d.content === 'string' ? d.content : '';
      if (e.error) throw Object.assign(new Error(e.error.message || 'HTTP 500'), { status: +e.error.code || 500 });
      if (e.usage || e.x_groq?.usage) u = e.usage || e.x_groq.usage;
      if (z) texte(propre(t += z));
      if (typeof d.reasoning_content === 'string') plus.reasoning_content = (plus.reasoning_content || '') + d.reasoning_content;
      if (Array.isArray(d.reasoning_details)) (plus.reasoning_details ||= []).push(...d.reasoning_details);
      for (const a of Array.isArray(d.tool_calls) ? d.tool_calls.filter(Boolean) : []) {
        const k = a.index ?? 0; let o = places[k]; if (!o || a.id && o.id && a.id !== o.id) appels.push(o = places[k] = { id: '', type: 'function', function: { name: '', arguments: '' } });
        const { index, function: fn, ...autres } = a; for (const [n, v] of Object.entries(autres)) if (v) o[n] = v; o.function.name += fn?.name || ''; o.function.arguments += fn?.arguments || '';
      }
      if (c?.finish_reason) fin = c.finish_reason;
    }
    if (done) break;
  }
  if (!fin) throw Object.assign(new Error('fetch'), { coupee: !!t }); }
  catch (e) { e.u = { i: Math.ceil((systeme.length + pese(fil)) / 3.5), c: 0, w: 0, o: Math.ceil(t.length / 3.5) }; throw e; }
  const net = propre(t), estime = !u, e = u?.prompt_tokens ?? Math.ceil((systeme.length + pese(fil)) / 3.5), c = Math.min(e, u?.prompt_tokens_details?.cached_tokens ?? u?.prompt_cache_hit_tokens ?? 0);
  appels.forEach((a, i) => { a.id ||= 'appel' + i; });
  fil.push({ role: 'assistant', content: net || (appels.length ? null : ''), ...appels.length ? { tool_calls: appels, ...plus } : {} });
  return {
    texte: net, fin: fin === 'length' ? 'coupe' : fin === 'content_filter' ? 'refus' : '', par: api, estime,
    // La réflexion est facturée comme du texte reçu, même quand elle est comptée à part.
    u: { i: e - c, c, w: 0, o: Math.max(u?.completion_tokens ?? Math.ceil(t.length / 3.5), (u?.total_tokens || 0) - e), ...f === 'openrouter' && u?.cost >= 0 ? { d: u.cost } : {} },
    appels: fin === 'length' ? [] : appels.map(a => { let args = null; try { args = JSON.parse(a.function.arguments || '{}'); } catch {} return { id: a.id, nom: a.function.name, args }; }),
    // Ces IA ne reçoivent que du texte en retour d'un outil : l'image suit, dans un message à part.
    rendre: l => { fil.push(...l.map(x => ({ role: 'tool', tool_call_id: x.id, content: x.t }))); const v = l.filter(x => x.im); if (v.length) fil.push({ role: 'user', content: [{ type: 'text', text: 'The image given by the tool:' }, ...v.map(x => ({ type: 'image_url', image_url: { url: `data:${x.im.k};base64,${x.im.d}` } }))] }); },
  };
}

/** Les IA qui écoutent un enregistrement sans passer par une transcription. Chez OpenAI, un seul modèle le fait ; Claude ne le fait pas. */
export const entend = x => x?.pro === 'google' || x?.pro === 'openai' && /^gpt-6\.3-astra/.test(x.api || '');
/** Répond, en se servant d'outils tant qu'il le faut. `executer(nom, args)` rend un texte ; `mesure(id, u)` reçoit les tokens de chaque échange ; `permis()` dit si le budget suffit. */
export async function repondre({ modele, messages, audio, max, effort = 'medium', outils = [], executer, signal, texte, note = () => {}, mesure, permis = () => true }) {
  if (/xhigh|max/.test(effort)) max = Math.max(max, 64000);   // la réflexion compte dans la longueur de la réponse
  const { cle } = acces(modele.qui, modele.pro) || {}; if (!cle) throw Object.assign(new Error('cle'), { status: 401 });
  const cl = modele.pro === 'anthropic', f = modele.pro, tour = cl ? tourClaude : PRO[f].url ? tourAutre : tourGPT, systeme = messages[0].content, fil = messages.slice(1).map(m => ({ role: m.role, content: m.content }));
  // Chaque image part avec son message, dans la forme de chaque fournisseur : Claude, Responses d'OpenAI, ou Chat Completions pour les autres.
  for (const [n, m] of messages.slice(1).entries()) if (m.ims?.length) {
    const l = await Promise.all(m.ims.map(async i => [i.type || 'image/jpeg', await b64(i)])), t = m.content;
    fil[n].content = cl ? [...l.map(([k, d]) => ({ type: 'image', source: { type: 'base64', media_type: k, data: d } })), { type: 'text', text: t }] : PRO[f].url ? [{ type: 'text', text: t }, ...l.map(([k, d]) => ({ type: 'image_url', image_url: { url: `data:${k};base64,${d}` } }))] : [...l.map(([k, d]) => ({ type: 'input_image', detail: 'auto', image_url: `data:${k};base64,${d}` })), { type: 'input_text', text: t }];
  }
  if (audio && entend(modele)) { const d = fil.at(-1), gpt = !PRO[f].url; d.content = [...Array.isArray(d.content) ? d.content : [{ type: gpt ? 'input_text' : 'text', text: d.content }], gpt ? { type: 'input_audio', audio_url: 'data:audio/wav;base64,' + audio } : { type: 'input_audio', input_audio: { data: audio, format: 'wav' } }]; }
  for (let n = 0; n < 60; n++) {
    signal.throwIfAborted();
    if (!permis()) throw new Error('budget');
    let r; try { r = await tour({ f, cle, api: modele.api, systeme, fil, outils, max, effort, signal, texte, note }); }
    catch (e) { if (e.u) mesure(modele.api, e.u, 1); if (signal.aborted) signal.throwIfAborted(); throw e; }
    mesure(PRO[f].url ? r.par : sansDate(r.par), r.u, r.estime ? 1 : undefined);
    if (r.fin) throw Object.assign(new Error(r.fin), { deja: r.texte });
    if (!r.appels.length) { if (r.suite) continue; return r.texte; }
    if (r.texte.trim()) note(r.texte.trim());
    texte('');
    const faits = [];
    for (const a of r.appels) {     // l'un après l'autre : deux modifications du même fichier ne se croisent pas
      signal.throwIfAborted();
      try { const o = outils.find(x => x.nom === a.nom); if (!o || !valide(o, a.args)) throw new Error('Arguments invalides.'); const z = await executer(a.nom, a.args), im = z?.im && modele.vue ? { k: z.im.type || 'image/png', d: await b64(z.im) } : null; faits.push({ id: a.id, t: String(z?.im ? z.t : z) || '(vide)', ...im ? { im } : {} }); }
      catch (e) { if (e.name === 'AbortError' || e.message === 'reconnecter') throw e; faits.push({ id: a.id, t: e.message, e: 1 }); }
    }
    r.rendre(faits);
  }
  throw new Error('coupe');
}

// ---------- Consommation ----------
const jour = (d = 0) => new Date(Date.now() - d * 864e5).toLocaleDateString('sv');
/** La clé d'une heure, pour la vue des 24 dernières heures : p.heures a la même forme que p.conso. */
export const heure = d => d.toLocaleDateString('sv') + ' ' + String(d.getHours()).padStart(2, '0');
/** Ajoute des tokens au journal d'un profil : p.conso[jour][IA] = [échanges, envoyés, relus, mis en cache, reçus, dollars, prix connu, estimé]. */
export function noter(p, id, u, prixConnu = cout(id, u), estime = 0) {
  const c = p.conso ||= {}, h = p.heures ||= {};
  for (const [t, k] of [[c, jour()], [h, heure(new Date())]]) {
    const l = (t[k] ||= {})[id] ||= [0, 0, 0, 0, 0, 0, 1, 0];
    l[0]++; l[1] += u.i; l[2] += u.c; l[3] += u.w; l[4] += u.o; l[5] += prixConnu || 0; if (prixConnu === null) l[6] = 0; if (estime) l[7] = 1;
  }
  for (const k of Object.keys(h)) if (k < jour(1)) delete h[k];
  for (const k of Object.keys(c)) if (k < jour(92)) delete c[k];
  return prixConnu;
}
/** Le nom d'une IA dans le journal dit aussi d'où elle vient : abonnement, serveur, appareil. Sans cela, tout tomberait dans « Autres IA » (demande du propriétaire). */
export const nomJournal = (x, id) => x.pro ? id : x.cli ? `cli-${x.cli}${x.mo ? '~' + x.mo : /^(claude|gpt)-[a-z0-9.-]+$/.test(id || '') ? '~' + id : ''}` : (x.nuage ? 'bob~' : !x.serveur ? 'ici~' : x.chez ? 'mistral~' : 'srv~') + id;
/** Total depuis un jour : { ia: { id: [...] }, t: [...] }. */
export function total(p, depuis) {
  const ia = {}, t = [0, 0, 0, 0, 0, 0, 1, 0];
  for (const [k, j] of Object.entries(p.conso || {})) if (k >= depuis) for (const [id, l] of Object.entries(j)) { const x = ia[id] ||= [0, 0, 0, 0, 0, 0, 1, 0]; for (const y of [x, t]) { for (let i = 0; i < 6; i++) y[i] += l[i]; y[6] &&= l[6]; y[7] ||= l[7]; } }
  return { ia, t };
}
export const DEPUIS = { jour: () => jour(), semaine: () => jour(6), mois: () => jour().slice(0, 8) + '01' };
export const depense = p => total(p, DEPUIS.mois()).t[5];
let dollars;   // gardé : le navigateur met du temps à le préparer, et chaque réponse montre un prix
export const argent = d => { dollars ||= new Intl.NumberFormat(REGION, { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol' }); return d > 0 && d < .01 ? '< ' + dollars.format(.01) : dollars.format(d); };
export const nombre = n => n < 1000 ? String(Math.round(n)) : new Intl.NumberFormat(REGION, { notation: 'compact', maximumFractionDigits: 1 }).format(n);
