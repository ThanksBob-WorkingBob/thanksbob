// Le codage d'un fichier texte : UTF-8, UTF-16 annoncé par ses deux premiers octets, sinon Windows-1252 (Latin-1) quand rien n'y ressemble à du binaire.
// Un fichier se réécrit dans son codage : l'ouvrir ne le convertit pas.
const W1252 = new TextDecoder('windows-1252'), HAUT = new Map([...Array(32)].map((_, i) => [W1252.decode(Uint8Array.of(128 + i)), 128 + i]));

/** Les octets d'un fichier : { h : son texte, c : son codage }, ou { e: 'binaire' }. */
export function decoder(o) {
  if (o.length >= 2 && (o[0] === 0xff && o[1] === 0xfe || o[0] === 0xfe && o[1] === 0xff)) {
    const c = o[0] === 0xff ? 'utf-16le' : 'utf-16be';
    try { const h = new TextDecoder(c, { fatal: true }).decode(o); return h.includes('\0') ? { e: 'binaire' } : { h, c }; } catch { return { e: 'binaire' }; }
  }
  try { const h = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(o); return h.includes('\0') ? { e: 'binaire' } : { h, c: 'utf-8' }; } catch {}
  // Ni UTF-8 ni UTF-16 : du texte d'avant, si aucun octet n'est un caractère de commande.
  for (const x of o) if (x < 9 || x > 13 && x < 32 && x !== 27 || x === 127) return { e: 'binaire' };
  return { h: W1252.decode(o), c: 'windows-1252' };
}
/** Le texte dans ce codage. null : il contient un caractère que Windows-1252 ne sait pas écrire. */
export function coder(h, c = 'utf-8') {
  if (c === 'utf-16le' || c === 'utf-16be') { const b = Buffer.from('\ufeff' + h, 'utf16le'); return c === 'utf-16be' ? b.swap16() : b; }
  if (c !== 'windows-1252') return Buffer.from(h, 'utf8');
  const b = Buffer.alloc(h.length);
  for (let i = 0; i < h.length; i++) { const k = h.charCodeAt(i), v = k < 128 || k > 159 && k < 256 ? k : HAUT.get(h[i]); if (v === undefined) return null; b[i] = v; }
  return b;
}
