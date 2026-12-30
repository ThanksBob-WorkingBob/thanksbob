// Les IA qui ne répondent pas en ce moment. Le mode Auto les évite le temps qu'il faut, puis les réessaie.
// Gardé le temps que l'application reste ouverte, pour toutes les discussions. Rien n'est écrit : une clé n'est comparée qu'ici.
const MIN = 60000, hs = new Map();

/** Ce qu'une IA partage avec d'autres : l'outil de son abonnement, son fournisseur, ou son serveur. */
export const groupe = x => x.cli ? 'cli-' + x.cli : x.pro || (x.serveur?.url ? '@' + x.serveur.url : '');
/**
 * Ce qu'une panne met de côté, et jusqu'à quand : { k, fin }. `k` est l'IA seule (x.id) ou son groupe.
 * Rien si une autre IA ne ferait pas mieux : demande refusée, réponse arrêtée, accord refusé, IA de l'appareil.
 */
export function juger(x, e, t = Date.now()) {
  if (!x || !e || e.refus || ['AbortError', 'WllamaAbortError'].includes(e.name)) return null;
  const m = String(e.message || ''), g = groupe(x), fin = e.fin > t ? e.fin : 0;
  if (!g || /^(web|projet|reconnecter|budget|refus|coupe|compte|arret)/.test(m)) return null;
  if (x.cli) return m === 'cli' ? { k: g, fin: fin || t + (e.limite ? 15 : 5) * MIN } : null;
  if (e.dit) return null;
  const s = +e.status || +(m.match(/HTTP (\d{3})/) || [])[1] || 0;
  if (s === 401) return { k: g, fin: Infinity };   // jusqu'à ce que la clé change
  if (s === 402 || /credit balance|insufficient_quota|exceeded your current quota/i.test(m + (e.code || ''))) return { k: g, fin: t + 30 * MIN };
  if (s === 403) return { k: g, fin: t + 30 * MIN };
  if (s === 429) return { k: g, fin: fin || t + MIN };
  if (s === 404 || s === 408 || s >= 500) return { k: x.id, fin: t + (s === 404 ? 60 : 5) * MIN };   // cette IA-là : une autre du même fournisseur peut répondre
  if (!s && /fetch|network|load failed|timeout|terminated|ERR_/i.test(m)) return { k: g, fin: t + MIN };
  return null;
}
/** Retient la panne. `cle` : la clé du moment ; dès qu'elle change, l'IA est réessayée. */
export const noter = (j, cle = '') => { hs.set(j.k, { fin: j.fin, cle }); };
/** L'IA vient de répondre : elle et son groupe sont de retour. */
export const lever = x => { hs.delete(x.id); hs.delete(groupe(x)); };
export const vider = () => hs.clear();
/** Les IA de la liste à éviter maintenant. `lims` : fins de limite déjà connues (S.at.lims). `cle` : la clé d'une IA. */
export function indispo(liste, { lims = {}, cle = () => '', t = Date.now() } = {}) {
  const pris = (k, x) => { const p = hs.get(k); if (!p) return false; if (p.fin > t && p.cle === (cle(x) || '')) return true; hs.delete(k); return false; };
  return liste.filter(x => { const g = groupe(x); return pris(x.id, x) || g && (pris(g, x) || lims[g] > t); }).map(x => x.id);
}
