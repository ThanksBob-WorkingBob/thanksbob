// Ce que la page peut demander au coffre (F d'atelier.js) : donner une clé, la ranger, l'oublier, voir la liste. Jamais la relire.
// S'y ajoutent les connexions des applications reliées (les jetons ne passent plus par la page), les clés d'un dépôt, celles trouvées dans un fichier .env, et les outils donnés aux IA.
import { basename, dirname, join } from 'node:path';
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { empreinteDe, estRef, origine } from './coffre.js';
import { NOM, OUTILS, REGLE, RESERVE, outilsCles } from './cles-outils.js';
import { clesDe, effacerDe, fichiersEnv, lireEnv } from './env.js';
import { parNom } from './cles-connues.js';

const refus = (m, dit) => { throw Object.assign(new Error(m), dit ? { dit } : {}); };
const MAXR = 3e7;

/** Une demande faite par l'ordinateur, avec le réseau d'Electron (le même que celui des pages : certificats, serveur mandataire). Une redirection n'est suivie que sur le même serveur. */
export const appelNet = ({ net, session }) => (u, { method = 'GET', headers = {}, body, signal, delai = 120000 } = {}) => new Promise((ok, non) => {
  const s = session.fromPartition('coffre'), q = net.request({ url: u, method, session: s, redirect: 'manual', useSessionCookies: false, credentials: 'omit' }), o = new URL(u).origin; let fini = false, pas = 0;
  const fin = (f, x) => { if (fini) return; fini = true; clearTimeout(t); signal?.removeEventListener('abort', arret); f(x); }, rate = m => { fin(non, Object.assign(new Error(m || 'reseau'), {})); try { q.abort(); } catch {} };
  const t = setTimeout(() => rate('reseau'), delai), arret = () => { fin(non, signal.reason); try { q.abort(); } catch {} }; signal?.addEventListener('abort', arret); if (signal?.aborted) return arret();
  for (const [k, v] of Object.entries(headers)) q.setHeader(k, v);
  q.on('redirect', (c, m, l, h) => { let la = ''; try { la = new URL(l, u).origin; } catch {} if (la === o && pas++ < 5) return q.followRedirect(); fin(ok, { s: c, h: { location: l }, b: Buffer.alloc(0) }); try { q.abort(); } catch {} });
  q.on('response', r => { const l = []; let n = 0; r.on('data', d => { l.push(d); if ((n += d.length) > MAXR) rate('gros'); }); r.on('error', () => rate()); r.on('end', () => fin(ok, { s: r.statusCode, h: Object.fromEntries(Object.entries(r.headers).map(([k, v]) => [k.toLowerCase(), [v].flat().join(', ')])), b: Buffer.concat(l) })); });
  q.on('error', () => rate()); if (body !== undefined) q.write(body); q.end();
});

/** racine(id), souche(dossier), place(dossier, chemin), pointfini(id) : atelier.js ; appel : appelNet ; demanderIci : la carte d'accord ; site : l'adresse sous laquelle l'application se présente. */
export function coffrePont({ L, co, racine, souche, place, pointfini, appel, demanderIci, niveau, dire, site, vider = async () => {}, interdit = () => false }) {
  const cartes = new Map(), coupes = new Map(); let n = 0;
  /** Où sont les clés d'un travail : avec le dépôt (tous ses worktrees), sinon avec la discussion. `partout` : celles qui servent dans tous les dépôts. */
  const ouDe = async (ou = {}) => {
    if (ou?.id) { const s = await souche(await racine(ou.id)), dep = 'depot/' + empreinteDe(s); return { dep, debuts: ['partout', dep], nom: basename(s), s }; }
    if (ou?.d) { const d = String(ou.d).slice(0, 200), dep = 'depot/' + empreinteDe('github:' + d.toLowerCase()); return { dep, debuts: ['partout', dep], nom: d.split('/').at(-1), s: '' }; }
    if (!/^\w{1,40}$/.test(String(ou?.fil ?? ''))) refus('absent'); const dep = 'fil/' + ou.fil; return { dep, debuts: ['partout', dep], nom: '', s: '' };
  };
  const ranger = async (ou, p, b) => {
    if (!ou?.id) refus('No folder is open here: the response cannot be saved.'); if (interdit(p)) refus('This file cannot be written this way.');
    await pointfini(ou.id); const f = await place(await racine(ou.id), p); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f + '.bob-part', b); renameSync(f + '.bob-part', f); return p;
  };
  /** La carte « … demande une clé » (docs/js/cle-carte.js). La clé tapée revient ici sans passer par la discussion. */
  const carte = (x, signal) => new Promise(ok => {
    const k = ++n, fin = v => { clearTimeout(t); cartes.delete(k); signal?.removeEventListener('abort', arret); ok(v); }, arret = () => { dire({ cle: { fin: k } }); fin(null); };
    const t = setTimeout(() => { if (!cartes.get(k)?.vue) arret(); }, 10000); cartes.set(k, { fin, vue: false }); signal?.addEventListener('abort', arret); if (signal?.aborted) return arret(); dire({ cle: { n: k, sur: co.sur(), ...x } });
  });
  const ia = outilsCles({ L, co, ouDe, appel, demander: demanderIci, carte, ranger, niveau });
  const fiche = x => { const { place: p, n: nom, h, le, i, prog, court, d } = x, [g, a, b] = p.split('/'); return { place: p, n: nom, v: p.split('/').at(-1), h: (h || []).map(y => new URL(y).host), le, i: i || '', prog: !!prog || !(h || []).length, court: !!court, g, a, b, d: d || '' }; };
  const bonNom = v => { v = String(v || '').trim(); if (!NOM.test(v) || RESERVE.test(v)) refus('clenom'); return v; };
  /** Ajoute ou remplace une clé. Sans adresse, elle est donnée au programme. */
  const ajouter = async (ou, { nom, v, adresse, service, i, partout }) => {
    const w = bonNom(nom), { dep, nom: d } = partout ? { dep: 'partout', nom: '' } : await ouDe(ou), a = String(adresse || '').trim(), h = a && origine(/^[\w.-]+(:\d+)?(\/|$)/.test(a) ? 'https://' + a : a); if (a && (!h || !h.startsWith('https:'))) refus('coffreadresse');
    return co.poser(String(v || '').trim(), dep + '/' + w, { h: h ? [h] : [], n: String(service || w).slice(0, 60), i: i || '', d, ...h ? {} : { prog: 1 } });
  };
  const trouvees = async id => {   // les clés en clair dans les fichiers .env de ce dossier, sans leur valeur
    const r = await racine(id), { dep } = await ouDe({ id }), l = new Map(); for (const f of fichiersEnv(r)) for (const [k, v] of clesDe(lireEnv(r, f))) { if (!NOM.test(k) || RESERVE.test(k)) continue; const x = l.get(k) || { v, f: [], autre: false }; if (x.v !== v) x.autre = true; x.f.push(f); l.set(k, x); }
    return { r, dep, l };
  };
  const suivis = (r, l) => new Promise(ok => execFile('git', ['-C', r, '-c', 'core.fsmonitor=false', 'ls-files', '-z', '--', ...l], { windowsHide: true, timeout: 10000 }, (e, t) => ok(e ? [] : String(t).split('\0').filter(Boolean))));
  const F = {
    async coffresur() { return co.sur(); },
    /** Ce que la page a écrit va sur le disque tout de suite (docs/js/coffre.js, `menage`). */
    async coffrevider() { await vider(); return true; },
    async coffreessai(v, o = {}) { return co.essayer(v, { h: o.h, n: o.n, http: !!o.http }); },
    /** `plus` : ce qui se montre (le logo). Une clé rangée remplace celle de la même place. */
    async coffreranger(r, p, plus = {}) { if (!/^(ia|acces|srv|mis)\//.test(String(p))) refus('coffreplace'); return co.ranger(r, p, { ...typeof plus.i === 'string' ? { i: plus.i.slice(0, 30) } : {} }); },
    async coffrejeter(r) { co.oublierNeuve(r); },
    /** Oublie les clés de ces numéros. */
    async coffrelacher(l) { for (const r of Array.isArray(l) ? l : []) { if (!estRef(r)) continue; co.oublierNeuve(r); const p = co.place(r); if (p) co.retirer(p); } },
    async coffreperdues(l) { l = Array.isArray(l) ? l : []; const p = new Set(co.perdues(l.map(x => x?.[0]))); return l.filter(([r]) => p.has(r)).map(([r, place]) => [r, co.numero(String(place))]); },
    /** Un jeton demandé ou renouvelé (OAuth) : l'ordinateur fait la demande, met les jetons au coffre et n'en rend que les numéros. `o.h` : où le jeton d'accès sert. */
    async coffrejeton(url, params, o = {}) {
      const u = origine(url); if (!u || !params || typeof params !== 'object') refus('coffreadresse'); const q = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, co.remplacer(String(v), url)]));
      const r = await appel(url, { method: 'POST', headers: { 'Content-Type': o.json ? 'application/json' : 'application/x-www-form-urlencoded', Accept: 'application/json', Origin: site }, body: o.json ? JSON.stringify(q) : new URLSearchParams(q).toString(), delai: 20000 }); let t; try { t = JSON.parse(r.b.toString('utf8')); } catch { t = null; }
      if (r.s < 200 || r.s > 299 || !(t?.access_token || t?.key)) refus('coffrejeton'); const n = String(o.n || ''), { access_token, key, refresh_token: s, id_token, ...reste } = t, a = access_token || key;   // OpenRouter dit « key »
      return { ...JSON.parse(co.cacher(JSON.stringify(reste))), access_token: co.essayer(a, { h: o.h, n, http: true }), ...s ? { refresh_token: co.essayer(s, { h: [u], n }) } : {} };
    },
    /** Cache toute clé du coffre dans un texte qui va être donné à une IA. */
    async coffrecacher(t) { return co.cacher(t); },

    // ---------- La page « Clés » et la feuille « Environnement » ----------
    async clestout() { return { sur: co.sur(), l: co.liste().map(fiche) }; },
    async clesdepot(ou) { const { dep, debuts, nom } = await ouDe(ou); return { sur: co.sur(), nom, ici: co.machine(dep, 'ici') !== false, l: debuts.flatMap(d => co.liste(d + '/')).map(fiche), machines: co.machine(dep) }; },
    async clesajoute(ou, o = {}) { const r = await ajouter(ou, o); return { court: r.court }; },
    /** Remplace une clé d'un dépôt : son nom et son adresse restent. */
    async clesremplace(p, v) { const x = co.liste(String(p)).find(y => y.place === p); if (!x || !/^(partout|depot|fil)\//.test(p)) refus('absent'); const { place: q, h, n, le, court, ...plus } = x; return { court: co.poser(String(v || '').trim(), q, { h, n, ...plus }).court }; },
    async clesretire(p) { return co.retirer(String(p).replace(/\/+$/, '')) > 0; },
    async clesfil(fil) { if (/^\w{1,40}$/.test(String(fil))) co.retirer('fil/' + fil + '/'); },
    async clesmachine(ou, m, on) { const { dep } = await ouDe(ou); if (typeof m !== 'string' || !/^[\w.@:[\]-]{1,260}$/.test(m)) refus('adresse'); return co.machine(dep, m, !!on); },

    // ---------- Les clés d'un fichier .env ----------
    /** Les noms seulement. Rien quand il n'y a pas de coffre sûr, quand la personne a dit « Laisser comme ça », ou quand tout est déjà rangé. */
    async clestrouvees(id) { if (!co.sur()) return []; const { dep, l } = await trouvees(id), non = new Set(co.laissees(dep)); return [...l].filter(([k]) => !non.has(k) && !co.a(dep + '/' + k)).map(([k, x]) => ({ v: k, n: parNom(k)?.n || '', f: x.f })); },
    async cleslaisse(id) { const { dep, l } = await trouvees(id); co.laisser(dep, [...l.keys()]); },
    /** Met ces clés au coffre. Le fichier ne change pas ici. Rend ce qui est rangé et les fichiers où elles sont encore. */
    async clesrange(id, noms) {
      const { r, dep, l } = await trouvees(id), faits = [], f = new Set(); for (const k of Array.isArray(noms) ? noms : []) { const x = l.get(k); if (!x) continue; const s = parNom(k), ok = s?.h && !/^[a-z][\w+.-]*:\/\//i.test(x.v); co.poser(x.v, dep + '/' + k, { h: ok ? [s.h] : [], n: s?.n || k, i: s?.i || '', d: basename(r), ...ok ? {} : { prog: 1 } }); faits.push(k); for (const y of x.f) f.add(y); }
      return { faits, f: [...f], suivis: f.size ? await suivis(r, [...f]) : [], autres: faits.filter(k => l.get(k).autre) };
    },
    /** Efface du fichier les clés qui sont bien au coffre, avec la même valeur. */
    async cleseffacenv(id, noms) { const { r, dep, l } = await trouvees(id); let n = 0; for (const f of new Set([...l.values()].flatMap(x => x.f))) { const la = clesDe(lireEnv(r, f)).filter(([k, v]) => noms.includes(k) && co.valeur(dep + '/' + k) === v).map(([k]) => k); if (la.length) n += effacerDe(r, f, la); } return n; },

    // ---------- Les outils des IA ----------
    async cleoutils() { return { outils: OUTILS, regle: REGLE }; },
    /** `k` : un numéro choisi par la page pour pouvoir arrêter (clearret). */
    async cleoutil(nom, a, { ou, acces, muet, k } = {}) { const c = new AbortController(); coupes.set(k, c); try { return { t: await ia.executer(nom, a, { ou, acces, muet, signal: c.signal }) }; } catch (e) { return { e: e.name === 'AbortError' ? 'arret' : co.cacher(e.message === 'reseau' ? 'The service did not answer.' : e.message === 'gros' ? 'The response is too large.' : e.message) }; } finally { coupes.delete(k); } },
    async clearret(k) { coupes.get(k)?.abort(); },
    async clevu(k) { const x = cartes.get(k); if (x) x.vue = true; return !!x; },
    async clerep(k, v) { cartes.get(k)?.fin(typeof v === 'string' && v.trim() ? v.trim() : null); },
  };
  return { F, ia, ouDe,
    /** Les clés données à une commande que la personne a acceptée : { NOM : valeur }. */
    async pourProgramme(ou, noms) { const { dep, debuts } = await ouDe(ou); if (co.machine(dep, 'ici') === false) refus('cleeteinte'); const e = {}; for (const k of noms) { const p = [...debuts].reverse().map(d => d + '/' + k).find(x => co.a(x)), v = p && !RESERVE.test(k) && co.valeur(p), x = p && co.liste(p)[0]; if (!v || !(x.prog || !x.h.length)) refus('cleabsente', k); e[k] = v; } return e; },
    /** Pour un serveur que la personne a allumé pour ce dépôt : les clés données à un programme, et elles seules. Une clé qui n'a qu'une adresse reste ici. */
    async pourServeur(ou, h) { const { dep } = await ouDe(ou); if (co.machine(dep, h) !== true) return {}; return Object.fromEntries(co.liste(dep + '/').filter(x => x.prog || !x.h.length).map(x => [x.place.split('/').at(-1), co.valeur(x.place)]).filter(([k, v]) => v && !RESERVE.test(k))); },
    /** Les clés d'un dépôt déjà au coffre : elles ne se recopient pas en clair dans un worktree. */
    async nomsDe(dossier) { const s = await souche(dossier), dep = 'depot/' + empreinteDe(s); return co.liste(dep + '/').map(x => x.place.split('/').at(-1)); },
    toutArreter() { for (const x of [...cartes.values()]) x.fin(null); for (const c of coupes.values()) c.abort(); } };
}
