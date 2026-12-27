// Une vraie IA du catalogue répond-elle ? node essais/ia.mjs <id>, ou <auteur/dépôt/fichier.gguf> avant de l'ajouter
// 1. dans le navigateur, avec le moteur de l'application ; 2. avec LLAMA=<dossier>, dans la version de llama.cpp de l'app Mac.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { extname, join } from 'node:path';
import { chromium } from 'playwright';
import { CATALOGUE } from '../docs/js/modeles.js';

const a = process.argv[2], m = a.includes('/') ? { id: 'essai', n: a.split('/').pop(), mo: 4000, url: `https://huggingface.co/${a.replace(/\/([^/]+)$/, '/resolve/main/$1')}` } : CATALOGUE.find(x => x.id === a), consigne = 'Vous êtes Thanks Bob, un assistant. Répondez en français simple, en phrases courtes.';
const Q = ['Pourquoi le ciel est bleu ? Répondez en une phrase.', 'Traduisez en anglais : « Le train part à 7 h 42 du quai numéro 3. »', 'Un pull coûte 40 €. Il est soldé à -25 %. Quel est son nouveau prix ?', 'Écrivez une fonction Python qui dit si un nombre est pair.', 'Corrigez cette phrase : « Les enfant mange des pomme dans la cours. »'];
const dire = (ou, q, r, t) => console.log(`::notice title=${m.n} ${ou}::${Math.round(t / 1000)} s | ${q} → ${r.replace(/\s+/g, ' ').slice(0, 420)}`);
let rate = 0;

const T = { '.js': 'text/javascript', '.html': 'text/html', '.wasm': 'application/wasm', '.css': 'text/css' };
const s = createServer(async (q, r) => {
  const f = join('docs', decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const h = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Content-Type': T[extname(f)] || 'application/octet-stream' };
  if (f.endsWith('vide.html')) return r.writeHead(200, h).end('<!doctype html><title>essai</title>');
  try { await stat(f); r.writeHead(200, h).end(await readFile(f)); } catch { r.writeHead(404).end(); }
}).listen(8124);
const c = await chromium.launchPersistentContext('/tmp/essai-ia', {}), p = await c.newPage();
p.setDefaultTimeout(0);
await p.goto('http://localhost:8124/vide.html');
try {
  const r = await Promise.race([new Promise((_, non) => setTimeout(() => non(new Error('pas de réponse en 8 minutes')), 480000).unref()), p.evaluate(async ({ m, Q, consigne }) => {
    const e = await import('/js/moteur.js');
    await e.telecharger(m.url, () => {}, new AbortController().signal);
    const l = [];
    for (const q of Q.slice(0, m.mo > 3000 ? 1 : 3)) {
      const d = Date.now(), t = await e.repondre({ modele: m, messages: [{ role: 'system', content: consigne }, { role: 'user', content: q }], max: 120, gpu: false, ctx: m.ctx || 4096, signal: new AbortController().signal, etat() {}, texte() {} });
      l.push([q, t, Date.now() - d]);
    }
    return l;
  }, { m, Q, consigne })]);
  for (const [q, t, d] of r) { dire('navigateur', q, t, d); if (!t.trim()) rate = 1; }
} catch (e) { rate = 1; console.log(`::error title=${m.n} navigateur::${String(e.message).slice(0, 300).replace(/\n/g, ' ')}`); }
await c.close(); s.close();

if (process.env.LLAMA) {
  const l = spawn(join(process.env.LLAMA, 'llama-server'), ['-m', process.env.GGUF, '-c', '4096', '--port', '8125', '--jinja'], { stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, LD_LIBRARY_PATH: process.env.LLAMA } });
  try {
    for (let i = 0; i < 120 && !await fetch('http://127.0.0.1:8125/health').then(r => r.ok, () => 0); i++) await new Promise(r => setTimeout(r, 1000));
    for (const q of Q) {
      const d = Date.now(), r = await (await fetch('http://127.0.0.1:8125/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'system', content: consigne }, { role: 'user', content: q }], max_tokens: 160, temperature: 0.6, top_p: 0.9, top_k: 40, repeat_penalty: 1.05, chat_template_kwargs: { enable_thinking: false } }) })).json();
      const t = r.choices?.[0]?.message?.content || ''; dire('ordinateur', q, t || JSON.stringify(r).slice(0, 200), Date.now() - d); if (!t.trim()) rate = 1;
    }
  } catch (e) { rate = 1; console.log(`::error title=${m.n} ordinateur::${e.message}`); }
  l.kill();
}
process.exit(rate);
