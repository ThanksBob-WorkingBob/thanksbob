// Reprendre ce que la personne a déjà dans Claude Code et Codex : serveurs MCP, projets, discussions. Lecture seule : leurs fichiers ne sont jamais changés.
import { createReadStream, existsSync, readFileSync } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';

const refus = m => { throw new Error(m); };
const entre = x => /[\s"]/.test(x) ? `"${x.replace(/"/g, '')}"` : x;
const serveur = (n, x, src) => x?.command ? { n, src, cmd: [x.command, ...Array.isArray(x.args) ? x.args : []].map(a => entre(String(a))).join(' '), env: Object.fromEntries(Object.entries(x.env || {}).map(([k, v]) => [k, String(v)])) } : x?.url ? { n, src, u: String(x.url) } : null;

/** ~/.claude.json : les serveurs de la personne, puis ceux de chaque projet. */
export function mcpClaude(t) {
  let d; try { d = JSON.parse(t); } catch { return []; }
  const l = [d.mcpServers, ...Object.values(d.projects || {}).map(p => p?.mcpServers)].flatMap(x => Object.entries(x || {})).map(([n, x]) => serveur(n, x, 'claude')).filter(Boolean);
  return l.filter((x, i) => l.findIndex(y => y.n === x.n) === i);
}
/** Une valeur TOML simple : texte, liste de textes, petit tableau { a = "b" }. */
function valeur(t) {
  let i = 0; const vide = () => { while (/\s/.test(t[i] || '')) i++; };
  const lire = () => {
    vide(); const c = t[i];
    if (c === "'") { const f = t.indexOf("'", i + 1), v = t.slice(i + 1, f); i = f + 1; return v; }
    if (c === '"') { let f = i + 1; while (f < t.length && t[f] !== '"') f += t[f] === '\\' ? 2 : 1; const v = t.slice(i, f + 1); i = f + 1; try { return JSON.parse(v); } catch { return v.slice(1, -1); } }
    if (c === '[') { i++; const l = []; for (vide(); i < t.length && t[i] !== ']'; vide()) { if (t[i] === ',') { i++; continue; } l.push(lire()); } i++; return l; }
    if (c === '{') { i++; const o = {}; for (vide(); i < t.length && t[i] !== '}'; vide()) { if (t[i] === ',') { i++; continue; } const k = /^["']?([\w.-]+)["']?\s*=/.exec(t.slice(i)); if (!k) break; i += k[0].length; o[k[1]] = lire(); } i++; return o; }
    const m = /^[^,\]}\s#]+/.exec(t.slice(i)); if (!m) { i++; return ''; } i += m[0].length; return m[0];
  };
  return lire();
}
/** ~/.codex/config.toml : les tables [mcp_servers.nom] et [mcp_servers.nom.env]. */
export function mcpCodex(t) {
  const s = {}; let ou = null, garde = '';
  for (const brut of String(t).split(/\r?\n/)) {
    const net = (/^(?:"(?:\\.|[^"\\])*"|'[^']*'|[^"'#])*/.exec(brut)?.[0] ?? brut).trim(), l = garde ? garde + ' ' + net : net; garde = '';   // sans la note en fin de ligne
    if (!l || l.startsWith('#')) continue;
    if (l.startsWith('[') && !/^\[[^\]]*$/.test(l) && !l.includes('=')) { const m = /^\[mcp_servers\.(?:"([^"]+)"|'([^']+)'|([\w-]+))(\.env)?\]/.exec(l), n = m && (m[1] || m[2] || m[3]); ou = n ? m[4] ? (s[n] ||= {}).env ||= {} : s[n] ||= {} : null; continue; }
    const m = ou && /^["']?([\w.-]+)["']?\s*=\s*(.*)$/.exec(l); if (!m) continue;
    // Une liste écrite sur plusieurs lignes.
    const hors = m[2].replace(/"(\\.|[^"\\])*"|'[^']*'/g, ''); if ((hors.match(/\[/g) || []).length > (hors.match(/\]/g) || []).length && l.length < 20000) { garde = l; continue; }
    ou[m[1]] = valeur(m[2]);
  }
  return Object.entries(s).map(([n, x]) => serveur(n, x, 'codex')).filter(Boolean);
}

const morceaux = c => typeof c === 'string' ? c : Array.isArray(c) ? c.filter(b => ['text', 'input_text', 'output_text'].includes(b?.type)).map(b => b.text).join('\n\n') : '';
/** Le contexte que ces outils ajoutent tout seuls au message n'a rien à faire dans la discussion reprise. */
const dedans = t => /^\s*(<(environment_context|user_instructions|command-|local-command|system-reminder|INSTRUCTIONS|permissions)|# AGENTS\.md|Caveat:)/i.test(t);
/** Une ligne d'une discussion de Claude Code ou de Codex → { c : dossier, s : session, r : 'user' | 'bob', t, d : date }. */
export function ligneSession(outil, l) {
  let d; try { d = JSON.parse(l); } catch { return null; }
  if (outil === 'claude') {
    if (d.isSidechain || d.isMeta || !['user', 'assistant'].includes(d.type)) return d.cwd ? { c: d.cwd } : null;
    const t = morceaux(d.message?.content).trim(); return { c: d.cwd, s: d.sessionId, ...t && !dedans(t) ? { r: d.type === 'user' ? 'user' : 'bob', t, d: Date.parse(d.timestamp) || 0 } : {} };
  }
  if (d.type === 'session_meta') return { c: d.payload?.cwd, s: d.payload?.id };
  const p = d.payload; if (d.type !== 'response_item' || p?.type !== 'message' || !['user', 'assistant'].includes(p.role)) return null;
  const t = morceaux(p.content).trim(); return t && !dedans(t) ? { r: p.role === 'user' ? 'user' : 'bob', t, d: Date.parse(d.timestamp) || 0 } : null;
}
async function* lignes(f) { const r = createInterface({ input: createReadStream(f, 'utf8'), crlfDelay: Infinity }); try { for await (const l of r) if (l.length < 4e6) yield l; } finally { r.close(); } }
async function fichiers(d, prof) { const l = []; for (const x of await readdir(d, { withFileTypes: true }).catch(() => [])) { const f = join(d, x.name); if (x.isDirectory() && prof) l.push(...await fichiers(f, prof - 1)); else if (x.isFile() && x.name.endsWith('.jsonl')) l.push(f); } return l; }

/** `chez(outil)` : le dossier de configuration choisi, ou vide ; accord() : la personne accepte la lecture ; mcpajoute, accepter : atelier.js. */
export function reprises({ accord, mcpajoute, accepter }) {
  const ou = (o, d) => typeof d === 'string' && d.trim() ? resolve(d.trim().replace(/^~(?=$|[\\/])/, homedir())) : join(homedir(), o === 'claude' ? '.claude' : '.codex');
  const lire = f => { try { return readFileSync(f, 'utf8'); } catch { return ''; } };
  const serveurs = q => [...mcpClaude(lire(q?.claude?.trim?.() ? join(ou('claude', q.claude), '.claude.json') : join(homedir(), '.claude.json'))), ...mcpCodex(lire(join(ou('codex', q?.codex), 'config.toml')))];
  const vues = new Map();   // fichier → { o, c, s, titre, le } : relu seulement s'il a changé
  /** Les discussions trouvées. Seul le début de chaque fichier est lu. */
  async function sessions(q) {
    const l = [];
    for (const o of ['claude', 'codex']) for (const f of await fichiers(join(ou(o, q?.[o]), o === 'claude' ? 'projects' : 'sessions'), o === 'claude' ? 1 : 3)) {
      const i = await stat(f).catch(() => null); if (!i?.size) continue;
      let v = vues.get(f);
      if (!v || v.le !== i.mtimeMs) {
        v = { o, f, le: i.mtimeMs, c: '', s: '', titre: '' }; let n = 0;
        for await (const x of lignes(f)) { const y = ligneSession(o, x); if (y) { v.c ||= y.c || ''; v.s ||= y.s || ''; if (y.r === 'user') v.titre ||= y.t.replace(/\s+/g, ' ').slice(0, 90); } if (v.c && v.titre || ++n > 60) break; }
        v.s ||= basename(f, '.jsonl').slice(-36); vues.set(f, v);
      }
      if (v.c && v.titre) l.push(v);
    }
    return l.sort((a, b) => b.le - a.le);
  }
  return {
    /** Les serveurs réglés dans Claude Code et Codex. La page voit les noms des variables, jamais leurs valeurs : ce sont souvent des clés. */
    async mcptrouves(q) { if (!await accord()) return null; return serveurs(q).map(({ n, src, cmd, u, env }) => ({ n, src, cmd, u, vars: Object.keys(env || {}) })); },
    async mcpreprend(q, src, n) { if (!await accord()) return null; const x = serveurs(q).find(x => x.src === src && x.n === n && x.cmd); if (!x) refus('absent'); return mcpajoute(x.cmd, x.env); },
    /** Les dossiers où Claude Code et Codex ont déjà travaillé. */
    async autresprojets(q) {
      if (!await accord()) return null; const m = new Map();
      for (const s of await sessions(q)) { if (!existsSync(s.c)) continue; const x = m.get(s.c) || { c: s.c, nom: basename(s.c), n: 0, le: s.le, src: [] }; x.n++; if (!x.src.includes(s.o)) x.src.push(s.o); m.set(s.c, x); }
      return [...m.values()].slice(0, 100);
    },
    async autressessions(q, c) { if (!await accord()) return null; return (await sessions(q)).filter(s => s.c === c).slice(0, 100).map(({ o, s, titre, le }) => ({ o, s, titre, le })); },
    /** Une discussion entière : ce que la personne a écrit et ce que l'IA a répondu, sans les étapes. */
    async autresession(q, o, s) {
      if (!await accord()) return null; const x = (await sessions(q)).find(x => x.o === o && x.s === s); if (!x) refus('absent'); const l = [];
      for await (const y of lignes(x.f)) { const m = ligneSession(o, y); if (!m?.r) continue; const d = l.at(-1); if (d?.r === m.r) { if (m.r === 'bob' || d.t !== m.t) d.t += '\n\n' + m.t; } else l.push({ r: m.r, t: m.t, d: m.d }); if (l.length > 2000) break; }
      return { c: x.c, titre: x.titre, le: x.le, l: l.map(m => ({ ...m, t: m.t.slice(0, 200000) })) };
    },
    /** Ouvre un de ces dossiers comme projet, avec la même question de confiance que les autres. */
    async autreouvre(q, c) { if (!await accord()) return null; if (!(await sessions(q)).some(s => s.c === c) || !existsSync(c)) refus('absent'); return accepter(c); },
  };
}
