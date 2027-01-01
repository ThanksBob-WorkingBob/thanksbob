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

// Ce qui change entre deux suites de lignes, sans jamais attendre : le plus court chemin de Myers quand il est court,
// sinon le tableau complet s'il est petit, sinon des ancres (les lignes présentes une seule fois de chaque côté), puis la même chose entre deux ancres.
const BORNE = 1000, FOND = 48;
/** Myers entre X[a0..a1[ et Y[b0..b1[. Au-delà de `BORNE` changements : false si `force` manque, sinon il garde le chemin le plus avancé et repart de là. */
function myers(X, Y, a0, a1, b0, b1, dx, dy, force) {
  for (;;) {
    const n = a1 - a0, m = b1 - b0;
    if (!n || !m) { dx.fill(1, a0, a1); dy.fill(1, b0, b1); return true; }
    const lim = Math.min(BORNE, n + m), c = lim + 1, V = new Int32Array(2 * lim + 3).fill(-2), T = [];
    let d = 0, k = 0, fini = false;
    boucle: for (; d <= lim; d++) {
      for (k = -d; k <= d; k += 2) {
        let i = 0;
        if (d) {
          // Une ligne retirée (depuis la diagonale de gauche) ou ajoutée (depuis celle de droite) : ce qui mène le plus loin.
          const g = k > -d ? V[c + k - 1] : -2, h = k < d ? V[c + k + 1] : -2, r = g >= 0 && g < n ? g + 1 : -2, s = h >= 0 && h - k <= m ? h : -2;
          i = r > s ? r : s; if (i < 0) { V[c + k] = -2; continue; }
        }
        while (i < n && i - k < m && X[a0 + i] === Y[b0 + i - k]) i++;
        V[c + k] = i;
        if (i >= n && i - k >= m) { fini = true; break boucle; }
      }
      T.push(V.slice(c - d, c + d + 1));
    }
    if (!fini && !force) return false;
    let i = n;
    if (!fini) {
      // Trop de changements : le point le plus avancé sert de départ au tour suivant.
      d = lim; const P = T[d]; let mieux = -1;
      for (let q = -d; q <= d; q += 2) { const v = P[q + d]; if (v >= 0 && 2 * v - q > mieux) { mieux = 2 * v - q; k = q; i = v; } }
      if (mieux <= 0) { dx.fill(1, a0, a1); dy.fill(1, b0, b1); return true; }
    }
    const ia = i, ja = i - k;
    for (; d > 0; d--) {
      const P = T[d - 1], g = k > -d ? P[k - 1 + d - 1] : -2, h = k < d ? P[k + 1 + d - 1] : -2;
      if ((g >= 0 && g < n ? g + 1 : -2) > (h >= 0 && h - k <= m ? h : -2)) { dx[a0 + g] = 1; k--; } else { dy[b0 + h - k - 1] = 1; k++; }
    }
    if (fini) return true;
    a0 += ia; b0 += ja;
  }
}
function comparer(X, Y, a0, a1, b0, b1, dx, dy, fond) {
  while (a0 < a1 && b0 < b1 && X[a0] === Y[b0]) { a0++; b0++; }
  while (a0 < a1 && b0 < b1 && X[a1 - 1] === Y[b1 - 1]) { a1--; b1--; }
  if (a0 === a1 || b0 === b1) { dx.fill(1, a0, a1); dy.fill(1, b0, b1); return; }
  if (myers(X, Y, a0, a1, b0, b1, dx, dy, fond >= FOND)) return;
  const n = a1 - a0, m = b1 - b0;
  if (n * m <= 2e6) {
    // Assez petit pour le tableau complet : le compte reste le plus petit possible.
    const T = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i][j] = X[a0 + i] === Y[b0 + j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
    for (let i = 0, j = 0; i < n || j < m;) {
      if (i < n && j < m && X[a0 + i] === Y[b0 + j]) { i++; j++; }
      else if (j >= m || i < n && T[i + 1][j] >= T[i][j + 1]) dx[a0 + i++] = 1;
      else dy[b0 + j++] = 1;
    }
    return;
  }
  const vu = new Map();
  for (let i = a0; i < a1; i++) { const v = vu.get(X[i]); if (v) v[0]++; else vu.set(X[i], [1, 0, i, 0]); }
  for (let j = b0; j < b1; j++) { const v = vu.get(Y[j]); if (v) { v[1]++; v[3] = j; } }
  // La plus longue suite d'ancres qui gardent leur ordre des deux côtés.
  const tas = [], l = [];
  for (let i = a0; i < a1; i++) {
    const v = vu.get(X[i]); if (v[0] !== 1 || v[1] !== 1) continue;
    let p = 0, q = tas.length; while (p < q) { const z = p + q >> 1; if (l[tas[z]][1] < v[3]) p = z + 1; else q = z; }
    l.push([i, v[3], p ? tas[p - 1] : -1]); tas[p] = l.length - 1;
  }
  if (!tas.length) { myers(X, Y, a0, a1, b0, b1, dx, dy, true); return; }
  const suite = []; for (let z = tas.at(-1); z >= 0; z = l[z][2]) suite.push(l[z]);
  let i = a0, j = b0;
  for (let z = suite.length - 1; z >= 0; z--) { comparer(X, Y, i, suite[z][0], j, suite[z][1], dx, dy, fond + 1); i = suite[z][0] + 1; j = suite[z][1] + 1; }
  comparer(X, Y, i, a1, j, b1, dx, dy, fond + 1);
}
/** Les lignes de `x` qui s'en vont et celles de `y` qui arrivent : { dx, dy }, un 1 par ligne touchée. */
export function marques(x, y) {
  const n = new Map(), num = l => Int32Array.from(l, t => { let v = n.get(t); if (v === undefined) n.set(t, v = n.size); return v; });
  const dx = new Uint8Array(x.length), dy = new Uint8Array(y.length);
  comparer(num(x), num(y), 0, x.length, 0, y.length, dx, dy, 0);
  return { dx, dy };
}

/** Différences ligne par ligne : { plus, moins, l: [[' ' | '+' | '-' | '…', texte, numéro avant, numéro après]] }. Un numéro à 0 : la ligne n'est pas de ce côté.
 * Au-delà de `max` lignes, la liste s'arrête sur ['…', '', 0, 0, nombre de lignes non montrées]. `max` à 0 : les comptes seulement. */
export function differences(avant, apres, max = 300) {
  const c = t => { const l = (t || '').replace(/\r/g, '').split('\n'); if (l.at(-1) === '') l.pop(); return l; };
  const a = c(avant), b = c(apres), { dx, dy } = marques(a, b);
  let plus = 0, moins = 0; for (const v of dx) moins += v; for (const v of dy) plus += v;
  if (!max || !plus && !moins) return { plus, moins, l: [] };
  const tout = [];
  for (let i = 0, j = 0; i < a.length || j < b.length;) {
    if (i < a.length && dx[i]) tout.push(['-', a[i], ++i, 0]);
    else if (j < b.length && dy[j]) tout.push(['+', b[j], 0, ++j]);
    else tout.push([' ', a[i], ++i, ++j]);
  }
  // Loin d'un changement, les lignes pareilles sont sautées.
  const pres = new Uint8Array(tout.length);
  for (let i = 0, d = 3; i < tout.length; i++) { d = tout[i][0] === ' ' ? d + 1 : 0; if (d < 3) pres[i] = 1; }
  for (let i = tout.length - 1, d = 3; i >= 0; i--) { d = tout[i][0] === ' ' ? d + 1 : 0; if (d < 3) pres[i] = 1; }
  const l = [];
  tout.forEach((z, i) => { if (pres[i]) { if (l.length && !pres[i - 1]) l.push(['…', '']); l.push(z); } });
  if (l.length <= max) return { plus, moins, l };
  return { plus, moins, l: [...l.slice(0, max), ['…', '', 0, 0, l.slice(max).filter(z => z[0] !== '…').length]] };
}

/** Les passages qui changent entre deux textes : [{ a, n, b, m, moins, plus }] (première ligne et nombre de lignes, avant puis après). */
export function morceaux(avant, apres) {
  const x = avant.split('\n'), y = apres.split('\n'), r = []; let d = 0, f = 0;
  while (d < x.length && d < y.length && x[d] === y[d]) d++;
  while (f < x.length - d && f < y.length - d && x[x.length - 1 - f] === y[y.length - 1 - f]) f++;
  const p = x.slice(d, x.length - f), q = y.slice(d, y.length - f); if (!p.length && !q.length) return r;
  const un = (a, n, b, m) => r.push({ a, n, b, m, moins: x.slice(a, a + n), plus: y.slice(b, b + m) });
  if (p.length * q.length > 2e6) {
    // Trop grand pour le tableau : le même calcul que `differences`.
    const { dx, dy } = marques(p, q);
    for (let i = 0, j = 0; i < p.length || j < q.length;) {
      if (!dx[i] && !dy[j]) { i++; j++; continue; }
      const a = i, b = j; while (dx[i]) i++; while (dy[j]) j++;
      un(d + a, i - a, d + b, j - b);
    }
    return r;
  }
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
    if (m.length === p.length && m.every((x, n) => blanc(x[1]) === blanc(p[n][1]))) r.push(...p.map((x, n) => x.length > 2 ? [' ', x[1], m[n][2], x[3]] : [' ', x[1]])); else r.push(...m, ...p);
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
