// Transcription de la voix sur l'appareil (Whisper), dans un fil à part : rien de lourd ne tourne dans la page.
import { boucle, cause, jugement, langueDite, parole, radote, recoudre, sansRadotage, tranches, vraie } from './parole.js';
const d = new URL('../moteur/ecoute/', import.meta.url).href;
// Bibliothèque officielle, version figée : refusée si son empreinte change. Gardée ensuite pour le hors ligne.
const BIBLIO = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
const EMPREINTE = 'sha384-xFDNfwR3J/vPYzGjMr1VSM8LHIcA+ii2Ha4x+6WAuISKpT9I0dxgF/mVQW+I0kSd';
// Ce qui vient d'Internet passe par ici : compté (on ne parle d'installation que si elle a lieu), redemandé deux fois
// si le serveur est débordé, et la raison d'un échec est retenue pour la dire.
const va = self.fetch.bind(self), attendre = ms => new Promise(ok => setTimeout(ok, ms));
let venus = 0, panne = '';
const reseau = async (u, o) => {
  const adr = String(u?.url || u); if (!adr.startsWith('https:')) return va(u, o);
  for (let i = 0; ; i++) {
    let r; try { r = await va(u, o); } catch (e) { panne ||= 'reseau'; throw e; }
    if (r.status !== 429 && r.status < 500) { if (!r.ok && r.status !== 404) panne = 'refus'; else if (r.ok && adr.includes('.onnx')) venus++; return r; }
    if (i === 2) { panne = 'occupe'; return r; }
    postMessage({ attente: i + 1 }); await attendre(1500 * 3 ** i);
  }
};
let biblio;
const charger = () => biblio ||= (async () => {
  const c = await caches.open('thanksbob-moteur-2');
  let r = await c.match(BIBLIO);
  if (!r) {
    // Le fichier arrive mais n'est pas le bon : on le dit, au lieu de parler de connexion.
    try { r = await reseau(BIBLIO, { integrity: EMPREINTE, credentials: 'omit' }); } catch (e) { if (await va(BIBLIO, { credentials: 'omit' }).then(x => x.ok, () => false)) panne = 'empreinte'; throw e; }
    if (!r.ok) throw new Error('HTTP ' + r.status); await c.put(BIBLIO, r.clone());
  }
  const u = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'text/javascript' }));
  const T = await import(u);
  T.env.allowLocalModels = false; T.env.fetch = reseau;
  T.env.backends.onnx.wasm.wasmPaths = { mjs: d + 'ort-wasm-simd-threaded.mjs', wasm: d + 'ort-wasm-simd-threaded.wasm' };
  T.env.backends.onnx.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
  return T;
})().catch(e => { biblio = null; throw e; });

let modele, nom, T, J, vu;
/** Ouvre le modèle. Gardé abîmé sur l'appareil, il est effacé et repris une fois. */
const installer = async (m, repris) => {
  if (nom === m) return; modele = null; nom = ''; panne = ''; venus = 0;
  T = await charger(); const octets = {};
  const ouvrir = () => T.pipeline('automatic-speech-recognition', m, { device: 'wasm', dtype: 'q8', progress_callback: p => {
    if (p.status !== 'progress' || !p.file.endsWith('.onnx') || !venus) return;
    octets[p.file] = p.loaded; postMessage({ recu: Object.values(octets).reduce((a, b) => a + b, 0) });
  } });
  try { modele = await ouvrir(); } catch (e) {
    if (panne || venus || repris || cause(e) === 'memoire') throw e;
    // La bibliothèque garde en mémoire ce qu'elle a lu : après l'effacement, c'est un fil neuf qui reprend (app.js le relance).
    const c = await caches.open('transformers-cache'); for (const k of await c.keys()) if (k.url.includes('/' + m + '/')) await c.delete(k);
    throw Object.assign(e, { reprise: true });
  }
  const g = modele.model.generation_config, tk = modele.tokenizer, id = t => tk.convert_tokens_to_ids ? tk.convert_tokens_to_ids([t])[0] : tk.model.tokens_to_ids.get(t);
  J = { debut: g.decoder_start_token_id, muet: id('<|nospeech|>') ?? id('<|nocaptions|>'), langues: Object.entries(g.lang_to_id).map(([k, i]) => [k.slice(2, -2), i]), ecrire: g.task_to_id.transcribe, sansTemps: g.no_timestamps_token_id, interdits: g.suppress_tokens || [], fin: Array.isArray(g.eos_token_id) ? g.eos_token_id[0] : g.eos_token_id };
  nom = m;
};
const chance = (d, i) => { let mx = -Infinity; for (const x of d) if (x > mx) mx = x; let s = 0; for (const x of d) s += Math.exp(x - mx); return i == null ? -Math.log(s) : Math.exp(d[i] - mx) / s; };
const seul = (d, i) => { d.fill(-Infinity); d[i] = 0; };
/** Le moteur part du tout début : on lit ce qu'il pense du son (pas de voix ? quelle langue ?) avant de lui faire écrire le texte,
 *  toujours dans la langue parlée, jamais traduit. On l'arrête s'il tourne en rond. */
const garde = () => new (class extends T.LogitsProcessor {
  _call(ids, logits) {
    const d = logits[0].data, n = ids[0].length;
    if (n === 1) {
      vu.muet = J.muet == null ? 0 : chance(d, J.muet);
      const l = J.langues.map(([k, i]) => [k, d[i]]).sort((a, b) => b[1] - a[1]); let s = 0; for (const [, x] of l) s += Math.exp(x - l[0][1]);
      vu.langue = vu.voulue || langueDite(l.slice(0, 3).map(([k, x]) => [k, Math.exp(x - l[0][1]) / s]), vu.repli);
      seul(d, (J.langues.find(x => x[0] === vu.langue) || J.langues.find(x => x[0] === 'en'))[1]);
    } else if (n === 2) seul(d, J.ecrire); else if (n === 3) seul(d, J.sansTemps);
    else {
      for (const i of J.interdits) d[i] = -Infinity;
      if (boucle(ids[0].slice(4))) { vu.tourne = true; seul(d, J.fin); } else { vu.sur += chance(d); vu.n++; }
    }
    return logits;
  }
})();
/** Une tranche de trente secondes au plus. Rend { t, j ('rien', 'doute' ou ''), langue, tourne }. */
const une = async (son, voulue, repli, max) => {
  vu = { muet: 0, sur: 0, n: 0, tourne: false, voulue, repli, langue: '' };
  const { input_features } = await modele.processor(son), l = new T.LogitsProcessorList(); l.push(garde());
  const r = await modele.model.generate({ inputs: input_features, decoder_input_ids: [J.debut], logits_processor: l, suppress_tokens: null, begin_suppress_tokens: null, max_new_tokens: max || Math.min(224, 24 + Math.ceil(son.length / 1600)) });
  const t = modele.tokenizer.batch_decode(r, { skip_special_tokens: true })[0].trim();
  const sur = vu.n ? vu.sur / vu.n : 0, j = jugement({ muet: vu.muet, sur, n: vu.n }); if (j) console.info('écoute', j, +vu.muet.toFixed(2), +sur.toFixed(2), vu.n);
  return { t, j, langue: vu.langue, tourne: vu.tourne };
};
/** Une tranche où le moteur a tourné en rond se reprend en deux moitiés ; ce qui tourne encore n'est dit qu'une fois. */
const reprise = async (s, voulue, repli) => {
  let t = ''; for (const y of tranches(s, Math.max(4, Math.ceil(s.length / 32000) + 2))) { const q = await une(s.subarray(y.a, y.b), voulue, repli); if (q.j !== 'rien') t = y.double ? recoudre(t, q.t) : t + ' ' + q.t; }
  return sansRadotage(t);
};

self.onmessage = async ({ data }) => {
  try {
    if (nom !== data.modele) { postMessage({ prepare: 1 }); await installer(data.modele, data.repris); }
    // Sans son : seulement se tenir prêt. Un premier passage à vide évite que la première phrase paie la mise en route.
    if (!data.son) { if (data.chauffe) await une(new Float32Array(8000), 'en', 'en', 1); return postMessage({ texte: '', pret: 1 }); }
    let texte = '', doute = false, langue = '', passes = 0; const t0 = performance.now();
    for (const x of tranches(data.son)) {
      const s = data.son.subarray(x.a, x.b), p = parole(s);
      // Sans voix, rien n'est demandé au moteur : il inventerait une phrase.
      if (p.parle) {
        let r = await une(s, data.langue, data.repli || 'en'); passes++;
        if (r.j !== 'rien' && (r.tourne || radote(r.t))) r = { ...r, t: await reprise(s, data.langue, data.repli || 'en'), j: 'doute' };
        const t = r.j === 'rien' ? '' : vraie(r.t);
        if (t) { texte = x.double ? recoudre(texte, t) : (texte + ' ' + t).trim(); doute ||= r.j === 'doute' || !p.sur; langue ||= r.langue; }
      }
      postMessage({ part: Math.min(1, x.b / data.son.length) });
    }
    // `ms` : le temps d'un passage du moteur, pour dire à la personne que son appareil peinerait moins avec un modèle plus petit.
    postMessage({ texte, doute, langue, ms: passes ? Math.round((performance.now() - t0) / passes) : 0 });
  } catch (e) {
    if (e.reprise) return postMessage({ reprise: { ...data, repris: 1 } }, data.son ? [data.son.buffer] : []);
    console.error(e); postMessage({ erreur: String(e?.message || e), cause: panne || cause(e, navigator.onLine !== false) }); }
};
