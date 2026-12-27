// Fabrique toutes les icônes et le nom « Thanks Bob » à partir du visage de Bob : node logo/fabriquer.js (demande Playwright)
const { chromium } = require('playwright'), fs = require('fs'), R = require('path').join(__dirname, '..') + '/';
const BLEU = '#1433ff', JOUE = '#6f86ff';
// Le visage, dans un carré de 256.
const JOUES = 'M19 168A25 16 0 1 0 69 168A25 16 0 1 0 19 168ZM187 168A25 16 0 1 0 237 168A25 16 0 1 0 187 168Z', YEUX = 'M54 116A20 27 0 1 0 94 116A20 27 0 1 0 54 116ZM162 116A20 27 0 1 0 202 116A20 27 0 1 0 162 116Z', SOURIRE = 'M94 152Q128 196 162 152';
const visage = (c = '#fff', j = JOUE) => `${j ? `<path fill="${j}" d="${JOUES}"/>` : ''}<path fill="${c}" d="${YEUX}"/><path fill="none" stroke="${c}" stroke-width="16" stroke-linecap="round" d="${SOURIRE}"/>`;
// Bords arrondis d'une application iOS (superellipse).
const forme = (() => { let d = ''; for (let i = 0; i < 360; i++) { const a = i * Math.PI / 180, f = x => Math.sign(x) * Math.abs(x) ** .4; d += (i ? 'L' : 'M') + (128 + 128 * f(Math.cos(a))).toFixed(2) + ' ' + (128 + 128 * f(Math.sin(a))).toFixed(2); } return d + 'Z'; })();
const svg = (c, v = '0 0 256 256') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${v}">${c}</svg>`, zoom = (k, c) => `<g transform="translate(${128 * (1 - k)} ${128 * (1 - k)}) scale(${k})">${c}</g>`;
const app = svg(`<path fill="${BLEU}" d="${forme}"/>` + visage()), petit = svg(`<path fill="${BLEU}" d="${forme}"/>` + zoom(1.12, visage('#fff', ''))); // sous 32 points, sans les joues
const plein = k => svg(`<path fill="${BLEU}" d="M0 0H256V256H0Z"/>` + zoom(k, visage()));
const mac = svg(app.replace('<svg ', '<svg x="25" y="25" width="206" height="206" ')), macPetit = svg(petit.replace('<svg ', '<svg x="25" y="25" width="206" height="206" '));
// Le nom : tracés gardés de l'ancien logo, sur bleu ou foncé. La pièce bleue n'y est pas, le visage est posé seul, sans les joues.
const im = fs.readFileSync(R + 'docs/js/images.js', 'utf8'), mots = /<\/g>(<path fill="[^"]*".*?)<\/svg>/.exec(im)[1];
const nom = (t, b, c) => `<svg class="logo" xmlns="http://www.w3.org/2000/svg" viewBox="-10 0 6237 885" role="img" aria-label="Thanks Bob"><g transform="translate(-262 -230) scale(5.1)">${visage(c, '')}</g>${(i => mots.replace(/<path fill="[^"]*"/g, () => `<path fill="${i++ ? b : t}"`))(0)}</svg>`;
const surBleu = nom('#C9D3FF', '#FFFFFF', '#FFFFFF'), surBlanc = nom('#4a5790', BLEU, BLEU);
fs.writeFileSync(R + 'docs/js/images.js', im.replace(/export const logo = '.*?';/, () => `export const logo = '${nom('var(--l1,#C9D3FF)', 'var(--l2,#FFFFFF)', 'var(--l2,#FFFFFF)')}';`).replace(/\nexport const logo3 = '.*?';/, ''));
const site = surBleu.replace(' class="logo"', ''); fs.writeFileSync(R + 'docs/site/img/logo.svg', site);
fs.mkdirSync(R + 'logo/bob', { recursive: true });
for (const [n, c] of Object.entries({ icone: app, 'visage-blanc': svg(visage('#fff', '')), 'visage-bleu': svg(visage(BLEU, '')), 'nom-sur-fonce': site, 'nom-sur-clair': surBlanc.replace(' class="logo"', '') })) fs.writeFileSync(`${R}logo/bob/${n}.svg`, c);
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), png = async (s, l, h = l) => { await p.setViewportSize({ width: l, height: h }); await p.setContent(`<style>*{margin:0}svg{display:block;width:${l}px;height:${h}px}svg svg{width:206px;height:206px}</style>` + s); return p.screenshot({ omitBackground: true }); };
  const T = [16, 24, 32, 48, 64, 128, 256], P = {}; for (const t of T) P[t] = await png(t < 32 ? petit : app, t);
  const ico = l => { const e = Buffer.alloc(6 + 16 * l.length); e.writeUInt16LE(1, 2); e.writeUInt16LE(l.length, 4); let o = e.length; l.forEach((t, i) => { const k = 6 + 16 * i; e[k] = e[k + 1] = t % 256; e.writeUInt16LE(1, k + 4); e.writeUInt16LE(32, k + 6); e.writeUInt32LE(P[t].length, k + 8); e.writeUInt32LE(o, k + 12); o += P[t].length; }); return Buffer.concat([e, ...l.map(t => P[t])]); };
  const I = R + 'logo/icones/', A = R + 'apple/ThanksBob/Assets.xcassets/', W = (f, d) => fs.writeFileSync(f, d);
  for (const t of T) W(`${I}pc-${t}.png`, P[t]);
  const fav = ico([16, 32, 48, 64, 256]); W(I + 'favicon.ico', fav); W(R + 'docs/favicon.ico', fav); W(I + 'windows.ico', ico(T));
  for (const t of [192, 512]) { const d = await png(app, t); W(`${I}web-${t}.png`, d); W(`${R}docs/img/web-${t}.png`, d); }
  const at = await png(plein(1), 180); W(I + 'apple-touch-180.png', at); W(R + 'docs/apple-touch-180.png', at);
  W(R + 'docs/img/plein-512.png', await png(plein(.8), 512)); W(I + 'google-play-512.png', await png(plein(1), 512));
  const ios = await png(plein(1), 1024); W(I + 'ios-1024.png', ios); W(A + 'AppIcon.appiconset/icone.png', ios);
  for (const t of [16, 32, 64, 128, 256, 512, 1024]) W(`${A}AppIcon.appiconset/mac-${t}.png`, await png(t < 64 ? macPetit : mac, t));
  W(A + 'Logo.imageset/logo.png', await png(surBlanc, 2400, 341)); W(A + 'Logo.imageset/logo-sombre.png', await png(site, 2400, 341));
  W(R + 'logo/bob/nom.png', await png(site.replace(/viewBox="[^"]*"[^>]*>/, m => m + `<path fill="${BLEU}" d="M-900 -900H7200V1800H-900Z"/>`).replace('viewBox="-10 0 6237 885"', 'viewBox="-600 -600 7417 2085"'), 1600, 450));
  W(I + 'android-fond.png', await png(svg(`<path fill="${BLEU}" d="M0 0H256V256H0Z"/>`), 1080)); W(I + 'android-premier-plan.png', await png(svg(zoom(.6, visage())), 1080)); W(I + 'android-monochrome.png', await png(svg(zoom(.6, visage('#fff', ''))), 1080));
  await b.close();
})();
