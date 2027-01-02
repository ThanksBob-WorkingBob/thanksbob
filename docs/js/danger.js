// Dans une demande d'accord, la partie d'une commande qui efface se montre en rouge (demande du propriétaire).
// Ceci ne fait qu'éclairer le texte : c'est l'ordinateur qui juge la commande (bureau/risque.js). Une partie oubliée ici reste demandée.
const EFFACE = [
  /^(rm|rmdir|rd|del|erase|unlink|shred|truncate|remove-item|ri|mkfs(\.\w+)?|rimraf|trash)(\s|$)/i,
  /^git\s+(clean|filter-branch|filter-repo|gc|prune)\b/, /^git\s+reset\b.*--hard/, /^git\s+(checkout|restore)\b(?!.*(--staged|\s-[bS]\b)).*(\s--\s|\s\.(\s|$))/, /^git\s+restore\b(?!.*--staged)/, /^git\s+branch\b.*\s-D\b/, /^git\s+stash\s+(drop|clear)/, /^git\s+push\b.*(--force|\s-f\b|--delete|--mirror)/, /^git\s+worktree\s+(remove|prune)/,
  /^find\b.*\s-(delete|exec\s+rm)\b/, /^dd\b.*\bof=/,
];
/** Les morceaux d'une commande, entre « && », « ; », « | » et les retours à la ligne : [début, fin]. Ce qui est entre guillemets ne coupe pas. */
function bouts(t) {
  const l = []; let d = 0, q = '';
  for (let i = 0; i < t.length; i++) { const x = t[i]; if (x === '\\') { i++; continue; } if (q) { if (x === q) q = ''; } else if (x === '"' || x === "'") q = x; else if (/[;&|\n]/.test(x)) { l.push([d, i]); d = i + 1; } }
  return [...l, [d, t.length]].map(([a, b]) => { while (a < b && /[\s(]/.test(t[a])) a++; while (b > a && /[\s)]/.test(t[b - 1])) b--; return [a, b]; }).filter(([a, b]) => b > a);
}
/** La commande découpée : [[texte, efface]], dans l'ordre et sans rien perdre. */
export function parties(t) {
  const r = []; let la = 0; t = String(t ?? '');
  for (const [a, b] of bouts(t)) { const m = t.slice(a, b).replace(/^((sudo|env|command|time|xargs|npx)\s+(-\w+\s+)*|\w+=\S*\s+)+/, ''); if (!EFFACE.some(x => x.test(m))) continue; if (a > la) r.push([t.slice(la, a), false]); r.push([t.slice(a, b), true]); la = b; }
  if (la < t.length || !r.length) r.push([t.slice(la), false]); return r;
}
/** Ce qu'elle efface, quand une seule chose est nommée en clair : { n : son nom, d : un dossier }. Au moindre doute, null. */
export function quoi(t) {
  const l = parties(t).filter(x => x[1]); if (l.length !== 1) return null;
  const m = /^(?:rm|rmdir)((?:\s+-[a-zA-Z]+)*)\s+(?:--\s+)?("[^"$`\\]+"|'[^']+'|[\w./@+-]+)$/.exec(l[0][0]); if (!m) return null;
  const n = m[2].replace(/^["']|["']$/g, '').replace(/^\.\/(?=.)/, '').replace(/\/+$/, ''); if (!n || /^[./\s]*$/.test(n) || n.startsWith('-')) return null;
  return { n, d: /^rmdir/.test(l[0][0]) || /-[a-zA-Z]*r/i.test(m[1]) };
}
