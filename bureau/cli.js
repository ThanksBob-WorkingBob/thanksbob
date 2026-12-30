// Outils en ligne de commande de la personne : Claude Code et Codex, avec son abonnement. Working Bob peut les installer et ouvrir leur page de connexion.
// Working Bob les lance tels quels : c'est son abonnement, sa connexion. Aucune clé ne passe par ici.

export const OUTILS = {
  claude: { n: 'Claude Code', cmd: 'claude', dossier: 'CLAUDE_CONFIG_DIR', maj: ['update'], compte: ['auth', 'status'], entrer: ['auth', 'login'], unix: 'curl -fsSL https://claude.ai/install.sh | bash', win: 'irm https://claude.ai/install.ps1 | iex' },
  codex: { n: 'Codex', cmd: 'codex', dossier: 'CODEX_HOME', maj: ['update'], compte: ['login', 'status'], entrer: ['login'], unix: 'curl -fsSL https://chatgpt.com/codex/install.sh | sh', win: 'irm https://chatgpt.com/codex/install.ps1 | iex' },
};
/** Où ces outils s'installent d'habitude. Une application ouverte depuis le bureau ne connaît pas toujours ces dossiers. `v` : l'environnement, `m` : le dossier personnel. */
export const lieux = (m, v = {}, win = false) => win
  ? [`${m}\\.local\\bin`, v.LOCALAPPDATA && `${v.LOCALAPPDATA}\\Programs\\OpenAI\\Codex\\bin`, v.APPDATA && `${v.APPDATA}\\npm`].filter(Boolean)
  : [`${m}/.local/bin`, '/opt/homebrew/bin', '/usr/local/bin', `${m}/.npm-global/bin`, `${m}/.volta/bin`, `${m}/.bun/bin`];
/** L'outil est-il connecté à un compte ? true, false, ou null quand il ne sait pas le dire (version ancienne). */
export const connecte = (code, t) => { if (/not logged in|"loggedIn"\s*:\s*false/i.test(t)) return false; return code === 0 && /logged ?in/i.test(t) ? true : null; };
/** La page de connexion annoncée par l'outil, seulement chez son éditeur. */
export const pageDe = t => { for (const [u] of String(t).matchAll(/https:\/\/[^\s"'<>\x1b]+/g)) try { const h = new URL(u).hostname; if (/(^|\.)(claude\.ai|claude\.com|anthropic\.com|openai\.com|chatgpt\.com)$/.test(h) && /auth|login|device/.test(u)) return u; } catch {} return ''; };
const SUR = /^[\w.:\-[\]/]{1,80}$/, NIVEAU = /^[a-z]{2,10}$/;

/** Coupe une commande en mots, guillemets compris : `"C:\Mes outils\claude.exe" --debug`. */
export function mots(cmd) {
  const l = []; let m = '', g = '', plein = false;
  for (const c of String(cmd || '').trim()) {
    if (g) { if (c === g) g = ''; else m += c; }
    else if (c === '"' || c === "'") { g = c; plein = true; }
    else if (/\s/.test(c)) { if (m || plein) l.push(m); m = ''; plein = false; }
    else m += c;
  }
  if (m || plein) l.push(m);
  return l;
}

/** Ce qui suit le nom du programme. Le message, lui, part par l'entrée : jamais dans la ligne de commande. */
// `effort` : le niveau de réflexion. `reglages` : un fichier de réglages de Claude Code, écrit par Working Bob (Ultracode). `plus` : les dossiers des autres projets de la discussion.
export function args(outil, { session = '', modele = '', ecrit = false, effort = '', reglages = '', plus = [] } = {}) {
  if (session && !SUR.test(session) || modele && !SUR.test(modele) || effort && !NIVEAU.test(effort)) throw new Error('commande');
  if (outil === 'claude') return ['-p', '--output-format', 'stream-json', '--verbose', '--include-partial-messages', '--permission-mode', ecrit ? 'acceptEdits' : 'default', ...modele ? ['--model', modele] : [], ...effort ? ['--effort', effort] : [], ...reglages ? ['--settings', reglages, '--allowedTools', 'Workflow'] : [], ...plus.length ? ['--add-dir', ...plus] : [], ...session ? ['--resume', session] : []];
  if (outil === 'codex') return ['exec', ...ecrit ? ['--sandbox', 'workspace-write'] : [], ...plus.flatMap(d => ['--add-dir', d]), ...session ? ['resume', session] : [], '--json', '--skip-git-repo-check', ...modele ? ['-m', modele] : [], ...effort ? ['-c', 'model_reasoning_effort=' + effort] : [], '-'];
  throw new Error('commande');
}

/** Les IA de l'abonnement ChatGPT, dans la liste que Codex garde sur l'ordinateur (models_cache.json). */
export function modelesCodex(texte) {
  let d; try { d = JSON.parse(texte); } catch { return []; }
  return (Array.isArray(d?.models) ? d.models : []).filter(m => m && SUR.test(m.slug || '') && !['hide', 'none'].includes(m.visibility)).slice(0, 40)
    .map(m => ({ id: m.slug, n: String(m.display_name || m.slug).slice(0, 60), eff: (m.supported_reasoning_levels || []).map(x => x?.effort || x).filter(x => typeof x === 'string' && NIVEAU.test(x)) }));
}

const court = (t, n = 160) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const usage = (u = {}) => ({ i: u.input_tokens || 0, c: u.cache_read_input_tokens || 0, w: u.cache_creation_input_tokens || 0, o: u.output_tokens || 0 });
/** Codex compte les tokens relus dans les tokens envoyés : on les sépare, sinon ils comptent deux fois. */
const usageCodex = (u = {}) => { const c = u.cached_input_tokens || 0, w = u.cache_write_input_tokens || 0; return { i: Math.max(0, (u.input_tokens || 0) - c - w), c, w, o: u.output_tokens || 0 }; };
/** Ce que l'IA peut garder en tête, dit par Claude Code IA par IA. `m` : celle qui a répondu. */
const fenetre = (l, m) => { const e = Object.entries(l || {}).filter(([, x]) => x?.contextWindow > 0); return (e.find(([k, x]) => m && (k === m || k.startsWith(m) || x.canonicalModel === m)) || e.sort((a, b) => b[1].contextWindow - a[1].contextWindow)[0])?.[1].contextWindow || 0; };

/** Une ligne de Claude Code (stream-json) → ce que Working Bob montre : { s } session, { t } texte ajouté, { o } étape, { lu, m } tokens lus à cette étape et par quelle IA, { fin }. */
export function lireClaude(ligne, ia = '') {
  let d; try { d = JSON.parse(ligne); } catch { return null; }
  if (d.type === 'system' && d.subtype === 'init') return { s: d.session_id };
  if (d.type === 'stream_event') {
    const e = d.event || {};
    if (e.type === 'content_block_delta' && e.delta?.type === 'text_delta') return { t: e.delta.text };
    if (e.type === 'message_start') return { neuf: 1 };
    return null;
  }
  if (d.type === 'assistant') {
    const o = (d.message?.content || []).filter(b => b.type === 'tool_use').map(b => court(b.name + ' ' + (b.input?.file_path || b.input?.command || b.input?.pattern || b.input?.description || '')));
    // Un agent lancé à côté a sa propre mémoire : elle ne compte pas dans celle de la discussion.
    const x = d.message?.usage && !d.parent_tool_use_id ? usage(d.message.usage) : null, lu = x ? x.i + x.c + x.w + x.o : 0;
    return o.length || lu ? { ...o.length ? { o } : {}, ...lu ? { lu, m: d.message.model || '' } : {} } : null;
  }
  // La limite de l'abonnement : quand elle se termine. Seule la fenêtre courte est annoncée tant que rien n'est bloqué.
  if (d.type === 'rate_limit_event') { const x = d.rate_limit_info || {}, n = +x.resetsAt || 0; return n && (x.status === 'rejected' || !x.rateLimitType || x.rateLimitType === 'five_hour') ? { lim: n > 1e12 ? n : n * 1000 } : null; }
  if (d.type === 'result') return { fin: 1, r: d.is_error ? '' : String(d.result ?? ''), e: d.is_error ? court(d.result || d.subtype, 400) : '', s: d.session_id, u: usage(d.usage), max: fenetre(d.modelUsage, ia), prix: d.total_cost_usd };
  return null;
}

/** Une ligne de Codex (exec --json). */
export function lireCodex(ligne) {
  let d; try { d = JSON.parse(ligne); } catch { return null; }
  if (d.type === 'thread.started') return { s: d.thread_id };
  const x = d.item;
  if (d.type === 'item.completed' && x?.type === 'agent_message') return { t: x.text + '\n\n', dernier: x.text };
  if (d.type === 'item.started' && x?.type === 'command_execution') return { o: [court(x.command)] };
  if (d.type === 'item.completed' && x?.type === 'file_change') return { o: (x.changes || []).map(c => court((c.kind || '') + ' ' + (c.path || ''))) };
  if (d.type === 'turn.completed') return { fin: 1, u: usageCodex(d.usage) };
  if (d.type === 'turn.failed' || d.type === 'error') return { fin: 1, e: court(d.error?.message || d.message, 400) };
  return null;
}
