// Règles de Working Bob qui ne touchent pas à la page : tout se teste seul (tests/regles-wb.test.mjs).
import { L } from './langue.js';

/** Une durée en secondes, en clair. */
export const duree = s => s < 3600 ? L`${Math.max(1, Math.round(s / 60))} min` : s < 86400 ? L`${Math.floor(s / 3600)} h` : L`${Math.floor(s / 86400)} j`;

/** Les étapes d'une suite écrite en Markdown : le texte sous chaque titre « ## ». Un titre sans texte est lui-même la demande. */
export const etapesFlux = t => String(t || '').replace(/\r\n/g, '\n').split(/^##\s+/m).slice(1).map(x => { const [n, ...l] = x.split('\n'), c = l.join('\n').trim(); return c || n.trim(); }).filter(Boolean).slice(0, 20);

const JOURS = Object.fromEntries(['dimanche sunday domingo sonntag 日曜 일요일', 'lundi monday lunes montag 月曜 월요일', 'mardi tuesday martes dienstag 火曜 화요일', 'mercredi wednesday miércoles mittwoch 水曜 수요일', 'jeudi thursday jueves donnerstag 木曜 목요일', 'vendredi friday viernes freitag 金曜 금요일', 'samedi saturday sábado samstag 土曜 토요일'].flatMap((l, i) => l.split(' ').map(x => [x, i])));
/** Un moment écrit par la personne : « 45 min », « 2 h », « 3 j », « 18:30 », « vendredi », « vendredi 14:00 ». 0 si ce n'est pas clair. */
export function moment(q, t = Date.now(), matin = 9) {
  q = String(q || '').trim().toLowerCase(); let m = /^(\d{1,3})\s*(min|m|h|j|d|t)$/.exec(q);
  if (m) return +m[1] ? t + m[1] * { min: 6e4, m: 6e4, h: 36e5, j: 864e5, d: 864e5, t: 864e5 }[m[2]] : 0;
  m = /^(?:(\p{L}+)\s*)?(?:(\d{1,2})(?:[:h]([0-5]\d)?))?$/u.exec(q); if (!m || !m[1] && !m[2] || m[1] && !(m[1] in JOURS) || +m[2] > 23) return 0;
  const d = new Date(t); d.setHours(m[2] ? +m[2] : +matin || 9, +m[3] || 0, 0, 0);
  if (d.getTime() <= t || m[1] && d.getDay() !== JOURS[m[1]]) do d.setDate(d.getDate() + 1); while (m[1] && d.getDay() !== JOURS[m[1]]);
  return d.getTime();
}
/** Les moments proposés pour reporter une discussion, écrits par la personne : « 30 min, 2 h, vendredi ». */
export const moments = (l, matin) => [...new Set(String(l || '').split(',').map(x => x.trim()).filter(x => moment(x, Date.now(), matin)))].slice(0, 8);

/** Où un raccourci répond : [clé, nom]. */
export const QUAND = () => [['', L`Toujours`], ['sansterm', L`Hors du terminal`], ['term', L`Dans le terminal`], ['nav', L`Navigateur affiché`], ['discussion', L`Dans une discussion`]];
export const quandOk = (q, ici = {}) => !q || (q === 'sansterm' ? !ici.term : !!ici[q]);

/** Un message d'enregistrement sans les lignes que les IA ajoutent pour se nommer. */
export const sansCredit = t => String(t || '').split('\n').filter(l => !/^\s*(co-authored-by:.*\b(claude|codex|copilot|chatgpt|openai|anthropic|cursor|gemini)\b|(🤖\s*)?generated (with|by)\b.*(claude|codex|copilot|chatgpt|cursor|gemini)|claude-session:)/i.test(l)).join('\n').replace(/\n{3,}/g, '\n\n').trim();

/** Les guides de relecture de la personne : « # Sécurité » puis son texte. Rend [{ n, t }]. */
export const guides = t => String(t || '').split(/^#\s+/m).slice(1).map(x => { const [n, ...l] = x.split('\n'); return { n: n.trim().slice(0, 40), t: l.join('\n').trim() }; }).filter(g => g.n && g.t).slice(0, 12);

/** Raccourci de la page (« ctrl+shift+x ») → raccourci de l'ordinateur. '' si l'ordinateur ne sait pas le prendre. */
export const global = c => { const l = String(c || '').split('+'), k = l.pop(); if (!l.length || !/^([a-z0-9]|f\d{1,2})$/.test(k)) return ''; return [...l.map(x => ({ ctrl: 'CommandOrControl', alt: 'Alt', shift: 'Shift' })[x]), k.toUpperCase()].join('+'); };

/** Bouts d'un message pour l'écriture mise en forme : du HTML sûr, avec exactement les mêmes caractères. */
export function colorer(t) {
  const e = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  const un = s => e(s).replace(/`[^`]+`/g, x => `<code>${x}</code>`).replace(/\*\*[^*]+\*\*/g, x => `<b>${x}</b>`).replace(/(^|[\s(])(\*[^*\s][^*]*\*)(?!\*)/g, '$1<i>$2</i>').replace(/https?:\/\/[^\s<]+/g, x => `<u>${x}</u>`);
  let bloc = false; return String(t).split('\n').map(l => { if (/^\s*```/.test(l)) { bloc = !bloc; return `<code>${e(l)}</code>`; } return bloc ? `<code>${e(l)}</code>` : /^#{1,6}\s/.test(l) ? `<b>${e(l)}</b>` : /^(\s*)([-*•]|\d+[.)])(\s)/.test(l) ? l.replace(/^(\s*)([-*•]|\d+[.)])(\s)([\s\S]*)$/, (m, a, b, c, d) => `${a}<em>${b}</em>${c}${un(d)}`) : un(l); }).join('\n') + '\n';
}

/** Quand une limite d'utilisation prend fin, d'après ce que dit l'IA : « resets 3pm », « try again in 2 hours 5 minutes », « …|1790578200 ». 0 si ce n'est pas dit. */
export function finLimite(texte, t = Date.now()) {
  const q = String(texte || ''); let m = /\|\s*(\d{10}|\d{13})\b/.exec(q); if (m) return enMs(m[1]);
  m = /\b(?:again|resets?|retry)\s+in\s+((?:(?:about|and)?\s*\d+\s*(?:days?|d|hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\b[\s,]*)+)/i.exec(q);
  if (m) return t + [...m[1].matchAll(/(\d+)\s*([dhms])/gi)].reduce((n, [, v, u]) => n + v * { d: 864e5, h: 36e5, m: 6e4, s: 1e3 }[u.toLowerCase()], 0);
  m = /\b(?:again|resets?)\s+(?:at\s+|on\s+)?(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(\d{4}))?,?\s*(?:at\s+)?)?(\d{1,2})(?::(\d\d))?\s*([ap]m)?\b/i.exec(q); if (!m || !m[5] && !m[6]) return 0;
  const h = m[6] ? +m[4] % 12 + (/p/i.test(m[6]) ? 12 : 0) : +m[4], d = new Date(t); if (h > 23) return 0;
  if (m[1]) { d.setMonth('janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m[1].toLowerCase()) / 3, +m[2]); if (m[3]) d.setFullYear(+m[3]); }
  d.setHours(h, +m[5] || 0, 0, 0); if (d.getTime() <= t) { if (!m[1]) d.setDate(d.getDate() + 1); else if (!m[3]) d.setFullYear(d.getFullYear() + 1); else return 0; }
  return d.getTime();
}
/** Une date en secondes ou en millisecondes → millisecondes. */
export const enMs = v => { const n = +v || 0; return n > 1e12 ? n : n * 1000; };
/** Pourquoi Claude Code ou Codex s'est arrêté, lu dans son message quand il ne le dit pas autrement : regles, vieux, lent, absent, connexion, limite, service, reseau, plein, ia, ou ''. */
export function causeCli(t) {
  const e = String(t || ''); if (/^(regles|vieux|lent)$/.test(e)) return e;
  return /^absent$|command not found|exec: [^:]+: not found|ENOENT|introuvable|n.est pas reconnu|not recognized/i.test(e) ? 'absent'
    : /prompt is too long|context (window|length)|contextWindow|too many tokens/i.test(e) ? 'plein'
    : /overloaded|\b5\d\d\b|internal server error|service unavailable|at capacity|server had an error/i.test(e) ? 'service'
    : /\blimit\b|limite|quota|\b429\b|usage cap/i.test(e) ? 'limite'
    : /model.{0,60}(not (found|exist|supported|available)|may not exist|no access|does not exist)|access to (it|this model)/i.test(e) ? 'ia'
    : /log ?in|logged|\bauth|\b401\b|credential|api key|refresh token/i.test(e) ? 'connexion'
    : /ECONN|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|fetch failed|network|connection (error|closed|reset|refused)|stream disconnected|error sending request|timed? ?out/i.test(e) ? 'reseau' : '';
}
