// La voix téléchargée, dans un fil à part : l'écran ne se fige jamais. Le modèle vient une fois d'Internet, puis tout se fait ici, sans rien envoyer.
import * as ort from '../moteur/ecoute/ort.wasm.min.mjs';
import { telecharger } from './morceaux.js';
import { CACHE, MODELES, VOIX } from './voix-liste.js';
import { gradium, kyutai, propre } from './voix-moteur.js';

const d = new URL('../moteur/ecoute/', import.meta.url).href;
ort.env.wasm.wasmPaths = { mjs: d + 'ort-wasm-simd-threaded.mjs', wasm: d + 'ort-wasm-simd-threaded.wasm' };
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;

let recu = 0, dernier = 0;
const compte = n => { recu += n; if (recu - dernier > 1e6) { dernier = recu; postMessage({ recu }); } };
const prendre = (l, x) => telecharger(CACHE, MODELES[l].racine + x[0], x[1], x[2], compte);
const json = o => JSON.parse(new TextDecoder().decode(o));
const session = (o, x, nom) => ort.InferenceSession.create(o, { executionProviders: ['wasm'], graphOptimizationLevel: 'all', ...x ? { externalData: [{ path: nom.split('/').at(-1), data: x }] } : {} });
const moteurs = {}, voix = {};
const moteur = l => moteurs[l] ||= (async () => {
  recu = dernier = 0; const f = MODELES[l].f, o = {}; for (const k in f) o[k] = await prendre(l, f[k]);
  if (l === 'fr') return kyutai(ort, { principal: await session(o.principal), flux: await session(o.flux), decodeur: await session(o.decodeur), table: o.table, mots: json(o.mots), plan: json(o.plan) });
  return gradium(ort, { principal: await session(o.principal, o.principal2, f.principal2[0]), decodeur: await session(o.decodeur, o.decodeur2, f.decodeur2[0]), mots: json(o.mots) });
})().catch(e => { delete moteurs[l]; throw e; });
const voixDe = v => voix[v] ||= (async () => { const { l, f } = VOIX[v], m = await moteur(l); return m.voix(await prendre(l, f)); })().catch(e => { delete voix[v]; throw e; });

// Un calcul occupe le fil : entre deux pas, on laisse passer un message, pour s'arrêter aussitôt que la personne coupe.
const tour = new MessageChannel(); let suite; tour.port1.onmessage = () => suite?.(); const souffle = () => new Promise(ok => { suite = ok; tour.port2.postMessage(0); });
let coupe = 0, file = Promise.resolve();
self.onmessage = ({ data: { n, prendre: l, dire, voix: v, stop } }) => {
  if (stop) { coupe = Math.max(coupe, stop); return; }
  file = file.then(async () => {
    const arret = async () => { if (n <= coupe) return true; await souffle(); return n <= coupe; };
    try {
      if (l) for (const k in VOIX) { if (VOIX[k].l === l) await voixDe(k); }
      else if (!await arret()) { const e = await voixDe(v), m = await moteur(VOIX[v].l), t = propre(dire, VOIX[v].l); if (t) for await (const son of m.dire(t, e, arret)) { const s = son.slice(); postMessage({ n, son: s }, [s.buffer]); } }
      postMessage({ n, fin: 1 });
    } catch (e) { postMessage({ n, erreur: String(e?.message || e) }); }
  });
};
