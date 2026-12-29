// La documentation choisie par la personne, lue pour Bob : une adresse et les pages rangées dessous. Sans connexion ni témoin de navigation, et jamais sur le réseau de la maison.
import { lookup } from 'node:dns/promises';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import { join } from 'node:path';

const refus = m => { throw new Error(m); }, PAGES = 25, LOURD = 3e6, FRAIS = 864e5 * 3;
export const prive = ip => /^(0|10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])|22[4-9]|2[3-5]\d)\./.test(ip.replace(/^::ffff:/i, '')) || /^(::1?$|f[cd]|fe[89ab])/i.test(ip);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç', copy: '©', rarr: '→', larr: '←' };
const entites = t => t.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w{2,8}));/gi, (m, d, h, n) => { if (n) return ENT[n] ?? m; const c = d ? +d : parseInt(h, 16); return c > 31 && c <= 0x10ffff ? String.fromCodePoint(c) : ' '; });
/** Le texte d'une page, titres et blocs de code compris, et les liens qu'elle contient. */
export function lirePage(h, u) {
  const titre = entites((/<title[^>]*>([\s\S]*?)<\/title>/i.exec(h)?.[1] || '').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim().slice(0, 160), liens = new Set();
  for (const m of h.matchAll(/<a\b[^>]*?\bhref\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s"'>]+))/gi)) try { const x = new URL(entites(m[1] || m[2] || m[3]), u); x.hash = ''; x.search = ''; liens.add(x.href); } catch {}
  let c = h.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|noscript|svg|template|iframe)\b[\s\S]*?<\/\1\s*>/gi, ''); const z = /<main\b[^>]*>([\s\S]*)<\/main>/i.exec(c) || /<article\b[^>]*>([\s\S]*)<\/article>/i.exec(c); c = (z ? z[1] : c.replace(/^[\s\S]*?<body\b[^>]*>/i, '')).replace(/<(nav|header|footer|aside)\b[\s\S]*?<\/\1\s*>/gi, '');
  const pres = []; c = c.replace(/<pre\b[^>]*>([\s\S]*?)<\/pre>/gi, (m, t) => { pres.push(entites(t.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')).trim()); return `\n\u0001${pres.length - 1}\u0001\n`; });
  c = c.replace(/<h([1-6])\b[^>]*>/gi, (m, n) => '\n\n' + '#'.repeat(n) + ' ').replace(/<li\b[^>]*>/gi, '\n- ').replace(/<\/(p|div|h[1-6]|ul|ol|table|tr|section|dd|dt|blockquote)>|<br\s*\/?>/gi, '\n').replace(/<\/t[dh]>/gi, ' | ').replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, '`$1`').replace(/<[^>]+>/g, '');
  return { t: titre, x: entites(c).replace(/[ \t\r]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/\u0001(\d+)\u0001/g, (m, n) => '```\n' + pres[n] + '\n```').trim(), liens: [...liens] };
}

/** aller(url) : une demande sans témoin (Response) ; ou() : les données de l'application. */
export const documentation = ({ aller, ou, adresses = async h => (await lookup(h, { all: true })).map(x => x.address) }) => {
  const permise = async t => { let u; try { u = new URL(t); } catch { refus('adresse'); } const h = u.hostname.replace(/^\[|\]$/g, ''); if (u.protocol !== 'https:' || u.username || u.port && u.port !== '443' || /^localhost$|\.(local|localhost|internal|lan|home)$/i.test(h)) refus('adresse'); const l = isIP(h) ? [h] : await adresses(h).catch(() => refus('reseau')); if (!l.length || l.some(prive)) refus('adresse'); return u; };
  const une = async t => {
    let u = await permise(t); const r = await aller(u.href); if (r.url && r.url !== u.href) u = await permise(r.url); if (!r.ok) refus('reseau');
    const k = r.headers.get('content-type') || ''; if (!/text\/|xhtml|markdown/i.test(k)) refus('reseau'); const b = await r.arrayBuffer(); if (b.byteLength > LOURD) refus('gros'); const h = new TextDecoder().decode(b);
    return { u: u.href, ...(/html/i.test(k) ? lirePage(h, u.href) : { t: u.pathname.split('/').at(-1), x: h, liens: [] }) };
  };
  return {
    /** Les pages d'une documentation : [{ u, t, x }]. Gardées trois jours ; `neuve` les relit. */
    async documentation(adresse, neuve) {
      if (typeof adresse !== 'string' || adresse.length > 500) refus('adresse'); const base = (await permise(adresse)).href, f = join(ou(), 'documentation', createHash('sha256').update(base).digest('hex').slice(0, 24) + '.json');
      let vieux = null; if (existsSync(f)) try { const x = JSON.parse(await readFile(f, 'utf8')); if (!neuve && Date.now() - x.le < FRAIS) return x.l; vieux = x.l; } catch (e) { console.error(e.message); }
      let premiere; try { premiere = await une(base); } catch (e) { if (vieux && !neuve && e.message === 'reseau') return vieux; throw e; }   // sans Internet : ce qui a déjà été lu sert encore
      // « /guide » avec des pages « /guide/… » : la documentation est là, pas dans tout le site.
      const b = new URL(premiere.u), sous = b.origin + b.pathname + '/', pre = b.pathname.endsWith('/') ? b.origin + b.pathname : premiere.liens.filter(x => x.startsWith(sous)).length > 2 ? sous : b.origin + b.pathname.replace(/[^/]*$/, ''), l = [premiere], vus = new Set([premiere.u, base]), file = premiere.liens.filter(x => x.startsWith(pre));
      while (file.length && l.length < PAGES) { const p = []; while (file.length && p.length < 5) { const x = file.shift(); if (!vus.has(x) && !/\.(png|jpe?g|gif|svg|zip|pdf|mp4|tgz|gz|xml|json)$/i.test(x)) { vus.add(x); p.push(x); } } for (const y of await Promise.all(p.map(x => une(x).catch(() => null)))) if (y && y.u.startsWith(pre) && l.length < PAGES && !l.some(z => z.u === y.u)) { l.push(y); file.push(...y.liens.filter(x => x.startsWith(pre) && !vus.has(x))); } }
      const r = l.map(({ u, t, x }) => ({ u, t, x: x.slice(0, 600000) })).filter(x => x.x.length > 20); if (!r.length) refus('reseau');
      await mkdir(join(ou(), 'documentation'), { recursive: true }); await writeFile(f, JSON.stringify({ le: Date.now(), l: r })); return r;
    },
  };
};
