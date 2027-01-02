// Ce qu'une IA peut faire d'une clé sans jamais la voir : savoir qu'elle existe, la faire demander à la personne, et faire partir une demande où l'ordinateur ajoute la clé.
// Les mêmes outils servent à toutes les IA : celles à clé passent par la page (docs/js/cles-ia.js), Claude Code et Codex peuvent y être reliés d'ici (`executer`).
// Rien d'Electron ici : essayé seul (tests/cles-outils.test.mjs).
import { PAIE, mots, parHote, parNom, parService } from './cles-connues.js';
import { origine } from './coffre.js';

const T = (description, plus) => ({ type: 'string', description, ...plus });
/** Un fait de sécurité, donné avec les outils : rien n'est imposé à l'IA sur sa façon de répondre. */
export const REGLE = 'Security fact: keys and passwords are kept encrypted by this computer. No AI reads, asks for or shows a key in this application: a key typed in the discussion is not expected, files of keys are refused, and a key that appears in an output is hidden. The tools whose name starts with "cle" are the way to use one.';
export const OUTILS = [
  { nom: 'cles_liste', dit: 'Names of the keys kept for this work, with the only address each one can go to. The values are never given.', schema: { type: 'object', properties: {}, required: [] } },
  { nom: 'cle_demander', dit: 'Shows the person a card where they can give a key. The key goes straight to the encrypted store of the computer, never in the discussion. Returns when the person has answered.',
    schema: { type: 'object', properties: { service: T('Name of the service, for example ElevenLabs'), nom: T('Name of the environment variable, for example ELEVENLABS_API_KEY'), adresse: T('The https address of the API of the service. Empty when a program needs the real value (a database password, for example): the key is then given to the commands the person accepts'), pourquoi: T('What the key is for, in a few words, in the language of the person') }, required: ['service', 'nom'] } },
  { nom: 'cle_appeler', dit: 'Sends one HTTPS request with a key added by the computer. Write {{NAME}} where the key goes: in a header such as Authorization, xi-api-key or X-Api-Key (for HTTP Basic, write "Basic user:{{NAME}}"), or as the whole value of an address parameter such as key. The request only leaves for the address tied to the key. The key is hidden in the response.',
    schema: { type: 'object', properties: { adresse: T('Full https address'), methode: T('GET, POST, PUT, PATCH or DELETE'), entetes: { type: 'object', description: 'Headers of the request', additionalProperties: { type: 'string' } }, corps: T('Body of the request, as text'), fichier: T('Path in the repository where the response is saved, for a sound, an image or a large file') }, required: ['adresse', 'entetes'] } },
];
const refus = t => { throw new Error(t); };
export const NOM = /^[A-Z_][A-Z0-9_]{1,80}$/i, RESERVE = /^(PATH|HOME|SHELL|USER|IFS|ENV|BASH_ENV|NODE_OPTIONS|PYTHON\w*|PERL\w*|RUBY\w*|LD_\w*|DYLD_\w*|ELECTRON\w*|GIT_\w+|COMSPEC|PATHEXT|SYSTEMROOT|TEMP|TMP)$/i;
const ENTETE = /^(?:proxy-)?authorization$|(?:^|-)(?:api-?key|key|token|secret|auth)(?:$|-)/i, PARAM = /^(?:api_?key|key|access_?token|token|app_?id|appid|auth)$/i, PLACE = /\{\{\s*([A-Za-z_]\w{0,80})\s*\}\}/g;

/** Prépare une demande : où va la clé, et ce qui part. Lève une phrase pour l'IA quand ce n'est pas possible. `cle(nom)` : { v, h } ou null. */
export function preparer({ adresse, methode = 'GET', entetes = {}, corps }, cle) {
  const m = String(methode || 'GET').toUpperCase(); if (!/^(GET|HEAD|POST|PUT|PATCH|DELETE)$/.test(m)) refus('This method is not possible.');
  let u; try { u = new URL(String(adresse)); } catch { refus('This address is not valid.'); } if (u.protocol !== 'https:' || u.username || u.password) refus('Only an https address, without a name or a password in it.');
  if (typeof entetes === 'string') try { entetes = JSON.parse(entetes); } catch { refus('The headers must be an object.'); } if (!entetes || typeof entetes !== 'object') entetes = {};
  const prises = new Set(), mettre = nom => { const k = cle(nom); if (!k) refus(`There is no key named ${nom}. Use cle_demander to have the person give it.`); if (!k.h?.length) refus(`${nom} is given to programs only: use it with the "cles" parameter of a command.`); if (!k.h.includes(u.origin)) refus(`Refused: ${nom} only goes to ${k.h.map(x => new URL(x).host).join(', ')}.`); prises.add(nom); return k.v; };
  // Dans le corps, dans le chemin ou dans un en-tête ordinaire, une clé pourrait être gardée ou publiée par le service lui-même : elle ne va qu'aux endroits faits pour elle.
  if (PLACE.test(String(corps ?? '')) | (PLACE.lastIndex = 0)) refus('A key cannot go in the body of a request. Put it in a header.');
  const h = {}; for (const [n, x] of Object.entries(entetes)) {
    if (!/^[\w!#$%&'*+.^`|~-]{1,80}$/.test(n) || /^(host|cookie|content-length|transfer-encoding|connection|upgrade|te|trailer|expect)$/i.test(n)) refus(`The header ${n} is not possible.`);
    const t = String(x); if (/[\r\n\0]/.test(t) || t.length > 8000) refus('This header is not possible.'); if (!t.includes('{{')) { h[n] = t; continue; }
    if (!ENTETE.test(n)) refus(`A key cannot go in the header ${n}. Use Authorization or the key header of the service.`);
    const b = /^Basic\s+([^{}]*):\{\{\s*(\w+)\s*\}\}$/i.exec(t) || /^Basic\s+()\{\{\s*(\w+)\s*\}\}:?$/i.exec(t);
    if (/^Basic\s/i.test(t)) { if (!b) refus('For HTTP Basic, write "Basic user:{{NAME}}".'); h[n] = 'Basic ' + Buffer.from(t.includes(':{{') ? b[1] + ':' + mettre(b[2]) : mettre(b[2]) + ':').toString('base64'); continue; }
    if (!/^(?:[\w=-]+\s+)?\{\{\s*\w+\s*\}\}$/.test(t) && !/^(?:Token\s+token=)"?\{\{\s*\w+\s*\}\}"?$/i.test(t)) refus('The header must hold the key alone, or a word such as Bearer before it.');
    h[n] = t.replace(PLACE, (x, nom) => mettre(nom)); if (/[\r\n]/.test(h[n])) refus('This key cannot go in a header.');
  }
  const aff = new URL(u); for (const [k, v] of [...u.searchParams]) { if (!v.includes('{{')) continue; const x = /^\{\{\s*(\w+)\s*\}\}$/.exec(v); if (!x || !PARAM.test(k)) refus('A key can only be the whole value of a parameter such as key or access_token.'); u.searchParams.set(k, mettre(x[1])); }
  if (/\{\{|%7B%7B/i.test(u.href.split('?')[0])) refus('A key cannot go in the path of an address.');
  if (!prises.size) refus('No key in this request: write {{NAME}} where the key goes.');
  return { u: u.href, montre: aff.href.replace(/%7B%7B/gi, '{{').replace(/%7D%7D/gi, '}}'), m, h, corps: m === 'GET' || m === 'HEAD' || corps === undefined || corps === null ? undefined : typeof corps === 'string' ? corps : JSON.stringify(corps), prises: [...prises] };
}
/** Payer, rembourser ou virer : d'après l'adresse, sauf une simple lecture. */
export const paie = (m, adresse) => !/^(GET|HEAD)$/.test(m) && (() => { try { const u = new URL(adresse); return PAIE.test(mots(u.pathname)) || /(^|\.)(stripe|paypal|braintree|adyen|mollie|wise|coinbase|squareup|gocardless|qonto|revolut)\b/i.test(u.hostname); } catch { return true; } })();

/**
 * co : le coffre ; ouDe(ou) : { dep, nom } la place des clés ; appel(u, o) : la demande HTTP ; demander(o) : la carte d'accord ; carte(x, signal) : la carte qui demande une clé, rend la clé ou null ;
 * ranger(ou, chemin, octets) : écrit un fichier du dépôt ; niveau(x) : l'accès de Bob.
 */
export function outilsCles({ L, co, ouDe, appel, demander, carte, ranger, niveau }) {
  const oks = new Set();
  const executer = async (nom, a = {}, { ou, acces, muet, signal } = {}) => {
    const { dep, debuts, nom: depot } = await ouDe(ou), toutes = () => { const l = new Map(); for (const d of debuts) for (const x of co.liste(d + '/')) l.set(x.place.split('/').at(-1), x); return l; };
    const ici = co.machine(dep, 'ici') !== false;
    if (!ici) return 'The person turned the keys of this repository off for this computer.';
    if (nom === 'cles_liste') { const l = [...toutes()]; return l.length ? l.map(([n, x]) => `${n} (${x.n || n}): ${[x.h.length && 'request with cle_appeler, only to ' + x.h.map(y => new URL(y).host).join(', '), (x.prog || !x.h.length) && 'given to a command with its "cles" parameter, if the person accepts'].filter(Boolean).join('; ')}`).join('\n') : 'No key is kept for this work. cle_demander shows the person a card to give one.'; }
    if (muet) return 'Not possible while this message waits.';
    if (nom === 'cle_demander') {
      const v = String(a.nom || '').trim().toUpperCase(), n = String(a.service || '').replace(/[\0-\x1f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, 40); if (!NOM.test(v) || RESERVE.test(v) || !n) refus('Give the name of the service and a valid variable name.');
      const s = parService(n) || parNom(v), h = String(a.adresse || '').trim(), o = h ? origine(h) : ''; if (h && (!o || !o.startsWith('https:'))) refus('The address must be an https address.'); if (!h && !ou?.id) refus('No command can run here, so a program cannot receive a key. Give the https address of the service.');
      // Un nom connu avec une autre adresse que la sienne : quelqu'un essaie peut-être de faire partir la clé ailleurs.
      if (s?.h && h && o !== s.h) refus(`The address of ${s.n} known by this application is ${s.h}. A key of ${s.n} cannot be tied to ${new URL(o).host}.`);
      const t = await carte({ service: s && s.n ? s.n : n, logo: s?.i || '', nom: v, hote: h ? new URL(o).host : '', connu: !h || !!parHote(new URL(o).host), ou: s?.ou || '', pourquoi: String(a.pourquoi || '').replace(/[\0-\x1f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, 140), deja: toutes().has(v) }, signal);
      if (!t) return 'The person did not give this key now. Do not ask again: say what stays to be done without it.';
      const r = co.poser(t, dep + '/' + v, { h: h ? [o] : [], n: s && s.n ? s.n : n, i: s?.i || '', d: depot || '', ...h ? {} : { prog: 1 } });
      return `The key is kept as ${v}. ${h ? `Use {{${v}}} with cle_appeler, only to ${new URL(o).host}.` : `Give it to a command with "cles": ["${v}"]; the person accepts each time.`}${r.court ? ' This computer has no safe store: the key is forgotten when the application closes.' : ''}`;
    }
    if (nom !== 'cle_appeler') refus('Unknown tool.');
    const l = toutes(), p = preparer(a, n => { const x = l.get(n) || l.get(n.toUpperCase()); return x ? { v: co.valeur(x.place) || refus(`The key ${n} cannot be read on this computer any more: the person has to give it again.`), h: x.h } : null; });
    const argent = paie(p.m, p.u), lit = /^(GET|HEAD)$/.test(p.m), niv = niveau(acces), hote = new URL(p.u).host, su = dep + '\0' + hote, fichier = String(a.fichier || '').trim();
    if (argent || !(niv === 'complet' || niv === 'auto' && lit || p.m !== 'DELETE' && oks.has(su))) {
      const x = await demander({ type: 'question', message: argent ? L`Bob veut agir sur de l’argent, avec votre clé.` : L`Bob veut envoyer une demande à ${hote} avec votre clé.`, detail: `${p.m} ${p.montre}${p.corps ? '\n\n' + co.cacher(p.corps).slice(0, 1500) : ''}${fichier ? '\n\n→ ' + fichier : ''}`, buttons: [L`Envoyer`, L`Annuler`], signal, ...argent || p.m === 'DELETE' ? {} : { checkboxLabel: L`Ne plus demander pour ${hote} dans ce dépôt, jusqu’à la fermeture` } });
      if (x.response !== 0) return 'The person refused this request.'; if (x.checkboxChecked) oks.add(su);
    }
    signal?.throwIfAborted(); const r = await appel(p.u, { method: p.m, headers: p.h, body: p.corps, signal });
    const type = String(r.h['content-type'] || ''), tete = `HTTP ${r.s}${type ? ' · ' + type : ''}\n`, texte = /^(text\/|application\/(json|[\w.+-]*\+json|xml|javascript|x-www-form-urlencoded|x-ndjson))|^$/i.test(type);
    if (fichier && r.s < 400) { const b = texte ? Buffer.from(co.cacher(r.b.toString('utf8'))) : r.b; if (!texte && co.cacher(b.toString('latin1')) !== b.toString('latin1')) refus('The response holds the key: it was not saved.'); const ch = await ranger(ou, fichier, b); return tete + `Saved in ${ch} (${b.length} bytes).`; }
    if (!texte) return tete + `Binary response, ${r.b.length} bytes: give "fichier" to save it in the repository.`;
    const t = co.cacher(r.b.toString('utf8')), loin = r.s >= 300 && r.s < 400 ? `\nThe service sends to another address (${co.cacher(String(r.h.location || '')).slice(0, 300)}). The key was not sent there.` : ''; return tete + (t.length > 60000 ? t.slice(0, 60000) + '\n[cut]' : t) + loin;
  };
  return { OUTILS, REGLE, executer };
}
