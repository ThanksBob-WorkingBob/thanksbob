// Transcription de la voix sur l'appareil (Whisper), dans un fil à part.
const d = new URL('../moteur/ecoute/', import.meta.url).href;
// Bibliothèque officielle, version figée : refusée si son empreinte change. Gardée ensuite pour le hors ligne.
const BIBLIO = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
const EMPREINTE = 'sha384-xFDNfwR3J/vPYzGjMr1VSM8LHIcA+ii2Ha4x+6WAuISKpT9I0dxgF/mVQW+I0kSd';
let biblio;
const charger = () => biblio ||= (async () => {
  const c = await caches.open('thanksbob-moteur-1');
  let r = await c.match(BIBLIO);
  if (!r) { r = await fetch(BIBLIO, { integrity: EMPREINTE, credentials: 'omit' }); if (!r.ok) throw new Error('HTTP ' + r.status); await c.put(BIBLIO, r.clone()); }
  const u = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'text/javascript' }));
  const { pipeline, env } = await import(u);
  env.allowLocalModels = false;
  env.backends.onnx.wasm.wasmPaths = { mjs: d + 'ort-wasm-simd-threaded.mjs', wasm: d + 'ort-wasm-simd-threaded.wasm' };
  env.backends.onnx.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
  return pipeline;
})().catch(e => { biblio = null; throw e; });

let modele, nom;
self.onmessage = async ({ data }) => {
  try {
    if (nom !== data.modele) {
      const octets = {}, pipeline = await charger();
      modele = await pipeline('automatic-speech-recognition', data.modele, { device: 'wasm', dtype: 'q8', progress_callback: p => {
        if (p.status !== 'progress' || !p.file.endsWith('.onnx')) return;
        octets[p.file] = p.loaded; postMessage({ recu: Object.values(octets).reduce((a, b) => a + b, 0) });
      } });
      nom = data.modele;
    }
    // Par tranches de 29 s, pour montrer l'avancée.
    const n = 29 * 16000;
    let texte = '';
    for (let i = 0; i < data.son.length; i += n) {
      const r = await modele(data.son.subarray(i, i + n), { task: 'transcribe', ...data.langue ? { language: data.langue } : {} });
      texte += r.text.trim() + ' ';
      postMessage({ part: Math.min(1, (i + n) / data.son.length) });
    }
    postMessage({ texte: texte.trim() });
  } catch (e) { postMessage({ erreur: String(e?.message || e) }); }
};
