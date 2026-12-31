// Un projet GitHub vu par l'IA : quels fichiers lui montrer, et que faire de sa réponse.
// Rien ici ne touche à la page ni à Internet : tout se teste seul (tests/depot.test.mjs).

const TEXTE = /\.(html?|css|scss|sass|less|m?[jt]sx?|cjs|vue|svelte|astro|json|md|mdx|txt|ya?ml|toml|ini|cfg|conf|xml|svg|csv|py|rb|php|java|kt|swift|go|rs|c|h|cc|cpp|hpp|cs|sh|bat|ps1|sql|lua|dart|r|ex|exs|erl|hs|pl|gradle|properties|tex|liquid|njk|ejs|hbs|twig)$|(^|\/)(readme|license|dockerfile|makefile|gemfile|procfile|cname|\.gitignore|\.htaccess)$/i;
const INUTILE = /(^|\/)(node_modules|vendor|dist|build|out|coverage|\.next|\.git|__pycache__|target|Pods|\.venv|venv)\/|(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|composer\.lock|poetry\.lock|cargo\.lock)$|\.min\.(js|css)$|\.map$/i;
/** Fichiers du projet qu'une IA peut lire : { p: chemin, s: empreinte, t: taille, m: droits }. */
export const lisibles = arbre => arbre.filter(f => f.type === 'blob' && TEXTE.test(f.path) && !INUTILE.test(f.path) && f.size < 200000).map(f => ({ p: f.path, s: f.sha, t: f.size, m: f.mode }));

const plat = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const VIDES = new Set('avec dans pour mais plus tout tous cette quel quelle est les des une sur par qui que quoi fais faire mets mettre change changer ajoute ajouter modifie modifier corrige corriger the and for with this that what make change add fix update from into fichier file projet project page code quels quelles sont nous vous mon mes ton tes son ses how where which are'.split(' '));
export const mots = t => [...new Set(plat(t).split(/[^a-z0-9\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]+/).filter(m => m.length > 2 && !VIDES.has(m)))];
const nom = p => plat(p.split('/').at(-1));
const COURANTS = [[/(^|\/)index\.html?$/i, 3], [/^readme/i, 2.5], [/(^|\/)(app|main|index)\.[a-z]+$/i, 2], [/^package\.json$/i, 1.5], [/\.css$/i, .6]];
const SENS = [[/couleur|police|taille|marge|style|design|colou?r|font|schrift|farbe|tipo de letra|色|글꼴|색/i, /\.(css|scss|sass|less)$/i], [/titre|texte|accueil|bouton|menu|title|text|button|home|titel|titulo|boton|タイトル|제목/i, /\.(html?|jsx|tsx|vue|svelte|md)$/i]];

/** Note d'un fichier d'après son chemin, et son texte s'il est déjà lu. `deja` : fichiers dont on vient de parler. */
export function noter(f, demande, deja = [], texte = '') {
  const t = plat(demande), p = plat(f.p);
  let n = 0;
  if (t.includes(p) || nom(f.p).includes('.') && t.includes(nom(f.p))) n += 100;
  if (deja.includes(f.p)) n += 8;
  for (const m of mots(demande)) { if (p.includes(m)) n += 6; if (texte && plat(texte).includes(m)) n += 6; }
  for (const [r, v] of COURANTS) if (r.test(f.p)) n += v;
  for (const [r, v] of SENS) if (r.test(demande) && v.test(f.p)) n += 3;
  return n - f.p.split('/').length * .3;
}
export const classer = (l, demande, deja, textes = {}) => l.map(f => [noter(f, demande, deja, textes[f.p]), f]).sort((a, b) => b[0] - a[0] || a[1].p.localeCompare(b[1].p)).map(x => x[1]);

/** Fichiers à montrer en entier, tant qu'il reste de la place. Un fichier nommé par la personne est montré même coupé. */
export function tenir(l, textes, demande, place, combien = 5) {
  const r = [], t = plat(demande);
  let reste = place;
  for (const f of l) {
    const x = textes[f.p];
    if (x === undefined || r.length >= combien) continue;
    const nomme = t.includes(nom(f.p));
    if (x.length + f.p.length + 20 <= reste) { r.push({ p: f.p, h: x }); reste -= x.length + f.p.length + 20; }
    else if (nomme && reste > 800) { r.push({ p: f.p, h: x.slice(0, reste - 100), coupe: 1 }); reste = 0; }
  }
  return r;
}
export const montrer = l => l.map(f => `FILE: ${f.p}\n\`\`\`\n${f.h}\n\`\`\``).join('\n\n');

/** Un chemin écrit par l'IA, seulement s'il reste dans le projet. Un nom seul retrouve son dossier. */
export function chemin(p, connus) {
  const sur = x => !!x && x.length <= 200 && !/[\0-\x1f]/.test(x) && !x.split('/').some(y => !y || y === '.' || y === '..' || /^\.git$/i.test(y));
  // Un fichier du projet se retrouve sous son nom exact : sur Mac et Linux, il peut contenir < > | ? * ou finir par une espace.
  if (typeof p === 'string' && connus.includes(p) && sur(p)) return p;
  p = p.trim().replace(/^[`*"']+|[`*"':]+$/g, '').replace(/\\/g, '/').replace(/^(\.?\/)+/, '');
  if (!sur(p)) return '';
  if (connus.includes(p)) return p;
  if (/[<>|?*]/.test(p)) return '';   // un fichier neuf : ces signes viennent d'un modèle de chemin, et Windows les refuse
  const l = p.includes('/') ? [] : connus.filter(x => x.split('/').at(-1) === p);
  return l.length === 1 ? l[0] : p;
}

const TITRE = /^[#*\s`]*(?:file|fichier|archivo|datei|ファイル|파일)\s*[:：]\s*(.+?)[*`\s]*$/i, CLOTURE = /^\s*(`{3,}|~{3,})\s*([^\s`]*)\s*$/;
/** Découpe la réponse : { fichiers: [{ p, h }], reste, entier }. `entier` est faux si l'IA s'est arrêtée dans un fichier. */
export function decouper(t) {
  const fichiers = [], reste = [];
  let p = '', dans = null, n = 0;
  for (const l of t.replace(/\r/g, '').split('\n')) {
    const c = CLOTURE.exec(l);
    if (dans) {
      if (c && c[2]) n++;                                         // un bloc ouvert à l'intérieur (fichier Markdown)
      else if (c && n) n--;
      else if (c) { fichiers.push({ p, h: dans.join('\n') }); dans = null; p = ''; continue; }
      dans.push(l); continue;
    }
    const m = TITRE.exec(l);
    if (m) { p = m[1]; continue; }
    if (c && p) { dans = []; n = 0; continue; }
    if (p && l.trim()) { reste.push(p); p = ''; }
    reste.push(l);
  }
  if (dans) fichiers.push({ p, h: dans.join('\n'), coupe: 1 });
  return { fichiers, reste: reste.join('\n').replace(/\n{3,}/g, '\n\n').trim(), entier: !dans };
}

const PIECE = /<{5,}[^\n]*\n([\s\S]*?)\n?={5,}[^\n]*\n([\s\S]*?)\n?>{5,}[^\n]*/g;
const PARESSE = /^\s*(\/\/|#|\/\*|<!--|\*)?\s*(\.{3}|…)\s*(le |the |el |der )?(rest|reste|existing|existant|inchang|unchanged|same|resto|unver)/im;
/** Nouveau texte d'un fichier. Lève 'piece' si un passage à remplacer est introuvable, 'incomplet' si l'IA a sauté du contenu. */
export function appliquer(avant, ecrit) {
  if (avant?.includes('\r\n') && /^<{5,}/m.test(ecrit)) return appliquer(avant.replace(/\r\n/g, '\n'), ecrit.replace(/\r\n/g, '\n')).replace(/\n/g, '\r\n');
  if (/^<{5,}/m.test(ecrit)) {
    let h = avant ?? '', n = 0;
    for (const [, a, b] of ecrit.matchAll(PIECE)) {
      const i = a ? h.indexOf(a) : -1;
      if (i < 0 || h.indexOf(a, i + 1) >= 0) throw new Error('piece');
      h = h.slice(0, i) + b + h.slice(i + a.length); n++;
    }
    if (!n) throw new Error('piece');
    return h;
  }
  if (PARESSE.test(ecrit) && !PARESSE.test(avant || '')) throw new Error('incomplet');
  if (avant && avant.length > 1500 && ecrit.length < avant.length * .35) throw new Error('incomplet');
  const fin = avant === undefined || avant === null || avant.endsWith('\n');
  const h = ecrit.replace(/\n+$/, '') + (fin ? '\n' : '');
  return avant?.includes('\r\n') ? h.replace(/\n/g, '\r\n') : h;
}

/** Différences ligne par ligne : { plus, moins, l: [[' ' | '+' | '-' | '…', texte]] }. */
export function differences(avant, apres, max = 300) {
  const c = t => { const l = (t || '').replace(/\r/g, '').split('\n'); if (l.at(-1) === '') l.pop(); return l; };
  const a = c(avant), b = c(apres);
  let d = 0, f = 0;
  while (d < a.length && d < b.length && a[d] === b[d]) d++;
  while (f < a.length - d && f < b.length - d && a[a.length - 1 - f] === b[b.length - 1 - f]) f++;
  const x = a.slice(d, a.length - f), y = b.slice(d, b.length - f), r = [];
  if (x.length * y.length > 2e6) r.push(...x.map(t => ['-', t]), ...y.map(t => ['+', t]));
  else {
    const T = Array.from({ length: x.length + 1 }, () => new Uint16Array(y.length + 1));
    for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) T[i][j] = x[i] === y[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
    for (let i = 0, j = 0; i < x.length || j < y.length;) {
      if (i < x.length && j < y.length && x[i] === y[j]) { r.push([' ', x[i++]]); j++; }
      else if (j >= y.length || i < x.length && T[i + 1][j] >= T[i][j + 1]) r.push(['-', x[i++]]);
      else r.push(['+', y[j++]]);
    }
  }
  const plus = r.filter(l => l[0] === '+').length, moins = r.filter(l => l[0] === '-').length;
  const tout = [...a.slice(Math.max(0, d - 2), d).map(t => [' ', t]), ...r, ...a.slice(a.length - f, a.length - f + 2).map(t => [' ', t])];
  // Loin d'un changement, les lignes pareilles sont sautées.
  const l = [];
  tout.forEach((z, i) => { if (z[0] !== ' ' || tout.slice(Math.max(0, i - 2), i + 3).some(q => q[0] !== ' ')) l.push(z); else if (l.at(-1)?.[0] !== '…') l.push(['…', '']); });
  return { plus, moins, l: l.length > max ? [...l.slice(0, max), ['…', '']] : l };
}

/** Les passages qui changent entre deux textes : [{ a, n, b, m, moins, plus }] (première ligne et nombre de lignes, avant puis après). */
export function morceaux(avant, apres) {
  const x = avant.split('\n'), y = apres.split('\n'), r = []; let d = 0, f = 0;
  while (d < x.length && d < y.length && x[d] === y[d]) d++;
  while (f < x.length - d && f < y.length - d && x[x.length - 1 - f] === y[y.length - 1 - f]) f++;
  const p = x.slice(d, x.length - f), q = y.slice(d, y.length - f); if (!p.length && !q.length) return r;
  const un = (a, n, b, m) => r.push({ a, n, b, m, moins: x.slice(a, a + n), plus: y.slice(b, b + m) });
  if (p.length * q.length > 2e6) { un(d, p.length, d, q.length); return r; }
  const T = Array.from({ length: p.length + 1 }, () => new Uint16Array(q.length + 1));
  for (let i = p.length - 1; i >= 0; i--) for (let j = q.length - 1; j >= 0; j--) T[i][j] = p[i] === q[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
  for (let i = 0, j = 0; i < p.length || j < q.length;) {
    if (i < p.length && j < q.length && p[i] === q[j]) { i++; j++; continue; }
    const a = i, b = j;
    while ((i < p.length || j < q.length) && !(i < p.length && j < q.length && p[i] === q[j])) if (j >= q.length || i < p.length && T[i + 1][j] >= T[i][j + 1]) i++; else j++;
    un(d + a, i - a, d + b, j - b);
  }
  return r;
}
/** Réunit deux textes partis du même (`base`), quand les passages qu'ils changent ne se touchent pas. null : ils se recouvrent, quelqu'un doit choisir. */
export function reunir(base, nous, eux) {
  if (nous === eux || eux === base) return nous;
  if (nous === base) return eux;
  const A = morceaux(base, nous), B = morceaux(base, eux);
  if (A.some(x => B.some(y => x.a <= y.a + y.n && y.a <= x.a + x.n))) return null;
  const l = base.split('\n'), r = []; let i = 0;
  for (const m of [...A, ...B].sort((x, y) => x.a - y.a)) { r.push(...l.slice(i, m.a), ...m.plus); i = m.a + m.n; }
  return [...r, ...l.slice(i)].join('\n');
}
/** Le texte où seuls les passages dont le numéro est dans `gardes` sont appliqués. */
export function assembler(avant, l, gardes) {
  const x = avant.split('\n'), r = []; let i = 0;
  l.forEach((m, k) => { r.push(...x.slice(i, m.a), ...gardes.includes(k) ? m.plus : m.moins); i = m.a + m.n; });
  return [...r, ...x.slice(i)].join('\n');
}

const blanc = t => t.replace(/\s+/g, '');
/** Les lignes où seuls les espaces changent redeviennent des lignes pareilles. Rend { l, plus, moins }. */
export function sansEspaces(l) {
  const r = [];
  for (let i = 0; i < l.length;) {
    if (l[i][0] !== '-') { r.push(l[i++]); continue; }
    let j = i; while (l[j]?.[0] === '-') j++; let k = j; while (l[k]?.[0] === '+') k++;
    const m = l.slice(i, j), p = l.slice(j, k);
    if (m.length === p.length && m.every((x, n) => blanc(x[1]) === blanc(p[n][1]))) r.push(...p.map(x => [' ', x[1]])); else r.push(...m, ...p);
    i = k;
  }
  return { l: r, plus: r.filter(x => x[0] === '+').length, moins: r.filter(x => x[0] === '-').length };
}
/** Les mêmes lignes sur deux colonnes : [[signe, avant], [signe, après]]. Une ligne retirée fait face à celle qui la remplace. */
export function cotes(l) {
  const r = [];
  for (let i = 0; i < l.length;) {
    if (l[i][0] === ' ' || l[i][0] === '…') { r.push([l[i], l[i]]); i++; continue; }
    let j = i; while (l[j]?.[0] === '-') j++; let k = j; while (l[k]?.[0] === '+') k++;
    const m = l.slice(i, j), p = l.slice(j, k);
    for (let n = 0; n < Math.max(m.length, p.length); n++) r.push([m[n] || ['', ''], p[n] || ['', '']]);
    i = k;
  }
  return r;
}
const uni = t => t.replace(/\r\n/g, '\n');
/** Le même texte, quelles que soient ses fins de ligne : sous Windows, Git les réécrit dans la copie de travail de chaque IA. */
export const memeTexte = (a, b) => a === b || typeof a === 'string' && typeof b === 'string' && uni(a) === uni(b);
/** `t` avec les fins de ligne de `modele`, le fichier de la personne. */
export const finsDe = (t, modele) => typeof t !== 'string' || typeof modele !== 'string' || !modele.includes('\n') ? t : modele.includes('\r\n') ? uni(t).replace(/\n/g, '\r\n') : uni(t);
