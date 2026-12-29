// Lecture des documents, entièrement sur l'appareil.
import { HM, L, REGION } from './langue.js';

/** Réduit une image pour que l'IA la lise plus vite. */
export async function reduire(source, cote) {
  const i = source instanceof ImageBitmap ? source : await createImageBitmap(source), k = Math.min(1, cote / Math.max(i.width, i.height));
  const c = document.createElement('canvas');
  c.width = Math.round(i.width * k); c.height = Math.round(i.height * k);
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(i, 0, 0, c.width, c.height);
  return new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.9));
}

let ocr;
/** Lit le texte d'une image. Renvoie '' si elle n'en contient pas vraiment. */
async function texteDe(image) {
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

async function archive(octets, cote, transcrire) {
  const { unzipSync, strFromU8 } = await import('../moteur/zip.js');
  let total = 0;
  const z = unzipSync(octets, { filter: f => (total += f.originalSize) < 4e8 }), l = Object.keys(z), lireF = n => strFromU8(z[n]);
  const tri = re => l.filter(n => re.test(n)).sort((a, b) => rang(a) - rang(b));
  if (z['word/document.xml']) return { texte: tri(/^word\/(document|footnotes|header\d+|footer\d+)\.xml$/).sort((a, b) => b.includes('document') - a.includes('document')).map(n => paragraphes(xml(lireF(n)), 'p', { tab: '\t', br: '\n' })).join('\n') };
  if (z['xl/workbook.xml']) return { texte: tableur(z, lireF) };
  if (z['ppt/presentation.xml']) return { texte: tri(/^ppt\/slides\/slide\d+\.xml$/).map((n, i) => `${L`Diapositive ${i + 1}\n`}${paragraphes(xml(lireF(n)), 'p')}`).join('\n\n') };
  if (z['content.xml']) return { texte: noms(xml(lireF('content.xml')), 'p', 'h').map(e => e.textContent).join('\n') };
  const livre = tri(/\.x?html?$/i);
  if (z['META-INF/container.xml'] && livre.length) return { texte: livre.map(n => pageHtml(lireF(n))).join('\n\n') };
  let texte = '';
  for (const n of l.filter(n => !/\/$|^__MACOSX|(^|\/)\./.test(n)).slice(0, 10)) {
    try { const r = await lire(new File([z[n]], n), cote, transcrire); if (r.texte) texte += L`Fichier « ${n} »\n${r.texte}\n\n`; else texte += L`Fichier « ${n} » : image\n`; } catch { texte += L`Fichier « ${n} » : illisible\n`; }
    if (texte.length > MAX) break;
  }
  return { texte };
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

async function photo(source, cote) {
  const texte = await texteDe(await reduire(source, 2200));
  return texte ? { texte } : { image: await reduire(source, cote) };
}
async function heic(octets) {
  const lib = (await import('../moteur/heic.js')).default(), im = new (await lib).HeifDecoder().decode(octets)[0];
  if (!im) throw new Error('format');
  const w = im.get_width(), h = im.get_height(), c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d'), d = g.createImageData(w, h);
  await new Promise((ok, non) => im.display(d, r => r ? ok() : non(new Error('format'))));
  g.putImageData(d, 0, 0);
  return c;
}

/** Son d'un fichier audio ou vidéo, en mono 16 kHz. */
async function son(octets) {
  const b = await new OfflineAudioContext(1, 16000, 16000).decodeAudioData(octets.slice().buffer), n = b.numberOfChannels, s = new Float32Array(b.length);
  for (let k = 0; k < n; k++) { const v = b.getChannelData(k); for (let i = 0; i < s.length; i++) s[i] += v[i] / n; }
  let fort = 0; for (const v of s) if (Math.abs(v) > fort) fort = Math.abs(v);
  return fort > .005 ? s : null;
}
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
/** `cote` : taille maximale d'une photo donnée à l'IA. `transcrire(son)` renvoie le texte parlé. Renvoie { texte } ou { image }. */
export async function lire(fichier, cote, transcrire) {
  const n = fichier.name.toLowerCase(), ext = n.split('.').pop(), type = fichier.type;
  if (fichier.size > 6e8) throw new Error('taille');
  const video = type.startsWith('video/') || /^(mp4|mov|webm|mkv|m4v|avi)$/.test(ext) && !type.startsWith('audio/');
  const o = new Uint8Array(await fichier.arrayBuffer()), debut = String.fromCharCode(...o.subarray(0, 12));
  if (video || type.startsWith('audio/') || /^(mp3|m4a|wav|ogg|oga|opus|flac|aac|weba)$/.test(ext)) {
    let s = null, rate;
    try { s = await son(o); } catch (e) { rate = e; }
    if (rate && !video) throw new Error('format');
    const t = s && await transcrire(s);
    if (t) return { texte: t, parle: true };
    if (!video) throw new Error('muet');
    return photo(await imageVideo(fichier), cote);
  }
  if (debut.slice(4, 8) === 'ftyp' && /hei|mif1|msf1|hev/.test(debut.slice(8))) {
    let i; try { i = await createImageBitmap(fichier); } catch { i = await heic(o); }
    return photo(i, cote);
  }
  if (debut.startsWith('%PDF')) return lirePdf(o, cote);
  if (debut.startsWith('PK\x03\x04')) return archive(o, cote, transcrire);
  if (debut.startsWith('\xd0\xcf\x11\xe0')) throw new Error('ancien');
  if (type.startsWith('image/') || /^(png|jpe?g|gif|webp|bmp|avif|svg)$/.test(ext)) {
    if (ext === 'svg' || type === 'image/svg+xml') return { texte: decoder(o) };
    return photo(fichier, cote);
  }
  const t = decoder(o);
  if (!estTexte(t)) throw new Error('format');
  if (t.includes('BEGIN:VCALENDAR')) return { texte: agenda(t) };
  if (ext === 'eml') { const m = mail(new TextDecoder('latin1').decode(o)); return { texte: m.tete + '\n\n' + m.corps }; }
  if (/^x?html?$/.test(ext)) return { texte: pageHtml(t) };
  if (t.startsWith('{\\rtf')) return { texte: t.replace(/\{\\\*[^{}]*\}|\{\\(fonttbl|colortbl|stylesheet|info)[\s\S]*?\}\}/g, '').replace(/\\par[d]?\b ?/g, '\n').replace(/\\'([0-9a-f]{2})/gi, (m, h) => new TextDecoder('windows-1252').decode(new Uint8Array([parseInt(h, 16)]))).replace(/\\u(-?\d+)\??/g, (m, c) => String.fromCharCode(+c & 65535)).replace(/\\[a-z]+-?\d* ?|[{}]/gi, '').trim() };
  return { texte: t };
}

async function lirePdf(octets, cote) {
  const pdf = await import('../moteur/pdf.js');
  pdf.GlobalWorkerOptions.workerSrc = new URL('../moteur/pdf-worker.js', import.meta.url).href;
  const d = await pdf.getDocument({ data: octets, isEvalSupported: false }).promise;
  let texte = '';
  for (let n = 1; n <= d.numPages && texte.length < 60000; n++) {
    const c = await (await d.getPage(n)).getTextContent();
    texte += c.items.map(i => i.str + (i.hasEOL ? '\n' : '')).join('') + '\n\n';
  }
  if (texte.trim().length > 40) return { texte: texte.trim() };
  // Document scanné : ses pages sont lues comme des photos.
  let premiere;
  texte = '';
  for (let n = 1; n <= Math.min(d.numPages, 8); n++) {
    const p = await d.getPage(n), v = p.getViewport({ scale: 2.2 }), c = document.createElement('canvas');
    c.width = v.width; c.height = v.height;
    await p.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: v }).promise;
    premiere ||= c;
    texte += await texteDe(await reduire(c, 2200)) + '\n\n';
  }
  return texte.trim() ? { texte: texte.trim() } : { image: await reduire(premiere, cote) };
}
