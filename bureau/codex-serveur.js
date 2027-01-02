// Codex, branché comme Claude Code : il demande avant chaque commande et chaque fichier, et c'est Working Bob qui répond (demande du propriétaire : les deux abonnements se comportent pareil).
// Il parle par lignes JSON sur son entrée et sa sortie (`codex app-server`). Ce fichier traduit dans les deux sens, sans rien décider : les accords se jugent dans atelier.js, avec les mêmes règles que pour Claude Code.
// « untrusted » veut dire pour lui : tout se demande, même une lecture. Vérifié avec le vrai Codex (essai-codex-vrai.js) ; s'il n'annonce pas ce réglage en ouvrant la discussion, rien ne part.

const court = (t, n = 160) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
/** Les mots d'une commande écrite pour un terminal Unix, guillemets et barres compris : Codex l'écrit ainsi, même sous Windows. null si elle est mal fermée. */
export function motsSh(t) {
  const l = []; let m = null, g = '';
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (g === "'") { if (c === "'") g = ''; else m += c; }
    else if (g === '"') { if (c === '"') g = ''; else if (c === '\\' && /[$`"\\\n]/.test(t[i + 1] || '')) { const s = t[++i]; if (s !== '\n') m += s; } else m += c; }
    else if (c === "'" || c === '"') { g = c; m ??= ''; }
    else if (c === '\\') { const s = t[++i]; if (s === undefined) return null; if (s !== '\n') m = (m ?? '') + s; }
    else if (/\s/.test(c)) { if (m !== null) l.push(m); m = null; }
    else m = (m ?? '') + c;
  }
  if (g) return null; if (m !== null) l.push(m); return l;
}
/** Codex enveloppe chaque commande : « /bin/bash -lc '…' ». Rend { cmd : ce que l'IA a écrit, ps : PowerShell, dos : cmd }. Une enveloppe inconnue reste entière : elle se demande. */
export function deballer(brut) {
  const t = String(brut ?? ''), l = motsSh(t), nom = l?.[0]?.split(/[\\/]/).at(-1).toLowerCase().replace(/\.exe$/, '');
  if (l && /^(ba|z|da|k)?sh$/.test(nom) && l.length === 3 && /^-l?c$/.test(l[1])) return { cmd: l[2] };
  if (l && /^(powershell|pwsh)$/.test(nom) && /^-(command|c)$/i.test(l.at(-2) || '') && l.slice(1, -2).every(x => /^-(noprofile|nologo|noninteractive)$/i.test(x))) return { cmd: l.at(-1), ps: 1 };
  if (l && nom === 'cmd' && /^\/c$/i.test(l.at(-2) || '') && l.length === 3) return { cmd: l[2], dos: 1 };
  return { cmd: t };
}
/** Un terminal nu, ou un langage ouvert sans programme (« python », « node -i ») : l'IA y taperait ensuite ce qu'elle veut, sans que rien ne se demande. */
export const terminalNu = cmd => /^\s*(?:exec\s+)?(?:\S*[\\/])?(?:i?python[\d.]*|py|node|deno|bun|irb|ruby|perl|php|lua|r|julia|ghci|psql|mysql|sqlite3)(?:\.exe)?(?:\s+(?:-[a-z]|--interactive|repl|console))*\s*$/i.test(String(cmd)) || /^\s*(?:exec\s+)?(?:\S*[\\/])?(?:ba|z|da|k|fi)?sh(?:\.exe)?(?:\s+-[a-z]+)*\s*$|^\s*(?:\S*[\\/])?(?:pwsh|powershell|cmd)(?:\.exe)?(?:\s+[-/](?:nologo|noprofile|noexit|k))*\s*$/i.test(String(cmd));

/** Applique les changements que Codex décrit pour un fichier (diff unifié) à son texte d'avant. null si cela ne colle pas. */
export function appliquerDiff(avant, diff) {
  const crlf = /\r\n/.test(avant), L = avant.replace(/\r\n/g, '\n').split('\n'), l = String(diff).replace(/\r\n/g, '\n').split('\n'), r = []; let i = 0, sans = false, vu = false;
  for (let n = 0; n < l.length; n++) {
    const h = /^@@ -(\d+)(?:,(\d+))? \+\d+(?:,\d+)? @@/.exec(l[n]); if (!h) continue; vu = true;
    const de = h[2] === '0' ? +h[1] : +h[1] - 1; if (de < i || de > L.length) return null;
    while (i < de) r.push(L[i++]);
    for (n++; n < l.length && !l[n].startsWith('@@ '); n++) {
      const c = l[n][0], t = l[n].slice(1);
      if (c === '\\') { sans = l[n - 1]?.[0] !== '-'; continue; }
      if (c === '+') { r.push(t); continue; }
      if (c === '-' || c === ' ') { if (L[i] !== t) return null; if (c === ' ') r.push(t); i++; continue; }
      if (l[n] === '' && n === l.length - 1) break;
      if (l[n] === '' && L[i] === '') { r.push(''); i++; continue; }
      return null;
    }
    n--;
  }
  if (!vu) return null;
  while (i < L.length) r.push(L[i++]);
  let t = r.join('\n'); if (sans) t = t.replace(/\n$/, ''); else if (t && avant && !avant.endsWith('\n') && !t.endsWith('\n') && /^\\/m.test(diff)) t += '\n';
  return crlf ? t.replace(/\n/g, '\r\n') : t;
}

/** Pourquoi Codex s'est arrêté, en un mot que la page sait dire : limite, connexion, service, reseau, plein, ia. '' s'il ne le dit pas. */
export function causeCodex(i) {
  const k = typeof i === 'string' ? i : Object.keys(i || {})[0] || '', c = i?.[k]?.httpStatusCode;
  return /usageLimit|BudgetExceeded|SpendLimit/.test(k) ? 'limite' : k === 'unauthorized' || c === 401 ? 'connexion' : /rateLimitExceeded|serverOverloaded|internalServerError|flexUnavailable|policyCapacity/.test(k) || c >= 500 || c === 429 ? 'service' : /httpConnectionFailed|responseStream|TooManyFailed/.test(k) ? 'reseau' : k === 'contextWindowExceeded' ? 'plein' : k === 'modelNotFound' ? 'ia' : '';
}
const usage = (u = {}) => { const c = u.cachedInputTokens || 0, w = u.cacheWriteInputTokens || 0; return { i: Math.max(0, (u.inputTokens || 0) - c - w), c, w, o: u.outputTokens || 0 }; };
const ETATS = { completed: 'completed', inProgress: 'in_progress', pending: 'pending' };
/** Ce que fait une commande, avec les mots des étapes : Codex dit lui-même si elle lit, liste ou cherche. */
function etapeCmd(x) {
  const a = (x.commandActions || [])[0], { cmd } = deballer(x.command);
  if ((x.commandActions || []).length === 1 && a) { if (a.type === 'read') return ['lu', '', String(a.path || a.name || '')]; if (a.type === 'search') return ['cherche', court(a.query || cmd)]; if (a.type === 'listFiles') return ['liste', court(a.path || '')]; }
  return ['lance', court(cmd)];
}

/** La première version de Codex qui demande tout, vérifiée une à une jusqu'à celle-ci. `t` : ce qu'il dit de lui en ouvrant la ligne (« working_bob/0.180.0 (…) »). */
export const recente = t => { const m = /\/(\d+)\.(\d+)\.\d+/.exec(String(t ?? '')); return !!m && (+m[1] > 0 || +m[2] >= 150); };
/** Ce que Claude Code et Codex doivent savoir de l'endroit où ils travaillent : des faits, rien de plus. `seul` : aucun dépôt ouvert. */
export const FAITS = ({ seul, pont, codex, noms } = {}) => [
  'You run inside Working Bob, a desktop application. The person reads your answer there.',
  'Pages, documents and images you write in the working folder open inside the application, without any account: publishing them on a web site is not needed for the person to see them.' + (pont ? ' The tool montrer opens one for them.' : ''),
  seul ? 'No repository is open: the working folder belongs to this discussion, and the person can save its files wherever they want.' : '',
  codex && noms?.length ? 'The MCP server bob holds the tools of Working Bob, found with tool_search: ' + noms.join(', ') + '.' : '',
  codex ? 'Working Bob decides on each command and each file change. When it refuses one, the reason follows in a message that starts with [Working Bob: ].' : '',
  'Files of keys and passwords (.env and the like) are never shown to an AI here. Do not read, print, or ask for a key or a password in the discussion.' + (noms?.includes('cles_liste') ? ' The tools cles_liste, cle_demander, cle_appeler and lancer_avec_cles use a kept key without showing it.' : ''),
].filter(Boolean).join('\n');

/** Ce qui suit « codex ». Les pages publiées chez OpenAI (apps, plugins) restent coupées : ce que Bob crée s'ouvre dans Working Bob, sans compte à ouvrir. */
export const ARGS_CODEX = ['app-server', '-c', 'features.apps=false', '-c', 'features.plugins=false', '-c', 'features.browser_use=false', '-c', 'features.computer_use=false'];

/**
 * Une demande. `ecrire(objet)` envoie une ligne à Codex. `q` : { dossier, session, texte, images, modele, effort, web : 'live' | 'cached' | 'disabled', faits : ce que l'outil doit savoir de Working Bob, pont : { url, jeton }, suggere }.
 * `lire(ligne)` rend ce que Working Bob en retient, comme `lireClaude` (cli.js) : { s, m, t, o, pl, u, perm, im, re, lims, fin, sug }.
 */
export function pilote({ ecrire, q }) {
  const items = new Map(); let fil = q.session || '', tour = '', n = 10, apres = '', dernier = '', question = null;
  const envoie = (method, params, id) => ecrire({ id, method, params }), entree = [...(q.images || []).map(x => ({ type: 'image', url: `data:${x.type};base64,${x.data}` })), { type: 'text', text: q.texte, text_elements: [] }];
  const config = { web_search: q.web || 'live', ...q.pont ? { mcp_servers: { bob: { url: q.pont.url, http_headers: { Authorization: 'Bearer ' + q.pont.jeton }, tool_timeout_sec: 86400, startup_timeout_sec: 10 } } } : {} };
  const regles = { cwd: q.dossier, approvalPolicy: 'untrusted', approvalsReviewer: 'user', sandbox: 'danger-full-access', config, ...q.modele ? { model: q.modele } : {}, ...q.faits ? { developerInstructions: q.faits } : {} };
  /** La réponse proposée : une petite discussion à part, sans outil et que Codex ne garde pas. */
  const proposer = () => { question = ''; envoie('thread/start', { cwd: q.dossier, ephemeral: true, baseInstructions: 'You write one short message, nothing else.', developerInstructions: 'Use no tool.', approvalPolicy: 'untrusted', sandbox: 'read-only', config: { web_search: 'disabled' }, ...q.modele ? { model: q.modele } : {} }, 4); };
  const lit = {
    'thread/started': () => null,
    'turn/started': p => { if (p.threadId === fil) tour = p.turn?.id || tour; return null; },
    'item/agentMessage/delta': p => p.threadId === fil ? { t: String(p.delta || '') } : p.threadId === apres ? (question += p.delta || '', null) : null,
    'item/started': p => {
      const x = p.item || {}; items.set(x.id, x); if (p.threadId !== fil && p.threadId !== apres && x.type === 'agentMessage') return null;
      if (p.threadId === apres) return null;
      if (x.type === 'agentMessage') return { neuf: 1 };
      if (x.type === 'webSearch') return { o: [['cherche', court(x.query || '')]] };
      if (x.type === 'mcpToolCall' && x.server !== 'bob') return { o: [['pense', court(x.server + ' : ' + x.tool)]] };
      if (x.type === 'collabAgentToolCall' && x.prompt) return { o: [['pense', court(x.prompt)]] };
      if (x.type === 'imageView') return { o: [['lu', '', String(x.path || '')]] };
      if (x.type === 'imageGeneration') return { o: [['pense', 'image']] };
      return null;
    },
    'item/completed': p => {
      const x = p.item || {}; if (p.threadId === apres) return null;
      if (x.type === 'agentMessage' && p.threadId === fil) { dernier = x.text || dernier; return { dernier: x.text }; }
      if (x.type === 'commandExecution' && x.status !== 'declined') return { o: [etapeCmd(x)], passe: [x.id, deballer(x.command).cmd] };
      if (x.type === 'fileChange' && x.status === 'completed') return { o: (x.changes || []).map(c => [c.kind?.type === 'delete' ? 'retire' : 'ecrit', '', String(c.kind?.move_path || c.path || '')]) };
      if (x.type === 'imageGeneration') return typeof x.result === 'string' && x.result.length > 100 ? { im: { data: x.result, type: 'image/png', lg: court(x.revisedPrompt || '', 120) } } : x.savedPath ? { im: { fichier: x.savedPath, type: 'image/png', lg: court(x.revisedPrompt || '', 120) } } : null;
      return null;
    },
    'item/commandExecution/terminalInteraction': p => ({ tape: String(p.stdin || '') }),
    'turn/plan/updated': p => p.threadId === fil ? { pl: [['tout', (p.plan || []).slice(0, 40).map(x => [court(x.step, 200), ETATS[x.status] || 'pending'])]] } : null,
    'thread/tokenUsage/updated': p => { if (p.threadId === fil && p.turnId !== tour) return null; const l = p.tokenUsage?.last, u = usage(l); return { u, ...p.threadId === fil ? { plein: (l?.totalTokens || 0), fen: p.tokenUsage?.modelContextWindow || 0 } : { sous: 1 } }; },
    'account/rateLimits/updated': p => p.rateLimits?.primary || p.rateLimits?.secondary ? { lims: p.rateLimits } : null,
    'model/rerouted': p => p.threadId === fil && p.toModel ? { m: p.toModel } : null,
    error: p => p.threadId !== fil ? null : p.willRetry ? { re: { c: causeCodex(p.error?.codexErrorInfo) || 'reseau' } } : null,
    'turn/completed': p => {
      if (p.threadId === apres) return { sug: nette(question) };
      if (p.threadId !== fil) return null;
      const e = p.turn?.error, rate = p.turn?.status === 'failed';
      if (!rate && q.suggere && dernier) proposer();
      return { fin: 1, r: rate ? '' : dernier, ...rate ? { e: court(e?.message || 'failed', 400), cause: causeCodex(e?.codexErrorInfo) } : {}, ...!rate && q.suggere && dernier ? { attend: 1 } : {} };
    },
  };
  const demande = {
    'item/commandExecution/requestApproval': (id, p) => { const { cmd, ps, dos } = deballer(p.command); return { perm: { id, outil: ps ? 'PowerShell' : 'Bash', e: { command: cmd }, ...dos ? { dos } : {}, tu: p.itemId, ou: String(p.cwd || ''), codex: 'decision' } }; },
    'item/fileChange/requestApproval': (id, p) => ({ perm: { id, outil: 'Patch', e: { changes: (items.get(p.itemId)?.changes || []).map(c => ({ path: String(c.path), type: c.kind?.type, vers: c.kind?.move_path || '', diff: String(c.diff ?? '') })) }, tu: p.itemId, codex: 'decision' } }),
    'mcpServer/elicitation/request': (id, p) => {
      if (p._meta?.codex_approval_kind !== 'mcp_tool_call') return void ecrire({ id, result: { action: 'cancel' } });
      // Les outils de Working Bob demandent eux-mêmes ce qu'il faut demander, dans la page.
      if (p.serverName === 'bob') return void ecrire({ id, result: { action: 'accept', content: {} } });
      return { perm: { id, outil: `mcp__${court(p.serverName, 60)}__${court(p._meta.tool_name, 80)}`, e: p._meta.tool_params || {}, tu: '', codex: 'action' } };
    },
    'item/permissions/requestApproval': id => void ecrire({ id, result: { permissions: {}, scope: 'turn' } }),
    'item/tool/requestUserInput': id => void ecrire({ id, result: { answers: {} } }),
  };
  return {
    ouvrir() { envoie('initialize', { clientInfo: { name: 'working_bob', title: 'Working Bob', version: '1' }, capabilities: { experimentalApi: true, requestAttestation: false } }, 1); },
    lire(ligne) {
      let d; try { d = JSON.parse(ligne); } catch { return null; }
      if (d.method && d.id !== undefined && apres && d.params?.threadId === apres) return void ecrire({ id: d.id, result: { decision: 'decline', action: 'decline' } });   // la réponse proposée n'a besoin d'aucun geste
      if (d.method && d.id !== undefined) { const f = demande[d.method]; if (!f) return void ecrire({ id: d.id, error: { code: -32601, message: 'Not supported by Working Bob.' } }); return f(d.id, d.params || {}) || null; }
      if (d.method) return Object.hasOwn(lit, d.method) ? lit[d.method](d.params || {}) : null;
      if (d.id === 1) { if (d.error || !recente(d.result?.userAgent)) return { fin: 1, e: 'vieux' }; ecrire({ method: 'initialized' }); q.session ? envoie('thread/resume', { threadId: q.session, excludeTurns: true, ...regles }, 2) : envoie('thread/start', regles, 2); return null; }
      if (d.id === 2) {
        if (d.error) return { fin: 1, e: q.session && !/auth|login/i.test(d.error.message) ? 'no conversation found' : court(d.error.message, 400) };
        const r = d.result || {}; if (r.approvalPolicy !== 'untrusted' || r.approvalsReviewer && r.approvalsReviewer !== 'user') return { fin: 1, e: 'regles' };
        fil = r.thread?.id || fil; envoie('turn/start', { threadId: fil, input: entree, ...q.effort ? { effort: q.effort } : {} }, 3); return { s: fil, ...r.model ? { m: r.model } : {} };
      }
      if (d.id === 3) { if (d.error) return { fin: 1, e: court(d.error.message, 400) }; tour = d.result?.turn?.id || tour; return null; }
      if (d.id === 4) { if (d.error) return { sug: '' }; apres = d.result?.thread?.id || ''; envoie('turn/start', { threadId: apres, effort: 'low', input: [{ type: 'text', text: demandeSuite(q.dit || q.texte, dernier), text_elements: [] }] }, 5); return null; }
      if (d.id === 5 && d.error) return { sug: '' };
      return null;
    },
    /** La réponse à une demande d'accord. Un refus n'a pas de place pour sa raison : elle part dans un mot à part, que l'IA lit aussitôt. */
    repondre(perm, x) {
      if (x.behavior !== 'allow' && x.message && !/^The person refused/.test(x.message) && tour) envoie('turn/steer', { threadId: fil, expectedTurnId: tour, input: [{ type: 'text', text: '[Working Bob: ' + x.message + ']', text_elements: [] }] }, ++n);
      const oui = x.behavior === 'allow'; ecrire({ id: perm.id, result: perm.codex === 'action' ? oui ? { action: 'accept', content: {} } : { action: 'decline' } : { decision: oui ? 'accept' : 'decline' } });
    },
  };
}

/** Ce qu'on demande pour proposer la réponse suivante. Écrit en anglais : c'est un texte pour l'IA. */
export const demandeSuite = (question, reponse) => `Here is the end of a discussion between a person and an assistant.\n\nPerson:\n<<<\n${String(question).slice(-1500)}\n>>>\n\nAssistant:\n<<<\n${String(reponse).slice(-4000)}\n>>>\n\nWrite the short message the person would most likely send next, in the person's language and style, 12 words at most. If the assistant asked a question, answer it the most natural way. If nothing is obvious, answer exactly NONE. Answer with the message only, no quotes.`;
/** La réponse proposée, nettoyée : une ligne courte, ou rien. */
export const nette = t => { const x = String(t ?? '').trim().replace(/^["«“'\s]+|["»”'\s]+$/g, ''); return !x || /^none\b/i.test(x) || /[\n\r]/.test(x) || x.length > 140 ? '' : x; };
