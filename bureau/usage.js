// L'utilisation totale des abonnements et des comptes, même en dehors de Working Bob (demande du propriétaire).
// Trois sources : ce que Claude Code et Codex disent des limites de l'abonnement (tous appareils confondus), les chiffres de leurs journaux sur cet ordinateur,
// et les comptes Anthropic et OpenAI avec une clé d'administration. Des journaux, seuls les nombres de tokens sont gardés : jamais un message.
import { createReadStream, readFileSync, writeFileSync } from 'node:fs';
import { open, readdir, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';

const JOURS = 92, refus = m => { throw new Error(m); }, N = x => Number.isFinite(+x) && +x > 0 ? +x : 0;
export const jourDe = t => new Date(t).toLocaleDateString('sv'), heureDe = t => jourDe(t) + ' ' + String(new Date(t).getHours()).padStart(2, '0');

// ---------- Limites de l'abonnement ----------
/** La réponse de Claude Code à « get_usage » → { plan, l : [{ k, n, pc, fin }] }. Rien si le compte n'a pas de limite d'abonnement. */
export function limitesClaude(r) {
  const x = r?.rate_limits; if (!x) return null;
  const un = (k, y, n = '') => y && Number.isFinite(y.utilization) ? [{ k, n, pc: Number.isFinite(y.utilization_precise) ? y.utilization_precise : y.utilization, fin: Date.parse(y.resets_at) || 0 }] : [];
  const l = [...un('5h', x.five_hour), ...un('7j', x.seven_day), ...Array.isArray(x.model_scoped) ? x.model_scoped.flatMap(m => un('7j', m, String(m.display_name || '').slice(0, 40))) : [...un('7j', x.seven_day_opus, 'Opus'), ...un('7j', x.seven_day_sonnet, 'Sonnet')]];
  return l.length ? { plan: String(r.subscription_type || '').slice(0, 30), l } : null;
}
/** Celle de Codex à « account/rateLimits/read ». La durée de chaque fenêtre dit laquelle c'est : son nom ne suffit pas. */
export function limitesCodex(r) {
  const tous = r?.rateLimitsByLimitId ? Object.values(r.rateLimitsByLimitId) : [r?.rateLimits], l = [];
  for (const x of tous) for (const w of [x?.primary, x?.secondary]) if (w && Number.isFinite(w.usedPercent)) {
    const m = N(w.windowDurationMins); l.push({ k: m && m % 1440 === 0 ? m / 1440 + 'j' : m ? Math.round(m / 60) + 'h' : '', n: x.limitId && x.limitId !== 'codex' ? String(x.limitName || x.limitId).slice(0, 40) : '', pc: w.usedPercent, fin: N(w.resetsAt) * 1000 });
  }
  return l.length ? { plan: String(r.rateLimits?.planType || tous[0]?.planType || '').slice(0, 30), l } : null;
}
/** Ce qu'on écrit à l'outil pour lui demander ses limites, et comment on lit sa réponse. Aucune demande ne part à une IA. */
export const QUESTION = {
  claude: { args: r => ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--no-session-persistence', '--strict-mcp-config', ...r ? ['--settings', r] : []],
    dit: [{ type: 'control_request', request_id: 'bob-1', request: { subtype: 'initialize' } }, { type: 'control_request', request_id: 'bob-2', request: { subtype: 'get_usage', skip_behaviors: true } }],
    lire: d => d.type === 'control_response' && d.response?.request_id === 'bob-2' ? { r: limitesClaude(d.response.response) } : null },
  codex: { args: () => ['app-server'],
    dit: [{ id: 1, method: 'initialize', params: { clientInfo: { name: 'working_bob', title: 'Working Bob', version: '1' } } }], puis: [{ method: 'initialized' }, { id: 2, method: 'account/rateLimits/read' }],
    lire: d => d.id === 1 ? { suite: !d.error, r: null } : d.id === 2 ? { r: limitesCodex(d.result) } : null },
};

/** La même question, posée à un Claude Code qui vient de répondre : aucun autre programme à ouvrir. */
export const OU_EN_EST = { type: 'control_request', request_id: 'bob-ou', request: { subtype: 'get_usage', skip_behaviors: true } };

// ---------- Journaux de cet ordinateur ----------
/** Une ligne du journal de Claude Code → [clé, date, IA, tokens]. Une même réponse s'y trouve sur plusieurs lignes : la clé les réunit. */
export function ligneClaude(l) {
  if (!l.includes('"usage"')) return null;
  let d; try { d = JSON.parse(l); } catch { return null; }
  const m = d.message, u = m?.usage, t = Date.parse(d.timestamp); if (d.type !== 'assistant' || !u || !t || !m.model || m.model === '<synthetic>') return null;
  return [`${m.id || d.uuid} ${d.requestId || ''}`, t, String(m.model).replace(/-20\d{6}$/, '').slice(0, 80), { i: N(u.input_tokens), c: N(u.cache_read_input_tokens), w: N(u.cache_creation_input_tokens), o: N(u.output_tokens) }];
}
/** Les lignes d'une discussion de Codex, dans l'ordre. L'IA est dite à part, et le même total peut être répété. */
export function lecteurCodex() {
  let ia = '', avant = -1;
  return l => {
    if (!l.includes('token_count') && !l.includes('turn_context')) return null;
    let d; try { d = JSON.parse(l); } catch { return null; }
    if (d.type === 'turn_context') { ia = String(d.payload?.model || ia).slice(0, 80); return null; }
    const f = d.payload?.type === 'token_count' && d.payload.info, t = Date.parse(d.timestamp); if (!f || !t) return null;
    const tot = N(f.total_token_usage?.total_tokens), u = f.last_token_usage || f.total_token_usage; if (!u || tot === avant) return null;
    avant = tot; const c = N(u.cached_input_tokens), w = N(u.cache_write_input_tokens);
    return [`${d.timestamp} ${tot}`, t, ia || 'gpt', { i: Math.max(0, N(u.input_tokens) - c - w), c, w, o: N(u.output_tokens) }];
  };
}
/** Des lignes → { j : { jour : { IA : [échanges, envoyés, relus, mis en cache, reçus] } }, h : les 24 dernières heures }. */
export function ranger(lignes, maintenant = Date.now()) {
  const m = new Map(); for (const x of lignes) { const y = m.get(x[0]); if (!y || x[3].o >= y[3].o) m.set(x[0], y ? [x[0], y[1], x[2], x[3]] : x); }
  const j = {}, h = {}, mettre = (o, k, ia, u) => { const l = (o[k] ||= {})[ia] ||= [0, 0, 0, 0, 0]; l[0]++; l[1] += u.i; l[2] += u.c; l[3] += u.w; l[4] += u.o; };
  for (const [, t, ia, u] of m.values()) { if (t < maintenant - JOURS * 864e5 || t > maintenant + 864e5) continue; mettre(j, jourDe(t), ia, u); if (t > maintenant - 24 * 36e5) mettre(h, heureDe(t), ia, u); }
  return { j, h };
}
const poids = j => Object.values(j || {}).reduce((s, l) => s + l[1] + l[2] + l[3] + l[4], 0);
/** Claude Code efface ses vieux journaux : un jour déjà compté ne diminue jamais. */
export function cumuler(avant, neuf, maintenant = Date.now()) {
  const r = {}, min = jourDe(maintenant - JOURS * 864e5);
  for (const k of new Set([...Object.keys(avant || {}), ...Object.keys(neuf)])) if (k >= min) r[k] = poids(neuf[k]) >= poids(avant?.[k]) ? neuf[k] : avant[k];
  return r;
}
async function fichiers(d, prof) { const l = []; for (const x of await readdir(d, { withFileTypes: true }).catch(() => [])) { const f = join(d, x.name); if (x.isDirectory() && prof) l.push(...await fichiers(f, prof - 1)); else if (x.isFile() && x.name.endsWith('.jsonl')) l.push(f); } return l; }
/** Où en est la mémoire de Codex dans une de ses discussions : { n : tokens de sa dernière étape, max }. La fin du journal suffit. */
export async function contexteCodex(dossier, session) {
  if (!/^[\w-]{8,80}$/.test(session || '')) return null;
  const f = (await fichiers(join(dossier, 'sessions'), 3)).filter(x => x.endsWith(session + '.jsonl')).pop(); if (!f) return null;
  const h = await open(f, 'r'); try {
    const { size } = await h.stat(), n = Math.min(size, 600000), b = Buffer.alloc(n); await h.read(b, 0, n, size - n);
    for (const l of b.toString('utf8').split('\n').reverse()) { if (!l.includes('token_count')) continue; let i; try { i = JSON.parse(l).payload?.info; } catch { continue; } const x = N(i?.last_token_usage?.input_tokens) + N(i?.last_token_usage?.output_tokens), max = N(i?.model_context_window); if (x && max) return { n: x, max }; }
  } finally { await h.close(); }
  return null;
}

// ---------- Comptes Anthropic et OpenAI, avec une clé d'administration ----------
const COMPTES = {
  anthropic: { base: 'https://api.anthropic.com', forme: /^sk-ant-admin[\w-]{20,}$/, tetes: k => ({ 'x-api-key': k, 'anthropic-version': '2023-06-01' }),
    usage: (de, pas) => `/v1/organizations/usage_report/messages?starting_at=${new Date(de).toISOString().slice(0, 19)}Z&bucket_width=${pas}&limit=${pas === '1h' ? 25 : 31}&group_by[]=model`, frais: de => `/v1/organizations/cost_report?starting_at=${new Date(de).toISOString().slice(0, 19)}Z&bucket_width=1d&limit=31`,
    quand: b => Date.parse(b.starting_at), ia: x => x.model, u: x => [0, N(x.uncached_input_tokens), N(x.cache_read_input_tokens), N(x.cache_creation?.ephemeral_1h_input_tokens) + N(x.cache_creation?.ephemeral_5m_input_tokens), N(x.output_tokens)], prix: x => N(x.amount) / 100 },
  openai: { base: 'https://api.openai.com', forme: /^sk-admin-[\w-]{20,}$/, tetes: k => ({ Authorization: 'Bearer ' + k }),
    usage: (de, pas) => `/v1/organization/usage/completions?start_time=${Math.floor(de / 1000)}&bucket_width=${pas}&limit=${pas === '1h' ? 25 : 31}&group_by=model`, frais: de => `/v1/organization/costs?start_time=${Math.floor(de / 1000)}&bucket_width=1d&limit=31`,
    quand: b => b.start_time * 1000, ia: x => x.model, u: x => { const c = N(x.input_cached_tokens), w = N(x.input_cache_write_tokens); return [N(x.num_model_requests), Math.max(0, N(x.input_tokens) - c - w), c, w, N(x.output_tokens)]; }, prix: x => N(x.amount?.value) },
};
/** Les pages d'un relevé, l'une après l'autre. */
async function releve(p, base, cle, chemin, aller) {
  const l = []; let page = '';
  for (let n = 0; n < 8; n++) {
    const r = await aller(base + chemin + (page ? '&page=' + encodeURIComponent(page) : ''), { headers: p.tetes(cle), redirect: 'error', signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? 'comptecle' : 'comptepanne');
    const d = await r.json(); l.push(...Array.isArray(d.data) ? d.data : []); page = d.has_more && d.next_page || ''; if (!page) break;
  }
  return l;
}
/** Le compte entier : { j, h, mois : dollars facturés ce mois-ci }. Les jours sont ceux du fournisseur, à l'heure de Londres. */
export async function compte(f, cle, { aller = fetch, base, maintenant = Date.now() } = {}) {
  const p = COMPTES[f], ou = base || p.base, utc = new Date(maintenant).setUTCHours(0, 0, 0, 0), mois = Date.UTC(new Date(maintenant).getUTCFullYear(), new Date(maintenant).getUTCMonth(), 1);
  const [jours, heures, frais] = await Promise.all([releve(p, ou, cle, p.usage(utc - 91 * 864e5, '1d'), aller), releve(p, ou, cle, p.usage(Math.floor(maintenant / 36e5) * 36e5 - 23 * 36e5, '1h'), aller), releve(p, ou, cle, p.frais(mois), aller)]);
  const range = (l, cleDe) => { const o = {}; for (const b of l) for (const x of b.results || []) { const u = p.u(x); if (!(u[1] + u[2] + u[3] + u[4])) continue; const y = (o[cleDe(p.quand(b))] ||= {})[String(p.ia(x) || f).replace(/-20\d\d-?\d\d-?\d\d$/, '').slice(0, 80)] ||= [0, 0, 0, 0, 0]; u.forEach((v, i) => { y[i] += v; }); } return o; };
  return { j: range(jours, t => new Date(t).toISOString().slice(0, 10)), h: range(heures, heureDe), mois: frais.flatMap(b => b.results || []).reduce((s, x) => s + p.prix(x), 0) };
}

/** `lancer(outil, cmd, dir, arguments)` et `stopper` : atelier.js. `accord()` : la personne accepte la lecture des journaux. `coffre` : le chiffrement de l'ordinateur. `essai` : l'adresse d'un faux fournisseur. */
export function usage({ ou, lancer, stopper, accord, permis, coffre, dossierDe, essai = '' }) {
  const F = n => join(ou(), n), lire = n => { try { return JSON.parse(readFileSync(F(n), 'utf8')) || {}; } catch { return {}; } }, vus = new Map(), memoire = {};
  const cles = () => lire('comptes.json'), secret = f => { if (memoire[f]) return memoire[f]; const c = cles()[f]; if (c && coffre.sur()) try { return coffre.lire(c); } catch {} return ''; };
  async function journal(o, dir) {
    const base = dossierDe(o, dir), l = [], min = Date.now() - JOURS * 864e5;
    for (const f of await fichiers(join(base, o === 'claude' ? 'projects' : 'sessions'), 4)) {
      const i = await stat(f).catch(() => null); if (!i?.size || i.mtimeMs < min) continue;
      let v = vus.get(f);
      if (!v || v.le !== i.mtimeMs || v.t !== i.size) {
        v = { le: i.mtimeMs, t: i.size, l: [] }; const lit = o === 'claude' ? ligneClaude : lecteurCodex(), r = createInterface({ input: createReadStream(f, 'utf8'), crlfDelay: Infinity });
        try { for await (const x of r) { const y = lit(x); if (y) v.l.push(y); } } catch { continue; } finally { r.close(); }
        vus.set(f, v);
      }
      for (const x of v.l) l.push(x);
    }
    const r = ranger(l), t = lire('utilisation.json'), k = o + '|' + base; r.j = cumuler(t[k], r.j); t[k] = r.j;
    try { writeFileSync(F('utilisation.json'), JSON.stringify(t)); } catch (e) { console.error(e.message); }
    return r;
  }
  return {
    contexte: (dir, session) => contexteCodex(dossierDe('codex', dir), session).catch(() => null),
    F: {
      /** Les limites de l'abonnement, dites par l'outil : null s'il ne les donne pas. */
      async usagelimites(o, cmd, dir) {
        const q = QUESTION[o]; if (!q) refus('commande');
        let reglages = ''; if (o === 'claude') { reglages = F('sans-crochets.json'); writeFileSync(reglages, '{"disableAllHooks":true}'); }
        const p = lancer(o, cmd, dir, q.args(reglages));
        return new Promise(ok => {
          let reste = '', clos = false; const fin = r => { if (clos) return; clos = true; clearTimeout(tt); ok(r); stopper(p); }, tt = setTimeout(() => fin(null), 30000), dire = l => l.forEach(x => p.stdin.write(JSON.stringify(x) + '\n'));
          p.stdin.on('error', () => {}); p.stderr.resume(); p.on('error', () => fin(null)); p.on('close', () => fin(null)); p.stdout.setEncoding('utf8');
          p.stdout.on('data', d => { const l = (reste + d).split('\n'); reste = l.pop(); for (const x of l) { let y; try { y = JSON.parse(x); } catch { continue; } const r = q.lire(y); if (r?.suite) dire(q.puis); else if (r) fin(r.r); } });
          dire(q.dit);
        });
      },
      /** Tout ce que Claude Code et Codex ont fait sur cet ordinateur. `demander` : la personne vient de le demander, sinon rien n'est lu sans son accord. */
      async usagejournaux(q = {}, demander = false) {
        if (!(demander ? await accord() : permis())) return null;
        const r = {}; for (const o of ['claude', 'codex']) if (o in q) r[o] = await journal(o, q[o]);
        return r;
      },
      async usagecomptes() { return Object.keys(COMPTES).filter(secret); },
      /** Une clé d'administration : essayée, puis chiffrée par l'ordinateur. La page ne peut pas la relire. */
      async usagecle(f, cle) {
        if (!COMPTES[f]) refus('commande'); const c = cles(); delete memoire[f]; delete c[f];
        if (cle) { if (typeof cle !== 'string' || !COMPTES[f].forme.test(cle)) refus('compteforme'); await compte(f, cle, essai ? { base: essai } : {}); if (coffre.sur()) c[f] = coffre.chiffrer(cle); else memoire[f] = cle; }
        writeFileSync(F('comptes.json'), JSON.stringify(c)); return true;
      },
      async usagecompte(f) { if (!COMPTES[f]) refus('commande'); const cle = secret(f); return cle ? compte(f, cle, essai ? { base: essai } : {}) : null; },
    },
  };
}
export const dossierOutil = (o, dir, v = {}) => typeof dir === 'string' && dir.trim() ? resolve(dir.trim().replace(/^~(?=$|[\\/])/, homedir())) : v[o === 'claude' ? 'CLAUDE_CONFIG_DIR' : 'CODEX_HOME'] || join(homedir(), o === 'claude' ? '.claude' : '.codex');
