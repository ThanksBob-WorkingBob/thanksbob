// Lecture des réponses envoyées au fil de l'eau (« data: {…} »), commune aux IA en ligne.
/** Un événement du flux, ou null s'il est illisible : un morceau abîmé ne fait pas perdre le reste de la réponse. */
export const evenement = l => { try { const j = JSON.parse(l.slice(5)); return j && typeof j === 'object' && !Array.isArray(j) ? j : null; } catch { return null; } };
/**
 * Lit un flux ligne à ligne et appelle `sur(e)` pour chaque événement lisible. Rend { vus, clos } : le nombre de lignes
 * « data: » reçues, et si « [DONE] » est passé. Une coupure en route lève l'erreur du navigateur : à l'appelant de garder ce qui est déjà là.
 */
export async function lireFlux(corps, sur) {
  const lecteur = corps.pipeThrough(new TextDecoderStream()).getReader();
  let reste = '', vus = 0, clos = false;
  for (;;) {
    const { done, value } = await lecteur.read(), lignes = (reste + (value || '')).split('\n');
    reste = done ? '' : lignes.pop();
    for (const l of lignes) {
      if (!l.startsWith('data:')) continue;
      vus++;
      if (l.includes('[DONE]')) { clos = true; continue; }
      const e = evenement(l); if (e) sur(e);
    }
    if (done) return { vus, clos };
  }
}
