// IA branchées avec la clé de la personne, pour le code : Anthropic (Claude) et OpenAI (GPT).
// La clé reste sur cet appareil : ni dans la synchronisation, ni dans une sauvegarde. Elle ne part que chez son fournisseur.
import { L, REGION } from './langue.js';

export const PRO = {
  anthropic: { n: 'Anthropic', f: 'Claude', cles: 'https://platform.claude.com/settings/keys', facture: 'https://platform.claude.com/usage', forme: /^sk-ant-[\w-]{20,}$/ },
  openai: { n: 'OpenAI', f: 'GPT', cles: 'https://platform.openai.com/api-keys', facture: 'https://platform.openai.com/usage', forme: /^sk-(?!ant-)[\w-]{20,}$/ },
};
// Dollars pour un million de tokens : [envoyés, relus en mémoire cache, mis en cache, reçus]. Relevé chez les deux fournisseurs le 28 décembre 2026.
export const RELEVE = '2026-12-28';
const PRIX = {
  'claude-fable-5-2': [8, .2, 10, 40], 'claude-fable-5-1': [10, .25, 12.5, 50], 'claude-fable-5': [10, 1, 12.5, 50],
  'claude-opus-5-6': [4, .2, 5, 20], 'claude-opus-5-5': [4, .2, 5, 20], 'claude-opus-5': [5, .5, 6.25, 25], 'claude-opus-4-8': [5, .5, 6.25, 25], 'claude-opus-4-7': [5, .5, 6.25, 25], 'claude-opus-4-6': [5, .5, 6.25, 25],
  'claude-sonnet-5-6': [2, .1, 2.5, 10], 'claude-sonnet-5-5': [2, .1, 2.5, 10], 'claude-sonnet-5': [2, .2, 2.5, 10], 'claude-sonnet-4-6': [3, .3, 3.75, 15],
  'claude-haiku-5-5': [.1, .01, .125, .5], 'claude-haiku-4-5': [1, .1, 1.25, 5],
  'gpt-6.3-astra': [8, .4, 10, 40], 'gpt-6.2-astra': [8, .4, 10, 40], 'gpt-6-astra': [10, 1, 12.5, 50], 'gpt-6.2-sol': [2, .1, 2.5, 10], 'gpt-6.1-sol': [2, .1, 2.5, 10], 'gpt-6-sol': [2, .2, 2.5, 10],
  'gpt-6.1-terra': [1, .05, 1.25, 5], 'gpt-6-luna': [.1, .01, .125, .5], 'gpt-5.6-sol': [5, .5, 6.25, 30], 'gpt-5.6-terra': [2, .2, 2.5, 12], 'gpt-5.6-luna': [.2, .02, .25, 1.2], 'gpt-5.5': [5, .5, 5, 30], 'gpt-5.4': [2.5, .25, 2.5, 15], 'gpt-5.4-mini': [.75, .075, .75, 4.5],
};
const sansDate = id => id.replace(/-20\d{6}$|-20\d\d-\d\d-\d\d$/, '');
export const prix = id => PRIX[sansDate(id || '')];
/** Coût estimé en dollars, ou null si le prix n'est pas connu. u : { i: envoyés hors cache, c: relus, w: mis en cache, o: reçus }. */
export function cout(id, u) {
  const p = prix(id); if (!p) return null;
  const long = u.i + u.c + u.w, [e, s] = /^gpt/.test(id) && !/mini/.test(id) && long > 272000 ? [2, 1.5] : /haiku-5-5/.test(id) && long > 100000 ? [5, 5] : [1, 1];
  return ((u.i * p[0] + u.c * p[1] + u.w * p[2]) * e + u.o * p[3] * s) / 1e6;
}

const COFFRE = 'thanksbob-cles';
export const oublier = qui => { const t = lireCles(); delete t[qui]; localStorage.setItem(COFFRE, JSON.stringify(t)); };
export const toutOublier = () => localStorage.removeItem(COFFRE);
const lireCles = () => { try { return JSON.parse(localStorage.getItem(COFFRE)) || {}; } catch { return {}; } };
export const acces = (qui, f) => lireCles()[qui]?.[f];
export function poser(qui, f, v) { const t = lireCles(); t[qui] ||= {}; if (v) t[qui][f] = v; else delete t[qui][f]; localStorage.setItem(COFFRE, JSON.stringify(t)); }
/** Les IA branchées par ce profil, prêtes à être choisies. */
export const modeles = qui => Object.keys(PRO).flatMap(f => { const a = acces(qui, f); return a ? a.l.map(m => ({ id: 'p-' + m.id, api: m.id, n: m.n, e: PRO[f].n, t: L`Avec votre clé`, vue: true, chez: PRO[f].n, pro: f, qui, fenetre: m.c, mien: 1, serveur: { url: '', cle: '' } })) : []; });

let sdk = null;
const claude = async cle => { sdk ||= import('../atelier/claude.js'); const { Anthropic } = await sdk.catch(e => { sdk = null; throw e; }); return new Anthropic({ apiKey: cle, dangerouslyAllowBrowser: true, maxRetries: 2 }); };
const openai = async (cle, chemin, o = {}) => {
  const r = await fetch('https://api.openai.com/v1' + chemin, { ...o, headers: { Authorization: 'Bearer ' + cle, ...o.body ? { 'Content-Type': 'application/json' } : {} } });
  if (r.ok) return r;
  const m = await r.json().catch(() => null); throw Object.assign(new Error(m?.error?.message || 'HTTP ' + r.status), { status: r.status, code: m?.error?.code });
};

/** Vérifie une clé et rend les IA qu'elle ouvre, la plus récente d'abord. */
export async function verifier(f, cle) {
  let l = [];
  if (f === 'anthropic') { for await (const m of (await claude(cle)).models.list({ limit: 100 })) l.push({ id: m.id, n: m.display_name || m.id, c: m.max_input_tokens || 200000 }); l = l.filter(m => /^claude-/.test(m.id)); }
  else {
    l = (await (await openai(cle, '/models', { signal: AbortSignal.timeout(20000) })).json()).data.filter(m => PRIX[m.id]).sort((a, b) => Object.keys(PRIX).indexOf(a.id) - Object.keys(PRIX).indexOf(b.id))
      .map(m => ({ id: m.id, n: m.id.replace(/^gpt-([\d.]+)-?(.*)$/, (_, v, s) => `GPT-${v}${s ? ' ' + s[0].toUpperCase() + s.slice(1) : ''}`), c: /^gpt-6/.test(m.id) ? 1050000 : 272000 }));
  }
  return l.slice(0, 24);
}
export const conseillee = l => l.find(m => m.id === 'claude-opus-5-6') || l.find(m => /^gpt-[\d.]+-sol$/.test(m.id)) || l[0];

/** Ce qui n'a pas marché, dit simplement. Le message du fournisseur est montré quand il explique quelque chose. */
export function panne(e, f) {
  const n = PRO[f].n, m = String(e?.error?.error?.message || e?.message || '');
  if (e.message === 'refus') return L`${n} a refusé de répondre à cette demande.`;
  if (e.message === 'coupe') return L`La réponse était trop longue : elle s’est arrêtée avant la fin. Demandez un changement plus petit.`;
  if (e.message === 'budget') return L`Votre limite de dépense est atteinte. Changez-la dans Paramètres, Utilisation.`;
  if (e.status === 401) return L`${n} a refusé votre clé. Reliez-la à nouveau.`;
  if (e.status === 402 || /credit balance|insufficient_quota|exceeded your current quota/i.test(m + e.code)) return L`Votre compte ${n} n’a plus de crédit. Ajoutez-en sur son site.`;
  if (e.status === 429) return L`${n} reçoit trop de demandes de votre compte. Attendez une minute.`;
  if (e.status >= 500) return L`${n} est surchargé. Réessayez dans un instant.`;
  if (e.status) return L`${n} a refusé la demande : ${m.replace(/^\d+ /, '').slice(0, 300)}`;
  return L`${n} ne répond pas. Vérifiez votre connexion.`;
}

const b64 = async b => { const o = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < o.length; i += 32768) s += String.fromCharCode(...o.subarray(i, i + 32768)); return btoa(s); };
const EFFORT = /claude-(fable|mythos)-5|claude-opus-(5|4-[678])|claude-sonnet-(5|4-6)|claude-haiku-5/, SECOURS = /claude-fable-5-[12]|claude-opus-5|claude-sonnet-5-[56]/, NOUVELLES = /claude-fable-5|claude-opus-5-[56]|claude-sonnet-5-[56]/;
const compte = u => ({ i: u?.input_tokens || 0, c: u?.cache_read_input_tokens || 0, w: u?.cache_creation_input_tokens || 0, o: u?.output_tokens || 0 });
const valide = (o, a) => a && typeof a === 'object' && (o.schema?.required || []).every(k => a[k] !== undefined && (o.schema.properties?.[k]?.type !== 'string' || typeof a[k] === 'string'));

/** Niveaux de réflexion qu'une IA accepte, et celui choisi par la personne. */
export const efforts = api => /^gpt-/.test(api) ? ['low', 'medium', 'high', 'xhigh', ...api.startsWith('gpt-6.3-astra') ? ['max'] : []] : !EFFORT.test(api) ? [] : /-4-6/.test(api) ? ['low', 'medium', 'high', 'max'] : ['low', 'medium', 'high', 'xhigh', 'max'];
export const effort = (p, x) => { const c = p.eff?.[x?.api]; return x && efforts(x.api).includes(c) ? c : 'medium'; };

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
    rendre: l => fil.push({ role: 'user', content: l.map(r => ({ type: 'tool_result', tool_use_id: r.id, content: r.t, ...r.e ? { is_error: true } : {} })) }),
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
      const e = JSON.parse(y.slice(5));
      if (e.type === 'response.output_text.delta') texte(t += e.delta);
      else if (/^response\.(completed|incomplete)$/.test(e.type)) fin = e.response;
      else if (e.type === 'response.failed' || e.type === 'error') throw Object.assign(new Error(e.response?.error?.message || e.message || 'HTTP 500'), { status: 500, code: e.response?.error?.code || e.code });
    }
  }
  if (!fin) throw new Error('fetch'); }
  catch (e) { e.u = { i: Math.ceil((systeme.length + JSON.stringify(fil).length) / 3.5), c: 0, w: 0, o: Math.ceil(t.length / 3.5) }; throw e; }
  fil.push(...fin.output);
  const u = fin.usage || {}, c = u.input_tokens_details?.cached_tokens || 0, refus = fin.output.some(o => o.content?.some?.(b => b.type === 'refusal'));
  return {
    texte: t, appels: fin.status === 'completed' ? fin.output.filter(o => o.type === 'function_call').map(o => { let args = null; try { args = JSON.parse(o.arguments); } catch {} return { id: o.call_id, nom: o.name, args }; }) : [],
    fin: refus && !t ? 'refus' : fin.status === 'incomplete' ? 'coupe' : '', par: fin.model || api, u: { i: Math.max(0, (u.input_tokens || 0) - c), c, w: 0, o: u.output_tokens || 0 },
    rendre: a => fil.push(...a.map(x => ({ type: 'function_call_output', call_id: x.id, output: x.t }))),
  };
}

/** Répond, en se servant d'outils tant qu'il le faut. `executer(nom, args)` rend un texte ; `mesure(id, u)` reçoit les tokens de chaque échange ; `permis()` dit si le budget suffit. */
export async function repondre({ modele, messages, image, max, effort = 'medium', outils = [], executer, signal, texte, note = () => {}, mesure, permis = () => true }) {
  if (/xhigh|max/.test(effort)) max = Math.max(max, 64000);   // la réflexion compte dans la longueur de la réponse
  const { cle } = acces(modele.qui, modele.pro) || {}; if (!cle) throw Object.assign(new Error('cle'), { status: 401 });
  const cl = modele.pro === 'anthropic', systeme = messages[0].content, fil = messages.slice(1).map(m => ({ role: m.role, content: m.content }));
  if (image) { const d = fil.at(-1), i = await b64(image), k = image.type || 'image/jpeg'; d.content = cl ? [{ type: 'image', source: { type: 'base64', media_type: k, data: i } }, { type: 'text', text: d.content }] : [{ type: 'input_image', image_url: `data:${k};base64,${i}` }, { type: 'input_text', text: d.content }]; }
  for (let n = 0; n < 60; n++) {
    signal.throwIfAborted();
    if (!permis()) throw new Error('budget');
    let r; try { r = await (cl ? tourClaude : tourGPT)({ cle, api: modele.api, systeme, fil, outils, max, effort, signal, texte, note }); }
    catch (e) { if (e.u) mesure(modele.api, e.u, 1); if (signal.aborted) signal.throwIfAborted(); throw e; }
    mesure(sansDate(r.par), r.u);
    if (r.fin) throw Object.assign(new Error(r.fin), { deja: r.texte });
    if (!r.appels.length) { if (r.suite) continue; return r.texte; }
    if (r.texte.trim()) note(r.texte.trim());
    texte('');
    const faits = [];
    for (const a of r.appels) {     // l'un après l'autre : deux modifications du même fichier ne se croisent pas
      signal.throwIfAborted();
      try { const o = outils.find(x => x.nom === a.nom); if (!o || !valide(o, a.args)) throw new Error('Arguments invalides.'); faits.push({ id: a.id, t: String(await executer(a.nom, a.args)) || '(vide)' }); }
      catch (e) { if (e.name === 'AbortError' || e.message === 'reconnecter') throw e; faits.push({ id: a.id, t: e.message, e: 1 }); }
    }
    r.rendre(faits);
  }
  throw new Error('coupe');
}

// ---------- Consommation ----------
const jour = (d = 0) => new Date(Date.now() - d * 864e5).toLocaleDateString('sv');
/** Ajoute des tokens au journal d'un profil : p.conso[jour][IA] = [échanges, envoyés, relus, mis en cache, reçus, dollars, prix connu, estimé]. */
export function noter(p, id, u, prixConnu = cout(id, u), estime = 0) {
  const c = p.conso ||= {}, j = c[jour()] ||= {}, l = j[id] ||= [0, 0, 0, 0, 0, 0, 1, 0];
  l[0]++; l[1] += u.i; l[2] += u.c; l[3] += u.w; l[4] += u.o; l[5] += prixConnu || 0; if (prixConnu === null) l[6] = 0; if (estime) l[7] = 1;
  for (const k of Object.keys(c)) if (k < jour(92)) delete c[k];
  return prixConnu;
}
/** Total depuis un jour : { ia: { id: [...] }, t: [...] }. */
export function total(p, depuis) {
  const ia = {}, t = [0, 0, 0, 0, 0, 0, 1, 0];
  for (const [k, j] of Object.entries(p.conso || {})) if (k >= depuis) for (const [id, l] of Object.entries(j)) { const x = ia[id] ||= [0, 0, 0, 0, 0, 0, 1, 0]; for (const y of [x, t]) { for (let i = 0; i < 6; i++) y[i] += l[i]; y[6] &&= l[6]; y[7] ||= l[7]; } }
  return { ia, t };
}
export const DEPUIS = { jour: () => jour(), semaine: () => jour(6), mois: () => jour().slice(0, 8) + '01' };
export const depense = p => total(p, DEPUIS.mois()).t[5];
export const argent = d => d > 0 && d < .01 ? '< ' + (.01).toLocaleString(REGION, { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol' }) : d.toLocaleString(REGION, { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol' });
export const nombre = n => n < 1000 ? String(Math.round(n)) : new Intl.NumberFormat(REGION, { notation: 'compact', maximumFractionDigits: 1 }).format(n);
