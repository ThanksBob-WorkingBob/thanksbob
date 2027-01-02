// Les flèches d'un flux : elles contournent les éléments, arrivent toujours droit, et chacune a sa place sur le bord (demande du propriétaire : pas de défaut dans les flèches). Des calculs seulement, essayés par tests/flux-agents.test.mjs.
// Tout est compté en carreaux de U points. Chaque flèche cherche le chemin le moins cher sur la grille : un virage coûte, longer un élément coûte, passer sur une autre flèche coûte beaucoup.
import { PLEIN } from './flux-regles.js';

const BW = PLEIN.w, BH = PLEIN.h;
export const U = 16, W = BW * U, H = BH * U;
/** Un tas : le moins cher sort d'abord. */
const tas = () => { const F = []; return { get n() { return F.length; }, mets(c, s) { let i = F.length; F.push([c, s]); while (i) { const p = i - 1 >> 1; if (F[p][0] <= F[i][0]) break; [F[p], F[i]] = [F[i], F[p]]; i = p; } }, ote() { const r = F[0], q = F.pop(); if (F.length) { F[0] = q; let i = 0; for (;;) { let m = i; for (const j of [2 * i + 1, 2 * i + 2]) if (j < F.length && F[j][0] < F[m][0]) m = j; if (m === i) break; [F[m], F[i]] = [F[i], F[m]]; i = m; } } return r; } }; };
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];

/** Rend, pour chaque flèche de `D.l` et dans le même ordre, { l, p : ses points }. */
export function routes(D) {
  const B = D.b, bloc = i => B.find(b => b.id === i), x0 = Math.min(...B.map(b => b.x)) - 9, y0 = Math.min(...B.map(b => b.y)) - 9, nx = Math.max(...B.map(b => b.x)) + BW + 10 - x0, ny = Math.max(...B.map(b => b.y)) + BH + 10 - y0;
  const mur = new Uint8Array(nx * ny), pris = new Uint8Array(nx * ny * 2), I = (x, y) => (y - y0) * nx + x - x0;
  for (const b of B) for (let m = 3; m >= 0; m--) for (let y = b.y - m; y <= b.y + BH + m; y++) for (let x = b.x - m; x <= b.x + BW + m; x++) mur[I(x, y)] = Math.max(mur[I(x, y)], 4 - m);   // 4 : l'élément ; 3, 2, 1 : de moins en moins près
  // Chaque flèche a sa propre place sur le bord de l'élément : deux pointes ne se superposent jamais.
  const cotes = {}, ends = D.l.map((l, i) => ({ i, l, sa: l.k === 'ret' ? 'h' : l.k === 'bou' ? 'b' : 'd', sb: l.k === 'ret' ? 'h' : l.k === 'bou' ? 'b' : 'g' }));
  for (const e of ends) { (cotes[e.l.a + e.sa] ??= []).push([e, 'pa', e.l.b]); (cotes[e.l.b + e.sb] ??= []).push([e, 'pb', e.l.a]); }
  for (const [k, v] of Object.entries(cotes)) {
    const b = bloc(parseInt(k)), c = k.at(-1), hz = c === 'h' || c === 'b', n = v.length, L = hz ? BW : BH; v.sort((p, q) => hz ? bloc(p[2]).x - bloc(q[2]).x : bloc(p[2]).y - bloc(q[2]).y || bloc(p[2]).x - bloc(q[2]).x);
    v.forEach(([e, q], i) => { const pas = n === 1 ? 0 : n === 2 ? 2 : 1, o = Math.max(1, Math.min(L - 1, Math.round(L / 2 - (n - 1) * pas / 2 + i * pas))); e[q] = c === 'd' ? [b.x + BW, b.y + o, 1, 0] : c === 'g' ? [b.x, b.y + o, -1, 0] : c === 'h' ? [b.x + o, b.y, 0, -1] : [b.x + o, b.y + BH, 0, 1]; });
  }
  const rang = l => l.k === 'bou' ? 2 : l.k === 'ret' ? 1 : 0, ordre = [...ends].sort((a, b) => rang(a.l) - rang(b.l)), out = [];
  // Le départ et l'arrivée de chaque flèche sont réservés d'avance : aucune autre ne passe dessus.
  for (const e of ends) for (const [x, y, dx, dy] of [e.pa, e.pb]) for (let i = 0; i <= 2; i++) pris[I(x + dx * i, y + dy * i) * 2 + (dx ? 1 : 0)] = 1;
  for (const e of ordre) {
    const [ax, ay, adx, ady] = e.pa, [bx, by, bdx, bdy] = e.pb, sx = ax + adx * 2, sy = ay + ady * 2, tx = bx + bdx * 2, ty = by + bdy * 2, d0 = DX.findIndex((q, i) => q === adx && DY[i] === ady), d1 = DX.findIndex((q, i) => q === -bdx && DY[i] === -bdy);
    const cout = new Float64Array(nx * ny * 4).fill(1e9), de = new Int32Array(nx * ny * 4).fill(-1), F = tas(), s0 = I(sx, sy) * 4 + d0, but = I(tx, ty); cout[s0] = 0; F.mets(0, s0); let fin = -1, best = 1e9;
    while (F.n) {
      const [c, s] = F.ote(); if (c >= best) break; if (c > cout[s]) continue; const p = s >> 2, d = s & 3, x = p % nx + x0, y = (p / nx | 0) + y0;
      if (p === but && (d + 2) % 4 !== d1) { const t = c + (d === d1 ? 0 : 7); if (t < best) { best = t; fin = s; } }
      for (let n = 0; n < 4; n++) {
        if ((n + 2) % 4 === d) continue; const X = x + DX[n], Y = y + DY[n]; if (X <= x0 || Y <= y0 || X >= x0 + nx - 1 || Y >= y0 + ny - 1) continue;
        const q = I(X, Y), v = n & 1 ? 0 : 1, w = c + 1 + (n === d ? 0 : 7) + (q === but ? 0 : [0, .1, .3, 5, 90][mur[q]] + (pris[q * 2 + v] ? 30 : 0)) + (pris[q * 2 + 1 - v] ? 1.5 : 0), t = q * 4 + n; if (w < cout[t] - 1e-9) { cout[t] = w; de[t] = s; F.mets(w, t); }
      }
    }
    let P = []; for (let s = fin; s >= 0; s = de[s]) { const p = s >> 2; P.unshift([p % nx + x0, (p / nx | 0) + y0]); }
    for (let i = 1; i < P.length; i++) { const v = P[i][0] === P[i - 1][0] ? 0 : 1; for (const q of [P[i], P[i - 1]]) pris[I(...q) * 2 + v] = 1; }
    P = [[ax, ay], ...P, [bx, by]]; const R = [P[0]]; for (let i = 1; i < P.length - 1; i++) { const [a, b, c] = [R.at(-1), P[i], P[i + 1]]; if ((a[0] === b[0] && b[0] === c[0]) || (a[1] === b[1] && b[1] === c[1])) continue; R.push(b); } R.push(P.at(-1));
    out[e.i] = { l: e.l, p: R.map(q => [q[0] * U, q[1] * U]) };
  }
  return out;
}
/** Le trait, aux coins arrondis, arrêté à la base de la pointe ; puis la pointe. */
export function trace(p) {
  const q = p.map(a => [...a]), n = q.length - 1, dx = Math.sign(q[n][0] - q[n - 1][0]), dy = Math.sign(q[n][1] - q[n - 1][1]); q[n] = [q[n][0] - dx * 13, q[n][1] - dy * 13];
  let d = `M${q[0]}`; for (let i = 1; i < n; i++) { const [a, b, c] = [q[i - 1], q[i], q[i + 1]], la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), r = Math.min(12, la / 2, lc / 2); d += `L${b[0] - (b[0] - a[0]) / la * r} ${b[1] - (b[1] - a[1]) / la * r}Q${b} ${b[0] + (c[0] - b[0]) / lc * r} ${b[1] + (c[1] - b[1]) / lc * r}`; }
  const e = p[n]; return [d + `L${q[n]}`, `M${e[0] - dx * 3} ${e[1] - dy * 3}l${-dx * 11 - dy * 6.5} ${-dy * 11 + dx * 6.5}l${dy * 13} ${-dx * 13}z`];
}
/** Où poser un mot de largeur `w` : sur sa flèche, là où il ne touche ni un élément, ni une autre flèche, ni un autre mot. `prises` : les places déjà données. */
export function place(D, R, p, w, prises, h = 24) {
  const autres = R.filter(r => r.p !== p).flatMap(r => r.p.slice(1).map((b, i) => [r.p[i], b])), net = (x, y) => autres.every(([a, b]) => Math.max(a[0], b[0]) < x - w / 2 - 4 || Math.min(a[0], b[0]) > x + w / 2 + 4 || Math.max(a[1], b[1]) < y - h / 2 - 4 || Math.min(a[1], b[1]) > y + h / 2 + 4);
  const C = []; for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), hz = a[1] === b[1]; for (let t = 0; t <= L; t += 8) { const k = t / L || 0; C.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.abs(t - L / 2) - (hz ? L * .5 : L * .35) + (i === 1 || i === p.length - 1 ? 40 : 0) + (Math.min(t, L - t) < (hz ? w / 2 : h / 2) + 12 ? 60 : 0)]); } }
  C.sort((a, b) => a[2] - b[2]); const libre = (x, y) => D.b.every(b => x + w / 2 < b.x * U - 3 || x - w / 2 > b.x * U + W + 3 || y + h / 2 < b.y * U - 3 || y - h / 2 > b.y * U + H + 3) && prises.every(r => x + w / 2 < r[0] || x - w / 2 > r[2] || y + h / 2 < r[1] || y - h / 2 > r[3]);
  const e = p.at(-1), loin = (x, y) => x + w / 2 < e[0] - 16 || x - w / 2 > e[0] + 16 || y + h / 2 < e[1] - 16 || y - h / 2 > e[1] + 16;   // pas sur la pointe ; si rien n'est libre sur la flèche, juste à côté
  for (const [x, y] of C) if (libre(x, y) && loin(x, y) && net(x, y)) return [x, y];
  for (const o of [20, -20, 36, -36, 52, -52]) for (const [x, y] of C) if (libre(x, y + o) && net(x, y + o)) return [x, y + o];
  for (const [x, y] of C) for (const o of [w / 2 + 6, -w / 2 - 6]) if (libre(x + o, y) && net(x + o, y)) return [x + o, y];
  for (const [x, y] of C) if (libre(x, y) && loin(x, y)) return [x, y];
  for (const o of [20, -20, 36, -36, 60, -60, 90, -90, 130, -130]) for (const [x, y] of C) { if (libre(x, y + o)) return [x, y + o]; if (libre(x + o * 2, y)) return [x + o * 2, y]; }
  return C[0];
}
