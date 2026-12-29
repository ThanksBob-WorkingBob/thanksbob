// Portail de partage : une discussion suivie en direct par un invité, une adresse MCP pour une autre application, des webhooks.
// Il n'écoute que cet ordinateur, sauf si la personne ouvre le réseau. Chaque lien porte un jeton de 192 bits ; retirer le lien le ferme aussitôt.
// Le portail ne sait rien des discussions : il demande à la page, qui répond avec ce que ce lien a le droit de voir.
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { execFile } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { join } from 'node:path';

const refus = (m, dit) => { throw Object.assign(new Error(m), dit ? { dit } : {}); };
const pareil = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
const esc = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const GENRES = { invite: 'i', mcp: 'mcp', web: 'w' }, MAXI = 100000;
/** Ce qu'une application reliée par MCP peut faire. */
export const OUTILS_MCP = [
  { name: 'list_conversations', description: 'List the coding conversations open in Working Bob: id, title, project, whether the AI is working.', inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true } },
  { name: 'read_conversation', description: 'Read the latest messages of a conversation.', inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] }, annotations: { readOnlyHint: true } },
  { name: 'send_message', description: 'Propose a message for a conversation. The owner of the computer approves it before the AI receives it.', inputSchema: { type: 'object', properties: { id: { type: 'string' }, text: { type: 'string' } }, required: ['id', 'text'] } },
];
const PAGE = `*{box-sizing:border-box}body{margin:0;font:16px/1.55 system-ui,sans-serif;background:#212121;color:#fff}header{position:sticky;top:0;background:#171717;padding:14px 20px;font-weight:600}header small{display:block;font-weight:400;color:#d0d0d0}main{max-width:760px;margin:auto;padding:20px 20px 150px}article{margin:0 0 18px;white-space:pre-wrap;overflow-wrap:anywhere}article.user{background:#303030;border-radius:14px;padding:12px 16px;margin-left:15%}form{position:fixed;bottom:0;left:0;right:0;background:#171717;padding:14px;display:flex;gap:10px;justify-content:center}textarea{flex:1;max-width:640px;height:54px;resize:none;border:0;border-radius:12px;background:#303030;color:#fff;font:inherit;padding:12px}button{border:0;border-radius:12px;background:#fff;color:#111;font:inherit;font-weight:600;padding:0 20px}@media(prefers-color-scheme:light){body{background:#fff;color:#111}header,form{background:#f2f2f2}header small{color:#444}article.user,textarea{background:#e6e6e6;color:#111}button{background:#111;color:#fff}}`;
// La page de l'invité : tout est écrit comme du texte, jamais comme du HTML.
const SCRIPT = `const m=document.querySelector('main'),s=document.querySelector('header small'),f=document.querySelector('form'),t=document.querySelector('textarea'),d=document.body.dataset;let vu='';
async function voir(){try{const r=await fetch(location.pathname+'/etat',{cache:'no-store'});if(r.status===404){s.textContent=d.fini;f.remove();return}if(r.ok){const x=await r.json();if(x.attente){s.textContent=d.attente}else{document.querySelector('header b').textContent=x.titre;document.title=x.titre;s.textContent=x.ecrit?d.ecrit:d.direct;f.hidden=!x.repondre;const k=JSON.stringify(x.l);if(k!==vu){vu=k;const bas=innerHeight+scrollY>document.body.scrollHeight-80;m.replaceChildren(...x.l.map(y=>{const a=document.createElement('article');a.className=y.r==='user'?'user':'';a.textContent=y.t;return a}));if(bas)scrollTo(0,document.body.scrollHeight)}}}else s.textContent=d.absent}catch{s.textContent=d.absent}setTimeout(voir,document.hidden?10000:2000)}
f.onsubmit=async e=>{e.preventDefault();const x=t.value.trim();if(!x)return;const r=await fetch(location.pathname+'/message',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({t:x})}).catch(()=>null);if(r&&r.ok){t.value='';t.placeholder=d.envoye}else t.placeholder=d.absent};voir();`;

export function portail({ L, ou, demander, dire, tunnel }) {
  const F_ = () => join(ou(), 'portail.json'); let o = null, s = null, port = 0, q = 0;
  const att = new Map(), debits = new Map();
  const lire = () => { if (!o) { try { o = JSON.parse(readFileSync(F_(), 'utf8')); } catch { o = {}; } o = { reseau: false, approuver: true, port: 0, liens: {}, clients: {}, ...o }; } return o; };
  const garder = () => writeFileSync(F_(), JSON.stringify(o), { mode: 0o600 });
  /** Demande à la page, et attend sa réponse. */
  const page = d => new Promise((ok, non) => { const k = ++q, t = setTimeout(() => { att.delete(k); non(new Error('page')); }, 10000); att.set(k, x => { clearTimeout(t); att.delete(k); ok(x); }); dire({ portail: { q: k, ...d } }); });
  const trop = (k, n) => { const t = Date.now(), l = (debits.get(k) || []).filter(x => t - x < 60000); l.push(t); debits.set(k, l); return l.length > n; };
  const corps = r => new Promise((ok, non) => { let n = 0; const l = []; r.on('data', d => { n += d.length; if (n > MAXI) { non(new Error('gros')); r.destroy(); } else l.push(d); }); r.on('end', () => ok(Buffer.concat(l).toString('utf8'))); r.on('error', non); });

  async function repondre(r, rep) {
    const dit = (c, t = '', type = 'text/plain; charset=utf-8', plus = {}) => { rep.writeHead(c, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'X-Robots-Tag': 'noindex', 'Content-Security-Policy': "default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'", ...plus }); rep.end(t); }, json = (x, c = 200) => dit(c, JSON.stringify(x), 'application/json');
    const u = new URL(r.url, 'http://x').pathname; if (r.method === 'GET' && u === '/bob.css') return dit(200, PAGE, 'text/css'); if (r.method === 'GET' && u === '/bob.js') return dit(200, SCRIPT, 'text/javascript');
    const [, g, jeton, suite = ''] = /^\/(i|mcp|w)\/([\w-]{32})(?:\/(etat|message))?$/.exec(u) || []; if (!g) return dit(404);
    if (trop('vide', 6000)) return dit(429);
    const [id, x] = Object.entries(lire().liens).find(([, x]) => GENRES[x.genre] === g && pareil(x.jeton, jeton)) || []; if (!x) return dit(404);
    if (g !== 'i') {
      if (r.method !== 'POST') return dit(405); if (trop(id, 60)) return dit(429); const t = await corps(r); x.vu = Date.now();
      if (g === 'w') { dire({ portail: { genre: 'web', id, c: x.c, corps: t } }); return dit(202, 'ok'); }
      let d; try { d = JSON.parse(t); } catch { return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400); }
      if (d?.id === undefined) return dit(202); const rend = y => json({ jsonrpc: '2.0', id: d.id, ...y });
      if (d.method === 'initialize') return rend({ result: { protocolVersion: typeof d.params?.protocolVersion === 'string' ? d.params.protocolVersion : '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'Working Bob', version: '1.0' } } });
      if (d.method === 'ping') return rend({ result: {} });
      if (d.method === 'tools/list') return rend({ result: { tools: OUTILS_MCP } });
      if (d.method !== 'tools/call' || !OUTILS_MCP.some(y => y.name === d.params?.name)) return rend({ error: { code: -32601, message: 'Unknown method' } });
      const y = await page({ genre: 'mcp', id, outil: d.params.name, a: d.params.arguments || {} }); return rend({ result: { content: [{ type: 'text', text: String(y?.t ?? '') }], ...y?.e ? { isError: true } : {} } });
    }
    // Un invité : son navigateur reçoit un numéro, gardé avec le lien, pour l'accepter et le reconnaître.
    let c = /(?:^|;\s*)bob=([\w-]{24})/.exec(r.headers.cookie || '')?.[1], neuf = false; if (!c || !o.clients[c] || o.clients[c].l !== id) { c = randomBytes(18).toString('base64url'); neuf = true; }
    if (!suite) {
      if (r.method !== 'GET') return dit(405);
      if (neuf) { if (Object.keys(o.clients).length >= 200) return dit(429); o.clients[c] = { l: id, nom: /iPhone|iPad|Android|Windows|Macintosh|Linux/.exec(r.headers['user-agent'] || '')?.[0].replace('Macintosh', 'Mac') || '', ok: !o.approuver, vu: Date.now() }; garder(); dire({ portail: { genre: 'client', id, client: c, ok: !o.approuver } }); }
      const T = { fini: L`Ce lien n’est plus partagé.`, attente: L`La personne qui partage doit d’abord vous accepter.`, ecrit: L`L’IA écrit…`, direct: L`En direct`, absent: L`L’ordinateur ne répond pas. Nouvel essai…`, envoye: L`Envoyé. La personne qui partage doit l’accepter.` };
      return dit(200, `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><title>Working Bob</title><link rel=stylesheet href=/bob.css><body ${Object.entries(T).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}><header><b>Working Bob</b><small></small></header><main></main><form hidden><textarea maxlength=10000 aria-label="${esc(L`Votre message`)}" placeholder="${esc(L`Votre message`)}"></textarea><button>${esc(L`Envoyer`)}</button></form><script src=/bob.js defer></script>`, 'text/html; charset=utf-8', { 'Set-Cookie': `bob=${c}; Path=/i/${jeton}; HttpOnly; SameSite=Strict; Max-Age=2592000` });
    }
    if (neuf) return dit(403); const k = o.clients[c]; k.vu = Date.now();
    if (suite === 'etat' && r.method === 'GET') return k.ok ? json(await page({ genre: 'etat', id, c: x.c })) : json({ attente: 1 });
    if (suite !== 'message' || r.method !== 'POST' || !/^application\/json/.test(r.headers['content-type'] || '')) return dit(405);
    if (!k.ok || !x.repondre) return dit(403); if (trop(c, 10)) return dit(429);
    let d; try { d = JSON.parse(await corps(r)); } catch { return dit(400); } if (typeof d?.t !== 'string' || !d.t.trim()) return dit(400);
    dire({ portail: { genre: 'message', id, c: x.c, client: c, nom: k.nom, t: d.t.slice(0, 10000) } }); return dit(202, 'ok');
  }
  const fermer = () => { s?.closeAllConnections?.(); s?.close(); s = null; };
  async function ouvrir() {
    if (s) return; const x = createServer((r, rep) => repondre(r, rep).catch(e => { if (!['page', 'gros'].includes(e.message)) console.error(e); if (!rep.headersSent) rep.writeHead(e.message === 'gros' ? 413 : 503); rep.end(); })); x.headersTimeout = 10000; x.requestTimeout = 20000; x.maxConnections = 100;
    const hote = lire().reseau ? '0.0.0.0' : '127.0.0.1', tenter = p => new Promise((ok, non) => { x.once('error', non); x.listen(p, hote, () => { x.off('error', non); ok(); }); });
    await tenter(o.port).catch(() => tenter(0)); s = x; port = x.address().port; if (o.port !== port) { o.port = port; garder(); }
  }
  const ts = (...a) => new Promise((ok, non) => execFile(process.platform === 'darwin' ? '/Applications/Tailscale.app/Contents/MacOS/Tailscale' : 'tailscale', a, { timeout: 20000, windowsHide: true }, (e, out, err) => e ? non(Object.assign(new Error(e.code === 'ENOENT' ? 'absent' : 'machine'), { dit: String(err || '').trim().slice(0, 300) })) : ok(out)));
  const TS = 8443; let tail = '', tun = null;
  const etat = () => { lire(); return { ouvert: !!s, port, reseau: o.reseau, approuver: o.approuver, liens: Object.entries(o.liens).map(([id, x]) => ({ id, genre: x.genre, c: x.c, nom: x.nom, repondre: x.repondre, le: x.le, vu: x.vu || 0, p: `/${GENRES[x.genre]}/${x.jeton}` })), clients: Object.entries(o.clients).map(([id, x]) => ({ id, ...x })),
    adresses: s ? [`http://127.0.0.1:${port}`, ...o.reseau ? Object.values(networkInterfaces()).flat().filter(x => x.family === 'IPv4' && !x.internal).map(x => `http://${x.address}:${port}`) : [], ...tail ? [tail] : [], ...tun ? [tun.u] : []] : [], tail, tun: tun && { k: tun.k, u: tun.u } }; };
  return {
    F: {
      /** Où en est le partage. S'il reste des liens, le portail se rouvre. */
      async portail() { if (Object.keys(lire().liens).length) await ouvrir(); return etat(); },
      /** Un lien neuf : genre invite (c : la discussion), mcp ou web. L'accord vient d'une fenêtre de l'ordinateur. */
      async portaillien(genre, { c = '', nom = '', repondre = false } = {}) {
        if (!Object.hasOwn(GENRES, genre) || !/^[\w-]{0,60}$/.test(String(c)) || typeof nom !== 'string') refus('nom'); if (Object.keys(lire().liens).length >= 30) refus('trop');
        const quoi = { invite: [L`Partager cette discussion en direct ?`, L`Toute personne qui a le lien peut lire la discussion, y compris la suite. Ses messages attendent votre accord.`], mcp: [L`Laisser une autre application lire vos discussions ?`, L`L’application qui a cette adresse peut lire toutes vos discussions de Working Bob et vous proposer des messages. Donnez-la seulement à une application que vous connaissez.`], web: [L`Recevoir des webhooks ?`, L`Un service qui a cette adresse peut envoyer un texte à Working Bob. Ce texte est traité comme une information, jamais comme un ordre.`] }[genre];
        if (!await demander({ message: quoi[0], detail: (nom ? nom.slice(0, 100) + '\n\n' : '') + quoi[1], oui: L`Créer le lien` })) return null;
        const id = 'p' + randomBytes(6).toString('hex'); o.liens[id] = { genre, c: String(c), nom: nom.slice(0, 100), repondre: !!repondre, jeton: randomBytes(24).toString('base64url'), le: Date.now() }; garder(); await ouvrir(); return { id, ...etat() };
      },
      async portailretire(id) { lire(); if (id === '*') { o.liens = {}; o.clients = {}; } else { delete o.liens[id]; for (const [k, x] of Object.entries(o.clients)) if (x.l === id) delete o.clients[k]; } garder(); if (!Object.keys(o.liens).length) { fermer(); if (tail) await ts('serve', '--https=' + TS, 'off').catch(() => {}); tail = ''; } return etat(); },
      /** Accepte ou renvoie un appareil. '*' : tous. */
      async portailclient(id, ok) { lire(); if (id === '*') o.clients = {}; else if (Object.hasOwn(o.clients, id)) ok ? o.clients[id].ok = true : delete o.clients[id]; garder(); return etat(); },
      async portailregle(k, v) {
        lire(); if (k === 'approuver') o.approuver = !!v; else if (k === 'reseau') { if (v && !await demander({ message: L`Ouvrir le partage à votre réseau ?`, detail: L`Les appareils du même Wi-Fi pourront ouvrir vos liens. Le trajet n’est pas chiffré : à éviter sur un réseau public.`, oui: L`Ouvrir` })) return etat(); o.reseau = !!v; if (s) { fermer(); garder(); await ouvrir(); } } else refus('nom');
        garder(); return etat();
      },
      /** Tailscale : une adresse HTTPS pour les seuls appareils de la personne. */
      async portailtail(v) {
        if (!v) { if (tail) await ts('serve', '--https=' + TS, 'off'); tail = ''; return etat(); }
        let d; try { d = JSON.parse(await ts('status', '--json')); } catch (e) { if (e.message === 'absent') refus('machine', L`Tailscale n’est pas installé sur cet ordinateur.`); throw e; }
        const n = String(d.Self?.DNSName || '').replace(/\.$/, ''); if (!n) refus('machine', L`Tailscale n’est pas connecté sur cet ordinateur.`);
        const deja = await ts('serve', 'status', '--json').then(JSON.parse, () => ({})); if (deja.TCP?.[TS]) refus('machine', L`Tailscale sert déjà autre chose sur le port ${TS}.`);
        await ouvrir(); await ts('serve', '--bg', '--https=' + TS, 'http://127.0.0.1:' + port); tail = `https://${n}:${TS}`; return etat();
      },
      async portailtunnel() { await ouvrir(); if (!tun) { const x = await tunnel(port); if (x) tun = x; } return etat(); },
      async portailrepond(k, x) { att.get(k)?.(x); },
    },
    tunnelFini(k) { if (tun?.k === k) tun = null; },
    toutArreter() { fermer(); tun = null; if (tail) ts('serve', '--https=' + TS, 'off').catch(() => {}); tail = ''; for (const f of att.values()) f(null); att.clear(); },
  };
}
