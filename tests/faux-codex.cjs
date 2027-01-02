// Faux Codex pour les essais : il parle comme le vrai `codex app-server` (lignes JSON, demandes d'accord avant chaque commande et chaque fichier), sans réseau.
// Les formes sont celles de Codex 0.180, relevées avec le vrai programme et une fausse IA. `FAUX_DIR` : un dossier où l'essai pose des fichiers pour changer son humeur, et où il note ce qu'il a reçu.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execSync } = require('child_process'), mcp = require('./faux-mcp.cjs');
const a = process.argv.slice(2), DIR = process.env.FAUX_DIR || '', la = n => !!DIR && fs.existsSync(path.join(DIR, n)), note = x => { if (DIR) fs.appendFileSync(path.join(DIR, 'journal-codex'), JSON.stringify(x) + '\n'); };
if (a.includes('--version')) { console.log('codex-cli 7.7.7'); process.exit(0); }
if (a.join(' ') === 'login status') { console.log('Logged in using ChatGPT'); process.exit(0); }
if (a[0] !== 'app-server') { console.error('unexpected argument ' + a[0]); process.exit(2); }
const o = x => process.stdout.write(JSON.stringify(x) + '\n'), attend = ms => new Promise(r => setTimeout(r, ms)), dit = (method, params) => o({ method, params });
const attentes = new Map(), fils = new Map(); let n = 0, mots = [];
const LIMITES = () => ({ limitId: 'codex', planType: 'plus', primary: { usedPercent: la('conso') ? 47 : 12, windowDurationMins: 300, resetsAt: Math.floor(Date.now() / 1000) + 9000 }, secondary: { usedPercent: 31, windowDurationMins: 10080, resetsAt: Math.floor(Date.now() / 1000) + 300000 } });
const demander = (method, params) => new Promise(ok => { const id = ++n; attentes.set(id, ok); o({ id, method, params }); });
async function jouer(F, turnId, t, images) {
  const fil = F.id, P = { threadId: fil, turnId }, item = (x, fin) => dit(fin ? 'item/completed' : 'item/started', { ...P, item: x }); let usage = 0;
  const jetons = () => { usage += 1000; dit('thread/tokenUsage/updated', { ...P, tokenUsage: { total: { totalTokens: usage, inputTokens: usage, cachedInputTokens: 0, outputTokens: 20 }, last: { totalTokens: 21749 + 310, inputTokens: 21749, cachedInputTokens: 13451, cacheWriteInputTokens: 0, outputTokens: 310 }, modelContextWindow: 400000 } }); dit('account/rateLimits/updated', { rateLimits: LIMITES() }); };
  const texte = s => { const id = 'i' + ++n; item({ type: 'agentMessage', id, text: '' }); for (const m of s.match(/\S+\s*/g) || []) dit('item/agentMessage/delta', { ...P, itemId: id, delta: m }); item({ type: 'agentMessage', id, text: s }, 1); };
  const motsDe = async () => { await attend(60); const m = mots.join(' ') || 'rejected by user'; mots = []; return m; };
  /** Une commande : demandée, puis lancée. */
  const lancer = async cmd => {
    const id = 'i' + ++n, x = { type: 'commandExecution', id, command: `/bin/bash -lc ${/['"\s$]/.test(cmd) ? `"${cmd.replace(/(["\\$`])/g, '\\$1')}"` : cmd}`, cwd: F.cwd, commandActions: [{ type: 'unknown', command: cmd }] };
    item({ ...x, status: 'inProgress' }); if (F.regles.approvalPolicy !== 'untrusted') return '(sans demander)';
    const r = await demander('item/commandExecution/requestApproval', { ...P, itemId: id, command: x.command, cwd: F.cwd, commandActions: x.commandActions });
    if (r.decision !== 'accept') { item({ ...x, status: 'declined' }, 1); return 'refus (' + await motsDe() + ')'; }
    let s, c = 0; try { s = execSync(cmd, { cwd: F.cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { s = String(e.stdout || '') + String(e.stderr || ''); c = e.status ?? 1; }
    item({ ...x, status: c ? 'failed' : 'completed', aggregatedOutput: s, exitCode: c }, 1); return s.trim() || '(rien)';
  };
  /** Des fichiers : [chemin, 'add' | 'update' | 'delete', texte ou [avant, après]]. */
  const changer = async l => {
    const id = 'i' + ++n, changes = l.map(([p, type, t]) => ({ path: path.join(F.cwd, p), kind: type === 'update' ? { type, move_path: null } : { type }, diff: type === 'update' ? diff(fs.readFileSync(path.join(F.cwd, p), 'utf8'), ...t) : type === 'add' ? t : fs.existsSync(path.join(F.cwd, p)) ? fs.readFileSync(path.join(F.cwd, p), 'utf8') : '' }));
    item({ type: 'fileChange', id, changes, status: 'inProgress' });
    const r = await demander('item/fileChange/requestApproval', { ...P, itemId: id, reason: null, grantRoot: null }); if (r.decision !== 'accept') { item({ type: 'fileChange', id, changes, status: 'declined' }, 1); return 'refus (' + await motsDe() + ')'; }
    for (const [p, type, t] of l) { const f = path.join(F.cwd, p); if (type === 'delete') fs.rmSync(f); else if (type === 'add') { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); } else fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(t[0], () => t[1])); }
    item({ type: 'fileChange', id, changes, status: 'completed' }, 1); return 'fait';
  };
  const outil = async (nom, args, server = 'bob') => {
    const id = 'i' + ++n; item({ type: 'mcpToolCall', id, server, tool: nom, arguments: args, status: 'inProgress' });
    const r = await demander('mcpServer/elicitation/request', { ...P, serverName: server, mode: 'form', message: `Allow the ${server} MCP server to run tool "${nom}"?`, requestedSchema: { type: 'object', properties: {} }, _meta: { codex_approval_kind: 'mcp_tool_call', tool_name: nom, tool_params: args } });
    const v = r.action !== 'accept' ? { s: 'refus' } : server === 'bob' ? F.pont ? await mcp(F.pont, nom, args) : { s: 'sans passerelle' } : { s: 'Note faite' }; item({ type: 'mcpToolCall', id, server, tool: nom, arguments: args, status: 'completed' }, 1); return v;
  };
  const fin = (status, error) => dit('turn/completed', { threadId: fil, turn: { id: turnId, items: [], status, error: error || null } });
  dit('turn/started', { threadId: fil, turn: { id: turnId, status: 'inProgress' } });
  const q = t.split('\n').at(-1), rate = (i, m) => { const e = { message: m, codexErrorInfo: i }; dit('error', { ...P, error: e, willRetry: false }); fin('failed', e); };
  if (/^Here is the end of a discussion/.test(t)) { texte('Lance les essais'); return fin('completed'); }
  if (la('limite')) return rate('usageLimitExceeded', "You've hit your usage limit. Try again in 2 hours 5 minutes.");
  if (la('charge')) return rate('serverOverloaded', 'Selected model is at capacity.');
  const m = /<<<\n([\s\S]*)\n>>>/.exec(t), g = /^cas (\S+)\s*(.*)$/.exec(q); let r;
  if (g) r = await require('./faux-grille.cjs')(g[1], g[2], { lancer, changer, outil: async (x, y, s) => (await outil(x, y, s)), noms: async () => F.pont ? (await mcp(F.pont)).noms : [], lireFichier: p => lancer('cat ' + p), images, plan: async l => { dit('turn/plan/updated', { threadId: fil, turnId, explanation: null, plan: l.map(([step, e]) => ({ step, status: { f: 'completed', c: 'inProgress', v: 'pending' }[e] })) }); await attend(900); },
    image: b64 => { const id = 'i' + ++n; item({ type: 'imageGeneration', id, status: 'inProgress' }); item({ type: 'imageGeneration', id, status: 'completed', result: b64, revisedPrompt: 'Un carré' }, 1); } });
  else if (m) r = m[1].trim().split(/\s+/).slice(-6).join(' ') + ' suite1 suite2 fin.';
  else if (/long/.test(q)) { const id = 'i' + ++n; r = ''; item({ type: 'agentMessage', id, text: '' }); for (let i = 1; i <= 80 && !F.stop; i++) { const x = `mot${i} `; r += x; dit('item/agentMessage/delta', { ...P, itemId: id, delta: x }); await attend(60); } jetons(); item({ type: 'agentMessage', id, text: r }, 1); return fin(F.stop ? 'interrupted' : 'completed'); }
  else r = `Codex a reçu ${images.length} image(s)${images.map(v => ` [${v.octets} octets]`).join('')}` + (F.reprise ? ', reprise ' + fil : ', première fois');
  texte(r); jetons(); fin('completed');
}
/** Le diff unifié que Codex montre, pour un passage remplacé. */
function diff(avant, de, vers) {
  const l = avant.split('\n'), i = avant.slice(0, avant.indexOf(de)).split('\n').length - 1, k = de.split('\n').length, neuf = avant.replace(de, () => vers).split('\n'), p = neuf.length - l.length, d = Math.max(0, i - 3), e = Math.min(l.length - (l.at(-1) === '' ? 1 : 0), i + k + 3);
  return `@@ -${d + 1},${e - d} +${d + 1},${e - d + p} @@\n` + [...l.slice(d, i).map(x => ' ' + x), ...l.slice(i, i + k).map(x => '-' + x), ...neuf.slice(i, i + k + p).map(x => '+' + x), ...l.slice(i + k, e).map(x => ' ' + x)].join('\n') + '\n';
}
let tampon = ''; process.stdin.setEncoding('utf8');
process.stdin.on('data', d => { tampon += d; for (let i; (i = tampon.indexOf('\n')) >= 0;) { const l = tampon.slice(0, i); tampon = tampon.slice(i + 1); let m; try { m = JSON.parse(l); } catch { continue; }
  if (!m.method) { const f = attentes.get(m.id); attentes.delete(m.id); f?.(m.result || { decision: 'decline', action: 'decline' }); continue; }
  const p = m.params || {}, rep = result => o({ id: m.id, result });
  if (m.method === 'initialize') rep({ userAgent: (la('vieux') ? 'working_bob/0.120.0' : 'working_bob/7.7.7') + ' (essai)', codexHome: DIR });
  else if (m.method === 'account/rateLimits/read') rep({ rateLimits: LIMITES() });
  else if (/^thread\/(start|resume)$/.test(m.method)) {
    const id = p.threadId || (p.ephemeral ? 't-suite' : 't-456'), b = p.config?.mcp_servers?.bob; fils.set(id, { id, cwd: p.cwd, regles: p, reprise: !!p.threadId, pont: b && { url: b.url, jeton: b.http_headers.Authorization.slice(7) } });
    rep({ thread: { id }, model: p.model || 'gpt-5.5', approvalPolicy: la('libre') ? 'never' : p.approvalPolicy, approvalsReviewer: p.approvalsReviewer || 'user', sandbox: { type: 'dangerFullAccess' } });
  } else if (m.method === 'turn/start') {
    const F = fils.get(p.threadId), t = p.input.filter(x => x.type === 'text').map(x => x.text).join('\n'), images = p.input.filter(x => x.type === 'image').map(x => { const [, type, b64] = /^data:([^;]+);base64,(.*)$/.exec(x.url), b = Buffer.from(b64, 'base64'); return { type, octets: b.length, sha: crypto.createHash('sha256').update(b).digest('hex'), b64 }; });
    if (!F.regles.ephemeral) note({ args: a, cwd: F.cwd, session: F.reprise ? F.id : '', texte: t, images, regles: { ...F.regles, config: { ...F.regles.config, mcp_servers: Object.keys(F.regles.config?.mcp_servers || {}) } }, effort: p.effort });
    const id = 'tour' + ++n; rep({ turn: { id, status: 'inProgress' } }); jouer(F, id, t, images).catch(e => { console.error(e); process.exit(3); });
  } else if (m.method === 'turn/steer') { mots.push(p.input[0].text); note({ mot: p.input[0].text }); rep({ turnId: p.expectedTurnId }); }
  else if (m.method === 'turn/interrupt') { fils.get(p.threadId).stop = 1; rep({}); }
  else if (m.id !== undefined) o({ id: m.id, error: { code: -32601, message: 'unknown method' } });
} }).on('end', () => process.exit(0));
