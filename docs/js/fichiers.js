// Lecture des documents, entièrement sur l'appareil.

/** Réduit une image pour que l'IA la lise plus vite. */
export async function reduire(source, cote) {
  const i = await createImageBitmap(source), k = Math.min(1, cote / Math.max(i.width, i.height));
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

/** `cote` : taille maximale d'une photo donnée à l'IA. Renvoie { texte } ou { image }. */
export async function lire(fichier, cote) {
  if (fichier.type.startsWith('image/')) {
    const texte = await texteDe(await reduire(fichier, 2200));
    return texte ? { texte } : { image: await reduire(fichier, cote) };
  }
  if (fichier.type === 'application/pdf' || /\.pdf$/i.test(fichier.name)) return lirePdf(fichier, cote);
  if (fichier.type.startsWith('text/') || /\.(txt|md|csv|json|html?|eml)$/i.test(fichier.name)) return { texte: await fichier.text() };
  throw new Error('format');
}

async function lirePdf(fichier, cote) {
  const pdf = await import('../moteur/pdf.js');
  pdf.GlobalWorkerOptions.workerSrc = new URL('../moteur/pdf-worker.js', import.meta.url).href;
  const d = await pdf.getDocument({ data: await fichier.arrayBuffer(), isEvalSupported: false }).promise;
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
