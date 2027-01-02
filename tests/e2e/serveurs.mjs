// Pour les essais : sert le dossier docs/, l'écran de l'application, et joue un serveur d'IA compatible OpenAI
// qui répond toujours la même chose. Rien ne sort de la machine.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const DOCS = fileURLToPath(new URL('../../docs/', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8' };

export function site(port) {
  return new Promise(ok => {
    const s = http.createServer(async (q, r) => {
      let chemin = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname));
      if (chemin.endsWith('/')) chemin += 'index.html';
      try {
        const o = await readFile(join(DOCS, chemin));
        r.writeHead(200, { 'Content-Type': TYPES[extname(chemin)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); r.end(o);
      } catch { r.writeHead(404); r.end('Introuvable'); }
    });
    s.listen(port, '127.0.0.1', () => ok(s));
  });
}

export const PAGE = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><title>Essai</title><style>body{font-family:sans-serif}</style></head>
<body><h1 id="t">Avant</h1><button onclick="document.getElementById('t').textContent='Cliqué'">Changer</button>
<img id="i" src="http://127.0.0.1:PORT/pixel.png" alt="">
<script>document.getElementById('t').textContent = 'Le script a tourné'; fetch('http://127.0.0.1:PORT/espion').catch(() => {});</script>
</body></html>`;

/** La réponse proposée (docs/js/suite.js) est une demande à part, après chaque réponse : elle ne compte pas parmi celles de la discussion, et rien n'est proposé. */
export const estSuite = t => String(t || '').includes('Here is the end of a discussion between a person');
const flux = l => l.map(x => (x.type ? `event: ${x.type}\n` : '') + `data: ${JSON.stringify(x)}\n\n`).join('');
/** « NONE », dans la forme de chaque service. */
export const sansSuite = r => { const u = r.request().url(), t = 'NONE', m = { id: 'x', model: 'x' };
  return r.fulfill({ headers: { 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin', 'content-type': 'text/event-stream' }, body: /anthropic/.test(u) ? flux([{ type: 'message_start', message: { ...m, type: 'message', role: 'assistant', content: [], stop_reason: null, usage: { input_tokens: 0, output_tokens: 0 } } }, { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: t } }, { type: 'content_block_stop', index: 0 }, { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 0 } }, { type: 'message_stop' }])
    : /\/responses/.test(u) ? flux([{ type: 'response.created', response: {} }, { type: 'response.output_text.delta', delta: t }, { type: 'response.completed', response: { status: 'completed', model: 'x', output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: t }] }], usage: { input_tokens: 0, output_tokens: 0, total_tokens: 0 } } }])
    : flux([{ choices: [{ delta: { content: t } }] }, { choices: [{ delta: {}, finish_reason: 'stop' }] }]) + 'data: [DONE]\n\n' }); };

/** Serveur d'IA factice. `vus` compte les appels venus de l'aperçu (ils doivent rester à zéro). */
export function ia(port) {
  const vus = { espion: 0, pixel: 0, demandes: [] };
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Private-Network': 'true' };
  return new Promise(ok => {
    const s = http.createServer((q, r) => {
      const u = new URL(q.url, 'http://x').pathname;
      if (q.method === 'OPTIONS') { r.writeHead(204, cors); return r.end(); }
      if (u === '/espion') { vus.espion++; r.writeHead(200, cors); return r.end('vu'); }
      if (u === '/pixel.png') { vus.pixel++; r.writeHead(200, { ...cors, 'Content-Type': 'image/png' }); return r.end(); }
      if (u === '/v1/models') { r.writeHead(200, { ...cors, 'Content-Type': 'application/json' }); return r.end(JSON.stringify({ data: [{ id: 'bob-essai' }] })); }
      if (u !== '/v1/chat/completions') { r.writeHead(404, cors); return r.end(); }
      let corps = '';
      q.on('data', x => corps += x).on('end', () => {
        const d = JSON.parse(corps), dernier = d.messages.at(-1).content, question = typeof dernier === 'string' ? dernier : dernier.find(x => x.type === 'text').text;
        if (!estSuite(corps)) vus.demandes.push(d);
        const texte = estSuite(corps) ? 'NONE' : /FILE: chemin/.test(d.messages[0].content) && /titre/i.test(question.split('Demande :').at(-1)) ? 'Je change le titre.\n\nFILE: index.html\n```html\n<!DOCTYPE html>\n<h1>Boulangerie Martin</h1>\n<p>Ouvert</p>\n```\n\nLe titre est changé.'
          : /```html|Fichier coupé/.test(d.messages[0].content + question) && /coupé/i.test(question) ? '```html\n<!DOCTYPE html>\n<html><body><p>Début seulement'
          // Working Bob ne demande rien à l'IA : ici, elle écrit une page d'elle-même.
          : /page libre/i.test(question) ? 'Voici.\n```html\n' + PAGE.replaceAll('PORT', port) + '\n```\nFin.'
          : /lien/i.test(question) ? 'Voir [la notice](https://www.exemple.fr/notice?a=1&b=2) ou https://exemple.org/aide.\n\n```js\nconst a = 1 < 2;\n```\n\n<img src=x onerror="document.title=\'pirate\'">'
          : 'Réponse à : ' + question.slice(0, 80);
        r.writeHead(200, { ...cors, 'Content-Type': 'text/event-stream' });
        const l = texte.match(/[\s\S]{1,12}/g).map(m => 'data: ' + JSON.stringify({ choices: [{ delta: { content: m } }] }) + '\n\n'), fin = () => r.end('data: [DONE]\n\n');
        // Pannes jouées sur demande : « panne-silence » ne répond jamais, « panne-coupure » lâche en route, « panne-longue » écrit très lentement.
        const panne = /panne-(\w+)/.exec(question)?.[1];
        if (panne === 'silence') return r.write(': ping\n\n');
        if (panne === 'coupure') { r.write(l[0]); r.write(l[1]); return setTimeout(() => r.destroy(), 400); }
        if (panne === 'longue') { const t = setInterval(() => { if (r.destroyed) return clearInterval(t); if (l.length) r.write(l.shift()); else { clearInterval(t); fin(); } }, 350); return; }
        if (!/lentement/i.test(question)) { for (const m of l) r.write(m); return fin(); }
        const t = setInterval(() => { if (l.length) r.write(l.shift()); else { clearInterval(t); fin(); } }, 60);
      });
    });
    s.listen(port, '127.0.0.1', () => ok({ s, vus }));
  });
}
