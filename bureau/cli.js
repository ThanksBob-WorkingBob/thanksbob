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
import { nette } from './codex-serveur.js';
const SUR = /^[\w.:\-[\]/]{1,80}$/, NIVEAU = /^[a-z]{2,10}$/;

// Clés et mots de passe : la liste des IA à clé (docs/js/dossier.js, `secret`), tenue aussi pour les outils d'abonnement. Un essai vérifie que les deux ne s'écartent pas.
export const SECRET = /(^|\/)(\.env(\.(?!example|sample)[^/]*)?|[^/]*\.(pem|key|p12|pfx|keystore|jks)|id_(rsa|dsa|ecdsa|ed25519)[^/]*|\.(npmrc|netrc|pypirc|git-credentials)|credentials(\.json)?|secrets?\.(json|ya?ml|toml))$/i;
export const secret = p => SECRET.test(String(p ?? '').replace(/\\/g, '/'));
/** Les mêmes fichiers, écrits comme l'outil les attend. `.env.*` couvre aussi `.env.example` : l'outil refuse un peu plus que la liste, jamais moins. */
export const GLOBES = ['.env', '.env.*', '*.pem', '*.key', '*.p12', '*.pfx', '*.keystore', '*.jks', 'id_rsa*', 'id_dsa*', 'id_ecdsa*', 'id_ed25519*', '.npmrc', '.netrc', '.pypirc', '.git-credentials', 'credentials', 'credentials.json', 'secret.json', 'secrets.json', 'secret.yml', 'secrets.yml', 'secret.yaml', 'secrets.yaml', 'secret.toml', 'secrets.toml'];
const INTERDITS = GLOBES.map(g => `Read(**/${g})`), EXEMPLES = ['.env', '.env.local', '.env.production', 'a.pem', 'a.key', 'a.p12', 'a.pfx', 'a.keystore', 'a.jks', 'id_rsa', 'id_rsa.pub', 'id_dsa', 'id_ecdsa', 'id_ed25519', '.npmrc', '.netrc', '.pypirc', '.git-credentials', 'credentials', 'credentials.json', 'secret.json', 'secrets.json', 'secrets.yml', 'secrets.yaml', 'secrets.toml'];
/** Les réglages que Working Bob donne à Claude Code pour une demande : chaque lecture, écriture et commande revient lui demander, les fichiers secrets sont refusés par l'outil lui-même. */
export const reglagesClaude = ({ ultra = false } = {}) => ({ ...ultra ? { ultracode: true } : {}, permissions: { ask: ['Bash', 'PowerShell', 'Edit', 'Write', 'NotebookEdit', 'Read', 'Grep', 'Glob'], deny: [...INTERDITS, ...GLOBES.map(g => `Edit(**/${g})`)] } });
// « [!.] » et « [^.] » veulent dire « tout sauf un point » pour le terminal : lus autrement, « cat .[!.]* » montrait .env.
const globe = m => new RegExp('^' + m.replace(/[.+^$()|\\]/g, '\\$&').replace(/\[(!|\\\^)/g, '[^').replace(/\*+/g, '.*').replace(/\?/g, '.') + '$', 'i');
const DIT_SECRET = 'This may show a file of keys or passwords: Working Bob shows them to no AI.';
/**
 * Une commande qui montrerait un secret : rend la raison du refus, en anglais pour l'outil, ou ''.
 * Un terminal sait toujours lire un fichier d'une façon qu'on ne devine pas : c'est pourquoi ce qui n'est pas compris passe aussi sous les yeux de la personne (risque.js), sauf si elle a choisi l'accès complet.
 */
export function commandeSecrete(cmd) {
  const c = String(cmd || ''), nu = c.replace(/["'`\\]/g, '');
  for (const m of nu.split(/[\s;|&<>(){}=,:$]+/)) {
    if (!m) continue;
    if (secret(m)) return DIT_SECRET;
    const b = m.split('/').at(-1);
    if (/[*?[]/.test(b)) try { const r = globe(b); if (EXEMPLES.some(x => r.test(x))) return DIT_SECRET; } catch { return DIT_SECRET; }
  }
  for (const s of nu.split(/[;|&\n()]+/)) {
    const m = s.trim().split(/\s+/); while (/^[A-Za-z_]\w*=/.test(m[0] || '')) m.shift();
    if (/^(printenv|compgen)$/.test(m[0]) || /^(env|set|export)$/.test(m[0]) && m.length === 1 || m[0] === 'export' && m[1] === '-p' || /^(declare|typeset)$/.test(m[0]) && /^-[a-z]*[px]/.test(m[1] || '') || /^(gci|dir|ls|get-childitem|get-item)$/i.test(m[0]) && /^env:/i.test(m[1] || '')) return 'This would print the environment variables, which may hold keys: refused. A single variable named in the command is possible.';
  }
  if (/\/proc\/[^\s/]+\/environ/.test(nu)) return DIT_SECRET;
  if (/\bfind\b[^|;&]*-exec\s+(cat|head|tail|less|more|e?grep|sed|awk|strings|xxd|od|base64)\b|\bxargs\b[^|;&]*\b(cat|head|tail|strings|xxd|od|base64)\b|\b(ag|ack|findstr\s+\/s|select-string)\b/i.test(nu)) return 'This reads many files at once and could print a file of keys or passwords: refused. Named files and folders are possible.';
  return '';
}
/** Une recherche dans tout le dépôt saute les fichiers secrets : la commande est complétée avant d'être montrée à la personne. */
export function sansSecrets(cmd, q = "'", grepSeul = false) {   // `q` : les guillemets de l'interpréteur, " pour cmd (Windows). `grepSeul` : rg suit déjà ses propres réglages (Codex)
  const hors = GLOBES.map(g => `--exclude=${q}${g}${q}`).join(' '), rg = GLOBES.map(g => `-g ${q}!${g}${q}`).join(' ');
  const g = String(cmd).replace(/(^|[;&|(]\s*)((?:[A-Za-z_]\w*=\S*\s+)*)(e?grep|fgrep)(?=[^|;&]*\s(?:-[A-Za-z]*[rR]|--(?:dereference-)?recursive|-d\s*recurse|--directories(?:=|\s+)recurse))/g, `$1$2$3 ${hors}`);
  return grepSeul ? g : g.replace(/(^|[;&|(]\s*)((?:[A-Za-z_]\w*=\S*\s+)*)(rg)(?=\s)/g, `$1$2$3 ${rg}`);
}
/** Une commande git qui montre le contenu des fichiers suivis : refusée quand un fichier secret est suivi ou préparé. */
export const gitMontre = cmd => /\bgit\b[^|;&]*\s(diff|show|grep|blame|cat-file|archive|format-patch|bundle|difftool|log\s[^|;&]*(-p\b|--patch|-S|-G)|stash\s+show)\b/.test(String(cmd));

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
// `effort` : le niveau de réflexion. `reglages` : le fichier de réglages écrit par Working Bob (reglagesClaude). `plus` : les dossiers des autres dépôts de la discussion.
// Claude Code : la demande part par l'entrée en JSON, et chaque permission revient par la sortie (`control_request`), comme avec l'Agent SDK. Aucun mode n'écrit seul.
// Codex n'a pas ce canal : `ecrit` (« Accès auto ») lui ouvre l'écriture dans le dépôt, `tout` (« Accès complet ») lui ouvre l'ordinateur, sinon il reste en lecture seule.
// Codex, images jointes : `--image` prend un fichier après `resume`, et tous les mots qui suivent avant ; chacune est donc écrite juste devant `--json`, jamais devant `resume` ni devant le `-` final.
// Une virgule sépare deux fichiers pour lui : un chemin qui en contient une est refusé.
export function args(outil, { session = '', modele = '', ecrit = false, tout = false, effort = '', reglages = '', ultra = false, plus = [], images = [], pont = '', faits = '', suggere = false } = {}) {
  if (session && !SUR.test(session) || modele && !SUR.test(modele) || effort && !NIVEAU.test(effort)) throw new Error('commande');
  if (outil === 'claude') return ['-p', '--output-format', 'stream-json', '--verbose', '--include-partial-messages', '--input-format', 'stream-json', '--permission-prompt-tool', 'stdio', '--permission-mode', 'default', ...modele ? ['--model', modele] : [], ...effort ? ['--effort', effort] : [], ...reglages ? ['--settings', reglages] : [], ...ultra ? ['--allowedTools', 'Workflow'] : [], ...pont ? ['--mcp-config', pont] : [], ...faits ? ['--append-system-prompt-file', faits] : [], ...suggere ? ['--prompt-suggestions', 'true'] : [], '--disallowedTools', ...INTERDITS, 'Artifact', ...plus.length ? ['--add-dir', ...plus] : [], ...session ? ['--resume', session] : []];
  if (outil === 'codex' && images.some(f => /[,\n]/.test(f) || f.startsWith('-'))) throw new Error('commande');
  if (outil === 'codex') return ['exec', '--sandbox', tout ? 'danger-full-access' : ecrit ? 'workspace-write' : 'read-only', ...plus.flatMap(d => ['--add-dir', d]), ...session ? ['resume', session] : [], ...images.flatMap(f => ['--image', f]), '--json', '--skip-git-repo-check', ...modele ? ['-m', modele] : [], ...effort ? ['-c', 'model_reasoning_effort=' + effort] : [], '-'];
  throw new Error('commande');
}

/** Les IA de l'abonnement ChatGPT, dans la liste que Codex garde sur l'ordinateur (models_cache.json). */
export function modelesCodex(texte) {
  let d; try { d = JSON.parse(texte); } catch { return []; }
  return (Array.isArray(d?.models) ? d.models : []).filter(m => m && SUR.test(m.slug || '') && !['hide', 'none'].includes(m.visibility)).slice(0, 40)
    .map(m => ({ id: m.slug, n: String(m.display_name || m.slug).slice(0, 60), ...Array.isArray(m.input_modalities) && !m.input_modalities.includes('image') ? { texte: 1 } : {}, eff: (m.supported_reasoning_levels || []).map(x => x?.effort || x).filter(x => typeof x === 'string' && NIVEAU.test(x)) }));
}

const court = (t, n = 160) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const usage = (u = {}) => ({ i: u.input_tokens || 0, c: u.cache_read_input_tokens || 0, w: u.cache_creation_input_tokens || 0, o: u.output_tokens || 0 });
/** Codex compte les tokens relus dans les tokens envoyés : on les sépare, sinon ils comptent deux fois. */
const usageCodex = (u = {}) => { const c = u.cached_input_tokens || 0, w = u.cache_write_input_tokens || 0; return { i: Math.max(0, (u.input_tokens || 0) - c - w), c, w, o: u.output_tokens || 0 }; };
/** Ce que l'IA peut garder en tête, dit par Claude Code IA par IA. `m` : celle qui a répondu. */
const fenetre = (l, m) => { const e = Object.entries(l || {}).filter(([, x]) => x?.contextWindow > 0); return (e.find(([k, x]) => m && (k === m || k.startsWith(m) || x.canonicalModel === m)) || e.sort((a, b) => b[1].contextWindow - a[1].contextWindow)[0])?.[1].contextWindow || 0; };

/** Ce que fait l'outil, avec les mots des étapes de Working Bob : [genre, texte, chemin d'un fichier]. */
export const fichierDe = e => e?.file_path || e?.notebook_path || e?.path || '';
// La liste d'étapes que l'outil tient lui-même : elle va dans la carte des étapes (docs/js/avance.js), pas parmi ce qu'il a fait.
const PLAN = /^(TodoWrite|TaskCreate|TaskUpdate|TaskList|TaskGet)$/;
function planDe(b) {
  const e = b.input || {};
  if (b.name === 'TodoWrite' && Array.isArray(e.todos)) return ['tout', e.todos.slice(0, 40).map(x => [court(x?.content, 200), String(x?.status || '')])];
  if (b.name === 'TaskCreate' && e.subject) return ['plus', court(e.subject, 200)];
  if (b.name === 'TaskUpdate' && e.taskId) return ['etat', +e.taskId || 0, String(e.status || ''), court(e.subject || '', 200)];
  return null;
}
function etapeDe(b) {
  const e = b.input || {}, f = fichierDe(e);
  if (/^(Read|NotebookRead)$/.test(b.name)) return ['lu', '', f];
  if (/^(Edit|Write|MultiEdit|NotebookEdit)$/.test(b.name)) return ['ecrit', '', f];
  if (/^(Bash|PowerShell)$/.test(b.name)) return ['lance', court(e.command)];
  if (/^(Grep|WebSearch)$/.test(b.name)) return ['cherche', court(e.pattern || e.query)];
  if (/^(Glob|LS)$/.test(b.name)) return ['liste', court(e.pattern || ''), e.pattern ? '' : f];
  if (b.name === 'WebFetch') return ['page', court(e.url)];
  return ['pense', court(b.name + (e.description ? ' : ' + e.description : ''))];
}
/** La demande, telle que Claude Code la lit sur son entrée. */
/** Les images jointes qu'un outil peut recevoir : `[{ type, data }]`, en base64. Rien d'autre ne passe. */
export const TYPES_IMAGE = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/gif': '.gif', 'image/webp': '.webp' };
export const imagesSures = l => (Array.isArray(l) ? l : []).filter(x => x && TYPES_IMAGE[x.type] && typeof x.data === 'string' && x.data.length <= 14e6 && /^[A-Za-z0-9+/]+=*$/.test(x.data)).slice(-30);
/** La demande, telle que Claude Code la lit sur son entrée. Les images jointes passent devant le texte, comme dans une demande à l'IA. */
export const demandeClaude = (texte, images = []) => JSON.stringify({ type: 'user', message: { role: 'user', content: images.length ? [...images.map(x => ({ type: 'image', source: { type: 'base64', media_type: x.type, data: x.data } })), { type: 'text', text: texte }] : texte }, parent_tool_use_id: null, session_id: '' });
/** La réponse à une demande de permission : `r` vaut { behavior: 'allow', updatedInput } ou { behavior: 'deny', message }. Sans `r`, une demande que Working Bob ne connaît pas. */
export const reponseClaude = (id, r) => JSON.stringify({ type: 'control_response', response: r ? { subtype: 'success', request_id: id, response: r } : { subtype: 'error', request_id: id, error: 'Not supported by Working Bob.' } });

/**
 * Une ligne de Claude Code (stream-json) → ce que Working Bob en retient : { s } session, { m } l'IA qui répond, { t } texte ajouté, { o } étapes, { ids } outils demandés, { res } outils finis,
 * { perm } permission demandée, { u } tokens d'une réponse qui commence, { ud } quand elle finit, { fin }. `sous` : cela vient d'un sous-agent.
 */
export function lireClaude(ligne, ia = '') {
  let d; try { d = JSON.parse(ligne); } catch { return null; }
  const sous = d.parent_tool_use_id ? { sous: 1 } : {};
  if (d.type === 'system' && d.subtype === 'init') return { s: d.session_id, ...d.model ? { m: d.model } : {} };
  if (d.type === 'control_response') return d.response?.request_id === 'bob-ou' && d.response.response ? { ou: d.response.response } : null;
  if (d.type === 'prompt_suggestion') return { sug: nette(d.suggestion) };
  // Le service de l'éditeur n'a pas répondu : l'outil réessaie seul.
  if (d.type === 'system' && d.subtype === 'api_retry') return { re: { c: d.error_status ? 'service' : 'reseau' } };
  if (d.type === 'control_request') { const r = d.request || {}; return r.subtype === 'can_use_tool' ? { perm: { id: d.request_id, outil: String(r.tool_name || ''), e: r.input && typeof r.input === 'object' ? r.input : {}, tu: r.tool_use_id || '' } } : { ctl: d.request_id }; }
  if (d.type === 'stream_event') {
    const e = d.event || {};
    if (e.type === 'content_block_delta' && e.delta?.type === 'text_delta') return d.parent_tool_use_id ? null : { t: e.delta.text };
    if (e.type === 'message_start') return { neuf: 1, ...e.message?.usage ? { u: usage(e.message.usage), ...e.message.model ? { m: e.message.model } : {} } : {}, ...sous };
    if (e.type === 'message_delta' && e.usage) return { ud: usage(e.usage), ...sous };
    return null;
  }
  if (d.type === 'assistant') {
    const l = (d.message?.content || []).filter(b => b.type === 'tool_use'), pl = d.parent_tool_use_id ? [] : l.map(planDe).filter(Boolean);
    return l.length ? { o: l.filter(b => !PLAN.test(b.name)).map(etapeDe), ids: l.map(b => [b.id || '', b.name, fichierDe(b.input)]), ...pl.length ? { pl } : {} } : null;
  }
  if (d.type === 'user') { const l = (Array.isArray(d.message?.content) ? d.message.content : []).filter(b => b.type === 'tool_result' && !b.is_error).map(b => b.tool_use_id || ''); return l.length ? { res: l } : null; }
  // La limite de l'abonnement : quand elle se termine. Seule la fenêtre courte est annoncée tant que rien n'est bloqué.
  if (d.type === 'rate_limit_event') { const x = d.rate_limit_info || {}, n = +x.resetsAt || 0; return n && (x.status === 'rejected' || !x.rateLimitType || x.rateLimitType === 'five_hour') ? { lim: n > 1e12 ? n : n * 1000 } : null; }
  // `fen` : la limite de l'IA qui menait la discussion (`ia`), pas celle d'un agent lancé à côté.
  if (d.type === 'result') { const fen = fenetre(d.modelUsage, ia), mu = d.modelUsage && typeof d.modelUsage === 'object' ? Object.entries(d.modelUsage).sort((a, b) => (b[1]?.outputTokens || 0) - (a[1]?.outputTokens || 0))[0] : null;
    return { fin: 1, r: d.is_error ? '' : String(d.result ?? ''), e: d.is_error ? court(d.result || d.subtype, 400) : '', s: d.session_id, u: usage(d.usage), prix: d.total_cost_usd, ...mu && SUR.test(mu[0]) ? { m: mu[0], } : {}, ...fen ? { fen } : {} }; }
  return null;
}

/** Une ligne de Codex (exec --json). */
export function lireCodex(ligne) {
  let d; try { d = JSON.parse(ligne); } catch { return null; }
  if (d.type === 'thread.started') return { s: d.thread_id };
  const x = d.item;
  if (d.type === 'item.completed' && x?.type === 'agent_message') return { t: x.text + '\n\n', dernier: x.text };
  if (d.type === 'item.started' && x?.type === 'command_execution') return { o: [['lance', court(x.command)]] };
  // Sa liste d'étapes : Codex ne dit que « faite » ou non, la première qui reste est celle en cours.
  if (x?.type === 'todo_list' && Array.isArray(x.items)) { const un = x.items.findIndex(y => !y?.completed); return { pl: [['tout', x.items.slice(0, 40).map((y, i) => [court(y?.text, 200), y?.completed ? 'completed' : i === un ? 'in_progress' : 'pending'])]] }; }
  if (d.type === 'item.completed' && x?.type === 'file_change') return { o: (x.changes || []).map(c => [c.kind === 'delete' ? 'retire' : 'ecrit', '', String(c.path || '')]) };
  if (d.type === 'turn.completed') return { fin: 1, u: usageCodex(d.usage) };
  if (d.type === 'turn.failed' || d.type === 'error') return { fin: 1, e: court(d.error?.message || d.message, 400) };
  return null;
}
