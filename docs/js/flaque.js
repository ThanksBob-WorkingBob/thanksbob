// Le contour d'une flaque, pour les messages de Working Bob : deux bords qui ondulent, deux bouts ronds, deux gouttes à côté.
// Les vagues se comptent en pixels : la flaque garde la même allure, étroite ou large.
const f = n => +n.toFixed(1);
const haut = x => 5 + 2.6 * Math.sin(x / 47 + .6) + 1.5 * Math.sin(x / 21 + 2), bas = x => 6 + 3 * Math.sin(x / 58 + 2.4) + 1.8 * Math.sin(x / 26);
/** Une courbe fermée et souple qui passe par ces points. */
const souple = p => { const n = p.length, a = i => p[(i + n) % n]; return `M${p[0].map(f)}` + p.map((_, i) => { const [w, x, y, z] = [a(i - 1), a(i), a(i + 1), a(i + 2)]; return `C${f(x[0] + (y[0] - w[0]) / 6)},${f(x[1] + (y[1] - w[1]) / 6)} ${f(y[0] - (z[0] - x[0]) / 6)},${f(y[1] - (z[1] - x[1]) / 6)} ${f(y[0])},${f(y[1])}`; }).join('') + 'Z'; };
const goutte = (x, y, a, b) => `M${f(x - a)},${f(y)}a${a},${b} 0 1 0 ${2 * a},0a${a},${b} 0 1 0 ${-2 * a},0Z`;
export const flaque = (l, h) => {
  const g = 8, d = l - 30, p = [], n = Math.max(4, Math.round((d - g - 60) / 22)), x = i => g + 30 + i * (d - g - 60) / n;
  for (let i = 0; i <= n; i++) p.push([x(i), haut(x(i))]);
  p.push([d - 10, h * .2], [d - 1, h * .4], [d - 2, h * .62], [d - 12, h * .82]);
  for (let i = n; i >= 0; i--) p.push([x(i), h - bas(x(i))]);
  p.push([g + 10, h * .82], [g + 1, h * .6], [g + 1, h * .38], [g + 11, h * .19]);
  return souple(p) + goutte(d + 11, h * .68, 5, 4.2) + goutte(d + 19, h * .4, 2.6, 2.3);
};
/** Le reflet : un trait de lumière près du bord du haut. */
export const reflet = (l, h) => { const b = Math.min(150, l * .3), p = []; for (let i = 0; i < 7; i++) { const x = 42 + i * b / 6; p.push([x, haut(x) + 4]); } for (let i = 6; i >= 0; i--) { const x = 42 + i * b / 6; p.push([x, haut(x) + 4 + 2 * Math.sin(Math.PI * (i + .4) / 6.8)]); } return souple(p) + goutte(b + 53, haut(b + 53) + 5, 3.5, 1.1); };
