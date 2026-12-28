// Tâches planifiées et discussions reportées de Working Bob : des calculs de dates, sans écran.
// Une tâche : { id, n (nom), m (message pour Bob), p (dossier : { id, d }), q ('jour', 'semaine' ou 'heures'), h ('09:00'), x (heures), on, pr (prochain départ), der (dernier départ) }.

/** Prochain départ d'une tâche après `apres`. */
export function prochain(t, apres = Date.now()) {
  if (t.q === 'heures') return apres + Math.min(168, Math.max(1, Math.round(+t.x) || 6)) * 36e5;
  const [h, m] = String(t.h || '09:00').split(':').map(Number), d = new Date(apres);
  d.setHours(h || 0, m || 0, 0, 0);
  while (d.getTime() <= apres || t.q === 'semaine' && [0, 6].includes(d.getDay())) d.setDate(d.getDate() + 1);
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
