// Vérifie chaque application proposée (docs/js/catalogue-apps.js) : son adresse répond, c'est bien un serveur d'outils, et Working Bob peut s'y connecter tout seul.
//   node outils/applications.mjs            toutes
//   node outils/applications.mjs canva wix  celles-là
// Ne se connecte à aucun compte et n'inscrit rien : il lit seulement ce que chaque service annonce. Demande un Internet ouvert : lancé sur GitHub (.github/workflows/applications.yml).
// Ce que l'application trouve dans sa fenêtre, et qui manque ici.
globalThis.window ??= globalThis; globalThis.location ??= { origin: 'http://x', pathname: '/', search: '', hash: '' }; globalThis.document ??= { documentElement: { lang: 'fr' }, addEventListener() {} };
const { SERVICES } = await import('../docs/js/connexions.js'), { CATALOGUE } = await import('../docs/js/catalogue-apps.js');

const veut = process.argv.slice(2), l = [...new Map([...CATALOGUE, ...SERVICES].filter(x => x.url && x.id !== 'github' && (!veut.length || veut.includes(x.id))).map(x => [x.id, x])).values()];
const delai = () => AbortSignal.timeout(20000), json = async u => { try { const r = await fetch(u, { signal: delai(), headers: { Accept: 'application/json' } }); return r.ok ? await r.json() : null; } catch { return null; } };
const essayer = async l => { for (const u of l) { const x = await json(u); if (x) return x; } return null; };
async function voir(x) {
  let r; const corps = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'Working Bob', version: '1.0' } } });
  try { r = await fetch(x.url, { method: 'POST', redirect: 'manual', signal: delai(), headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' }, body: corps }); } catch (e) { return `ne répond pas (${e.cause?.code || e.name})`; }
  if (r.ok) { const t = await r.text().catch(() => ''); return /protocolVersion/.test(t) ? 'ok, sans compte' : 'répond autre chose'; }
  if (r.status !== 401) return `HTTP ${r.status}`;
  const www = r.headers.get('www-authenticate') || '', u = new URL(x.url), chemin = u.pathname.replace(/\/$/, '');
  const res = await essayer([/resource_metadata="?([^",\s]+)/.exec(www)?.[1], `${u.origin}/.well-known/oauth-protected-resource${chemin}`, `${u.origin}/.well-known/oauth-protected-resource`].filter(Boolean));
  const a = new URL(res?.authorization_servers?.[0] || u.origin), p = a.pathname.replace(/\/$/, '');
  const m = await essayer([`${a.origin}/.well-known/oauth-authorization-server${p}`, `${a.origin}${p}/.well-known/openid-configuration`, `${a.origin}/.well-known/oauth-authorization-server`]);
  return !m?.authorization_endpoint ? 'pas de page de connexion annoncée' : !m.registration_endpoint ? `n’inscrit pas une application toute seule (${a.hostname})` : `ok, connexion sur ${new URL(m.authorization_endpoint).hostname}`;
}
const r = []; let i = 0; await Promise.all(Array.from({ length: 10 }, async () => { while (i < l.length) { const x = l[i++]; r.push([x, await voir(x)]); } }));
const rate = r.filter(([, d]) => !d.startsWith('ok')); r.sort((a, b) => a[1].startsWith('ok') - b[1].startsWith('ok') || a[0].id.localeCompare(b[0].id));
for (const [x, d] of r) console.log(`${d.startsWith('ok') ? ' ' : '✗'} ${x.id.padEnd(14)} ${d.padEnd(52)} ${x.url}`);
console.log(`${r.length - rate.length} sur ${r.length} peuvent se relier.`); process.exitCode = rate.length ? 1 : 0;
