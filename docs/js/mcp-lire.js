// Ce que la personne colle pour ajouter un serveur MCP : une adresse, une commande, une ligne « claude mcp add » ou une configuration (JSON).
// Rend [{ n, url, cle }] ou [{ n, c, env }]. Sans rien de la page : s'essaie seul (tests/mcp-lire.test.mjs).
const cite = m => /^[^\s"']+$/.test(m) ? m : m.includes('"') ? `'${m}'` : `"${m}"`;
const mots = t => [...t.matchAll(/((?:[^\s"']+|"[^"]*"|'[^']*')+)/g)].map(m => m[1].replace(/"([^"]*)"|'([^']*)'/g, (_, a, b) => a ?? b));
const beau = n => { n = String(n || '').replace(/^@[^/]+\//, '').replace(/@[\w.^~-]+$/, '').replace(/\.(m?js|py|exe)$/i, '').replace(/(^|[-_ ])(mcp|server|serveur)(?=$|[-_ ])/gi, '$1').replace(/[-_ ]+/g, ' ').trim(); return n ? n[0].toUpperCase() + n.slice(1, 40) : ''; };
/** Le nom d'un serveur d'après son adresse : mcp.linear.app donne Linear. */
export const nomUrl = u => { const l = new URL(u).hostname.split('.').filter(x => !/^(www|mcp|api|docs)$/.test(x)); return beau(l.length > 1 ? l.at(-2) : l[0]) || 'MCP'; };
const nomCmd = c => { const dk = mots(c).find(x => /^(ghcr\.io|docker\.io|mcp|[\w-]+)\/[\w./-]+(:[\w.-]+)?$/.test(x)); if (/^(docker|podman)\b/.test(c) && dk) return beau(dk.split('/').at(-1).replace(/:.*/, '')) || 'MCP'; const l = mots(c).filter(x => !/^-/.test(x) && !/^(npx|uvx|bunx|pnpx|node|python3?|docker|run|deno|uv|tool|dlx|pnpm|yarn|cmd|\/c)(\.exe|\.cmd)?$/i.test(x)); return beau((l[0] || c).split(/[\\/]/).at(-1).startsWith('server') || /^@/.test(l[0] || '') ? l[0] : (l[0] || c).split(/[\\/]/).at(-1)) || 'MCP'; };
const adresse = t => { try { const u = new URL(t); return u.protocol === 'https:' || u.protocol === 'http:' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname) ? u.href : ''; } catch { return ''; } };
const cleDe = h => { for (const [k, v] of Object.entries(h || {})) if (/^(authorization|x-api-key|api-key)$/i.test(k)) return String(v).replace(/^Bearer\s+/i, '').trim(); return ''; };
const un = (n, x) => {
  if (!x || typeof x !== 'object') return null; const u = adresse(x.url || x.serverUrl || x.httpUrl || '');
  if (u) return { n: n || nomUrl(u), url: u, cle: cleDe(x.headers) };
  if (typeof x.command !== 'string' && !Array.isArray(x.command)) return null;
  const l = [...[].concat(x.command), ...(Array.isArray(x.args) ? x.args : [])].map(String), c = l.map(cite).join(' '); return { n: n || nomCmd(c), c, env: Object.fromEntries(Object.entries(x.env || x.environment || {}).map(([k, v]) => [k, String(v)])) };
};
const json = t => { const i = t.indexOf('{'); if (i < 0) return null; const s = t.slice(i, t.lastIndexOf('}') + 1); for (const x of t[0] === '"' ? [`{${t}}`] : [s]) for (const y of [x, x.replace(/("(?:[^"\\]|\\.)*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (_, a) => a || '').replace(/,(\s*[}\]])/g, '$1')]) try { return JSON.parse(y); } catch {} return null; };
/** La configuration de Codex (TOML) : [mcp_servers.nom], puis command, args, url, env. */
const toml = t => {
  const r = {}; let x = null, y = null; const val = v => { try { return JSON.parse(v.replace(/'([^']*)'/g, (_, a) => JSON.stringify(a)).replace(/,\s*\]/g, ']')); } catch { return undefined; } };
  for (const l of t.replace(/\[\s*\n([\s\S]*?)\]/g, m => m.replace(/\n/g, ' ')).split(/\r?\n/)) {
    const h = /^\s*\[mcp_servers\.("[^"]+"|[\w-]+)(\.\w+)?\]/.exec(l); if (h) { x = r[h[1].replace(/"/g, '')] ||= {}; y = h[2] ? x[/env/.test(h[2]) ? 'env' : 'headers'] ||= {} : x; continue; }
    if (/^\s*\[/.test(l)) { y = null; continue; } const m = /^\s*"?([\w-]+)"?\s*=\s*(.+?)\s*$/.exec(l); if (!m || !y) continue;
    if (m[2][0] === '{') y[/env/.test(m[1]) ? 'env' : 'headers'] = Object.fromEntries([...m[2].matchAll(/"?([\w-]+)"?\s*=\s*("(?:[^"\\]|\\.)*"|'[^']*')/g)].map(z => [z[1], val(z[2])])); else { const v = val(m[2]); if (v !== undefined) y[m[1]] = v; }
  }
  return r;
};
/** Les liens « Ajouter à Cursor » et « Ajouter à VS Code ». */
const lien = t => { try { const u = new URL(t); if (/^cursor:$|(^|\.)cursor\.com$/.test(u.protocol === 'cursor:' ? u.protocol : u.hostname) && u.searchParams.get('config')) return un((u.searchParams.get('name') || '').slice(0, 40), eclate(JSON.parse(atob(u.searchParams.get('config').replace(/ /g, '+'))))); if (/^vscode(-insiders)?:$/.test(u.protocol) && /mcp\/install/.test(t)) { const d = JSON.parse(decodeURIComponent(u.search.slice(1))); return un(String(d.name || '').slice(0, 40), eclate(d)); } } catch {} return null; };
/** Cursor écrit parfois toute la commande dans « command » : les mots sont remis à leur place. */
const eclate = d => typeof d?.command === 'string' && !d.args && /^\w+ /.test(d.command) ? { ...d, command: mots(d.command) } : d;
export function lireMcp(texte) {
  const t = String(texte || '').trim().replace(/^```\w*\n?|```$/g, '').trim().replace(/[\u201c\u201d]/g, '"').replace(/^`([^`]*)`$|^"((?:https?:|\w+ )[^"]*)"$/, (_, a, b) => a ?? b); if (!t) return [];
  if (/^\s*\[mcp_servers\./m.test(t)) return Object.entries(toml(t)).map(([n, x]) => un(n.slice(0, 40), x)).filter(Boolean).slice(0, 30);
  if (/^(cursor|vscode|vscode-insiders):|^https:\/\/cursor\.com\//.test(t)) { const x = lien(t); if (x) return [x]; }
  if (/^["{]/.test(t)) {
    const d = json(t); if (!d) return []; if (d.command || d.url) return [un(String(d.name || '').slice(0, 40), d)].filter(Boolean);
    const s = d.mcpServers || d.servers || d.mcp?.servers || d.context_servers || d.mcp || d; return Object.entries(s).map(([n, x]) => un(n.slice(0, 40), x)).filter(Boolean).slice(0, 30);
  }
  const l = t.replace(/\\\r?\n/g, ' ').split(/\r?\n/).map(x => x.trim().replace(/^[$>*-]\s+/, '')).filter(x => x && !x.startsWith('#')), ligne = l[0] || '';
  const u = l.length === 1 && adresse(ligne); if (u) return [{ n: nomUrl(u), url: u, cle: '' }];
  return l.map(x => {
    const y = adresse(x); if (y) return { n: nomUrl(y), url: y, cle: '' }; const sans = /^[\w-]+(\.[\w-]+)*\.[a-z]{2,}(:\d+)?\/\S*(mcp|sse)\S*$/i.test(x) && adresse('https://' + x); if (sans) return { n: nomUrl(sans), url: sans, cle: '' }; const m = mots(x);
    if (/^(code|code-insiders|cursor)$/.test(m[0]) && m[1] === '--add-mcp') { const d = json(x); return d && un(String(d.name || '').slice(0, 40), eclate(d)); }
    const env = {}; const prend = v => { const i = v.indexOf('='); if (i > 0) env[v.slice(0, i)] = v.slice(i + 1); };
    // « claude mcp add … » et « codex mcp add … » : les options avant ou après le nom, la commande après --.
    if (/^(claude|codex|gemini)$/.test(m[0]) && m[1] === 'mcp' && /^add/.test(m[2] || '')) {
      if (m[2] === 'add-json') return un(m[3], json(x)); const r = [], h = {}; let i = 3; m.splice(3, m.length, ...m.slice(3).flatMap(y => /^--[a-z-]+=/.test(y) ? [y.slice(0, y.indexOf('=')), y.slice(y.indexOf('=') + 1)] : [y]));
      for (; i < m.length; i++) {
        if (m[i] === '--') { r.push(...m.slice(i + 1)); break; }
        if (/^(-e|--env)$/.test(m[i])) { while (/^[A-Za-z_]\w*=/.test(m[i + 1] || '')) prend(m[++i]); } else if (/^(-H|--header)$/.test(m[i])) { const [k, ...v] = (m[++i] || '').split(':'); h[k] = v.join(':').trim(); }
        else if (/^(-t|--transport|-s|--scope|--url|--bearer-token-env-var|--client-id|--callback-port|--timeout|--description)$/.test(m[i])) { if (m[i] === '--url') r.push(m[i + 1]); i++; } else if (r.length > 1) { r.push(...m.slice(i)); break; } else r.push(m[i]);
      }
      const [n, ...c] = r; if (!n || !c.length) return null; const a = adresse(c[0]); return a ? { n, url: a, cle: cleDe(h) } : { n, c: c.map(cite).join(' '), env };
    }
    while (/^[A-Za-z_]\w*=/.test(m[0] || '') || m[0] === 'env') { if (m[0] !== 'env') prend(m[0]); m.shift(); }
    // Une commande commence par un programme connu, ou par un chemin.
    if (!/^(npx|uvx|bunx|pnpx|pnpm|yarn|node|bun|deno|uv|python3?|docker|podman|cmd|java|dotnet|go|cargo)(\.exe|\.cmd)?$/i.test(m[0] || '') && !/^(~|\.{0,2})?[\\/]|^[A-Za-z]:\\/.test(m[0] || '')) return null;
    const c = m.map(cite).join(' '); return { n: nomCmd(c), c, env };
  }).filter(Boolean).slice(0, 30);
}
/** Des serveurs connus, à relier d'un clic : [nom, à quoi il sert, adresse ou commande]. Leurs noms sont ceux de leurs éditeurs. */
export const CONNUS = [
  ['Sentry', 'https://mcp.sentry.dev/mcp'], ['Stripe', 'https://mcp.stripe.com/'], ['Supabase', 'https://mcp.supabase.com/mcp'], ['Atlassian', 'https://mcp.atlassian.com/v1/mcp'], ['Context7', 'https://mcp.context7.com/mcp'],
  ['Playwright', 'npx -y @playwright/mcp@latest'], ['Memory', 'npx -y @modelcontextprotocol/server-memory'],
];
