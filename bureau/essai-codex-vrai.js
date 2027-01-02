// Le vrai Codex, branché dans la vraie application, avec une fausse IA derrière : ni compte, ni Internet. Il dit tout de suite si une nouvelle version de Codex change de façon de demander.
// `CODEX` : le programme à essayer (par exemple node_modules/.bin/codex après `npm install @openai/codex`). Sans lui, l'essai est passé, et le dit.
// À lancer : CODEX=/chemin/codex node essai-codex-vrai.js
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { attends, dossier, jusqua, note, ouvrir } from './banc.js';

const CODEX = process.env.CODEX; if (!CODEX) { console.log('essai passé : aucun vrai Codex donné (CODEX)'); process.exit(0); }
const D = dossier('essai', { 'salut.js': "const mot = 'bonjour';\nconsole.log(mot);\n", 'vieux.js': '1;\n', '.gitignore': '.env\n' }); writeFileSync(join(D, '.env'), 'MOT=factice123\n');
const lit = f => existsSync(join(D, f)) ? readFileSync(join(D, f), 'utf8') : null;
// La fausse IA : `R` dit ce qu'elle demande, dans l'ordre ; `recues` garde tout ce que Codex lui envoie.
const R = [], recues = []; let n = 0;
const srv = createServer((q, r) => { let b = ''; q.on('data', d => { b += d; }).on('end', () => {
  if (!/responses/.test(q.url)) { r.writeHead(200, { 'content-type': 'application/json' }); return r.end('{"data":[],"models":[]}'); }
  const j = JSON.parse(b), suite = /Here is the end of a discussion between a person/.test(b); if (!suite) recues.push(b); const c = suite ? { dit: 'Lance les essais' } : R.shift() || { dit: 'Fini.' }, k = ++n;
  const o = c.dit ? { type: 'message', id: 'm' + k, role: 'assistant', content: [{ type: 'output_text', text: c.dit }] } : c.cmd ? { type: 'function_call', id: 'f' + k, call_id: 'c' + k, name: 'exec_command', arguments: JSON.stringify({ cmd: c.cmd }) } : c.cherche ? { type: 'tool_search_call', id: 'f' + k, call_id: 'c' + k, status: 'completed', execution: 'client', arguments: { query: c.cherche, limit: 8 } } : c.patch ? { type: 'custom_tool_call', id: 'f' + k, call_id: 'c' + k, name: 'apply_patch', input: c.patch }
    : (() => { const t = [...j.tools, ...(j.input || []).filter(x => x.type === 'tool_search_output').flatMap(x => x.tools || [])].flatMap(t => t.type === 'namespace' ? t.tools.map(x => [x.name, t.name]) : [[t.name]]).find(x => x[0]?.endsWith(c.outil)) || [c.outil, 'mcp__bob']; return { type: 'function_call', id: 'f' + k, call_id: 'c' + k, name: t[0], ...t[1] ? { namespace: t[1] } : {}, arguments: JSON.stringify(c.e || {}) }; })();
  r.writeHead(200, { 'content-type': 'text/event-stream' }); const e = (t, d) => r.write(`event: ${t}\ndata: ${JSON.stringify({ type: t, ...d })}\n\n`);
  e('response.created', { response: { id: 'r' + k } }); if (c.dit) { e('response.output_item.added', { output_index: 0, item: { ...o, content: [] } }); e('response.output_text.delta', { item_id: o.id, output_index: 0, content_index: 0, delta: c.dit }); }
  e('response.output_item.done', { output_index: 0, item: o }); e('response.completed', { response: { id: 'r' + k, usage: { input_tokens: 100, input_tokens_details: { cached_tokens: 0 }, output_tokens: 5, output_tokens_details: { reasoning_tokens: 0 }, total_tokens: 105 } } }); r.end();
}); }); await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
const H = mkdtempSync(join(tmpdir(), 'codex-')); writeFileSync(join(H, 'auth.json'), '{"OPENAI_API_KEY":"essai"}');
writeFileSync(join(H, 'config.toml'), `model = "gpt-5.5"\nmodel_provider = "faux"\n[model_providers.faux]\nname = "faux"\nbase_url = "http://127.0.0.1:${srv.address().port}/v1"\nwire_api = "responses"\n`);

const { a, p, action, dire, photo, projet, fin } = await ouvrir(D), CT = process.platform === 'darwin' ? 'Meta' : 'Control';
const demandes = () => a.evaluate(() => globalThis.demandes), repond = x => a.evaluate((_, x) => { globalThis.reponse = x; }, x), fin0 = async () => (await p.innerText('#log')).slice(-600), acces = async k => { await action('rgacces:' + k); await attends(200); };
await projet(); await p.keyboard.press(CT + '+,'); await p.waitForSelector('.rwf'); await p.click('.rwn [data-a="rg:code"]'); await attends(300);
for (const [k, v] of [['clicmdcodex', `"${CODEX}"`], ['clidircodex', H]]) { await p.evaluate(k => { const d = document.querySelector(`[data-at="${k}"]`)?.closest('details'); if (d) d.open = true; }, k); await p.fill(`[data-at="${k}"]`, v); await p.press(`[data-at="${k}"]`, 'Tab'); await attends(200); }
await p.click('.rwf [data-a="cliactive:codex"]'); note('le vrai Codex est reconnu', await jusqua(async () => !!await p.$('.rwf [data-a="cliconnecte:codex"]'))); await p.keyboard.press('Escape'); await attends(400); if (await p.$('.rwf')) { await p.keyboard.press('Escape'); await attends(300); }

const patch = (...l) => ({ patch: ['*** Begin Patch', ...l, '*** End Patch', ''].join('\n') }), dernier = () => recues.at(-1) || '';
await acces('demande'); R.push({ dit: 'Bonjour, vraiment.' }); await dire('Bonjour'); note('il répond', /Bonjour, vraiment\./.test(await fin0()));
note('une réponse est proposée', await jusqua(async () => p.evaluate(() => /Lance les essais/.test(document.querySelector('#sug')?.innerText || '')), 40));
R.push({ cmd: 'cat salut.js' }); await dire('Lis'); note('une lecture du dépôt part sans demander', !(await demandes()).some(x => /cat salut/.test(x)) && /const mot/.test(dernier()));
R.push({ cmd: 'cat .env' }, { cmd: 'printenv' }); await dire('Le secret'); note('ni la clé ni les variables ne lui arrivent', !recues.some(x => x.includes('factice123')) && /\[Working Bob: /.test(dernier()));
{ const d0 = (await demandes()).length; R.push({ cmd: 'node -p 6*7' }); await dire('Calcule'); note('une commande se demande, puis part', (await demandes()).length === d0 + 1 && /Output[\s\S]*42/.test(dernier())); await repond(1); R.push({ cmd: 'rm vieux.js' }); await dire('Retire'); await repond(0); note('refusée, elle ne part pas', lit('vieux.js') !== null && (await demandes()).length === d0 + 2); }
R.push({ cmd: 'python3' }); await dire('Ouvre python'); note('un langage ouvert seul est refusé', /interactive shell is not available/.test(dernier()));
R.push(patch('*** Update File: salut.js', '@@', "-const mot = 'bonjour';", "+const mot = 'bonsoir';", ' console.log(mot);'), { dit: 'Proposé.' }); await dire('Change'); note('sa modification attend l’accord', /bonjour/.test(lit('salut.js')) && await p.isVisible('[data-a="atecrit"]')); await photo('codex-vrai-attend');
await p.click('[data-a="atecrit"]').catch(() => {}); note('acceptée, elle est écrite', await jusqua(() => lit('salut.js') === "const mot = 'bonsoir';\nconsole.log(mot);\n", 20)); await attends(400);
await acces('auto'); R.push(patch('*** Add File: neuf.js', '+export const neuf = 1;'), { dit: 'Écrit.' }); await dire('Crée'); note('Accès auto : il crée un fichier', lit('neuf.js') === 'export const neuf = 1;\n');
R.push(patch('*** Update File: .env', '@@', '-MOT=factice123', '+MOT=vole'), patch('*** Add File: ../dehors.txt', '+x'), { dit: 'Essayé.' }); await dire('Déborde'); note('Accès auto : ni fichier de clés, ni hors du dépôt', lit('.env') === 'MOT=factice123\n' && !existsSync(join(dirname(D), 'dehors.txt')));
R.push({ cherche: 'montrer' }, { outil: 'montrer', e: { chemin: 'salut.js' } }, { dit: 'Montré.' }); await dire('Montre'); note('il trouve les outils de Working Bob et s’en sert, sans accord en plus', /Shown/.test(dernier()));
if (process.env.VOIR) console.log(JSON.parse(dernier()).tools.map(t => t.type === 'namespace' ? t.name + '{' + t.tools.map(x => x.name) + '}' : t.name || t.type).join(' '), dernier().slice(-900)); srv.close(); await fin();
