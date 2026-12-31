/** La voix de Bob faite sur l'appareil : du texte au son, sans aucun service. Un modèle par langue, appris sur cette langue seule, pour un accent juste.
 *  Français : Pocket TTS (Kyutai), CC BY 4.0. Anglais : Phonon 31M (Gradium), Apache 2.0. Ce fichier ne télécharge rien (voix-locale.js) ; `ort` lui est donné. */

/** Coupe un texte en morceaux connus du modèle (Unigram) : le découpage le plus probable. Un signe inconnu passe en octets. */
export function decoupeur(json) {
  const m = json.model, id = new Map(m.vocab.map(([p], i) => [p, i])), note = m.vocab.map(v => v[1]), long = Math.max(...m.vocab.map(([p]) => [...p].length)), pire = Math.min(...note) - 10;
  const mot = w => {
    const c = [...w], n = c.length, b = Array(n + 1).fill(-Infinity), d = Array(n + 1); b[0] = 0;
    for (let i = 0; i < n; i++) for (let l = 1, s = ''; l <= long && i + l <= n; l++) {
      s += c[i + l - 1]; const k = id.get(s); if (k === undefined && l > 1) continue;
      const v = b[i] + (k === undefined ? pire : note[k]); if (v > b[i + l]) { b[i + l] = v; d[i + l] = [i, k, s]; }
    }
    const r = []; for (let i = n; i > 0; i = d[i][0]) r.unshift(d[i]);
    return r.flatMap(([, k, s]) => k !== undefined ? [k] : Array.from(new TextEncoder().encode(s), o => id.get(`<0x${o.toString(16).toUpperCase().padStart(2, '0')}>`) ?? m.unk_id));
  };
  return t => t.replace(/ /g, '▁').split(/(?=▁)/).flatMap(mot);
}

const UNITES = { fr: { '%': ' pour cent', '€': ' euros', '$': ' dollars', '&': ' et ', '+': ' plus ', '=': ' égale ', '@': ' arobase ' }, en: { '%': ' percent', '€': ' euros', '$': ' dollars', '&': ' and ', '+': ' plus ', '=': ' equals ', '@': ' at ' } };
/** Le texte tel que le modèle le dit bien : ni émoji, ni signe muet, une majuscule au début, un point à la fin. Vide s'il n'y a rien à dire. */
export function propre(t, l) {
  t = t.normalize('NFC').replace(/[\p{Extended_Pictographic}\u{fe0f}\u{200d}]/gu, ' ').replace(/[’‘´`]/g, "'").replace(/["“”„«»()[\]{}*_#|\\<>~^]/g, ' ').replace(/[–—→←•]/g, ', ').replace(/[:;]/g, ',').replace(/\//g, ' ');
  for (const [a, b] of Object.entries(UNITES[l])) t = t.replaceAll(a, b);
  t = t.replace(/…/g, '...').replace(/\s+/g, ' ').replace(/ ([,.!?])/g, '$1').replace(/([.!?]),/g, '$1').replace(/,+/g, ',').replace(/^[\s,.]+/, '').replace(/[\s,-]+$/, '');
  if (!/[\p{L}\p{N}]/u.test(t)) return '';
  return t[0].toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? '' : '.');
}

/** Nombres à virgule sur deux octets, comme le modèle les range. */
export function demi(o) {
  const u = new Uint16Array(o.buffer, o.byteOffset, o.byteLength / 2), r = new Float32Array(u.length);
  for (let i = 0; i < u.length; i++) { const s = u[i] >> 15 ? -1 : 1, e = u[i] >> 10 & 31, m = u[i] & 1023; r[i] = e === 31 ? m ? NaN : s * Infinity : e ? s * 2 ** (e - 15) * (1 + m / 1024) : s * 2 ** -14 * (m / 1024); }
  return r;
}
const hasard = (n, t) => Float32Array.from({ length: n }, () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random()) * Math.sqrt(t));
const trames = n => Math.ceil((n / 3 + 2) * 12.5);
export const DEBIT = 24000;

/** Pocket TTS en français. `f` : { principal, flux, decodeur, table, mots, plan }. */
export function kyutai(ort, f) {
  const T = (t, d, s) => new ort.Tensor(t, d, s), couper = decoupeur(f.mots), table = demi(f.table), D = 1024, plan = f.plan, N = plan.flow_layers.length, vide = T('float32', new Float32Array(0), [1, 0, D]);
  const suite = r => { const e = {}; for (let i = 0; i < N; i++) { e['cache_' + i] = r['out_cache_' + i]; e['offset_' + i] = r['out_offset_' + i]; } return e; };
  const neuf = () => Object.fromEntries(plan.mimi_states.map((e, i) => { const n = e.shape.reduce((a, b) => a * b, 1); return ['mimi_' + i, e.dtype === 'bool' ? T('bool', new Uint8Array(n).fill(1), e.shape) : e.dtype === 'int64' ? T('int64', new BigInt64Array(n), e.shape) : T('float32', new Float32Array(n), e.shape)]; }));
  return {
    /** La voix, prête à parler : l'état tout fait de Kyutai. */
    async voix(o) {
      const v = demi(o);
      const n = v.length / N, l = n / 2 / D, e = {}; for (let i = 0; i < N; i++) { e['cache_' + i] = T('float32', v.slice(i * n, (i + 1) * n), [2, 1, l, 16, 64]); e['offset_' + i] = T('int64', BigInt64Array.of(BigInt(l)), [1]); } return e;
    },
    async *dire(t, voix, fini = async () => false) {
      const ids = couper('▁' + t), txt = new Float32Array(ids.length * D); ids.forEach((k, i) => txt.set(table.subarray(k * D, (k + 1) * D), i * D));
      let e = suite(await f.principal.run({ sequence: T('float32', new Float32Array(0), [1, 0, 32]), text_embeddings: T('float32', txt, [1, ids.length, D]), ...voix })), x = new Float32Array(32).fill(NaN), son = neuf(), pris = [], fin = Infinity, premier = true;
      const rab = t.split(' ').length <= 4 ? 5 : 3;
      const sortir = async () => { const l = new Float32Array(pris.length * 32); pris.forEach((p, i) => l.set(p, i * 32)); pris = []; const r = await f.decodeur.run({ latent: T('float32', l, [1, l.length / 32, 32]), ...son }); for (const k in son) son[k] = r['out_' + k]; return r.audio.data; };
      for (let i = 0, max = trames(ids.length); i < max; i++) {
        if (await fini()) return;
        const r = await f.principal.run({ sequence: T('float32', x, [1, 1, 32]), text_embeddings: vide, ...e }); e = suite(r);
        if (fin === Infinity && i >= plan.min_frames_before_eos && r.eos_logit.data[0] > plan.eos_threshold) fin = i; if (i >= fin + rab) break;
        const b = hasard(32, plan.temperature), d = (await f.flux.run({ c: r.conditioning, s: T('float32', new Float32Array(1), [1, 1]), t: T('float32', Float32Array.of(1), [1, 1]), x: T('float32', b, [1, 32]) })).flow_dir.data;
        x = b.map((v, k) => v + d[k]); pris.push(x); if (pris.length === (premier ? 6 : 12)) { premier = false; yield await sortir(); }
      }
      if (pris.length && !await fini()) yield await sortir();
    },
  };
}

/** Phonon en anglais. `f` : { principal, decodeur, mots }. Il avance par huit trames, et le son se fait à la fin de la phrase. */
export function gradium(ort, f) {
  const T = (t, d, s) => new ort.Tensor(t, d, s), couper = decoupeur(f.mots), noms = f.principal.inputNames.filter(n => /\.(key|value)$/.test(n));
  return {
    async voix(o) { const v = new Float32Array(o.buffer.slice(o.byteOffset, o.byteOffset + o.byteLength)), n = v.length / 512, r = new Float32Array(v.length); for (let i = 0; i < n; i++) for (let k = 0; k < 512; k++) r[i * 512 + k] = v[k * n + i]; return r; },
    async *dire(t, voix, fini = async () => false) {
      const ids = couper('▁' + t), nv = voix.length / 512, max = trames(ids.length), rab = t.split(' ').length <= 4 ? 3 : 1; let passe = 0, fait = 0, fin = Infinity, lat;
      let e = { 'past_key_values.audio_latents': T('float32', new Float32Array(0), [1, 0, 32]), ...Object.fromEntries(noms.map(n => [n, T('float32', new Float32Array(0), [1, 8, 0, 64])])) };
      while (fait < Math.min(fin, max)) {
        if (await fini()) return;
        const l = 8 + (fait ? 0 : nv + ids.length), r = await f.principal.run({ input_ids: T('int64', BigInt64Array.from(fait ? [] : ids, BigInt), [1, fait ? 0 : ids.length]), audio_prompt_latents: T('float32', fait ? new Float32Array(0) : voix, [1, fait ? 0 : nv, 512]), position_ids: T('int64', BigInt64Array.from({ length: l }, (_, i) => BigInt(passe + i)), [1, l]), attention_mask: T('int64', new BigInt64Array(passe + l).fill(1n), [1, passe + l]), noise: T('float32', hasard(256, .3), [1, 8, 32]), ...e });
        for (const n of Object.keys(e)) e[n] = r[n.replace('past_key_values', 'present')];
        passe += l; lat = r.audio_latents; const k = fin === Infinity ? r.eos_logits.data.findIndex(v => v > 4) : -1; if (k >= 0) fin = fait + k + rab + 1; fait += 8;
      }
      if (await fini()) return; const n = Math.min(fait, fin, max), r = await f.decodeur.run({ audio_latents: lat, num_frames: T('int64', BigInt64Array.of(BigInt(n)), [1]) }); yield r.audio_values.data.slice(0, n * 1920);
    },
  };
}
