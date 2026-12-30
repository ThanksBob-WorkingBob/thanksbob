// À côté de la page : lire et réduire une image (photo.js, `preparer`).
import { convertir } from './photo.js';
onmessage = async ({ data: d }) => { try { postMessage({ n: d.n, b: await convertir(d.blob, d.cote, d.type) }); } catch (e) { console.error(e); postMessage({ n: d.n }); } };
