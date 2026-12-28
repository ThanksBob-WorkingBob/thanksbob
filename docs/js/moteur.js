// Moteur d'IA : llama.cpp dans le navigateur (wllama), ou serveur compatible OpenAI choisi par l'utilisateur.
import { Wllama, LoggerWithoutDebug } from '../moteur/wllama.js';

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

/** `outils` : proposés à l'IA. Les appels demandés arrivent dans `appels`. Répond en direct. `texte(t)` reçoit la réponse complète à chaque ajout. */
export async function repondre({ modele, messages, image, max, temperature = 0.6, gpu, ctx, signal, etat, texte, outils, appels = [], delai }) {
  if (modele.serveur) return serveur({ modele, messages, image, max, temperature, signal, etat, texte, outils, appels });
  if (!(charge?.id === modele.id && (charge.vue || !image))) etat('ouvre');
  await ouvrir(modele, !!image, gpu, ctx, signal, delai);
  signal.throwIfAborted();
  etat('lit');
  if (image) {
    const d = messages.at(-1);
    messages = [...messages.slice(0, -1), { role: 'user', content: [{ type: 'image', data: await image.arrayBuffer() }, { type: 'text', text: d.content }] }];
  }
  let t = '';
  const flux = await w.createChatCompletion({ messages, stream: true, max_tokens: max, temperature, top_p: 0.9, top_k: 40, penalty_repeat: 1.05, abortSignal: signal, chat_template_kwargs: { enable_thinking: false }, ...enOutils(outils) });
  for await (const m of flux) {
    const d = m.choices?.[0]?.delta?.content;
    ajouter(appels, m.choices?.[0]?.delta?.tool_calls);
    if (d) { t += d; texte(sansReflexion(t)); }
  }
  return sansReflexion(t);
}

const base = url => {
  const u = url.trim().replace(/\/+$/, '');
  return /\/v\d+$/.test(u) ? u : u + '/v1';
};
const entetes = cle => cle ? { Authorization: 'Bearer ' + cle } : {};

export async function modelesServeur(url, cle) {
  const r = await fetch(base(url) + '/models', { headers: entetes(cle), signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return (await r.json()).data.map(x => x.id).filter(x => !/embed|whisper|rerank|tts|bge/i.test(x));
}

async function serveur({ modele, messages, image, max, temperature, signal, etat, texte, outils, appels }) {
  etat('lit');
  if (image) {
    const url = await new Promise((ok, non) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = non; l.readAsDataURL(image); });
    messages = [...messages.slice(0, -1), { role: 'user', content: [{ type: 'text', text: messages.at(-1).content }, { type: 'image_url', image_url: { url } }] }];
  }
  // Une IA qui réfléchit d'abord a besoin de place en plus : ses réflexions comptent dans la longueur.
  let { effort } = modele;
  const { jeton } = modele.serveur, envoyer = cle => fetch(base(modele.serveur.url) + '/chat/completions', {
    method: 'POST', signal, headers: { 'Content-Type': 'application/json', ...entetes(cle) },
    body: JSON.stringify({ model: modele.api || modele.n, messages, stream: true, max_tokens: effort ? max + 4000 : max, temperature, ...effort ? { reasoning_effort: effort } : {}, ...enOutils(outils) }),
  });
  let r = await envoyer(jeton ? await jeton() : modele.serveur.cle);
  if (r.status === 401 && jeton) r = await envoyer(await jeton(true));
  if ((r.status === 400 || r.status === 422) && effort) { effort = ''; r = await envoyer(modele.serveur.cle); }
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const lecteur = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let t = '', reste = '';
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) break;
    const lignes = (reste + value).split('\n');
    reste = lignes.pop();
    for (const l of lignes) {
      if (!l.startsWith('data:') || l.includes('[DONE]')) continue;
      const x = JSON.parse(l.slice(5)).choices?.[0]?.delta, d = Array.isArray(x?.content) ? x.content.map(y => y.type === 'text' ? y.text : '').join('') : x?.content;
      ajouter(appels, x?.tool_calls);
      if (d) { t += d; texte(sansReflexion(t)); }
    }
  }
  return sansReflexion(t);
}
