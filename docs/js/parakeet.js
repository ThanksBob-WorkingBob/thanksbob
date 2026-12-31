// Parakeet (NVIDIA, licence CC-BY-4.0) : la dictée sur l'ordinateur, dans un fil à part. 25 langues d'Europe, reconnues toutes seules.
// Le modèle se télécharge une fois, par morceaux : une coupure reprend où elle en était. Chaque fichier est refusé si son empreinte a changé.
import * as ort from '../moteur/ecoute/ort.wasm.min.mjs';
import { couper, decoder, ecrire, vocabulaire } from './tdt.js';

const RACINE = 'https://huggingface.co/istupakov/parakeet-tdt-0.6b-v3-onnx/resolve/14bad591109f9512ad41f964d38c55b3c5d4a67e/', CACHE = 'bob-parakeet', PART = 32 * 1024 * 1024;
const FICHIERS = {
  son: ['nemo128.onnx', 138778, '52a876971ab68a567d3654ae5790234601146ca2808381204e00fdc5b99a3c07'],
  oreille: ['encoder-model.int8.onnx', 636386400, '9aae7296cc0207f48dab8f983a8a359ec21cf7bdc224d0e70af1a817681cc441'],
  mots: ['decoder_joint-model.int8.onnx', 23543873, '4a4a463225c6fb65618ce2d26b4a38e825a372a170b7dcbc1cd23a3e6d6dc5b0'],
  voc: ['vocab.txt', 93939, 'd58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d'],
};
const d = new URL('../moteur/ecoute/', import.meta.url).href;
ort.env.wasm.wasmPaths = { mjs: d + 'ort-wasm-simd-threaded.mjs', wasm: d + 'ort-wasm-simd-threaded.wasm' };
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(6, navigator.hardwareConcurrency || 1) : 1;

let recu = 0;
async function fichier([nom, taille, empreinte]) {
  const c = await caches.open(CACHE), o = new Uint8Array(taille), u = RACINE + nom, sur = u + '#verifie', neuf = !await c.match(sur);
  for (let a = 0; a < taille; a += PART) {
    const b = Math.min(taille, a + PART), cle = `${u}?part=${a / PART}`; let r = await c.match(cle);
    if (r) { const x = new Uint8Array(await r.arrayBuffer()); if (x.length === b - a) { o.set(x, a); recu += x.length; continue; } }
    r = await fetch(u, { headers: { Range: `bytes=${a}-${b - 1}` }, credentials: 'omit' }); if (!r.ok) throw new Error('HTTP ' + r.status);
    const entier = r.status === 200, l = r.body.getReader(); let i = entier ? 0 : a, dernier = 0;
    for (;;) { const { done, value } = await l.read(); if (done) break; if (i + value.length > taille) throw new Error('taille'); o.set(value, i); i += value.length; recu += value.length; if (recu - dernier > 2e6) { dernier = recu; postMessage({ recu }); } }
    if (i !== (entier ? taille : b)) throw new Error('coupé');
    for (let z = entier ? 0 : a; z < (entier ? taille : b); z += PART) await c.put(`${u}?part=${z / PART}`, new Response(o.slice(z, Math.min(taille, z + PART))));
    if (entier) break;
  }
  if (neuf) {
    const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', o))].map(x => x.toString(16).padStart(2, '0')).join('');
    if (h !== empreinte) { for (let z = 0; z < taille; z += PART) await c.delete(`${u}?part=${z / PART}`); throw new Error('empreinte'); }
    await c.put(sur, new Response('1'));
  }
  return o;
}
let pret;
const charger = () => pret ||= (async () => {
  recu = 0; const s = {}, ouvrir = async f => ort.InferenceSession.create(await fichier(f), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  s.voc = vocabulaire(new TextDecoder().decode(await fichier(FICHIERS.voc))); s.son = await ouvrir(FICHIERS.son); s.mots = await ouvrir(FICHIERS.mots); s.oreille = await ouvrir(FICHIERS.oreille);
  return s;
})().catch(e => { pret = null; throw e; });

const T = (type, v, dims) => new ort.Tensor(type, v, dims);
/** Un nombre entier dans le type que le modèle attend. */
const entier = (s, nom, n, dims) => s.inputMetadata.find(x => x.name === nom)?.type === 'int64' ? T('int64', BigInt64Array.of(BigInt(n)), dims) : T('int32', Int32Array.of(n), dims);
async function lire(s, son) {
  const f = await s.son.run({ waveforms: T('float32', son, [1, son.length]), waveforms_lens: T('int64', BigInt64Array.of(BigInt(son.length)), [1]) });
  const e = await s.oreille.run({ audio_signal: f.features, length: f.features_lens }), [, D, N] = e.outputs.dims, x = e.outputs.data, pas = Math.min(N, Number(e.encoded_lengths.data[0]));
  const vide = s.voc.length - 1, zero = () => T('float32', new Float32Array(1280), [2, 1, 640]), depart = [zero(), zero()];
  const mots = await decoder(pas, vide, async (t, mot, etat) => {
    const c = new Float32Array(D), h = etat || depart; for (let i = 0; i < D; i++) c[i] = x[i * N + t];
    const r = await s.mots.run({ encoder_outputs: T('float32', c, [1, D, 1]), targets: entier(s.mots, 'targets', mot, [1, 1]), target_length: entier(s.mots, 'target_length', 1, [1]), input_states_1: h[0], input_states_2: h[1] });
    return { sortie: r.outputs.data, etat: [r.output_states_1, r.output_states_2] };
  });
  return ecrire(mots, s.voc);
}
self.onmessage = async ({ data }) => {
  try {
    const s = await charger(); if (!data.son) return postMessage({ texte: '' });
    const l = couper(data.son), t = []; let i = 0;
    for (const x of l) { t.push(await lire(s, x)); postMessage({ part: ++i / l.length }); }
    postMessage({ texte: t.filter(Boolean).join(' ') });
  } catch (e) { postMessage({ erreur: String(e?.message || e) }); }
};
