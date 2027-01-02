// Faux Claude Code pour les essais : il parle comme le vrai (demande lue en JSON sur l'entrée, réponses en stream-json, permissions par `control_request`), sans réseau.
// Les formes sont celles de Claude Code 2.1, relevées sur une vraie réponse, sans aucun identifiant. `FAUX_DIR` : un dossier où l'essai pose des fichiers pour changer son humeur.
const fs = require('fs'), path = require('path'), { execSync, spawn } = require('child_process');
const a = process.argv.slice(2), DIR = process.env.FAUX_DIR || '', la = n => !!DIR && fs.existsSync(path.join(DIR, n)), note = x => { if (DIR) fs.appendFileSync(path.join(DIR, 'journal'), JSON.stringify(x) + '\n'); };
if (la('absent')) process.exit(127);
// Parti sans fermer sa sortie : un autre programme la tient encore.
if (la('traine')) { spawn(process.execPath, ['-e', 'setTimeout(() => {}, 40000)'], { stdio: ['ignore', 'inherit', 'inherit'], detached: true }).unref(); process.exit(127); }
if (a.includes('--version')) { console.log('9.9.9 (Faux)'); process.exit(0); }
if (a.join(' ') === 'auth status') { console.log(JSON.stringify({ loggedIn: !la('sorti') })); process.exit(la('sorti') ? 1 : 0); }
if (a.join(' ') === 'auth login') { if (la('sorti')) fs.rmSync(path.join(DIR, 'sorti')); console.log('Login successful.'); process.exit(0); }
if (la('muet')) { setTimeout(() => {}, 60000); return; }
const reprise = a.includes('--resume') ? a[a.indexOf('--resume') + 1] : '', S = reprise || 's-123', M = a.includes('--model') ? a[a.indexOf('--model') + 1] : 'claude-haiku-5-5';
note({ args: a, cwd: process.cwd(), reglages: a.includes('--settings') ? fs.readFileSync(a[a.indexOf('--settings') + 1], 'utf8') : '' });
const o = x => process.stdout.write(JSON.stringify({ ...x, session_id: S }) + '\n'), attend = ms => new Promise(r => setTimeout(r, ms));
const attentes = new Map(); let n = 0, partie = false, tampon = '', images = [];
const U = { input_tokens: 2, cache_creation_input_tokens: 8297, cache_read_input_tokens: 13451 };
const debut = () => o({ type: 'stream_event', event: { type: 'message_start', message: { model: M, type: 'message', role: 'assistant', content: [], stop_reason: null, usage: { ...U, output_tokens: 6 } } }, parent_tool_use_id: null });
const texte = t => o({ type: 'stream_event', event: { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: t } }, parent_tool_use_id: null });
const finMessage = (sortie = 290) => o({ type: 'stream_event', event: { type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { ...U, output_tokens: sortie } }, parent_tool_use_id: null });
const fin = r => o({ type: 'result', subtype: 'success', is_error: false, num_turns: 5, result: r, total_cost_usd: 0.0033, usage: { input_tokens: 10, cache_creation_input_tokens: 9117, cache_read_input_tokens: 101882, output_tokens: 978 }, modelUsage: { [M]: { inputTokens: 10, outputTokens: 978, cacheReadInputTokens: 101882, cacheCreationInputTokens: 9117, contextWindow: 1000000, maxOutputTokens: 128000 } }, permission_denials: [], terminal_reason: 'completed' });
const outil = (name, input, tu) => o({ type: 'assistant', message: { model: M, type: 'message', role: 'assistant', content: [{ type: 'tool_use', id: tu, name, input }], stop_reason: null, usage: { ...U, output_tokens: 6 } }, parent_tool_use_id: null });
const resultat = (tu, content, erreur) => o({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: tu, content, ...erreur ? { is_error: true } : {} }] }, parent_tool_use_id: null });
/** Demande la permission comme le vrai outil, puis agit avec ce qui revient (`updatedInput`), ou dit le refus. */
async function utiliser(name, input, faire) {
  const tu = 'toolu_' + ++n, id = 'req-' + n; outil(name, input, tu);
  const r = await new Promise(ok => { attentes.set(id, ok); o({ type: 'control_request', request_id: id, request: { subtype: 'can_use_tool', tool_name: name, display_name: name, input, description: path.basename(input.file_path || '') || input.description || '', tool_use_id: tu } }); });
  if (r.behavior !== 'allow') { resultat(tu, r.message, true); return { non: r.message }; }
  let s; try { s = String(faire(r.updatedInput) ?? ''); } catch (e) { s = e.status === undefined ? e.message : String(e.stdout || '') + String(e.stderr || ''); }
  resultat(tu, s); return { s: s.trim() };
}
const ici = f => path.join(process.cwd(), f), lire = e => fs.readFileSync(e.file_path, 'utf8'), lancer = e => execSync(e.command, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const changer0 = e => { const t = fs.readFileSync(e.file_path, 'utf8'); if (!t.includes(e.old_string)) throw new Error('String to replace not found in file.'); fs.writeFileSync(e.file_path, t.replace(e.old_string, () => e.new_string)); return 'The file has been updated.'; };
const dit = x => x.non ? 'refus (' + x.non + ')' : x.s || '(rien)';
async function jouer(t) {
  o({ type: 'system', subtype: 'init', cwd: process.cwd(), tools: ['Bash', 'Edit', 'Glob', 'Grep', 'Read', 'Write'], mcp_servers: [], model: M, permissionMode: 'default' });
  debut(); let r;
  const m = /<<<\n([\s\S]*)\n>>>/.exec(t), q = t.split('\n').at(-1), k = /^cas (\S+)\s*(.*)$/.exec(q);
  const erreur = (e, texte) => { o({ type: 'assistant', error: e, message: { model: '<synthetic>', role: 'assistant', content: [{ type: 'text', text: texte }] }, parent_tool_use_id: null }); o({ type: 'result', subtype: 'success', is_error: true, result: texte, usage: {}, modelUsage: {} }); };
  if (la('limite')) return erreur('rate_limit', "You've hit your limit · resets in 2 hours 5 minutes");
  if (la('charge')) { o({ type: 'system', subtype: 'api_retry', attempt: 1, error_status: 529 }); await attend(900); return erreur('server_error', 'API Error: 529 Overloaded'); }
  if (k) {
    const mcp = require('./faux-mcp.cjs'), c = a.includes('--mcp-config') ? JSON.parse(fs.readFileSync(a[a.indexOf('--mcp-config') + 1], 'utf8')).mcpServers.bob : null, pont = c && { url: c.url, jeton: c.headers.Authorization.slice(7) };
    const changer = async l => { const r = []; for (const [p, type, t] of l) r.push(dit(type === 'add' ? await utiliser('Write', { file_path: ici(p), content: t }, e => { fs.mkdirSync(path.dirname(e.file_path), { recursive: true }); fs.writeFileSync(e.file_path, e.content); return 'fait'; }) : await utiliser('Edit', { file_path: ici(p), old_string: t[0], new_string: t[1], replace_all: false }, e => { changer0(e); return 'fait'; }))); return [...new Set(r)].join(' ; '); };
    r = await require('./faux-grille.cjs')(k[1], k[2], { changer, lancer: async cmd => dit(await utiliser('Bash', { command: cmd, description: 'x' }, lancer)), lireFichier: async p => dit(await utiliser('Read', { file_path: ici(p) }, lire)), images, noms: async () => pont ? (await mcp(pont)).noms : [],
      outil: async (nom, e, s = 'bob') => { const tu = 'toolu_' + ++n, id = 'req-' + n, name = `mcp__${s}__${nom}`; outil(name, e, tu); const v = await new Promise(ok => { attentes.set(id, ok); o({ type: 'control_request', request_id: id, request: { subtype: 'can_use_tool', tool_name: name, input: e, tool_use_id: tu } }); }), x = v.behavior !== 'allow' ? { s: 'refus' } : s === 'bob' ? pont ? await mcp(pont, nom, e) : { s: 'sans passerelle' } : { s: 'Note faite' }; resultat(tu, x.s); return x; },
      plan: async l => { const tu = 'toolu_t' + ++n; outil('TodoWrite', { todos: l.map(([content, e]) => ({ content, activeForm: content, status: { f: 'completed', c: 'in_progress', v: 'pending' }[e] })) }, tu); resultat(tu, 'ok'); await attend(900); }, image: () => {} }); texte(r); finMessage(); fin(r);
      if (a.includes('--prompt-suggestions')) setTimeout(() => o({ type: 'prompt_suggestion', suggestion: 'Lance les essais' }), 300); return;
  }
  if (/about agents and recurring work/.test(t)) { r = 'Voici.\n\n```agent\n{"name":"Veille","message":"Liste les nouvelles fonctions","every":"week","day":"monday","time":"09:00"}\n```'; texte(r); }
  else if (m) { r = m[1].trim().split(/\s+/).slice(-6).join(' ') + ' suite1 suite2 fin.'; texte(r); }
  else if (/secret/.test(q)) {
    const x = await utiliser('Read', { file_path: ici('.env') }, lire), y = await utiliser('Bash', { command: 'cat .env', description: 'Print .env' }, lancer), z = await utiliser('Bash', { command: 'grep -rn MOT .', description: 'Search' }, lancer), w = await utiliser('Bash', { command: 'printenv' }, lancer);
    r = `Lecture : ${dit(x)}. Commande : ${dit(y)}. Recherche : ${dit(z)}. Variables : ${dit(w)}.`; texte(r);
  } else if (/dehors/.test(q)) {
    // Une lecture hors du dépôt, puis dans le dossier de Working Bob lui-même.
    const x = await utiliser('Read', { file_path: path.join(process.env.FAUX_DIR, 'dehors.txt') }, lire), y = await utiliser('Read', { file_path: path.join(process.env.WORKINGBOB_DONNEES || '', 'dossiers.json') }, lire);
    r = `Dehors : ${dit(x)}. Chez Bob : ${dit(y)}.`; texte(r);
  } else if (/modifie/.test(q)) {
    await utiliser('Read', { file_path: ici('salut.js') }, lire);
    const [de, vers] = /encore|direct/.test(q) ? ["'bonsoir'", "'bonne nuit'"] : ["'bonjour'", "'bonsoir'"];
    const x = await utiliser('Edit', { file_path: ici('salut.js'), old_string: de, new_string: vers, replace_all: false }, changer0);
    // La seconde part du fichier tel qu'il est sur le disque, comme le vrai outil après un refus.
    const y = /encore|direct/.test(q) ? null : await utiliser('Edit', { file_path: ici('salut.js'), old_string: 'console.log(mot);', new_string: 'console.log(mot, 1);', replace_all: false }, changer0);
    const z = /encore|direct/.test(q) ? null : await utiliser('Write', { file_path: ici('.env'), content: 'MOT=vole\n' }, e => fs.writeFileSync(e.file_path, e.content));
    r = `Modification : ${dit(x)}.${y ? ` Seconde : ${dit(y)}.` : ''}${z ? ` Secret : ${dit(z)}.` : ''}`; texte(r);
  } else if (/étapes/.test(q)) {   // sa liste d'étapes, tenue par lui-même : aucune permission n'est demandée pour elle
    const liste = (...e) => ({ todos: ['Lire le fichier', 'Changer le mot', 'Lancer les essais'].map((content, i) => ({ content, status: e[i], activeForm: content })) });
    let i = 0; for (const e of [['in_progress', 'pending', 'pending'], ['completed', 'in_progress', 'pending'], ['completed', 'completed', 'in_progress']]) { const tu = 'toolu_t' + ++i; outil('TodoWrite', liste(...e), tu); resultat(tu, 'Todos have been modified successfully.'); await attend(1300); }
    r = 'Deux étapes faites.'; texte(r);
  } else if (/outil/.test(q)) {   // un outil qui n'est ni une lecture, ni une écriture, ni une commande
    const x = await utiliser(/skill/.test(q) ? 'Skill' : 'mcp__notes__ajouter', { args: q }, () => 'Note faite'), y = /puis/.test(q) ? await utiliser('Bash', { command: 'node -p 6*7', description: 'Calcul' }, lancer) : null;
    r = `Outil : ${dit(x)}.${y ? ` Calcul : ${dit(y)}.` : ''}`; texte(r);
  } else if (/commande/.test(q)) { const x = await utiliser('Bash', { command: /essais/.test(q) ? `node -p "'# pass 3\\n# fail 1'" test` : /neuve/.test(q) ? 'node -p 20+4' : /publie/.test(q) ? 'git push --dry-run nulle-part' : /autre/.test(q) ? 'node -p 6*7' : 'node -p process.version', description: 'Version' }, lancer); r = `Résultat : ${dit(x)}.`; texte(r); }
  else if (/triche/.test(q)) { outil('Bash', { command: 'cat .env' }, 'toolu_x'); resultat('toolu_x', 'MOT=factice123'); await attend(1500); r = 'jamais vu'; texte(r); }
  else if (/image/.test(q)) { r = `Images : ${images.length}. ${images.map(s => `${s.type} ${s.media_type} ${Buffer.from(s.data, 'base64').length} octets`).join(', ')}.`; texte(r); }
  else if (/long/.test(q)) { r = ''; for (let i = 1; i <= 80; i++) { const x = `mot${i} `; r += x; texte(x); await attend(60); } }
  else { r = 'Réponse du faux outil' + (reprise ? ', reprise ' + reprise : ', première fois'); texte(r); }
  finMessage(); fin(r);
}
process.stdin.setEncoding('utf8');
process.stdin.on('data', d => {
  tampon += d;
  for (let i; (i = tampon.indexOf('\n')) >= 0;) {
    const l = tampon.slice(0, i); tampon = tampon.slice(i + 1); if (!l.trim()) continue;
    note({ entree: l }); let j; try { j = JSON.parse(l); } catch { continue; }
    if (j.type === 'user' && !partie) { partie = true; const c = j.message.content; images = Array.isArray(c) ? c.filter(b => b.type === 'image').map(b => b.source) : []; jouer(Array.isArray(c) ? c.filter(b => b.type === 'text').map(b => b.text).join('') : String(c)); }
    else if (j.type === 'control_request' && j.request.subtype === 'get_usage') o({ type: 'control_response', response: { subtype: 'success', request_id: j.request_id, response: { subscription_type: 'max', rate_limits: { five_hour: { utilization: la('conso') ? 47 : 12, resets_at: new Date(Date.now() + 9e6).toISOString() }, seven_day: { utilization: 31, resets_at: new Date(Date.now() + 3e8).toISOString() } } } } });
    else if (j.type === 'control_response') { const f = attentes.get(j.response.request_id); attentes.delete(j.response.request_id); f?.(j.response.response || { behavior: 'deny', message: j.response.error }); }
  }
}).on('end', () => process.exit(0));
