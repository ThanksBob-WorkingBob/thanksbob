// Ce que Working Bob fait avec l'ordinateur en dehors du projet : serveurs MCP locaux, téléphones et simulateurs, tunnels.
// Rien ne démarre sans une fenêtre de l'ordinateur, que la page ne peut pas toucher : `demander` rend true si la personne accepte.
import { execFile, spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { mots } from './cli.js';
import { demenager, ecrireSur, estRef } from './coffre.js';

const WIN = process.platform === 'win32', MAC = process.platform === 'darwin';
const refus = (m, dit) => { throw Object.assign(new Error(m), dit ? { dit } : {}); };
/** Arrête un programme et ceux qu'il a lancés. Sous Windows, le numéro d'un programme déjà parti est vite redonné à un autre : celui-là ne se touche pas. */
export const tuer = (p, avec = WIN ? execFile : null) => {
  if (avec) { if (p.pid && p.exitCode === null && p.signalCode === null) avec('taskkill', ['/pid', String(p.pid), '/T', '/F'], { windowsHide: true }, () => {}); return; }
  try { process.kill(-p.pid, 'SIGKILL'); } catch {}
};
const propre = plus => { const e = { ...process.env, ...plus }; delete e.ELECTRON_RUN_AS_NODE; return e; };
/** Lance par le terminal de la personne : c'est là que se trouve son PATH. */
const lancer = (tout, plus = {}) => {
  if (WIN) return spawn(tout.map(x => /[\s&|<>^"]/.test(x) ? `"${x.replace(/"/g, '')}"` : x).join(' '), { cwd: homedir(), env: propre(plus), shell: true, windowsHide: true });
  const sh = process.env.SHELL && !/(fish|nu|pwsh|xonsh)$/.test(process.env.SHELL) ? process.env.SHELL : '/bin/sh';
  return spawn(sh, ['-lc', 'exec "$@"', 'bob', ...tout], { cwd: homedir(), env: propre(plus), detached: true });
};
const dire1 = (prog, args, o = {}) => new Promise((ok, non) => execFile(prog, args, { timeout: 15000, windowsHide: true, maxBuffer: 4e7, env: propre(), ...o }, (e, out, err) => e ? non(Object.assign(new Error('machine'), { dit: String(err || e.message).trim().slice(0, 300), absent: e.code === 'ENOENT' })) : ok(out)));

// ---------- Lecture, sans rien lancer : essayée seule (tests/machine.test.mjs) ----------
/** « adb devices -l » : les téléphones branchés et les simulateurs ouverts. */
export const lireAdb = t => t.split('\n').slice(1).map(l => /^(\S+)\s+(device|offline|unauthorized)\b(.*)$/.exec(l.trim())).filter(Boolean)
  .map(([, id, e, r]) => ({ id, e: e === 'device' ? 'pret' : e === 'offline' ? 'absent' : 'accord', n: (/model:(\S+)/.exec(r)?.[1] || id).replace(/_/g, ' '), sim: id.startsWith('emulator-') }));
/** « xcrun simctl list devices available --json ». */
export const lireSimctl = t => Object.entries(JSON.parse(t).devices || {}).flatMap(([os, l]) => l.filter(x => x.isAvailable !== false).map(x => ({ id: x.udid, n: x.name, os: os.split('.').at(-1).replace(/-/, ' ').replace(/-/g, '.'), e: x.state === 'Booted' ? 'pret' : 'arrete' })));
/** L'adresse publique qu'un tunnel annonce. */
/** « uiautomator dump » : une ligne par élément qui a un nom, avec le milieu de sa place. Les champs de mot de passe ne donnent pas leur texte. */
export const lireEcran = t => { const l = [], net = x => x.replace(/&(#\d+|amp|lt|gt|quot|apos);/g, (m, c) => c[0] === '#' ? String.fromCodePoint(+c.slice(1) || 32) : { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[c]).replace(/\s+/g, ' ').trim();
  for (const [, n] of String(t).matchAll(/<node\s([^>]*)>/g)) { const a = k => new RegExp(`(?:^|\\s)${k}="([^"]*)"`).exec(n)?.[1] || '', b = /^\[(\d+),(\d+)\]\[(\d+),(\d+)\]$/.exec(a('bounds')); if (!b) continue; const x = a('password') === 'true' ? '(password)' : net(a('text') || a('content-desc')); if (!x && a('clickable') !== 'true') continue; l.push(`${x || '(' + (a('resource-id').split('/').at(-1) || a('class').split('.').at(-1)) + ')'} [${(+b[1] + +b[3]) >> 1},${(+b[2] + +b[4]) >> 1}]${a('clickable') === 'true' ? ' clickable' : ''}`); if (l.length >= 200) break; } return l.join('\n'); };
export const lireTunnel = t => /https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:trycloudflare\.com|lhr\.life|localhost\.run)\b/.exec(t.replace(/https:\/\/(?:admin|api|www)\.[a-z.]+/g, ''))?.[0] || '';
/** Le programme de tunnel et ses arguments. */
export const commandeTunnel = (port, cf) => cf ? [cf, 'tunnel', '--no-autoupdate', '--url', 'http://localhost:' + port] : ['ssh', '-o', 'StrictHostKeyChecking=accept-new', '-o', 'ServerAliveInterval=30', '-o', 'BatchMode=yes', '-o', 'ExitOnForwardFailure=yes', '-R', '80:localhost:' + port, 'nokey@localhost.run'];

const SDK = () => [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT, WIN ? join(process.env.LOCALAPPDATA || homedir(), 'Android', 'Sdk') : MAC ? join(homedir(), 'Library/Android/sdk') : join(homedir(), 'Android/Sdk')].filter(Boolean);
const outil = (d, n) => { for (const s of SDK()) { const f = join(s, d, n + (WIN ? '.exe' : '')); if (existsSync(f)) return f; } return n; };
const IDA = /^[\w.:-]{1,80}$/, AVD = /^[\w.-]{1,80}$/, UDID = /^[0-9A-F-]{36}$/i;

/** L : textes ; ou() : dossier des données ; coffre : où vont les clés des serveurs MCP et des forges ; demander({ message, detail, oui }) ; dire : évènement pour la page. */
export function machine({ L, ou, coffre, demander, dire }) {
  // ---------- Serveurs MCP locaux ----------
  const vifs = new Map(), LIEU = () => join(ou(), 'mcp.json');
  let connus = null;
  const lire = () => { if (!connus) { try { demenager(coffre, LIEU(), o => Object.entries(o).map(([id, s]) => ['mcp/' + id, s?.env])); } catch (e) { console.error('mcp.json', e.message); } } if (!connus) try { connus = JSON.parse(readFileSync(LIEU(), 'utf8')); } catch { connus = {}; } return connus; };
  const garder = () => ecrireSur(LIEU(), JSON.stringify(connus));
  /** Les variables d'un serveur, les clés reprises du coffre au moment de le lancer. */
  const envDe = (id, env) => Object.fromEntries(Object.entries(env || {}).map(([k, v]) => [k, estRef(v) ? coffre.valeur(`mcp/${id}/${k}`) : v]).filter(([, v]) => v !== '' && v !== undefined));
  /** La clé d'une forge ou de Jira : la page n'en a que le numéro, et elle ne part que vers son adresse. */
  const vraie = (cle, u) => estRef(cle) ? coffre.ouvrir(cle, u) || refus('coffreadresse') : cle;
  // Ce qu'un serveur répond va à une IA : une clé qui s'y trouverait est cachée.
  const cacher = x => { const t = JSON.stringify(x), c = coffre.cacher(t); return c === t ? x : JSON.parse(c); };
  const fermer = id => { const v = vifs.get(id); if (!v) return; vifs.delete(id); tuer(v.p); for (const x of v.att.values()) x.non(new Error('mcp')); };
  function ouvrir(id) {
    if (vifs.has(id)) return vifs.get(id);
    const s = Object.hasOwn(lire(), id) && connus[id]; if (!s) refus('absent');
    const p = lancer(mots(s.cmd), { ...envDe(id, s.env), NO_COLOR: '1' }), v = { p, att: new Map(), n: 1, err: '' }; let r = '';
    vifs.set(id, v);
    p.stdout.setEncoding('utf8'); p.stdout.on('data', d => { const l = (r + d).split('\n'); r = l.pop().slice(-2e7); for (const x of l) { let m; try { m = JSON.parse(x); } catch { continue; } const a = v.att.get(m.id); if (a && ('result' in m || 'error' in m)) { v.att.delete(m.id); m.error ? a.non(Object.assign(new Error('mcp'), { dit: String(m.error.message || '').slice(0, 400) })) : a.ok(cacher(m.result)); } } });
    p.stderr.setEncoding('utf8'); p.stderr.on('data', d => { v.err = (v.err + d).slice(-1000); }); p.stdin.on('error', () => {});
    const fin = e => { if (vifs.get(id) === v) vifs.delete(id); for (const x of v.att.values()) x.non(Object.assign(new Error('mcp'), { dit: (e?.message || v.err).trim().split('\n').slice(-3).join('\n').slice(0, 400) })); v.att.clear(); };
    p.on('error', fin); p.on('close', () => fin());
    v.dit = (method, params, delai = 60000) => new Promise((ok, non) => {
      const k = v.n++, t = setTimeout(() => { v.att.delete(k); non(new Error('mcp')); }, delai);
      v.att.set(k, { ok: x => { clearTimeout(t); ok(x); }, non: x => { clearTimeout(t); non(x); } });
      p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: k, method, ...params ? { params } : {} }) + '\n');
    });
    // Le premier lancement télécharge parfois le serveur (npx, uvx) : on attend plus longtemps.
    v.pret = v.dit('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'Working Bob', version: '1.0' } }, 180000).then(() => { p.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n'); });
    v.pret.catch(() => fermer(id));
    return v;
  }

  // ---------- Tunnels ----------
  const tunnels = new Map(), pilotes = new Set(); let n = 0;
  /** L'accord de piloter un appareil, demandé une fois par ouverture. */
  const pilote = async id => { if (!pilotes.has(id)) { if (!await demander({ message: L`Laisser l’IA piloter cet appareil ?`, detail: id + '\n\n' + L`Elle pourra toucher l’écran, écrire et ouvrir des pages jusqu’à la fermeture de Working Bob. Préférez un simulateur ou un appareil de test.`, oui: L`Autoriser` })) return false; pilotes.add(id); } return true; };
  const cloudflared = async () => { for (const c of ['cloudflared', ...WIN ? [] : ['/opt/homebrew/bin/cloudflared', '/usr/local/bin/cloudflared']]) if (await dire1(c, ['--version']).then(() => 1, () => 0)) return c; return ''; };

  const adb = (...a) => dire1(outil('platform-tools', 'adb'), a), sim = (...a) => dire1('xcrun', ['simctl', ...a], { timeout: 60000 });
  return {
    F: {
      /** Ajoute un serveur MCP lancé par une commande. Rend son numéro, ou null sans accord. */
      async mcpajoute(cmd, env = {}) {
        if (typeof cmd !== 'string' || !cmd.trim() || cmd.length > 1000 || /[\0-\x1f\u202a-\u202e\u2066-\u2069]/.test(cmd) || !mots(cmd)[0]) refus('commande');
        if (!env || typeof env !== 'object' || Object.entries(env).some(([k, v]) => !/^[A-Za-z_]\w{0,80}$/.test(k) || /^(PATH|LD_|DYLD_|NODE_OPTIONS|ELECTRON|SHELL$|HOME$)/i.test(k) || typeof v !== 'string' || v.length > 4000)) refus('commande');
        if (!await demander({ message: L`Lancer ce serveur MCP sur votre ordinateur ?`, detail: cmd.trim() + '\n\n' + L`Ce programme aura les mêmes droits que vous. Acceptez seulement si vous connaissez son auteur. Il se relancera quand une IA en aura besoin.`, oui: L`Lancer` })) return null;
        const id = 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); lire()[id] = { cmd: cmd.trim(), env };
        try { await ouvrir(id).pret; } catch (e) { delete connus[id]; throw e; }
        // Les clés vont au coffre ; le fichier n'en garde que les numéros. Si elles n'y entrent pas, le serveur ne se garde pas avec ses clés en clair.
        try { connus[id].env = Object.fromEntries(Object.entries(env).map(([k, v]) => [k, v ? coffre.poser(v, `mcp/${id}/${k}`, { n: k }).r : ''])); garder(); } catch (e) { fermer(id); delete connus[id]; coffre.retirer(`mcp/${id}/`); throw e; }
        return id;
      },
      async mcpdit(id, method, params) { if (!['tools/list', 'tools/call'].includes(method)) refus('commande'); const v = ouvrir(id); await v.pret; return v.dit(method, params); },
      async mcpretire(id) { fermer(id); if (Object.hasOwn(lire(), id)) { delete connus[id]; coffre.retirer(`mcp/${id}/`); garder(); } },

      /** Téléphones branchés, simulateurs ouverts ou à ouvrir. `outils` : ce qui est installé ici. */
      async appareils() {
        const [a, v, i] = await Promise.all([adb('devices', '-l').then(lireAdb, () => null), dire1(outil('emulator', 'emulator'), ['-list-avds']).then(t => t.split('\n').map(x => x.trim()).filter(x => AVD.test(x)), () => null), MAC ? sim('list', 'devices', 'available', '--json').then(lireSimctl, () => null) : null]);
        return { android: a || [], avd: v || [], ios: i || [], outils: { adb: !!a, avd: !!v, ios: !!i, mac: MAC } };
      },
      async appareilouvre(k, id) {
        if (k === 'avd') { if (!AVD.test(id)) refus('nom'); const p = spawn(outil('emulator', 'emulator'), ['-avd', id], { detached: true, stdio: 'ignore', env: propre() }); await new Promise((ok, non) => { p.once('error', non); p.once('spawn', ok); }); p.unref(); return true; }
        if (k !== 'ios' || !MAC || !UDID.test(id)) refus('nom');
        await sim('boot', id).catch(e => { if (!/current state: Booted/.test(e.dit)) throw e; }); await dire1('open', ['-a', 'Simulator']); return true;
      },
      async appareilferme(k, id) { if (k === 'ios' && MAC && UDID.test(id)) await sim('shutdown', id); else if (k === 'android' && /^emulator-\d+$/.test(id)) await adb('-s', id, 'emu', 'kill'); else refus('nom'); return true; },
      /** L'écran de l'appareil, en image. */
      async appareilphoto(k, id) {
        let o; if (k === 'android' && IDA.test(id)) o = await dire1(outil('platform-tools', 'adb'), ['-s', id, 'exec-out', 'screencap', '-p'], { encoding: 'buffer' }); else if (k === 'ios' && MAC && UDID.test(id)) o = await dire1('xcrun', ['simctl', 'io', id, 'screenshot', '--type=png', '-'], { encoding: 'buffer' }); else refus('nom');
        if (o.subarray(1, 4).toString() !== 'PNG') refus('machine'); return 'data:image/png;base64,' + o.toString('base64');
      },
      /** Ouvre une adresse sur l'appareil : le site en cours d'essai, le plus souvent. */
      async appareilva(k, id, u) {
        let x; try { x = new URL(u); } catch { refus('chemin'); } if (!/^https?:$/.test(x.protocol) || /['"`$\\\s;&|<>()]/.test(x.href.replace(/&/g, ''))) refus('chemin');
        const port = x.port || (x.protocol === 'https:' ? '443' : '80');
        if (k === 'android' && IDA.test(id)) { if (/^(localhost|127\.0\.0\.1)$/.test(x.hostname)) await adb('-s', id, 'reverse', 'tcp:' + port, 'tcp:' + port); await adb('-s', id, 'shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', `'${x.href}'`); }
        else if (k === 'ios' && MAC && UDID.test(id)) await sim('openurl', id, x.href); else refus('nom'); return true;
      },

      /** Un geste sur un appareil Android : toucher, glisser, écrire, une touche. Demandé une fois par appareil. Les simulateurs d'iPhone n'ont pas de commande pour cela. */
      /** Ce qui est écrit sur l'écran d'un appareil Android, avec sa place : « texte [x,y] ». */
      async appareilecran(id) {
        if (!IDA.test(id)) refus('nom'); if (!await pilote(id)) return null;
        const t = await adb('-s', id, 'exec-out', 'uiautomator', 'dump', '/dev/tty'); return lireEcran(t);
      },
      async appareilgeste(id, g = {}) {
        if (!IDA.test(id)) refus('nom'); const e = v => Number.isInteger(v) && v >= 0 && v < 10000;
        const TOUCHES = { retour: 4, accueil: 3, recents: 187, entree: 66, effacer: 67 };
        const a = g.k === 'touche' && Object.hasOwn(TOUCHES, g.t) ? ['keyevent', String(TOUCHES[g.t])] : g.k === 'tape' && e(g.x) && e(g.y) ? ['tap', String(g.x), String(g.y)] : g.k === 'glisse' && [g.x, g.y, g.x2, g.y2].every(e) ? ['swipe', ...[g.x, g.y, g.x2, g.y2, 300].map(String)]
          // « input text » passe par le terminal du téléphone : seulement des signes sans effet, l'espace s'écrit %s.
          : g.k === 'ecrit' && typeof g.t === 'string' && /^[\w .,:@/+=-]{1,500}$/.test(g.t) ? ['text', g.t.replace(/ /g, '%s')] : refus('commande');
        if (!await pilote(id)) return null;
        await adb('-s', id, 'shell', 'input', ...a); return true;
      },
      /** Un appareil du réseau, par son adresse (débogage sans fil d'Android). */
      async appareilrelie(a, v = true) { if (!/^[\w.-]{1,80}:\d{2,5}$/.test(a)) refus('adresse'); const t = await adb(v ? 'connect' : 'disconnect', a); if (v && !/connected to/.test(t)) refus('machine', t.trim().slice(0, 300)); return true; },

      /** Rend un site de cet ordinateur visible sur Internet, le temps qu'on le laisse ouvert. */
      async tunnel(port) {
        port = +port; if (!Number.isInteger(port) || port < 1 || port > 65535) refus('nom'); if (tunnels.size >= 4) refus('trop');
        const cf = await cloudflared(), chez = cf ? 'Cloudflare' : 'localhost.run';
        if (!await demander({ message: L`Rendre localhost:${port} visible sur Internet ?`, detail: L`Toute personne qui a l’adresse verra ce qui tourne sur ce port, jusqu’à ce que vous arrêtiez le partage. Le trajet passe par ${chez}.`, oui: L`Partager` })) return null;
        const [prog, ...a] = commandeTunnel(port, cf), p = spawn(prog, a, { detached: !WIN, windowsHide: true, env: propre(), stdio: ['ignore', 'pipe', 'pipe'] }), k = ++n; let t = '';
        const x = { k, port, chez, u: '', p }; tunnels.set(k, x);
        return new Promise((ok, non) => {
          const garde = setTimeout(() => rate(), 40000), rate = () => { clearTimeout(garde); tunnels.delete(k); tuer(p); non(Object.assign(new Error('tunnel'), { dit: t.trim().split('\n').slice(-2).join('\n').slice(0, 300) })); };
          for (const s of [p.stdout, p.stderr]) { s.setEncoding('utf8'); s.on('data', d => { if (x.u) return; t = (t + d).slice(-20000); const u = lireTunnel(t); if (u) { x.u = u; clearTimeout(garde); ok({ k, port, chez, u }); } }); }
          p.on('error', rate); p.on('close', () => { if (!x.u) return rate(); if (tunnels.delete(k)) dire({ tunnel: k }); });
        });
      },
      async tunnels() { return [...tunnels.values()].filter(x => x.u).map(({ k, port, chez, u }) => ({ k, port, chez, u })); },
      async tunnelfin(k) { const x = tunnels.get(k); if (x) { tunnels.delete(k); tuer(x.p); } },

      /** Un serveur Forgejo, Gitea ou Bitbucket Data Center de la personne : le navigateur n'y a souvent pas accès. Chemins de leur API seulement ; écrire se limite à fusionner et à commenter. */
      async forge(base, cle, chemin, corps) {
        let u; try { u = new URL(base); } catch { refus('adresse'); } const ici = /^(localhost|127\.0\.0\.1)$/.test(u.hostname);
        if (u.protocol !== 'https:' && !(u.protocol === 'http:' && ici) || typeof cle !== 'string' || /[\r\n]/.test(cle) || typeof chemin !== 'string' || !/^\/(api\/v1|rest\/api\/1\.0|rest\/api\/latest)\/[\w./~?=&%:+-]*$/.test(chemin) || chemin.split('?')[0].includes('..')) refus('adresse');
        const tan = u.hostname === 'source.tanstack.com', gitea = !tan && chemin.startsWith('/api/v1'); if (corps !== undefined && !/\/(merge|comments)(\?[\w=&]*)?$/.test(chemin)) refus('commande'); cle = vraie(cle, u.origin);
        let r; try { r = await fetch(u.origin + u.pathname.replace(/\/$/, '') + chemin, { method: corps === undefined ? 'GET' : tan && /\/merge$/.test(chemin) ? 'PUT' : 'POST', headers: { Authorization: (gitea ? 'token ' : 'Bearer ') + cle, Accept: 'application/json', ...corps === undefined ? {} : { 'Content-Type': 'application/json', 'X-Atlassian-Token': 'no-check' } }, ...corps === undefined ? {} : { body: JSON.stringify(corps) }, redirect: 'error', signal: AbortSignal.timeout(20000) }); } catch { refus('reseau'); }
        const t = await r.text(); let d = null; try { d = JSON.parse(t); } catch { d = /\.diff(\?|$)/.test(chemin) ? t.slice(0, 2e6) : null; } return { s: r.status, d };
      },
      /** Cursor Origin, par son propre outil, avec le compte déjà connecté sur cet ordinateur. Trois demandes seulement : les espaces, une recherche, une fusion. */
      async origin(chemin, corps) {
        const lit = /^\/(namespaces\?pageSize=\d+|search\/pulls\?[\w=&%.~!'()*-]+)$/, fusion = /^\/repos\/[\w-][\w.-]*\/[\w-][\w.-]*\/pulls\/\d+\/merge$/;
        if (typeof chemin !== 'string' || !(corps === undefined ? lit : fusion).test(chemin)) refus('commande');
        const { mergeMethod: m, expectedHeadSha: h } = corps || {}; if (corps && (!['merge', 'squash'].includes(m) || h !== undefined && !/^[0-9a-f]{40,64}$/.test(h))) refus('commande');
        if (!pilotes.has('origin')) { if (!await demander({ message: L`Utiliser votre compte Cursor Origin ?`, detail: L`Working Bob lira vos pull requests avec l’outil « origin » de cet ordinateur, et fusionnera celles que vous choisissez, jusqu’à sa fermeture.`, oui: L`Utiliser` })) return null; pilotes.add('origin'); }
        const args = ['api', '-X', corps ? 'POST' : 'GET', chemin, ...corps ? ['-f', 'mergeMethod=' + m, ...h ? ['-f', 'expectedHeadSha=' + h] : []] : []];
        for (const p of [process.env.WORKINGBOB_ORIGIN, 'origin', join(homedir(), '.local', 'bin', WIN ? 'origin.exe' : 'origin')].filter(Boolean)) {
          try { return { s: 200, d: JSON.parse(await dire1(p, args, { timeout: 30000 }) || '{}') }; }
          catch (e) { if (e.absent) continue; if (!e.dit) return { s: 500, d: null }; return { s: /log ?in|sign ?in|unauthenticated|\b401\b/i.test(e.dit) ? 401 : +/\b([45]\d\d)\b/.exec(e.dit)?.[1] || 400, d: null }; }
        }
        refus('machine', L`L’outil « origin » n’est pas installé sur cet ordinateur.`);
      },
      /** Une lecture de Jira : le navigateur n'y a pas accès, l'application la fait pour lui. Seulement les sites d'Atlassian, seulement lire. */
      async jira(site, mail, cle, quoi, q = '') {
        if (!/^[a-z0-9][a-z0-9-]{0,62}\.atlassian\.net$/.test(site) || typeof mail !== 'string' || typeof cle !== 'string' || !['moi', 'tickets'].includes(quoi)) refus('commande');
        const u = `https://${site}/rest/api/3/` + (quoi === 'moi' ? 'myself' : 'search/jql?' + new URLSearchParams({ jql: q, maxResults: '100', fields: 'summary,creator,assignee,labels,created,updated,status,project,comment' }));
        let r; try { r = await fetch(u, { headers: { Authorization: 'Basic ' + Buffer.from(mail + ':' + vraie(cle, u)).toString('base64'), Accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(20000) }); } catch { refus('reseau'); }
        return { s: r.status, d: r.ok ? await r.json() : null };
      },
    },
    toutArreter() { for (const id of [...vifs.keys()]) fermer(id); for (const x of tunnels.values()) tuer(x.p); tunnels.clear(); },
  };
}
