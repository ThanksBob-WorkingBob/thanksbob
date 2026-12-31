// Les dessins des réglages, pour l'application Mac : les mêmes que sur PC (docs/js/cartes.js), avec leurs couleurs à remplir.
// node outils/dessins-mac.mjs : refait apple/ThanksBob/Code/dessins.json. Avec « verifie » : dit seulement s'il est à jour.
import { readFileSync, writeFileSync } from 'node:fs';
Object.defineProperty(globalThis, 'navigator', { value: { platform: 'MacIntel' }, configurable: true });
const { dessin } = await import('../docs/js/cartes.js'), ici = new URL('../apple/ThanksBob/Code/dessins.json', import.meta.url);

// Les classes de docs/style.css (.d-…), dans le même ordre. Entre accolades : une couleur du thème, que l'application remplit.
const T = { fill: 'none', stroke: '{doux}', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
const CLASSES = [['0', { fill: '{fond}' }], ['1', { fill: '{champ}' }], ['2', { fill: '{choisi}' }], ['3', { fill: '{gris}' }], ['a', { fill: '{action}' }], ['b', { fill: '#fff' }], ['o', { fill: '{sur}' }], ['c', { stroke: '{ligne}', 'stroke-width': 1.2, 'stroke-opacity': .7 }],
  ['li', { fill: '{doux}', opacity: .6 }], ['tx', { fill: '{encre}', 'font-weight': 700, 'font-family': 'Helvetica Neue' }], ['tr', T], ['ta', { ...T, stroke: '{trace}' }], ['tb', { ...T, stroke: '#fff' }], ['to', { ...T, stroke: '{sur}' }], ['tf', { ...T, stroke: '{encre}', 'stroke-width': 2.6 }], ['tko', { ...T, stroke: '#ff5d5d', 'stroke-width': 4 }], ['vide', { ...T, 'stroke-dasharray': '4 4' }], ['gros', { 'stroke-width': 6 }],
  ['ok', { fill: '#35b87a' }], ['ko', { fill: '#f0555a' }], ['or', { fill: '#f2a03d' }], ['sol', { fill: '#ffc53d' }], ['tsol', { fill: 'none', stroke: '#ffc53d', 'stroke-width': 3, 'stroke-linecap': 'round' }], ['ciel', { fill: '{ciel}' }], ['coeur', { fill: '#ff6f8f' }]];
const peindre = s => s.replace(/<(rect|circle|path|text)\b([^>]*?)(\/?)>/g, (tout, el, a, fin) => {
  const l = /class="([^"]*)"/.exec(a)?.[1].split(' ').filter(Boolean); if (!l) return tout; let v = {};
  for (const [n, x] of CLASSES) if (l.includes('d-' + n)) v = { ...v, ...x }; if (el === 'rect' && l.join() === 'd-c') v.fill = 'none';
  for (const k of l) if (!CLASSES.some(([n]) => 'd-' + n === k)) throw new Error('classe inconnue : ' + k);
  const reste = a.replace(/\s*class="[^"]*"/, '').trimEnd(); return `<${el}${reste}${Object.entries(v).filter(([k]) => !new RegExp(`\\s${k}="`).test(reste)).map(([k, x]) => ` ${k}="${x}"`).join('')}${fin}>`;
});
/** Le vrai logo d'un moteur de recherche, posé dans le dessin : une image à part ne se lirait pas. */
const logos = s => s.replace(/<image href="([^"]+)" x="([\d.]+)" y="([\d.]+)" width="([\d.]+)"[^>]*>/g, (_, f, x, y, w) => {
  const t = readFileSync(new URL('../docs/' + f, import.meta.url), 'utf8'), v = /viewBox="([^"]+)"/.exec(t)[1].split(/[\s,]+/).map(Number);
  return `<g transform="translate(${x} ${y}) scale(${+(w / v[2]).toFixed(4)}) translate(${-v[0]} ${-v[1]})">${t.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')}</g>`;
});
const CHOIX = { 'rgat:envoi': ['', 'ctrl'], 'rgat:relance': ['non', '', 'stop'], 'rgat:img': ['640', '', '2000'], 'rgat:etapes': ['', '1', 'rate', 'zen'], 'rgat:annonce': ['statut', ''], 'rgat:ordre': ['', 'nom', 'main'], 'rgat:heure': ['', '12', '24'], 'rgat:largeur': ['', 'large', 'pleine'], 'rgat:pd': ['etroit', '', 'large'],
  'rgat:clos': ['', '7', '30', '90'], 'rgat:matin': ['7', '8', '', '10'], 'rgat:moteur': ['', 'google', 'bing', 'qwant', 'ecosia', 'brave'], 'rgat:liens': ['', '1'], 'rgat:difcoul': ['', 'bo'], 'rgp:lg': ['court', '', 'long'], 'rgp:ton': ['', 'doux', 'direct'], 'rgp:tu': ['', 'tu'],
  rgacces: ['demande', 'auto', 'complet'], rggarde: ['0', '30', '90'], rgpause: ['0', '30', '60'], rgvit: ['0.8', '', '1.2'], rgdic: ['non', '', 'ici', 'parakeet', 'openai', 'elevenlabs'], rgvq: ['', 'ici', 'mistral', 'elevenlabs'] };
const d = {}; for (const [a, l] of Object.entries(CHOIX)) for (const v of l) {
  const s = /<svg[\s\S]*?<\/svg>/.exec(dessin(a, v))?.[0]; if (!s) throw new Error(`pas de dessin : ${a} ${v}`);
  d[`${a.split(':').pop()}:${v}`] = logos(peindre(s)).replace('<svg viewBox="0 0 160 90" aria-hidden="true">', '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90" viewBox="0 0 160 90">');
}
const t = JSON.stringify(d, null, 1) + '\n';
if (process.argv[2] === 'verifie') { if (readFileSync(ici, 'utf8') !== t) { console.error('apple/ThanksBob/Code/dessins.json n’est plus à jour : node outils/dessins-mac.mjs'); process.exit(1); } } else writeFileSync(ici, t);
console.log(`${Object.keys(d).length} dessins`);
