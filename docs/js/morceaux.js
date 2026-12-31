// Un gros fichier de modèle, téléchargé une fois, par morceaux : une coupure reprend où elle en était. Il est refusé si son empreinte a changé.
const PART = 32 * 1024 * 1024;
/** `vu(octets)` : ce qui vient d'arriver, gardé ou reçu. */
export async function telecharger(cache, u, taille, empreinte, vu = () => {}) {
  const c = await caches.open(cache), o = new Uint8Array(taille), sur = u + '#verifie', neuf = !await c.match(sur);
  for (let a = 0; a < taille; a += PART) {
    const b = Math.min(taille, a + PART), cle = `${u}?part=${a / PART}`; let r = await c.match(cle);
    if (r) { const x = new Uint8Array(await r.arrayBuffer()); if (x.length === b - a) { o.set(x, a); vu(x.length); continue; } }
    r = await fetch(u, { headers: { Range: `bytes=${a}-${b - 1}` }, credentials: 'omit' }); if (!r.ok) throw new Error('HTTP ' + r.status);
    const entier = r.status === 200, l = r.body.getReader(); let i = entier ? 0 : a;
    for (;;) { const { done, value } = await l.read(); if (done) break; if (i + value.length > taille) throw new Error('taille'); o.set(value, i); i += value.length; vu(value.length); }
    if (i !== (entier ? taille : b)) throw new Error('coupé');
    for (let z = entier ? 0 : a; z < (entier ? taille : b); z += PART) await c.put(`${u}?part=${z / PART}`, new Response(o.slice(z, Math.min(taille, z + PART))));
    if (entier) break;
  }
  if (neuf) {
    const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', o))].map(x => x.toString(16).padStart(2, '0')).join('');
    if (h !== empreinte) { for (let z = 0; z < taille; z += PART) await c.delete(`${u}?part=${z / PART}`); throw new Error('empreinte'); }
    await c.put(sur, new Response('1'));
  }
  return o;
}
