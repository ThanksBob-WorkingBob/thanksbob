// Les choix des paramètres, en cartes : un dessin par choix, pour comprendre sans lire.
// Un dessin tient dans 160 × 90. Ses couleurs sont celles de l'application (classes .d-… dans style.css) : il suit le thème, clair ou sombre.

const r = (x, y, w, h, rx, c, plus = '') => `<rect class="${c}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" ${plus}/>`;
const o = (x, y, ray, c, plus = '') => `<circle class="${c}" cx="${x}" cy="${y}" r="${ray}" ${plus}/>`;
const p = (d, c = 'd-tr', plus = '') => `<path class="${c}" d="${d}" ${plus}/>`;
const t = (x, y, s, taille = 12, c = 'd-tx') => `<text class="${c}" x="${x}" y="${y}" font-size="${taille}" text-anchor="middle">${s}</text>`;
/** Des lignes de texte, à la largeur donnée. */
const li = (x, y, l, c = 'd-li', pas = 9) => l.map((w, i) => r(x, y + i * pas, w, 4, 2, c)).join('');
const bulle = (x, y, w, h, c = 'd-2') => r(x, y, w, h, 8, c);
const coche = (x, y, c = 'd-ta') => p(`M${x - 4} ${y}l3 3.5 5.5-7`, c);
const croix = (x, y, n = 4, c = 'd-tr') => p(`M${x - n} ${y - n}l${2 * n} ${2 * n}M${x + n} ${y - n}l${-2 * n} ${2 * n}`, c);
/** Bob : une tête bleue. L'humeur donne la bouche et les yeux. */
const bob = (x, y, n = 14, humeur = 'sourit') => o(x, y, n, 'd-a') + ({
  sourit: o(x - n * .35, y - n * .15, n * .13, 'd-o') + o(x + n * .35, y - n * .15, n * .13, 'd-o') + p(`M${x - n * .42} ${y + n * .22}q${n * .42} ${n * .5} ${n * .84} 0`, 'd-to'),
  doux: p(`M${x - n * .55} ${y - n * .1}q${n * .18} ${n * .22} ${n * .36} 0M${x + n * .19} ${y - n * .1}q${n * .18} ${n * .22} ${n * .36} 0M${x - n * .25} ${y + n * .34}q${n * .25} ${n * .22} ${n * .5} 0`, 'd-to'),
  droit: o(x - n * .35, y - n * .15, n * .13, 'd-o') + o(x + n * .35, y - n * .15, n * .13, 'd-o') + p(`M${x - n * .34} ${y + n * .36}h${n * .68}`, 'd-to'),
})[humeur];
/** Vous : une tête et des épaules. */
const vous = (x, y, n = 9, c = 'd-3') => o(x, y, n, c) + p(`M${x - n * 1.7} ${y + n * 2.9}a${n * 1.7} ${n * 1.5} 0 01${n * 3.4} 0z`, c);
/** Une fenêtre, avec ses trois points. */
const fen = (x, y, w, h, c = 'd-1') => r(x, y, w, h, 7, c + ' d-c') + [5, 11, 17].map(i => o(x + 3 + i, y + 7, 1.8, 'd-li')).join('');
const horloge = (x, y, n, h, m = 0) => { const a = (v, l) => { const g = v * Math.PI * 2 - Math.PI / 2; return `M${x} ${y}l${(Math.cos(g) * l).toFixed(1)} ${(Math.sin(g) * l).toFixed(1)}`; }; return o(x, y, n, 'd-1 d-c') + [0, .25, .5, .75].map(q => { const g = q * Math.PI * 2; return o(x + Math.cos(g) * n * .78, y + Math.sin(g) * n * .78, 1.3, 'd-li'); }).join('') + p(a((h % 12 + m / 60) / 12, n * .46), 'd-tf') + p(a(m / 60, n * .66), 'd-ta'); };
const touche = (x, y, w, s) => r(x, y + 4, w, 26, 6, 'd-0') + r(x, y, w, 26, 6, 'd-2 d-c') + (s === '↵' ? p(`M${x + w / 2 + 7} ${y + 7}v6h-13m4-4.5l-4.5 4.5 4.5 4.5`, 'd-ta') : t(x + w / 2, y + 17.5, s, 12));
const avion = (x, y) => p(`M${x} ${y}l20-9-6 20-5-8z`, 'd-a') + p(`M${x + 9} ${y + 3}l11-12`, 'd-to');
const micro = (x, y, n = 1, c = 'd-a') => r(x - 6 * n, y - 13 * n, 12 * n, 20 * n, 6 * n, c) + p(`M${x - 11 * n} ${y - 1 * n}a${11 * n} ${11 * n} 0 00${22 * n} 0M${x} ${y + 10 * n}v${6 * n}m${-6 * n} 0h${12 * n}`, 'd-tr');
const ONDES = (x, y) => p(`M${x} ${y - 8}q6 8 0 16M${x + 9} ${y - 15}q12 15 0 30`, 'd-ta');
const nuage = (x, y) => p(`M${x - 26} ${y + 14}a12 12 0 01-1-24 17 17 0 0132-5 14 14 0 0117 13 9 9 0 01-3 16z`, 'd-1 d-c');
/** Une photo de montagne : `n` donne sa taille, `fin` la finesse du dessin. */
const photo = (w, h, fin) => { const x = 80 - w / 2, y = 45 - h / 2, u = w / 100, s = `ph${w}`;
  return `<clipPath id="${s}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5"/></clipPath><g clip-path="url(#${s})">` + r(x, y, w, h, 0, 'd-ciel') + o(x + w * .72, y + h * .3, 9 * u, 'd-sol') + p(`M${x} ${y + h}V${y + h * .7}l${w * .3}-${h * .36} ${w * .22} ${h * .24} ${w * .16}-${h * .14} ${w * .32} ${h * .3}V${y + h}z`, 'd-a')
    + (fin > 1 ? p(`M${x + w * .3} ${y + h * .34}l${w * .09} ${h * .1}-${w * .05} ${h * .04}-${w * .04}-${h * .04}-${w * .05} ${h * .05}-${w * .04}-${h * .03}z`, 'd-b') : '') + (fin > 2 ? [0, .13, .26, .5, .63, .8].map(i => p(`M${x + w * (.08 + i)} ${y + h}v-${h * .1}m-${w * .035} 0l${w * .035}-${h * .13} ${w * .035} ${h * .13}z`, 'd-0')).join('') + p(`M${x + w * .1} ${y + h * .18}h${w * .16}M${x + w * .16} ${y + h * .25}h${w * .18}`, 'd-tb') : '') + '</g>' + r(x, y, w, h, 5, 'd-c'); };
/** L'écran de Working Bob : le menu, la discussion large de `w`, le panneau de droite large de `d`. */
const ecran = (w, d = 0) => { const g = 26, l = 128 - g - d, x = 16 + g + (l - w) / 2; return fen(16, 8, 128, 74) + r(16.5, 21, g, 60, 0, 'd-0') + li(21, 28, [14, 17, 12, 16], 'd-li', 8) + (d ? r(144 - d, 21, d - .5, 60, 0, 'd-2') + li(149 - d, 28, [d * .62, d * .45, d * .55, d * .3], 'd-a', 8) : '') + r(x + w * .45, 28, w * .55, 10, 4, d ? 'd-2' : 'd-a') + li(x, 44, [w, w * .9, w * .96, w * .6], 'd-li', 8); };
const boite = (n, garde) => r(52, 38, 56, 36, 5, 'd-2 d-c') + r(47, 28, 66, 14, 4, garde ? 'd-3' : 'd-a') + r(71, 47, 18, 5, 2.5, 'd-li') + (n ? t(80, 68, n, 13) : '');
const poubelle = n => p('M57 34h46l-4 42a5 5 0 01-5 4H66a5 5 0 01-5-4z', 'd-2 d-c') + r(51, 26, 58, 8, 4, 'd-3') + r(71, 19, 18, 8, 3, 'd-3') + t(80, 63, n, 16);
const infini = p('M80 45c-7-10-13-14-20-14a14 14 0 000 28c7 0 13-4 20-14s13-14 20-14a14 14 0 010 28c-7 0-13-4-20-14z', 'd-ta d-gros');
const jauge = v => { const a = Math.PI * (1 + v), x = 80 + Math.cos(a) * 26, y = 66 + Math.sin(a) * 26; return p('M42 66a38 38 0 0176 0', 'd-tr d-gros') + p(`M42 66A38 38 0 01${(80 + Math.cos(a) * 38).toFixed(1)} ${(66 + Math.sin(a) * 38).toFixed(1)}`, 'd-ta d-gros') + p(`M80 66L${x.toFixed(1)} ${y.toFixed(1)}`, 'd-tf') + o(80, 66, 5, 'd-a'); };
const matin = h => { const y = 78 - (h - 5) * 9; return `<clipPath id="mat${h}"><rect x="8" y="6" width="144" height="60" rx="8"/></clipPath><g clip-path="url(#mat${h})">` + r(8, 6, 144, 60, 0, 'd-ciel') + o(58, y, 14, 'd-sol') + p(`M58 ${y - 20}v-6M${58 - 18} ${y - 10}l-5-4M${58 + 18} ${y - 10}l5-4`, 'd-tsol') + p('M8 66V54q30-16 62-3t82-4v19z', 'd-a') + '</g>' + horloge(116, 56, 22, h); };
const duree = (part, n) => { const a = part * Math.PI * 2 - Math.PI / 2, g = part > .5 ? 1 : 0; return o(80, 45, 32, 'd-1 d-c') + (part >= 1 ? o(80, 45, 26, 'd-a') : p(`M80 45V19A26 26 0 ${g} 1${(80 + Math.cos(a) * 26).toFixed(1)} ${(45 + Math.sin(a) * 26).toFixed(1)}z`, 'd-a')) + o(80, 45, 13, 'd-1') + t(80, 49, n, 11); };
const tasse = p('M56 36h40v18a16 16 0 01-16 16h-8a16 16 0 01-16-16zM96 41h6a8 8 0 010 16h-6', 'd-2 d-c') + r(50, 74, 54, 4, 2, 'd-li') + p('M68 28q-4-5 0-9t0-9M82 28q-4-5 0-9t0-9', 'd-ta');
/** Un moteur de recherche : son vrai logo dans la barre d'adresse (img/recherche). */
const moteur = f => fen(18, 8, 124, 74) + r(38, 40, 84, 20, 10, 'd-0 d-c') + `<image href="img/${f}.svg" x="42.5" y="42.5" width="15" height="15"/>` + li(63, 48, [36]) + o(112, 49, 3.5, 'd-ta') + p('M114.5 51.5l3 3', 'd-ta');
const globe = (x, y, n = 16, c = 'd-ta') => o(x, y, n, c) + p(`M${x - n} ${y}h${2 * n}M${x} ${y - n}q${n * 1.1} ${n} 0 ${2 * n}q${-n * 1.1}-${n} 0-${2 * n}`, c);
const mini = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="${c[0]}" stroke="${c[3] || '#7f8ab055'}"/><rect x="${x}" y="${y + 13}" width="${w * .24}" height="${h - 13}" fill="${c[1]}"/>` + [5, 11, 17].map(i => `<circle cx="${x + 3 + i}" cy="${y + 7}" r="1.8" fill="${c[2]}" opacity=".5"/>`).join('') + `<rect x="${x + w * .56}" y="${y + h * .34}" width="${w * .36}" height="${h * .15}" rx="4" fill="${c[4]}"/>` + [.58, .7, .82].map((q, i) => `<rect x="${x + w * .32}" y="${y + h * q}" width="${w * [.6, .5, .34][i]}" height="4" rx="2" fill="${c[2]}" opacity=".55"/>`).join('') + [.32, .46, .6].map(q => `<rect x="${x + w * .05}" y="${y + h * q}" width="${w * .13}" height="4" rx="2" fill="${c[2]}" opacity=".4"/>`).join('');
const NOIR = ['#10131f', '#0a0c15', '#e8ecff', '#ffffff2e', '#4d68ff'], CLAIR = ['#ffffff', '#edeff7', '#12131b', '#00000024', '#1433ff'], NUIT = ['#212121', '#171717', '#ffffff', '#ffffff24', '#ffffff'], JOUR = ['#ffffff', '#f4f4f2', '#000000', '#00000024', '#1f1f1e'];
const deux = (a, b) => mini(16, 8, 128, 74, a) + '<clipPath id="moitie"><path d="M96 0h64v90H64z"/></clipPath><g clip-path="url(#moitie)">' + mini(16, 8, 128, 74, b) + '</g>' + p('M94.5 8L66 82', 'd-ta');
/** Un aperçu de l'application aux couleurs d'un thème de themes.js. */
export const apercu = c => mini(16, 8, 128, 74, [c['--bg'], c['--cote'] || c['--card'], c['--ink'], c['--rule'], c['--main']]);
const dif = (a, b) => fen(18, 8, 124, 74) + r(18.5, 27, 123, 17, 0, a, 'opacity=".28"') + r(18.5, 47, 123, 17, 0, b, 'opacity=".28"') + p('M26 35.5h7M26 55.5h7M29.5 52v7', 'd-tr') + li(40, 33.5, [70], a) + li(40, 53.5, [86], b) + li(40, 70, [44]);
const etapes = (y, n) => ['loupe', 'doc', 'cmd'].slice(0, n).map((k, i) => { const h = y + i * 12; return (k === 'loupe' ? o(42, h + 1, 3, 'd-ta') + p(`M44.5 ${h + 3.5}l2.5 2.5`, 'd-ta') : k === 'doc' ? r(39, h - 3, 7, 9, 1.5, 'd-ta') : p(`M39 ${h - 2}l3.5 3-3.5 3m5 0h4`, 'd-ta')) + li(54, h, [[56, 44, 64][i]]); }).join('');
const son = (x, y) => p(`M${x} ${y - 5}h6l9-8v26l-9-8h-6z`, 'd-a') + p(`M${x + 20} ${y - 6}q5 6 0 12M${x + 26} ${y - 11}q9 11 0 22`, 'd-ta');
const dossiers = q => q.map((s, i) => p(`M30 ${17 + i * 21}h13l4 4h26a3 3 0 013 3v8a3 3 0 01-3 3H30a3 3 0 01-3-3v-12a3 3 0 013-3z`, i ? 'd-2 d-c' : 'd-a') + s(i)).join('');
const coeur = (x, y, n = 1) => p(`M${x} ${y + 7 * n}c${-9 * n}-${6 * n} ${-9 * n}-${13 * n} ${-4 * n}-${13 * n} ${2.5 * n} 0 ${4 * n} ${2 * n} ${4 * n} ${3 * n} 0-${n} ${1.5 * n}-${3 * n} ${4 * n}-${3 * n} ${5 * n} 0 ${5 * n} ${7 * n}-${4 * n} ${13 * n}z`, 'd-coeur');

// Une clé par valeur proposée dans les réglages : un choix sans dessin laisse un trou dans la rangée (bureau/essai-reglages.js le vérifie).
const DESSINS = {
  rgat: {
    envoi: { '': () => touche(56, 46, 48, '↵') + bulle(34, 12, 70, 22) + li(43, 21, [46]) + avion(112, 24), ctrl: () => touche(26, 46, 48, /Mac/.test(navigator.platform) ? '⌘' : 'Ctrl') + p('M80 55v10m-5-5h10', 'd-tr') + touche(88, 46, 46, '↵') + bulle(34, 8, 70, 28) + li(43, 15, [50, 32]) + avion(112, 24) },
    relance: {
      non: () => bob(28, 26) + bulle(48, 14, 74, 24) + [68, 85, 102].map(x => o(x, 26, 3.5, 'd-li')).join('') + r(38, 54, 84, 24, 8, 'd-vide') + li(48, 64, [44]) + o(134, 66, 11, 'd-2 d-c') + r(129, 65, 10, 7, 2, 'd-tr') + p('M131 65v-3a3 3 0 016 0v3', 'd-tr'),
      '': () => bob(28, 26) + bulle(48, 14, 74, 24) + [68, 85, 102].map(x => o(x, 26, 3.5, 'd-a')).join('') + bulle(38, 54, 84, 24) + li(48, 64, [50]) + horloge(134, 66, 13, 3),
      stop: () => bob(28, 26, 14, 'droit') + p('M56 14h34l-5 6 5 6-5 6 5 6H56a8 8 0 01-8-8v-8a8 8 0 018-8z', 'd-2') + li(58, 24, [20]) + r(102, 15, 22, 22, 6, 'd-ko') + r(109, 22, 8, 8, 1.5, 'd-b') + bulle(38, 54, 76, 24, 'd-a') + li(48, 64, [50], 'd-o') + avion(122, 68),
    },
    img: { 640: () => photo(46, 34, 1), '': () => photo(76, 56, 2), 2000: () => photo(108, 80, 3) },
    etapes: {
      '': () => bulle(20, 8, 120, 74, 'd-1 d-c') + r(30, 17, 100, 16, 6, 'd-2') + p('M38 22l4 3.5-4 3.5', 'd-ta') + li(50, 23, [46]) + li(30, 44, [96, 84, 92, 50]),
      1: () => bulle(20, 4, 120, 82, 'd-1 d-c') + r(30, 11, 100, 42, 6, 'd-2') + etapes(20, 3) + li(30, 62, [96, 70]),
      rate: () => bulle(20, 8, 120, 74, 'd-1 d-c') + li(30, 20, [96, 84]) + r(30, 40, 100, 16, 6, 'd-2') + p('M37 44.5l7 7m0-7l-7 7', 'd-tko', 'style="stroke-width:2.4"') + li(52, 46, [50]) + li(30, 64, [96, 60]),
      zen: () => bulle(20, 8, 120, 74, 'd-1 d-c') + li(30, 20, [96, 84, 98, 90, 94, 56], 'd-li', 9.5),
    },
    annonce: { statut: () => son(18, 45) + bulle(64, 30, 74, 30) + bob(81, 45, 9) + coche(114, 45), '': () => son(18, 45) + bulle(60, 10, 86, 70) + bob(75, 25, 8) + li(90, 23, [44]) + li(70, 40, [66, 58, 64, 36]) },
    ordre: { '': () => dossiers(Array(3).fill(i => horloge(98, 25 + i * 21, 8, 3 + i * 3) + li(112, 23 + i * 21, [[28, 22, 16][i]]))), nom: () => dossiers(Array(3).fill(i => t(94, 30 + i * 21, 'ABC'[i], 14) + li(106, 23 + i * 21, [[34, 26, 30][i]]))), main: () => dossiers(Array(3).fill(i => [0, 1, 2].map(j => o(92, 20.5 + i * 21 + j * 4.5, 1.4, 'd-li') + o(97, 20.5 + i * 21 + j * 4.5, 1.4, 'd-li')).join('') + li(106, 23 + i * 21, [[26, 34, 20][i]]))) },
    heure: { '': () => r(30, 10, 100, 58, 7, 'd-1 d-c') + r(70, 68, 20, 8, 0, 'd-2') + r(54, 76, 52, 5, 2.5, 'd-3') + horloge(80, 39, 22, 10, 10), 12: () => r(14, 24, 132, 42, 10, 'd-0 d-c') + t(66, 53, '2:30', 25) + r(100, 36, 34, 18, 5, 'd-a') + t(117, 49.5, 'PM', 12, 'd-o'), 24: () => r(14, 24, 132, 42, 10, 'd-0 d-c') + t(80, 54, '14:30', 27) },
    jeu: { '': () => mini(16, 8, 128, 74, NUIT), clair: () => mini(16, 8, 128, 74, JOUR), sys: () => deux(NUIT, JOUR) },
    largeur: { '': () => ecran(50), large: () => ecran(74), pleine: () => ecran(94) },
    pd: { etroit: () => ecran(56, 22), '': () => ecran(48, 38), large: () => ecran(32, 58) },
    clos: { '': () => bulle(38, 14, 64, 24) + li(47, 21, [44, 30]) + bulle(58, 46, 64, 24, 'd-a') + li(67, 53, [44, 34], 'd-o') + bob(24, 28, 11) + coche(136, 60), ...Object.fromEntries([7, 30, 90].map(n => [n, () => bulle(62, 6, 36, 16, 'd-3') + p('M80 18v9', 'd-ta') + boite(n)])) },
    matin: Object.fromEntries([7, 8, 9, 10].map(h => [h === 9 ? '' : h, () => matin(h)])),
    moteur: { '': () => moteur('recherche/duckduckgo'), google: () => moteur('apps/google'), bing: () => moteur('recherche/bing'), qwant: () => moteur('recherche/qwant'), ecosia: () => moteur('recherche/ecosia'), brave: () => moteur('recherche/brave') },
    liens: { '': () => fen(8, 14, 82, 52, 'd-1') + li(18, 32, [46]) + li(18, 42, [34], 'd-a') + p('M56 44q14 0 20-2', 'd-ta') + fen(70, 26, 82, 56, 'd-2') + globe(111, 57, 15), 1: () => fen(16, 8, 128, 74) + li(24, 30, [40, 46]) + li(24, 48, [30], 'd-a') + p('M58 50q10 0 17-4m-5-2l6 2-3 5', 'd-ta') + r(84, 21, 59.5, 60, 0, 'd-2') + globe(114, 51, 16) },
    profil: { '': () => fen(18, 8, 124, 74) + vous(80, 38, 11, 'd-a') },
    difcoul: { '': () => dif('d-ko', 'd-ok'), bo: () => dif('d-or', 'd-a') },
  },
  rgacces: {
    demande: () => bob(24, 24, 13) + bulle(44, 8, 100, 48, 'd-1 d-c') + li(54, 17, [70, 52]) + r(54, 37, 38, 13, 5, 'd-a') + coche(73, 43.5, 'd-to') + r(97, 37, 38, 13, 5, 'd-3') + croix(116, 43.5, 3, 'd-tr') + p('M66 78l5.5-20 5 4.5 7-2-9 6.5 1.5 7-4.5-3z', 'd-tx d-c'),
    auto: () => p('M44 8h52l20 20v54H44z', 'd-1 d-c') + p('M96 8v20h20', 'd-tr') + li(54, 34, [48, 40], 'd-li', 10) + li(54, 54, [34], 'd-a') + p('M94 62l28-28 9 9-28 28-12 3z', 'd-a') + p('M117 39l9 9', 'd-to') + bob(28, 66, 12),
    complet: () => fen(16, 8, 128, 74) + li(28, 28, [60, 44, 54], 'd-li', 11) + p('M112 34l22 38H90z', 'd-or d-c') + p('M112 47v11M112 64v1', 'd-to d-gros') + bob(38, 68, 9),
  },
  rgp: {
    lg: { court: () => bob(28, 24, 13) + bulle(48, 12, 92, 24) + li(58, 22, [56]), '': () => bob(28, 24, 13) + bulle(48, 12, 92, 48) + li(58, 22, [70, 62, 68, 38]), long: () => bob(28, 18, 12) + bulle(48, 5, 92, 80) + li(58, 13, [72, 64, 70, 72, 60, 68, 72, 40]) },
    ton: { '': () => bob(80, 47, 28) + coeur(122, 26, 1.2) + coeur(38, 34, .9), doux: () => bob(80, 47, 28, 'doux') + p('M24 34q8-7 16 0t16 0M104 62q8-7 16 0t16 0', 'd-ta'), direct: () => bob(56, 46, 28, 'droit') + p('M94 46h42m-13-13l13 13-13 13', 'd-ta d-gros') },
    tu: { '': () => vous(38, 32, 11) + p('M38 45l-4 5 4 12 4-12z', 'd-a') + bob(122, 43, 15) + p('M62 44h34', 'd-tr', 'stroke-dasharray="3 6"'), tu: () => vous(64, 32, 11) + bob(98, 40, 17) + coeur(82, 16, 1) },
  },
  rggarde: { 0: () => infini, 30: () => poubelle(30), 90: () => poubelle(90) },
  rgpause: { 0: () => infini, 30: () => `<g transform="translate(-26)">${tasse}</g>` + horloge(116, 45, 24, 6, 30), 60: () => `<g transform="translate(-26)">${tasse}</g>` + horloge(116, 45, 24, 1) },
  rgmax: { 0: () => infini, 30: () => duree(.25, '30'), 60: () => duree(.5, '1 h'), 120: () => duree(1, '2 h') },
  rgvit: { 0.8: () => jauge(.15), '': () => jauge(.5), 1.2: () => jauge(.85) },
  rgweb: { '': () => globe(56, 45, 26) + bulle(92, 24, 46, 40) + t(115, 53, '?', 26), oui: () => globe(80, 45, 30) + o(106, 68, 12, 'd-a') + coche(105.5, 68, 'd-to'), non: () => globe(80, 45, 30, 'd-tr') + p('M52 73l56-56', 'd-tko d-gros') },
  theme: { '': () => deux(NOIR, CLAIR), light: () => mini(16, 8, 128, 74, CLAIR), dark: () => mini(16, 8, 128, 74, NOIR), terminal: () => mini(16, 8, 128, 74, NUIT) },
  rgdic: {
    non: () => micro(80, 42, 1.5, 'd-3') + p('M52 73l56-60', 'd-tko d-gros'),
    '': () => fen(18, 8, 124, 74) + globe(56, 50, 17) + micro(108, 48, 1.2),
    ici: () => r(34, 8, 92, 56, 7, 'd-1 d-c') + p('M22 70h116l-6 9H28z', 'd-2 d-c') + micro(80, 34, 1.2),
    parakeet: () => p('M64 84V46a22 22 0 0144 0c0 16-10 26-22 30l-10 8z', 'd-ok') + p('M64 84c0-22 6-30 18-32-2 16-6 24-18 32z', 'd-a') + o(92, 40, 7, 'd-b') + o(94, 40, 3.2, 'd-0') + p('M106 40q12 1 8 14-8 0-12-8z', 'd-or') + p('M56 66h44', 'd-tr') + p('M126 34q6 8 0 16M135 27q12 15 0 30M30 36q-6 8 0 16M21 29q-12 15 0 30', 'd-ta'),
    openai: () => nuage(85, 46), xai: () => nuage(85, 46), openrouter: () => nuage(85, 46), elevenlabs: () => nuage(85, 46) + [70, 77, 84, 91].map((x, i) => r(x, [38, 32, 35, 40][i], 3.5, [12, 24, 18, 8][i], 1.7, 'd-tx')).join(''),
  },
  // La voix de Bob : Bob parle, depuis l'ordinateur, une voix gardée ici, ou un service en ligne.
  rgvq: {
    '': () => r(34, 8, 92, 56, 7, 'd-1 d-c') + p('M22 70h116l-6 9H28z', 'd-2 d-c') + bob(68, 36, 15) + ONDES(94, 36),
    ici: () => bob(56, 45, 24) + ONDES(92, 45) + o(124, 70, 11, 'd-ok') + p('M124 64v11m-5-5l5 5 5-5', 'd-tb'),
    ...Object.fromEntries(['elevenlabs', 'mistral', 'google', 'xai', 'openrouter'].map(k => [k, () => nuage(85, 46) + (k === 'elevenlabs' ? [70, 77, 84, 91].map((x, i) => r(x, [38, 32, 35, 40][i], 3.5, [12, 24, 18, 8][i], 1.7, 'd-tx')).join('') : '')])),
  },
};
const LOGOS = { openai: 'openai', xai: 'grok', openrouter: 'openrouter', mistral: 'mistral', google: 'gemini' };

/** Le dessin d'un choix, ou rien quand il n'en a pas. */
export function dessin(a, v) {
  const [x, k] = a.split(':'), l = k ? DESSINS[x]?.[k] || (x === 'rgmax' ? DESSINS.rgmax : null) : DESSINS[x];
  const f = l?.[v] || (a === 'rgat:profil' ? l[''] : null);
  return typeof f === 'function' ? `<svg viewBox="0 0 160 90" aria-hidden="true">${f()}</svg>` + (/^rg(dic|vq)$/.test(x) && LOGOS[v] ? `<i style="--lo:url(${new URL(`../img/ia/${LOGOS[v]}.svg`, import.meta.url)})"></i>` : '') : '';
}
/** Une carte. `t` : son nom, `s` : une phrase, `d` : son dessin. */
export const carte = (a, v, on, t, d, s = '') => `<button data-a="${a}:${v}" aria-pressed="${on}"><span class="dess">${d}</span><span class="nomc"><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span></button>`;
/** Même appel que `seg` : l'action, les choix [valeur, nom, phrase], la valeur choisie, le nom du groupe. */
export const cartes = (a, l, v, n) => `<div class="cartes n${l.length}" role="group" aria-label="${n}">${l.map(x => carte(a, x[0], v === x[0], x[1], dessin(a, x[0]), x[2])).join('')}</div>`;
