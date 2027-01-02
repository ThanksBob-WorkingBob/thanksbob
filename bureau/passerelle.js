// Les outils de Working Bob (applications reliées, navigateur, discussions…) donnés à Claude Code et à Codex, qui ne connaissent que les leurs.
// Ces deux outils savent parler MCP : un petit serveur, ouvert sur cet ordinateur seulement, leur en sert la liste. Chaque demande a son adresse, qu'elle seule connaît, et qui disparaît avec elle.
// Rien ne s'exécute ici : l'appel part à la page, qui agit comme pour une IA à clé et demande l'accord de la personne quand il le faut.
import { createServer } from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';

const MAX = 4e6, BATTE = 15000, NOM = /^[a-z][a-z0-9_]{0,47}$/;
/** La liste que la page propose, telle qu'un outil peut la lire. Un outil mal fait est laissé de côté. */
export const outilsSurs = l => (Array.isArray(l) ? l : []).filter(o => o && NOM.test(o.nom) && typeof o.dit === 'string' && o.schema && typeof o.schema === 'object').slice(0, 120)
  .map(o => ({ name: o.nom, description: o.dit.slice(0, 4000), inputSchema: o.schema, ...o.lecture ? { annotations: { readOnlyHint: true } } : {} }));

export function passerelle() {
  const routes = new Map(); let s = null, pret = null;
  const rend = (rep, c, o) => { rep.writeHead(c, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); rep.end(o ? JSON.stringify(o) : ''); };
  const recevoir = async (q, rep) => {
    // Un site ouvert dans un navigateur ne peut pas appeler ici : il annonce toujours d'où il vient.
    if (q.headers.host !== '127.0.0.1:' + s.address().port || q.headers.origin) return rend(rep, 403);
    const r = routes.get(q.url.slice(1)), jeton = Buffer.from(String(q.headers.authorization || '').replace(/^Bearer /, '')); if (!r || jeton.length !== r.jeton.length || !timingSafeEqual(jeton, r.jeton)) return rend(rep, 404);
    if (q.method !== 'POST') return rend(rep, 405);
    let t = ''; q.setEncoding('utf8'); for await (const d of q) { t += d; if (t.length > MAX) return rend(rep, 413); }
    let m; try { m = JSON.parse(t); } catch { return rend(rep, 400); }
    if (!m || Array.isArray(m) || typeof m.method !== 'string') return rend(rep, 400);
    if (m.id === undefined) return rend(rep, 202);
    const ok = result => ({ jsonrpc: '2.0', id: m.id, result }), non = (code, message) => ({ jsonrpc: '2.0', id: m.id, error: { code, message } });
    if (m.method === 'initialize') return rend(rep, 200, ok({ protocolVersion: String(m.params?.protocolVersion || '2025-06-18'), capabilities: { tools: {} }, serverInfo: { name: 'bob', title: 'Working Bob', version: '1' } }));
    if (m.method === 'ping') return rend(rep, 200, ok({}));
    if (m.method === 'tools/list') return rend(rep, 200, ok({ tools: r.outils }));
    if (m.method !== 'tools/call') return rend(rep, 200, non(-32601, 'Unknown method.'));
    const nom = m.params?.name; if (!r.outils.some(o => o.name === nom)) return rend(rep, 200, non(-32602, 'Unknown tool.'));
    // La réponse attend parfois la personne, ou une autre discussion : un battement garde la ligne ouverte.
    rep.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' }); rep.write(': ici\n\n'); const bat = setInterval(() => rep.write(': ici\n\n'), BATTE); rep.on('close', () => clearInterval(bat));
    let x; try { x = await r.appel(nom, m.params.arguments && typeof m.params.arguments === 'object' ? m.params.arguments : {}); } catch (e) { x = { t: String(e.message || e).slice(0, 2000), rate: 1 }; }
    clearInterval(bat); if (rep.destroyed) return;
    const contenu = [...x?.im ? [{ type: 'image', data: x.im.data, mimeType: x.im.type }] : [], { type: 'text', text: String(x?.t ?? '').slice(0, 400000) }];
    rep.end(`event: message\ndata: ${JSON.stringify(ok({ content: contenu, ...x?.rate ? { isError: true } : {} }))}\n\n`);
  };
  const ouvrir = () => pret ||= new Promise((oui, non) => { s = createServer((q, rep) => { recevoir(q, rep).catch(e => { console.error(e.message); rep.headersSent ? rep.destroy() : rend(rep, 500); }); }); s.requestTimeout = 0; s.once('error', e => { pret = null; non(e); }); s.listen(0, '127.0.0.1', () => { s.unref(); oui(); }); });
  return {
    /** Ouvre une adresse pour une demande : { url, jeton, fin }. `appel(nom, arguments)` rend { t : texte, im : { type, data }, rate }. */
    async ouvre(outils, appel) {
      await ouvrir(); const k = randomBytes(12).toString('hex'), jeton = randomBytes(24).toString('hex'); routes.set(k, { jeton: Buffer.from(jeton), outils: outilsSurs(outils), appel });
      return { url: `http://127.0.0.1:${s.address().port}/${k}`, jeton, fin: () => routes.delete(k) };
    },
  };
}
