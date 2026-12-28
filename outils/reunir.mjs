// Après un « git merge » qui laisse des conflits : réunit, mot par mot, ceux où les deux côtés n'ont pas touché
// aux mêmes mots. Les lignes de l'application sont longues : git voit un conflit dès que deux personnes
// changent la même ligne, même à deux endroits différents.
//   node outils/reunir.mjs              tous les fichiers en conflit
//   node outils/reunir.mjs docs/js/app.js
// Ce qui se recouvre vraiment reste marqué (<<<<<<< … >>>>>>>), à régler à la main. Rien n'est ajouté à l'index.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const mots = t => t.match(/[\p{L}\p{N}_]+|\n|[ \t]+|[^\p{L}\p{N}_\s]|\s/gu) || [];

/** Changements pour passer de A à B : [début, fin, mots de remplacement], sur les mots de A. */
function changements(A, B) {
  const n = A.length, m = B.length, l = new Uint16Array((n + 1) * (m + 1)), k = m + 1;
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) l[i * k + j] = A[i] === B[j] ? l[(i + 1) * k + j + 1] + 1 : Math.max(l[(i + 1) * k + j], l[i * k + j + 1]);
  const r = []; let i = 0, j = 0, d = -1, dj = 0;
  const fermer = () => { if (d >= 0) { r.push([d, i, B.slice(dj, j)]); d = -1; } };
  while (i < n || j < m) {
    if (i < n && j < m && A[i] === B[j]) { fermer(); i++; j++; continue; }
    if (d < 0) { d = i; dj = j; }
    if (j < m && (i === n || l[i * k + j + 1] >= l[(i + 1) * k + j])) j++; else i++;
  }
  fermer();
  return r;
}
const heurte = (x, y) => x[0] === x[1] && y[0] === y[1] ? x[0] === y[0] : x[0] === x[1] ? y[0] < x[0] && x[0] < y[1] : y[0] === y[1] ? x[0] < y[0] && y[0] < x[1] : Math.max(x[0], y[0]) < Math.min(x[1], y[1]);
const pareils = (a, b) => JSON.stringify(a.map(x => x[2].join(''))) === JSON.stringify(b.map(x => x[2].join(''))) && a.length === b.length;

/** Réunit deux versions d'un même texte de départ. Rend le texte réuni, ou null s'il faut un humain. */
export function reunir(nous, base, eux) {
  if (nous === eux || eux === base) return nous;
  if (nous === base) return eux;
  // Un côté a retiré ou ajouté un grand morceau : aligner mot à mot ne voudrait plus rien dire.
  if (Math.min(nous.length, eux.length) < .6 * base.length || Math.max(nous.length, eux.length) > 1.8 * Math.max(base.length, 200)) return null;
  const B = mots(base), N = mots(nous), E = mots(eux);
  if (B.length * Math.max(N.length, E.length) > 3e7) return null;
  const a = changements(B, N), c = changements(B, E);
  if (a.some(x => c.some(y => heurte(x, y) || x[0] === y[0] && x[1] === y[1]))) return null;
  const tout = [...a, ...c].sort((x, y) => x[0] - y[0] || x[1] - y[1]), r = []; let i = 0;
  for (const [d, f, t] of tout) { r.push(...B.slice(i, d), ...t); i = f; }
  r.push(...B.slice(i));
  // Contrôle : dans le résultat, on retrouve exactement mes changements par rapport à eux, et les leurs par rapport à moi.
  const R = r;
  return pareils(changements(E, R), a) && pareils(changements(N, R), c) ? r.join('') : null;
}

const BLOC = /<<<<<<< [^\n]*\n([\s\S]*?)\|\|\|\|\|\|\| [^\n]*\n([\s\S]*?)=======\n([\s\S]*?)>>>>>>> [^\n]*\n/g;
/** Passe sur un fichier aux marques de conflit « diff3 ». Rend [texte, réunis, restants]. */
export function passer(texte) {
  let faits = 0, restants = 0;
  return [texte.replace(BLOC, (bloc, n, b, e) => { const r = reunir(n, b, e); if (r === null) { restants++; return bloc; } faits++; return r; }), faits, restants];
}

if (process.argv[1]?.endsWith('reunir.mjs')) {
  const git = (...a) => execFileSync('git', a, { encoding: 'utf8' });
  const fichiers = process.argv.slice(2).length ? process.argv.slice(2) : git('diff', '--name-only', '--diff-filter=U').split('\n').filter(Boolean);
  if (!fichiers.length) console.log('Aucun fichier en conflit.');
  let reste = 0;
  for (const f of fichiers) {
    try { git('checkout', '--conflict=diff3', '--', f); } catch { console.log(f, ': pas un conflit de texte, à voir à la main'); reste++; continue; }
    const [t, faits, restants] = passer(readFileSync(f, 'utf8'));
    writeFileSync(f, t); reste += restants;
    console.log(`${f} : ${faits} réunis, ${restants} à faire à la main`);
  }
  if (fichiers.length) console.log(reste ? 'Réglez ce qui reste, relancez les essais, puis « git add ».' : 'Tout est réuni. Relisez (git diff), relancez les essais, puis « git add ».');
}
