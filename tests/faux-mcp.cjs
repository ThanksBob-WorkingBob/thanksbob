// Ce que les faux Claude Code et Codex partagent : appeler un outil de Working Bob par sa passerelle (bureau/passerelle.js), comme les vrais.
/** `pont` : { url, jeton }. Rend { noms } ou, avec un nom, { s : le texte rendu, im : il y a une image, rate }. */
module.exports = async (pont, nom, args) => {
  let n = 0; const dit = async (method, params, sans) => {
    const r = await fetch(pont.url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: 'Bearer ' + pont.jeton }, body: JSON.stringify({ jsonrpc: '2.0', ...sans ? {} : { id: ++n }, method, params }) });
    if (sans) return null; const t = await r.text(), l = /^data: (.*)$/m.exec(t); return JSON.parse(l ? l[1] : t);
  };
  await dit('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'faux', version: '1' } }); await dit('notifications/initialized', {}, 1);
  const noms = (await dit('tools/list', {})).result.tools.map(t => t.name); if (!nom) return { noms };
  const r = await dit('tools/call', { name: nom, arguments: args }); if (r.error) return { s: r.error.message, rate: 1 };
  return { s: r.result.content.filter(x => x.type === 'text').map(x => x.text).join('\n'), im: r.result.content.some(x => x.type === 'image'), rate: !!r.result.isError };
};
