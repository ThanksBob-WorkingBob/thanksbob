// Lien invité : une copie d'une discussion, à lire dans un navigateur, sans compte.
// Tout est dans l'adresse, après le « # » : cette partie ne quitte jamais le navigateur, aucun serveur ne reçoit la discussion.
const MAX = 24000;   // au-delà, des messageries coupent l'adresse
const b64 = o => { let s = ''; for (let i = 0; i < o.length; i += 8192) s += String.fromCharCode(...o.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const passer = async (o, f) => new Uint8Array(await new Response(new Blob([o]).stream().pipeThrough(f)).arrayBuffer());

/** Ce qui part : le titre et le texte des messages. Ni fichiers joints, ni projet, ni mémoire. */
export const extrait = c => ({ v: 1, t: c.t || '', m: c.ms.filter(g => g.t && !g.e).map(g => [g.me ? 1 : 0, g.t]) });
/** Le texte caché dans l'adresse. Trop long : les premiers messages sont laissés, et `coupe` dit combien. */
export async function plier(x) {
  for (let i = 0; i < x.m.length; i++) { const s = b64(await passer(new TextEncoder().encode(JSON.stringify({ ...x, m: x.m.slice(i), ...i ? { c: i } : {} })), new CompressionStream('deflate-raw'))); if (s.length <= MAX) return { s, coupe: i }; }
  return null;
}
/** Relit une adresse. null si elle est abîmée ; jamais plus de 4 Mo une fois dépliée. */
export async function deplier(s) {
  try {
    if (!s || s.length > MAX * 2 || !/^[\w-]+$/.test(s)) return null;
    const o = Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), l = new Blob([o]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), p = []; let n = 0;
    for (;;) { const { done, value } = await l.read(); if (done) break; n += value.length; if (n > 4e6) { l.cancel(); return null; } p.push(value); }
    const x = JSON.parse(await new Blob(p).text());
    if (x?.v !== 1 || !Array.isArray(x.m) || !x.m.length || x.m.some(g => !Array.isArray(g) || typeof g[1] !== 'string')) return null;
    return { t: String(x.t || '').slice(0, 200), m: x.m.map(g => [g[0] ? 1 : 0, g[1]]), c: +x.c || 0 };
  } catch { return null; }
}
/** La discussion reçue, prête à continuer ici. */
export const ATTENTE = 'thanksbob-invite';
