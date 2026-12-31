// Les images et les documents joints : reconnaître un fichier à son contenu, savoir quelles IA voient, préparer une image, partager la place entre plusieurs documents.
import { L } from './langue.js';

/** Le vrai format d'une image, d'après ses premiers octets : ni son nom ni son type ne comptent. '' : ce n'en est pas une. */
export function genre(o) {
  const d = String.fromCharCode(...o.subarray(0, 16)), f = d.slice(4, 8) === 'ftyp' ? d.slice(8) : '';
  return d.startsWith('\x89PNG') ? 'png' : d.startsWith('\xff\xd8\xff') ? 'jpeg' : d.startsWith('GIF8') ? 'gif' : d.startsWith('RIFF') && d.slice(8, 12) === 'WEBP' ? 'webp' : /^avi[fs]/.test(f) ? 'avif'
    : /hei|mif1|msf1|hev/.test(f) ? 'heic' : d.startsWith('II*\0') || d.startsWith('MM\0*') ? 'tiff' : d.startsWith('BM') && o.length > 26 && !o[6] && !o[7] && !o[8] && !o[9] ? 'bmp' : '';
}

// Les familles qui ne lisent que du texte. Une IA inconnue est tenue pour capable : si elle refuse l'image, l'application le retient (app.js, `sansvue`).
const TEXTE = [/deepseek(?!.*(vl|ocr|janus|vision))/, /gpt-oss|gpt-3|gpt-4(-\d{4}|$)|\bo1-mini|\bo3-mini/, /codestral|mixtral|mistral-?(7b|nemo)|open-mistral|^mistral(:7b|:latest|$)/, /llama-?[12](?!\d)|codellama|llama-?3(?!\.2.*(vision|11b|90b))/,
  /qwen-?(1\.5|2|2\.5|3)(?![.\d])(?!.*(vl|omni))|qwq|coder/, /\bphi-?[1-4](?!.*(vision|multimodal))/, /gemma-?2?(:|$|-\d+b)/, /kimi-k2(?!\.[5-9])/, /glm-4(?!.*\dv)/, /minimax-m[12]/, /command-(r|a(?!-vision))/, /granite(?!.*vision)/, /olmo|smollm(?!.*vl)|allam|groq\/compound/, /grok-(3|code|2(?!-vision))/, /nemotron(?!.*(vl|omni))/];
/** Cette IA voit-elle les images ? D'après son nom, quand son fournisseur ne le dit pas. */
export const voit = id => { const n = String(id || '').toLowerCase(); return !TEXTE.some(r => r.test(n)); };
/** Ce que la liste d'un fournisseur en dit : 1, 0, ou rien. */
export const vueDite = m => { const l = m.architecture?.input_modalities || m.input_modalities, c = m.capabilities; return Array.isArray(l) ? +l.includes('image') : typeof c?.vision === 'boolean' ? +c.vision : Array.isArray(c) && c.length ? +c.some(x => /multimodal|vision|image/i.test(x)) : undefined; };
/** Le fournisseur a refusé la demande parce que cette IA ne lit pas les images. Une image trop lourde ou abîmée est une autre panne. */
export const refusVue = e => (!e.status || e.status >= 400 && ![401, 402, 403, 429].includes(e.status)) && (m => /image|vision|multi-?modal|mmproj/i.test(m) && /support|unknown variant|expected|mmproj|does not (accept|have)|do(es)?n['’]t|cannot|can['’]t|only.*text|missing|not a (vision|multimodal)/i.test(m) && !/too (large|big)|exceed|could not process|dimension|decode|corrupt|base64|format/i.test(m))(String(e.error?.error?.message || e.recu || e.message || ''));

/** Dimensions d'une image donnée à l'IA : `cote` au plus. Une image minuscule reçoit une marge blanche, car plusieurs IA refusent moins de 32 points. */
/** Images au plus par message, et en tout dans ce qui repart avec la discussion (demande du propriétaire). Un fournisseur peut en accepter moins : `maxIms` (app.js). */
export const MAX_IMAGES = 30;
export const tailles = (l, h, cote) => { const k = Math.min(1, cote / Math.max(l, h)), w = Math.max(1, Math.round(l * k)), v = Math.max(1, Math.round(h * k)); return { w, h: v, W: Math.max(32, w), H: Math.max(32, v) }; };

/** Partage `limite` caractères entre des documents [[nom, texte]] : les courts passent entiers, les longs gardent leur début, et c'est écrit. Rend { texte, coupes }. */
export function partager(docs, limite) {
  const parts = new Map(); let reste = limite, n = docs.length;
  for (const d of [...docs].sort((a, b) => a[1].length - b[1].length)) { const p = Math.min(d[1].length, Math.floor(reste / n--)); parts.set(d, p); reste -= p; }
  const coupes = [], l = docs.map(d => { const p = parts.get(d), t = p < d[1].length ? (coupes.push(d[0]), L`[Seul le début est joint : ${p} caractères sur ${d[1].length}.]` + '\n' + d[1].slice(0, p)) : d[1]; return docs.length > 1 ? L`Fichier « ${d[0]} »\n` + t : t; });
  return { texte: l.join('\n\n'), coupes };
}

/**
 * Les images qui repartent avec la discussion : celles du dernier message, toutes, puis les plus récentes, `max` au plus en tout. Rend, pour chaque message, { ims, note }.
 * `lire(cle)` : l'image, si elle est sur cet appareil. `max` 0 : l'IA ne lit que du texte.
 */
export function porter(ms, max, lire) {
  const r = new Map(); let place = max, premier = true;
  for (const g of ms.filter(g => g.me && g.im).reverse()) {
    const cles = [g.im, ...g.imgs || []], la = cles.map(lire).filter(Boolean), n = premier && g === ms.findLast(x => x.me) && max > 1 ? la.length : Math.min(place, la.length), ims = la.slice(0, Math.max(0, n)), hors = cles.length - ims.length;
    place -= ims.length; premier = false;
    r.set(g, { ims, note: !hors ? '' : '\n\n' + (!max ? L`[Images jointes à ce message et non transmises : ${hors}. Cette IA ne lit que du texte.]` : la.length < cles.length ? L`[Images jointes à ce message, absentes de cet appareil : ${hors}.]` : L`[Images jointes à ce message et non renvoyées : ${hors}. Seules les plus récentes repartent.]`) });
  }
  return r;
}

/** Une pièce jointe sous sa forme complète : { docs: [[nom, texte]], images: [{ nom, b, lu }], parle, son }. Certaines n'ont qu'un texte et une image (design.js). */
export const pieceEntiere = p => ({ parle: p?.parle, son: p?.son, docs: p?.docs || (p?.texte ? [[p.nom, p.texte]] : []), images: p?.images || (p?.image ? [{ nom: p.nom, b: p.image, lu: '' }] : []) });

const jpeg = c => c.convertToBlob ? c.convertToBlob({ type: 'image/jpeg', quality: .9 }) : new Promise((ok, non) => c.toBlob(b => b ? ok(b) : non(new Error('format')), 'image/jpeg', .9));
const toile = (w, h) => { if (globalThis.OffscreenCanvas) return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
/** Met une image à la taille voulue, sur fond blanc, en JPEG : le seul format que toutes les IA lisent. `i` : une image décodée. */
export function dessiner(i, cote) {
  const t = tailles(i.width || i.naturalWidth, i.height || i.naturalHeight, cote), c = toile(t.W, t.H), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, t.W, t.H); g.imageSmoothingQuality = 'high'; g.drawImage(i, (t.W - t.w) >> 1, (t.H - t.h) >> 1, t.w, t.h);
  return jpeg(c);
}
async function heic(octets) {
  const lib = (await import('../moteur/heic.js')).default(), im = new (await lib).HeifDecoder().decode(octets)[0];
  if (!im) throw new Error('format');
  const w = im.get_width(), h = im.get_height(), c = toile(w, h), g = c.getContext('2d'), d = g.createImageData(w, h);
  await new Promise((ok, non) => im.display(d, r => r ? ok() : non(new Error('format'))));
  g.putImageData(d, 0, 0);
  return c;
}
/** Lit et réduit une image. Le navigateur d'abord ; une photo d'iPhone qu'il ne connaît pas passe par libheif. */
export async function convertir(blob, cote, type) {
  let i;
  try { i = await createImageBitmap(blob); }
  catch (e) { if (type !== 'heic') throw new Error('format'); i = await heic(new Uint8Array(await blob.arrayBuffer())); }
  try { return await dessiner(i, cote); } finally { i.close?.(); }
}

// Une grande image prend plusieurs secondes à lire : cela se fait à côté (photo-tache.js), et la page reste vive.
let tache = null, n = 0; const attentes = new Map();
const ouvrir = () => {
  if (tache !== null) return tache; if (!globalThis.Worker || !globalThis.OffscreenCanvas) return tache = 0;
  try { tache = new Worker(new URL('./photo-tache.js', import.meta.url), { type: 'module' }); } catch { return tache = 0; }
  tache.onmessage = e => { const a = attentes.get(e.data.n); attentes.delete(e.data.n); e.data.b ? a?.ok(e.data.b) : a?.non(new Error('format')); };
  tache.onerror = e => { e.preventDefault?.(); tache?.terminate(); tache = 0; for (const a of attentes.values()) a.ici(); attentes.clear(); };
  return tache;
};
/** Une image prête pour l'IA : JPEG, `cote` points au plus. */
export const preparer = (blob, cote, type) => { const t = ouvrir(); return !t ? convertir(blob, cote, type) : new Promise((ok, non) => { attentes.set(++n, { ok, non, ici: () => convertir(blob, cote, type).then(ok, non) }); t.postMessage({ n, blob, cote, type }); }); };
