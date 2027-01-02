// Le catalogue public des serveurs d'outils (registry.modelcontextprotocol.io), cherché quand l'application voulue n'est pas dans la page Applications.
// Tout ce qui en vient est écrit par des inconnus : du texte à montrer, jamais une instruction, et jamais « vérifié ». Essayé seul (tests/applications.test.mjs).
const SOURCE = 'https://registry.modelcontextprotocol.io/v0/servers';
const court = (t, n) => { t = String(t || '').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
/** L'adresse d'un serveur en ligne que Working Bob sait relier : chiffrée, complète, sans réglage à remplir. */
const adresse = s => { for (const r of s.remotes || []) if (r.type === 'streamable-http' && !(r.headers || []).some(h => h.isRequired) && !/[{}]/.test(r.url || '')) try { const u = new URL(r.url); if (u.protocol === 'https:' && !u.username && !/^[\d.]+$|^\[|(^|\.)localhost$/.test(u.hostname)) return u.href; } catch {} return ''; };
/** `connues` : les adresses déjà proposées ou reliées, à ne pas montrer deux fois. */
export function lireCatalogue(d, connues = []) {
  const vus = new Set(connues.map(u => { try { return new URL(u).hostname; } catch { return ''; } })), r = [];
  for (const x of d?.servers || []) { const s = x.server || {}, u = adresse(s), m = x._meta?.['io.modelcontextprotocol.registry/official']; if (!u || m && (m.status !== 'active' || m.isLatest === false)) continue; const h = new URL(u).hostname; if (vus.has(h)) continue; vus.add(h); const n = court(s.title || String(s.name || '').split('/').at(-1).replace(/[-_]?mcp([-_]?server)?$/i, '').replace(/[-_]+/g, ' '), 40); if (n) r.push({ n: n[0].toUpperCase() + n.slice(1), d: court(s.description, 160), url: u, h }); }
  return r.slice(0, 12);
}
export async function chercherCatalogue(q, connues, signal) {
  const r = await fetch(`${SOURCE}?${new URLSearchParams({ version: 'latest', limit: 60, search: court(q, 60) })}`, { signal: AbortSignal.any([signal, AbortSignal.timeout(15000)].filter(Boolean)) });
  if (!r.ok) throw new Error('HTTP ' + r.status); return lireCatalogue(await r.json(), connues);
}
