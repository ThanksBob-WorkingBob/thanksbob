// Moteur d'IA : llama.cpp dans le navigateur (wllama), ou serveur compatible OpenAI choisi par l'utilisateur.
import { Wllama, LoggerWithoutDebug } from '../moteur/wllama.js';
import { lireFlux } from './flux.js';
import { vueDite } from './photo.js';

const chemin = n => new URL('../moteur/' + n, import.meta.url).href;
const w = new Wllama({ default: chemin('wllama.wasm') }, { logger: LoggerWithoutDebug, allowOffline: true });
w.setCompat({ wasm: chemin('compat.wasm') });

let charge = null; // { id, vue, gpu } du modèle ouvert

const complet = async url => {
  const c = w.cacheManager, d = await c.getMetadata(url).catch(() => null) ?? await c.getMetadata(await c.getNameFromURL(url)).catch(() => null);
  if (!d) return false;
  const taille = await c.getSize(await c.getNameFromURL(url)).catch(() => -1);
  return taille > 0 && taille === d.originalSize;
};

export const installe = m => complet(m.url);
export const vueInstallee = m => m.vue ? complet(m.vue) : Promise.resolve(false);

/** Télécharge un fichier de modèle ; reprend là où il s'était arrêté. */
export async function telecharger(url, progres, signal) {
  await navigator.storage?.persist?.().catch(() => {});
  fetch(chemin('wllama.wasm')).catch(() => {}); // gardé pour marcher sans Internet
  await w.cacheManager.download(url, { progressCallback: progres, signal });
  if (!await complet(url)) throw new Error('incomplet');
}

export async function supprimer(m) {
  if (charge?.id === m.id) await fermer();
  for (const u of [m.url, m.vue]) if (u) await w.cacheManager.delete(u).catch(() => {});
}

/** Efface des fichiers qui ne servent plus. */
export const oublier = l => Promise.all(l.map(async u => { if (await complet(u)) await w.cacheManager.delete(u); })).catch(() => {});

export async function fermer() {
  charge = null;
  await w.exit().catch(() => {});
}

// Une IA trop grande pour l'appareil peut ne jamais finir de s'ouvrir, sans erreur. On n'attend donc pas sans fin,
// et « Arrêter » marche aussi pendant l'ouverture.
const telephone = /iPhone|iPad|Android|Mobile/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform);
/** Temps laissé pour ouvrir, en ms : 1 minute, plus 20 secondes par Go. Sur un téléphone, 90 secondes au plus. */
export const patience = (m, vue) => { const d = 60000 + ((m.mo || 4000) + (vue ? m.img || 0 : 0)) * 20; return telephone ? Math.min(d, 90000) : d; };
let tour = 0;
const borner = (ouverture, signal, delai) => new Promise((ok, non) => {
  const n = ++tour, t = setTimeout(() => laisser(new Error('ouverture trop longue')), delai);
  let laissee = false;
  const arret = () => laisser(signal.reason), ranger = () => { clearTimeout(t); signal.removeEventListener('abort', arret); };
  // On n'attend plus : le moteur est fermé. Si l'ouverture aboutit quand même ensuite, la mémoire est rendue.
  const laisser = e => { laissee = true; ranger(); ouverture.then(() => { if (n === tour) fermer(); }, () => {}); fermer().then(() => non(e)); };
  signal.addEventListener('abort', arret, { once: true });
  ouverture.then(() => { ranger(); if (!laissee) ok(); }, e => { ranger(); if (!laissee) non(e); });
});

async function ouvrir(m, vue, gpu, ctx, signal, delai = patience(m, vue)) {
  if (charge?.id === m.id && charge.gpu === gpu && (charge.vue || !vue)) return;
  await fermer();
  signal.throwIfAborted();
  const source = vue ? { url: m.url, mmprojUrl: m.vue } : { url: m.url };
  const regl = { n_ctx: ctx, n_parallel: 1, image_max_tokens: 1024 };
  const essai = g => borner(w.loadModelFromUrl(source, g ? regl : { ...regl, n_gpu_layers: 0 }), signal, delai);
  try {
    await essai(gpu);
  } catch (e) {
    if (!gpu || signal.aborted || e.message === 'ouverture trop longue') throw e;
    await fermer();
    await essai(false);
  }
  charge = { id: m.id, vue, gpu };
}

const sansReflexion = t => t.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').replace(/<\|?channel\|?>thought[\s\S]*?(<\|?channel\|?>|$)/g, '').trimStart();

// Réunit les morceaux d'un appel d'outil reçus au fil de l'eau.
const ajouter = (l, d) => { for (const x of d || []) { const a = l[x.index ?? 0] ||= { id: '', nom: '', args: '' }; a.id = x.id || a.id; a.nom += x.function?.name || ''; a.args += x.function?.arguments || ''; } };
const enOutils = l => l?.length ? { tools: l.map(o => ({ type: 'function', function: { name: o.name, description: o.description, parameters: o.schema } })), tool_choice: 'auto' } : {};

/** `outils` : proposés à l'IA. Les appels demandés arrivent dans `appels`. Répond en direct. `texte(t)` reçoit la réponse complète à chaque ajout. `coupe()` : le serveur dit s'être arrêté parce que la réponse était trop longue. */
export async function repondre({ modele, messages, max, temperature = 0.6, gpu, ctx, signal, etat, texte, outils, appels = [], mesure = () => {}, delai, coupe = () => {}, ...plus }) {
  if (modele.pro) { etat('lit'); return (await import('./pro.js')).repondre({ modele, messages, max: Math.max(max, 16000), signal, texte, mesure, outils, ...plus }); }
  if (modele.serveur) return serveur({ modele, messages, max, temperature, signal, etat, texte, outils, appels, mesure, coupe });
  const image = messages.some(m => m.ims?.length);
  if (!(charge?.id === modele.id && (charge.vue || !image))) etat('ouvre');
  await ouvrir(modele, image, gpu, ctx, signal, delai);
  signal.throwIfAborted();
  etat('lit');
  messages = await Promise.all(messages.map(async ({ ims, note, ...m }) => ims?.length ? { ...m, content: [...await Promise.all(ims.map(async b => ({ type: 'image', data: await b.arrayBuffer() }))), { type: 'text', text: m.content }] } : m));
  let t = '';
  const flux = await w.createChatCompletion({ messages, stream: true, max_tokens: max, temperature, top_p: 0.9, top_k: 40, penalty_repeat: 1.05, abortSignal: signal, chat_template_kwargs: { enable_thinking: false }, ...enOutils(outils) });
  for await (const m of flux) {
    const d = m.choices?.[0]?.delta?.content;
    ajouter(appels, m.choices?.[0]?.delta?.tool_calls);
    if (d) { t += d; texte(sansReflexion(t)); }
  }
  environ(mesure, modele, messages, t);
  return sansReflexion(t);
}
// Une IA qui ne compte pas ses tokens : environ un pour 3,5 signes. Le résultat est marqué comme estimé.
export const jetons = t => Math.ceil(t.length / 3.5);
const environ = (mesure, modele, messages, t) => mesure(modele.n, { i: jetons(messages.map(m => typeof m.content === 'string' ? m.content : m.content?.find(y => y.type === 'text')?.text || '').join('')), c: 0, w: 0, o: jetons(t) }, 1);

const base = url => {
  const u = url.trim().replace(/\/+$/, '');
  return /\/v\d+$/.test(u) ? u : u + '/v1';
};
const entetes = cle => cle ? { Authorization: 'Bearer ' + cle } : {};

export async function modelesServeur(url, cle) {
  const r = await fetch(base(url) + '/models', { headers: entetes(cle), signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const d = (await r.json()).data, l = d.map(x => x.id).filter(x => !/embed|whisper|rerank|tts|bge/i.test(x));
  l.vues = Object.fromEntries(d.map(x => [x.id, vueDite(x)]).filter(x => x[1] !== undefined));   // les IA dont le serveur dit si elles voient
  return l;
}

const enUrl = b => new Promise((ok, non) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = () => non(l.error); l.readAsDataURL(b); });
async function serveur({ modele, messages, max, temperature, signal, etat, texte, outils, appels, mesure, coupe }) {
  etat('lit');
  messages = await Promise.all(messages.map(async ({ ims, note, ...m }) => ims?.length ? { ...m, content: [{ type: 'text', text: m.content }, ...await Promise.all(ims.map(async b => ({ type: 'image_url', image_url: { url: await enUrl(b) } })))] } : m));
  // Une IA qui réfléchit d'abord a besoin de place en plus : ses réflexions comptent dans la longueur.
  let { effort } = modele;
  const { jeton } = modele.serveur, envoyer = cle => fetch(base(modele.serveur.url) + '/chat/completions', {
    method: 'POST', signal, headers: { 'Content-Type': 'application/json', ...entetes(cle) },
    body: JSON.stringify({ model: modele.api || modele.n, messages, stream: true, max_tokens: effort ? max + 4000 : max, temperature, ...effort ? { reasoning_effort: effort } : {}, ...enOutils(outils) }),
  });
  let r = await envoyer(jeton ? await jeton() : modele.serveur.cle);
  if (r.status === 401 && jeton) r = await envoyer(await jeton(true));
  if ((r.status === 400 || r.status === 422) && effort) { effort = ''; r = await envoyer(modele.serveur.cle); }
  if (!r.ok) throw await refus(r);
  const genre = r.headers.get('content-type') || '';
  let t = '', u = null, fin = '';
  if (/json/i.test(genre)) {   // un serveur qui répond d'un bloc, sans flux
    const j = await r.json().catch(() => null), m = j?.choices?.[0]?.message;
    if (!m) throw Object.assign(new Error('pas une IA'), j?.error ? { recu: dit(j) } : {});
    t = typeof m.content === 'string' ? m.content : ''; if (j.usage?.prompt_tokens) u = j.usage; fin = j.choices[0].finish_reason || ''; ajouter(appels, (Array.isArray(m.tool_calls) ? m.tool_calls : []).map((a, index) => ({ ...a, index })));
    if (t) texte(sansReflexion(t));
  } else {
    // Un morceau illisible est passé (flux.js) : le reste de la réponse arrive quand même.
    const { vus } = await lireFlux(r.body, j => {
      if (j.error) throw Object.assign(new Error('HTTP 500'), { status: 500, recu: dit(j) });
      const c = j.choices?.[0], x = c?.delta, d = Array.isArray(x?.content) ? x.content.map(y => y?.type === 'text' ? y.text : '').join('') : typeof x?.content === 'string' ? x.content : '';
      if (j.usage?.prompt_tokens) u = j.usage;
      if (c?.finish_reason) fin = c.finish_reason;
      ajouter(appels, Array.isArray(x?.tool_calls) ? x.tool_calls.filter(Boolean) : []);
      if (d) { t += d; texte(sansReflexion(t)); }
    });
    // Rien qui ressemble à une réponse d'IA : une page de connexion au Wi-Fi, ou une adresse qui n'est pas un serveur d'IA.
    if (!vus) throw new Error('pas une IA');
  }
  if (u) { const c = u.prompt_tokens_details?.cached_tokens || 0; mesure(modele.n, { i: u.prompt_tokens - c, c, w: 0, o: u.completion_tokens || 0 }); } else environ(mesure, modele, messages, t);
  if (fin === 'length' && !appels.length) coupe();
  return sansReflexion(t);
}
/** Ce que le serveur dit de son erreur, s'il le dit en peu de mots. */
const dit = j => { const m = j?.error?.message ?? (typeof j?.error === 'string' ? j.error : j?.message ?? j?.detail); return typeof m === 'string' && m.trim().length < 300 ? m.trim() : ''; };
/** Le serveur a répondu par une erreur : son numéro, ce qu'il en dit, et le délai qu'il demande. */
const refus = async r => { const j = await r.json().catch(() => null), a = +r.headers.get('retry-after'); return Object.assign(new Error('HTTP ' + r.status), { status: r.status, recu: dit(j), ...a > 0 ? { apres: a } : {} }); };
