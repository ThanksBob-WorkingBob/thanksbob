// Lecture des documents, entièrement sur l'appareil.
import { HM, L, REGION } from './langue.js';
import { MAX_IMAGES, dessiner, genre, preparer } from './photo.js';

let ocr;
/** Lit le texte d'une image. Renvoie '' si elle n'en contient pas vraiment. */
export async function texteDe(image) {
  ocr ||= import('../moteur/ocr/tesseract.js').then(({ default: T }) => {
    const d = new URL('../moteur/ocr/', import.meta.url).href;
    return T.createWorker('fra', 1, { workerPath: d + 'worker.js', corePath: d.slice(0, -1), langPath: d.slice(0, -1), workerBlobURL: false });
  });
  try {
    const { data } = await (await ocr).recognize(image);
    return data.confidence >= 60 && data.text.trim().length >= 25 ? data.text.trim() : '';
  } catch (e) { console.error(e); ocr = null; return ''; }
}

const MAX = 60000;
const xml = t => new DOMParser().parseFromString(t, 'application/xml');
const noms = (n, ...l) => [...n.getElementsByTagName('*')].filter(e => l.includes(e.localName));
const paragraphes = (d, p, sauts = {}) => noms(d, p).map(e => [...e.getElementsByTagName('*')].map(x => x.localName === 't' ? x.textContent : sauts[x.localName] || '').join('')).join('\n');
const rang = f => +(/(\d+)\.\w+$/.exec(f)?.[1] || 0);
const pageHtml = t => { const d = new DOMParser().parseFromString(t, 'text/html'); d.querySelectorAll('style,script,head').forEach(x => x.remove()); d.querySelectorAll('p,div,br,li,tr,h1,h2,h3,h4').forEach(x => x.append('\n')); return d.body.textContent.replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n\s*/g, '\n').trim(); };

function decoder(o) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(o); } catch {}
  if (o[0] === 255 && o[1] === 254) return new TextDecoder('utf-16le').decode(o);
  return new TextDecoder('windows-1252').decode(o);
}
const estTexte = t => { const e = t.slice(0, 4000); return (e.match(/[\u0000-\u0008\u000e-\u001f\ufffd]/g) || []).length <= e.length / 200; };

// Excel : valeurs affichées, dates comprises.
function tableur(z, lireF) {
  const cl = xml(lireF('xl/workbook.xml')), liens = Object.fromEntries(noms(xml(lireF('xl/_rels/workbook.xml.rels')), 'Relationship').map(r => [r.getAttribute('Id'), r.getAttribute('Target').replace(/^\/?(xl\/)?/, 'xl/')]));
  const mots = z['xl/sharedStrings.xml'] ? noms(xml(lireF('xl/sharedStrings.xml')), 'si').map(s => noms(s, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('')) : [];
  const st = z['xl/styles.xml'] && xml(lireF('xl/styles.xml')), codes = st ? Object.fromEntries(noms(st, 'numFmt').map(n => [n.getAttribute('numFmtId'), n.getAttribute('formatCode')])) : {};
  const formats = st ? noms(st, 'cellXfs').flatMap(c => noms(c, 'xf')).map(x => { const n = +x.getAttribute('numFmtId'); return n >= 14 && n <= 17 || n === 22 || /[dy]/i.test((codes[n] || '').replace(/"[^"]*"|\[[^\]]*\]/g, '')); }) : [];
  const base1904 = noms(cl, 'workbookPr')[0]?.getAttribute('date1904') === '1' ? 1462 : 0;
  let t = '';
  for (const f of noms(cl, 'sheet')) {
    const c = liens[f.getAttribute('r:id')];
    if (!z[c]) continue;
    t += L`Feuille « ${f.getAttribute('name')} »\n`;
    for (const l of noms(xml(lireF(c)), 'row')) {
      const r = [];
      for (const x of noms(l, 'c')) {
        const col = [...(x.getAttribute('r') || '').replace(/\d/g, '')].reduce((n, k) => n * 26 + k.charCodeAt(0) - 64, 0) - 1, v = noms(x, 'v')[0]?.textContent, ty = (x.getAttribute('t') || '').replace(/^n$/, '');
        r[col < 0 ? r.length : col] = ty === 's' ? mots[v] : ty === 'inlineStr' ? noms(x, 't').map(y => y.textContent).join('') : ty === 'b' ? v === '1' ? 'vrai' : 'faux' : v && !ty && formats[x.getAttribute('s')] ? new Date(Math.round((+v + base1904 - 25569) * 864e5)).toLocaleDateString(REGION, { timeZone: 'UTC' }) : v && !ty ? String(+(+v).toPrecision(12)).replace('.', ',') : v || '';
      }
      if (r.some(Boolean)) t += Array.from(r, y => y ?? '').join(' | ') + '\n';
      if (t.length > MAX) return t;
    }
    t += '\n';
  }
  return t;
}

async function archive(octets, cote, transcrire, o) {
  const { unzipSync, strFromU8 } = await import('../moteur/zip.js');
  let total = 0;
  const z = unzipSync(octets, { filter: f => (total += f.originalSize) < 4e8 }), l = Object.keys(z), lireF = n => strFromU8(z[n]);
  const tri = re => l.filter(n => re.test(n)).sort((a, b) => rang(a) - rang(b));
  const vues = async re => o.photos ? (await Promise.all(tri(re).slice(0, MAX_PAGES).map(n => preparer(new Blob([z[n]]), cote, genre(z[n])).catch(() => null)))).filter(Boolean) : [];
  // Un document fait seulement d'images (pages scannées collées dans Word) : ce sont elles qui comptent.
  const ou = async (texte, re) => texte.trim().length > 40 ? { texte: (n => n ? L`[Ce document contient aussi des images, non jointes : ${n}.]` + '\n' : '')(tri(re).length) + texte } : { texte, images: await vues(re) };
  if (z['word/document.xml']) return ou(tri(/^word\/(document|footnotes|header\d+|footer\d+)\.xml$/).sort((a, b) => b.includes('document') - a.includes('document')).map(n => paragraphes(xml(lireF(n)), 'p', { tab: '\t', br: '\n' })).join('\n'), /^word\/media\/.*\.(png|jpe?g|gif|webp|bmp)$/i);
  if (z['xl/workbook.xml']) return { texte: tableur(z, lireF) };
  if (z['ppt/presentation.xml']) return ou(tri(/^ppt\/slides\/slide\d+\.xml$/).map((n, i) => `${L`Diapositive ${i + 1}\n`}${paragraphes(xml(lireF(n)), 'p')}`).join('\n\n'), /^ppt\/media\/.*\.(png|jpe?g|gif|webp|bmp)$/i);
  if (z['content.xml']) return { texte: noms(xml(lireF('content.xml')), 'p', 'h').map(e => e.textContent).join('\n') };
  const livre = tri(/\.x?html?$/i);
  if (z['META-INF/container.xml'] && livre.length) return { texte: livre.map(n => pageHtml(lireF(n))).join('\n\n') };
  let texte = ''; const images = [], tout = l.filter(n => !/\/$|^__MACOSX|(^|\/)\./.test(n));
  for (const n of tout.slice(0, MAX_IMAGES)) {
    try { const r = await lire(new File([z[n]], n), cote, transcrire, o.photos && o); const t = r.texte || r.lu; if (r.images && !r.lu) images.push(...r.images); if (t) texte += L`Fichier « ${n} »\n${t}\n\n`; else texte += L`Fichier « ${n} » : image\n`; } catch { texte += L`Fichier « ${n} » : illisible\n`; }
    if (texte.length > MAX) break;
  }
  if (tout.length > MAX_IMAGES) texte += L`[Seuls les ${MAX_IMAGES} premiers fichiers sur ${tout.length} sont lus.]`;
  return { texte, images };
}

const agenda = t => {
  const l = t.replace(/\r?\n[ \t]/g, '').split('BEGIN:VEVENT').slice(1).map(e => {
    const v = k => new RegExp('^' + k + '[^:\\n]*:(.*)$', 'm').exec(e)?.[1].trim().replace(/\\n/gi, ' ').replace(/\\(.)/g, '$1') || '', d = v('DTSTART'), m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)\d\d(Z)?)?/.exec(d);
    if (!m) return null;
    const q = m[6] ? new Date(Date.UTC(m[1], m[2] - 1, m[3], m[4], m[5])) : new Date(m[1], m[2] - 1, m[3], m[4] || 0, m[5] || 0);
    return { q, r: v('RRULE'), x: `${q.toLocaleString(REGION, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', ...m[4] ? { ...HM() } : {} })} : ${v('SUMMARY') || L`Sans titre`}${v('LOCATION') ? ', ' + v('LOCATION') : ''}${v('RRULE') ? ` ${L`(se répète)`}` : ''}` };
  }).filter(Boolean).sort((a, b) => a.q - b.q);
  const hier = Date.now() - 864e5, aVenir = l.filter(e => e.r || e.q > hier);
  return `${L`Rendez-vous du calendrier`}\n` + (aVenir.length ? aVenir : l).map(e => e.x).join('\n');
};

// Mail enregistré (.eml)
const qp = t => t.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, (m, h) => String.fromCharCode(parseInt(h, 16)));
const brut = (t, enc, jeu) => { let b = t; if (/base64/i.test(enc)) b = atob(t.replace(/[^\w+/=]/g, '')); else if (/quoted/i.test(enc)) b = qp(t); const o = Uint8Array.from(b, c => c.charCodeAt(0)); try { return new TextDecoder(jeu || 'utf-8').decode(o); } catch { return decoder(o); } };
const entete = t => t.replace(/\?=\s+=\?/g, '?==?').replace(/=\?([^?]+)\?([BQ])\?([^?]*)\?=/gi, (m, j, e, x) => brut(e.toUpperCase() === 'Q' ? x.replace(/_/g, ' ') : x, e.toUpperCase() === 'Q' ? 'quoted' : 'base64', j));
const mail = t => {
  const i = t.search(/\r?\n\r?\n/), h = t.slice(0, i).replace(/\r?\n[ \t]+/g, ' '), c = t.slice(i).trim(), v = k => new RegExp('^' + k + ':\\s*(.*)$', 'im').exec(h)?.[1].trim() || '', ty = v('Content-Type'), b = /boundary="?([^";]+)/i.exec(ty)?.[1];
  let corps = '';
  if (b) { const p = c.split('--' + b).slice(1, -1).map(x => mail(x.replace(/^\r?\n/, ''))); corps = (p.find(x => x.ty.startsWith('text/plain') && x.corps) || p.find(x => x.corps))?.corps || ''; }
  else if (!ty || /^text\//i.test(ty)) { corps = brut(c, v('Content-Transfer-Encoding'), /charset="?([^";\s]+)/i.exec(ty)?.[1]); if (/html/i.test(ty)) corps = pageHtml(corps); }
  return { ty: ty.toLowerCase() || 'text/plain', corps, tete: ['From', 'To', 'Date', 'Subject'].map(k => `${{ From: L`De`, To: L`À`, Date: 'Date', Subject: L`Objet` }[k]} : ${entete(v(k))}`).join('\n') };
};

/** Une image : prête pour une IA qui voit, avec son texte (`lu`) si `o.ocr` le demande. */
async function photo(source, cote, o, type) {
  const de = c => source instanceof Blob ? preparer(source, c, type) : dessiner(source, c);
  if (o.ocr) { const lu = await texteDe(await de(2200)); return { images: [await de(cote)], lu }; }
  return { images: [await de(cote)] };
}

/** Son d'un fichier audio ou vidéo, en mono 16 kHz. */
async function son(octets) {
  const b = await new OfflineAudioContext(1, 16000, 16000).decodeAudioData(octets.slice().buffer), n = b.numberOfChannels, s = new Float32Array(b.length);
  for (let k = 0; k < n; k++) { const v = b.getChannelData(k); for (let i = 0; i < s.length; i++) s[i] += v[i] / n; }
  let fort = 0; for (const v of s) if (Math.abs(v) > fort) fort = Math.abs(v);
  return fort > .005 ? s : null;
}
export const sonDe = son;
async function imageVideo(fichier) {
  const v = document.createElement('video'), u = URL.createObjectURL(fichier);
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = u;
  const attendre = e => new Promise((ok, non) => { v.addEventListener(e, ok, { once: true }); v.addEventListener('error', () => non(new Error('format')), { once: true }); setTimeout(() => non(new Error('format')), 15000); });
  try {
    await attendre('loadeddata');
    const a = attendre('seeked'); v.currentTime = Math.min(v.duration / 2 || 0, 60); await a;
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
    return c;
  } finally { URL.revokeObjectURL(u); }
}

/** Le même son en fichier WAV, écrit en base64, pour une IA qui l'écoute elle-même. */
export function wav(s) {
  const b = new DataView(new ArrayBuffer(44 + s.length * 2)), m = (i, t) => [...t].forEach((c, k) => b.setUint8(i + k, c.charCodeAt(0)));
  m(0, 'RIFF'); b.setUint32(4, 36 + s.length * 2, true); m(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 16000, true); b.setUint32(28, 32000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); m(36, 'data'); b.setUint32(40, s.length * 2, true);
  s.forEach((v, i) => b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
  const o = new Uint8Array(b.buffer); let t = ''; for (let i = 0; i < o.length; i += 32768) t += String.fromCharCode(...o.subarray(i, i + 32768)); return btoa(t);
}
const MAX_PAGES = MAX_IMAGES;
const erreur = m => new Error(m);
/**
 * Lit un fichier. `cote` : taille maximale d'une image donnée à l'IA. `transcrire(son)` renvoie le texte parlé.
 * Avec `o` ({ photos: 1, ocr, page(n, m) }) : rend { texte, images, lu, coupe }. `ocr` : l'IA ne voit pas, ou mal : le texte des images est lu ici, dans `lu`.
 * `coupe` : [pages lues, pages en tout]. Sans `o` : rend { texte } ou { image }, comme pour une IA qui ne voit pas.
 */
export async function lire(fichier, cote, transcrire, o) {
  const r = await ouvrirFichier(fichier, cote, transcrire, o || { ocr: 1 });
  return o ? r : r.lu ? { texte: r.lu } : r.images?.length && !r.texte ? { image: r.images[0] } : r;
}
async function ouvrirFichier(fichier, cote, transcrire, opt) {
  const n = fichier.name.toLowerCase(), ext = n.split('.').pop(), type = fichier.type;
  if (fichier.size > 6e8) throw erreur('taille');
  if (!fichier.size) throw erreur('zero');
  const video = type.startsWith('video/') || /^(mp4|mov|webm|mkv|m4v|avi)$/.test(ext) && !type.startsWith('audio/');
  const o = new Uint8Array(await fichier.arrayBuffer()), debut = String.fromCharCode(...o.subarray(0, 12));
  const image = genre(o);
  if (!image && (video || type.startsWith('audio/') || /^(mp3|m4a|wav|ogg|oga|opus|flac|aac|weba)$/.test(ext))) {
    let s = null, rate;
    try { s = await son(o); } catch (e) { rate = e; }
    if (rate && !video) throw new Error('format');
    const t = s && await transcrire(s);
    if (t) return { texte: t, parle: true };
    if (!video) throw new Error('muet');
    return photo(await imageVideo(fichier), cote, opt);
  }
  if (image) return photo(new Blob([o]), cote, opt, image).catch(() => { throw erreur(image === 'tiff' ? 'tiff' : 'abime'); });
  if (debut.startsWith('%PDF')) return lirePdf(o, cote, opt);
  if (debut.startsWith('PK\x03\x04')) return archive(o, cote, transcrire, opt).catch(e => { throw erreur(/encrypt/i.test(e.message) ? 'mdp' : /zip|data|deflate|undefined|EOF/i.test(e.message) ? 'abime' : e.message); });
  // Un document Office protégé par un mot de passe se range comme un ancien .doc.
  if (debut.startsWith('\xd0\xcf\x11\xe0')) throw erreur(new TextDecoder('utf-16le').decode(o.subarray(0, 65536)).includes('EncryptedPackage') || new TextDecoder('utf-16le').decode(o.subarray(-65536 & ~1)).includes('EncryptedPackage') ? 'mdp' : 'ancien');
  if (ext === 'svg' || type === 'image/svg+xml') { const texte = decoder(o); return { texte, images: opt.photos && !opt.ocr ? [await dessin(texte, cote).catch(() => null)].filter(Boolean) : [] }; }
  if (type.startsWith('image/') || /^(png|jpe?g|gif|webp|bmp|avif|heic|heif|tiff?)$/.test(ext)) throw erreur('abime');
  const t = decoder(o);
  if (!estTexte(t)) throw new Error('format');
  if (t.includes('BEGIN:VCALENDAR')) return { texte: agenda(t) };
  if (ext === 'eml') { const m = mail(new TextDecoder('latin1').decode(o)); return { texte: m.tete + '\n\n' + m.corps }; }
  if (/^x?html?$/.test(ext)) return { texte: pageHtml(t) };
  if (t.startsWith('{\\rtf')) return { texte: t.replace(/\{\\\*[^{}]*\}|\{\\(fonttbl|colortbl|stylesheet|info)[\s\S]*?\}\}/g, '').replace(/\\par[d]?\b ?/g, '\n').replace(/\\'([0-9a-f]{2})/gi, (m, h) => new TextDecoder('windows-1252').decode(new Uint8Array([parseInt(h, 16)]))).replace(/\\u(-?\d+)\??/g, (m, c) => String.fromCharCode(+c & 65535)).replace(/\\[a-z]+-?\d* ?|[{}]/gi, '').trim() };
  return { texte: t };
}

/** Un dessin SVG, tel qu'on le voit. Son code part aussi. */
async function dessin(code, cote) {
  const i = new Image(), u = URL.createObjectURL(new Blob([code], { type: 'image/svg+xml' }));
  try { i.src = u; await i.decode(); const l = i.naturalWidth || 800, h = i.naturalHeight || 800, k = Math.max(1, Math.min(800, cote) / Math.max(l, h)); i.width = l * k; i.height = h * k; return await dessiner(i, cote); } finally { URL.revokeObjectURL(u); }
}

async function lirePdf(octets, cote, o) {
  const pdf = await import('../moteur/pdf.js');
  pdf.GlobalWorkerOptions.workerSrc = new URL('../moteur/pdf-worker.js', import.meta.url).href;
  const d = await pdf.getDocument({ data: octets, isEvalSupported: false }).promise.catch(e => { throw erreur(e?.name === 'PasswordException' ? 'mdp' : 'abime'); });
  try {
    const tout = d.numPages, pages = []; let taille = 0, fait = 0;
    for (let n = 1; n <= tout; n++) {
      const c = await (await d.getPage(n)).getTextContent(), t = c.items.map(i => i.str + (i.hasEOL ? '\n' : '')).join('').trim();
      if (n > 1 && taille + t.length > MAX - 1000) break;
      pages.push(t); taille += t.length; fait = n; o.page?.(n, tout);
    }
    const vides = pages.map((t, i) => t.length < 20 ? i + 1 : 0).filter(Boolean), ecrit = taille > 40, dite = (n, m) => n < m ? L`[Pages 1 à ${n} sur ${m} : la suite n’est pas jointe.]` + '\n' : '';
    // Une page sans texte est une page scannée : une IA qui voit la reçoit en image, une autre en reçoit le texte lu ici.
    const images = [], lus = []; let vu = 0;
    for (const n of ecrit && o.ocr ? [] : vides.slice(0, o.ocr ? 8 : MAX_PAGES)) {
      const p = await d.getPage(n), b = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: (o.ocr ? 2200 : cote) / Math.max(b.width, b.height) }), c = document.createElement('canvas');
      c.width = v.width; c.height = v.height; o.page?.(n, tout);
      await p.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: v }).promise;
      if (blanche(c)) { vu = n; continue; }
      if (o.ocr) lus.push(await texteDe(await dessiner(c, 2200)));
      if (!o.ocr || !images.length) images.push(await dessiner(c, cote));
      vu = n; c.width = 0;
    }
    if (ecrit) { const hors = o.ocr ? 0 : vides.filter(n => n > vu).length; return { texte: dite(fait, tout) + (images.length ? L`[Pages scannées, jointes en images : ${vides.filter(n => n <= vu).join(', ')}.]` + '\n' : '') + pages.join('\n\n').trim(), images, coupe: fait < tout ? [fait, tout] : hors ? [vu, tout] : null }; }
    const lu = lus.filter(Boolean).join('\n\n').trim(), coupe = vu < tout ? [vu, tout] : null;
    if (!images.length) throw erreur('vide');
    return { images, lu: lu && dite(vu, tout) + lu, texte: lu || o.ocr ? '' : (dite(vu, tout) + pages.join('\n').trim()).trim(), coupe };
  } finally { d.destroy?.(); }
}
/** Une page blanche ne sert à rien à l'IA. */
function blanche(c) {
  const t = document.createElement('canvas'); t.width = t.height = 64; const g = t.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.drawImage(c, 0, 0, 64, 64);
  return !g.getImageData(0, 0, 64, 64).data.some(v => v < 250);
}
