// Tâches planifiées et discussions reportées de Working Bob : des calculs de dates, sans écran.
// Une tâche : { id, n (nom), m (message pour Bob), p (dossier : { id, d }), q ('jour', 'semaine' : du lundi au vendredi, 'hebdo' : le jour `j`, 0 pour dimanche, 'heures', 'pr' : quand une pull request s'ouvre, ou 'main' : seulement quand la personne le lance), h ('09:00'), x (heures), on, pr (prochain départ), der (dernier départ) }.

/** Prochain départ d'une tâche après `apres`. */
export function prochain(t, apres = Date.now()) {
  if (['main', 'pr', 'mail'].includes(t.q)) return 0;   // il ne part pas à l'heure
  if (t.q === 'heures') return apres + Math.min(168, Math.max(1, Math.round(+t.x) || 6)) * 36e5;
  const [h, m] = String(t.h || '09:00').split(':').map(Number), d = new Date(apres);
  d.setHours(h || 0, m || 0, 0, 0);
  while (d.getTime() <= apres || t.q === 'semaine' && [0, 6].includes(d.getDay()) || t.q === 'hebdo' && d.getDay() !== (+t.j || 0)) d.setDate(d.getDate() + 1);
  return d.getTime();
}
/** Les tâches à lancer maintenant. Une tâche manquée pendant que l'application était fermée part une seule fois. */
export const dues = (l, t = Date.now()) => (l || []).filter(x => x.on && x.pr && x.pr <= t);

/** Reporter une discussion : 'h1', 'h3', 'demain' ou 'lundi', le matin à l'heure choisie (9 h au départ). */
export function plusTard(k, t = Date.now(), matin = 9) {
  if (k === 'h1' || k === 'h3') return t + (k === 'h1' ? 1 : 3) * 36e5;
  const d = new Date(t); d.setHours(+matin || 9, 0, 0, 0); d.setDate(d.getDate() + 1);
  if (k === 'lundi') while (d.getDay() !== 1) d.setDate(d.getDate() + 1);
  return d.getTime();
}
/** Discussion reportée : elle revient dans le menu à l'heure dite. */
export const reportee = (c, t = Date.now()) => c.rp > t;

// ---------- Les agents demandés dans une discussion ----------
const JOURS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], QUAND = { hours: 'heures', day: 'jour', weekdays: 'semaine', week: 'hebdo', demand: 'main' };
const net = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLowerCase().replace(/[’']/g, ' ').replace(/\s+/g, ' ').trim();
/** Le nom d'un agent dans le menu « / » : « Veille Claude » donne veille-claude. */
export const nomCourt = n => net(n).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 40);
const PARLE = /\bagents?\b|\bagentes?\b|エージェント|에이전트|planifi|\bprogramm|automatis|automatiq|automat|\brappel|\b(tous|toutes) les\b|\bchaque\b|hebdo|quotidien|mensuel|schedul|\bevery\b|\beach (day|week|morning|month)|\b(dai|week|month|hour)ly\b|\bremind|recurr|\bcron\b|\bjede[nrs]?\b|taglich|wochentlich|stundlich|geplant|erinner|\bcada\b|\btodos los\b|\btodas las\b|diari[oa]|semanal|recuerd|毎|定期|スケジュール|予約|매일|매주|매시|예약|정기/;
/** La demande parle-t-elle d'un agent ou d'un travail qui revient ? Alors seulement, l'IA apprend que Working Bob sait le faire. */
export const parleAgent = t => PARLE.test(net(t));
/** Ce que l'IA doit savoir. Des faits : elle propose, la personne crée d'un clic. */
export const ditAgents = l => `\n\n[Working Bob, about agents and recurring work. The app itself can run a request again, in a new discussion, on a schedule or when the person launches it, with any AI. It runs on this computer while Working Bob is open; a run missed while it was closed starts at the next opening. An answer proposes one with this block:\n\`\`\`agent\n{"name":"Short name","message":"The whole request to run each time, without the schedule","every":"week","day":"monday","time":"09:00"}\n\`\`\`\n"every" is "hours" (with "hours", 1 to 168), "day", "weekdays", "week" (with "day") or "demand" (only when the person launches it). The app shows the block as a card with a button: nothing exists until the person clicks. {"run":"Name"} in the same block proposes to launch an existing one now. Existing agents: ${l.length ? l.slice(0, 30).map(t => JSON.stringify(t.n)).join(', ') : 'none'}. The schedulers of other services are separate: what they create does not appear here.]`;
/** Les agents proposés dans une réponse : { t : la réponse sans eux, l : [{ n, m, q, h, j, x } ou { va : nom }] }. */
export function agentsDe(texte) {
  const l = [], t = String(texte).replace(/^[ \t]*```agent[ \t]*\r?\n([\s\S]*?)\r?\n?[ \t]*```[ \t]*$/gm, (tout, j) => {
    let d; try { d = JSON.parse(j); } catch { return tout; }
    const dits = (Array.isArray(d) ? d : [d]).map(x => {
      if (typeof x?.run === 'string' && x.run.trim()) return { va: x.run.trim().slice(0, 80) };
      if (typeof x?.name !== 'string' || typeof x.message !== 'string' || !x.name.trim() || !x.message.trim() || !Object.hasOwn(QUAND, x.every)) return null;
      const h = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(x.time || ''), k = JOURS.indexOf(String(x.day || '').toLowerCase());
      return { n: x.name.trim().replace(/\s+/g, ' ').slice(0, 80), m: x.message.trim().slice(0, 4000), q: QUAND[x.every], h: h ? h[1].padStart(2, '0') + ':' + h[2] : '09:00', j: k < 0 ? 1 : k, x: Math.min(168, Math.max(1, Math.round(+x.hours) || 6)) };
    });
    if (dits.some(x => !x)) return tout; l.push(...dits); return '';
  });
  return l.length ? { t: t.replace(/\n{3,}/g, '\n\n').trim(), l: l.slice(0, 5) } : { t: texte, l };
}
/** Pendant que la réponse s'écrit, le bloc ne se montre pas. */
export const sansAgents = t => t.replace(/^[ \t]*```agent[ \t]*(\r?\n[\s\S]*?(^[ \t]*```[ \t]*$|$(?![\s\S]))|$(?![\s\S]))/gm, '').trimEnd();
export const agentNomme = (l, n) => (l || []).find(t => net(t.n) === net(n)) || (l || []).find(t => nomCourt(t.n) === nomCourt(n) && nomCourt(n));
const VERBE = '(?:lance|lancer|relance|demarre|execute|run|start|launch|starte|starten|lanza|ejecuta|inicia)';
/** « /agent-veille » ou « lance l'agent veille » : rend l'agent, sinon null. Un nom inconnu reste une demande comme une autre. */
export function aLancer(t, l) {
  const c = /^\/agent-(\S+)$/.exec(String(t).trim()); if (c) return (l || []).find(x => nomCourt(x.n) === c[1].toLowerCase()) || null;
  const m = new RegExp(`^${VERBE}(?: moi)? (?:l |le |mon |the |my |den |meinen |el |mi )?agente?n? (.+?)[ .!]*$`, 'u').exec(net(t)); return m ? agentNomme(l, m[1].replace(/^[«"“ ]+|[»"” ]+$/g, '')) || null : null;
}
