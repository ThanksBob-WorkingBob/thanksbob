// Outils en ligne de commande de la personne : Claude Code et Codex, déjà installés et connectés par elle.
// Working Bob les lance tels quels : c'est son abonnement, sa connexion. Aucune clé ne passe par ici.

export const OUTILS = {
  claude: { n: 'Claude Code', cmd: 'claude', dossier: 'CLAUDE_CONFIG_DIR', maj: ['update'] },
  codex: { n: 'Codex', cmd: 'codex', dossier: 'CODEX_HOME' },
};
const SUR = /^[\w.:\-[\]/]{1,80}$/;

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
export function args(outil, { session = '', modele = '', ecrit = false } = {}) {
  if (session && !SUR.test(session) || modele && !SUR.test(modele)) throw new Error('commande');
  if (outil === 'claude') return ['-p', '--output-format', 'stream-json', '--verbose', '--include-partial-messages', '--permission-mode', ecrit ? 'acceptEdits' : 'default', ...modele ? ['--model', modele] : [], ...session ? ['--resume', session] : []];
  if (outil === 'codex') return ['exec', ...ecrit ? ['--sandbox', 'workspace-write'] : [], ...session ? ['resume', session] : [], '--json', '--skip-git-repo-check', ...modele ? ['-m', modele] : [], '-'];
  throw new Error('commande');
}

const court = (t, n = 160) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const usage = (u = {}) => ({ i: u.input_tokens || 0, c: u.cache_read_input_tokens || u.cached_input_tokens || 0, w: u.cache_creation_input_tokens || 0, o: u.output_tokens || 0 });

/** Une ligne de Claude Code (stream-json) → ce que Working Bob montre : { s } session, { t } texte ajouté, { o } étape, { fin }. */
export function lireClaude(ligne) {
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
    return o.length ? { o } : null;
  }
  if (d.type === 'result') return { fin: 1, r: d.is_error ? '' : String(d.result ?? ''), e: d.is_error ? court(d.result || d.subtype, 400) : '', s: d.session_id, u: usage(d.usage), prix: d.total_cost_usd };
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
  if (d.type === 'turn.completed') return { fin: 1, u: usage(d.usage) };
  if (d.type === 'turn.failed' || d.type === 'error') return { fin: 1, e: court(d.error?.message || d.message, 400) };
  return null;
}
