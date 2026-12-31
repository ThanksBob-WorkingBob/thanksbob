// File d'attente : les messages écrits pendant que l'IA répond partent ensuite, un par un, dans l'ordre.
// Un message : { t : texte, p : pièce jointe, rp : passage auquel il répond }.
// Elle vit le temps de l'application ouverte : rien ne part tout seul après une fermeture.
export const MAX_ATTENTE = 20;

export const fileAttente = () => {
  const m = new Map(), pauses = new Set(), l = id => m.get(id) || [], range = (id, x) => { if (x.length) m.set(id, x); else { m.delete(id); pauses.delete(id); } };
  return {
    liste: id => l(id).slice(),
    /** `devant` : le message passe avant les autres (« Arrêter et envoyer »). Faux quand la file est pleine. */
    ajouter(id, e, devant = false) { const x = l(id); e.t = (e.t || '').trim(); if (!e.t && !e.p || x.length >= MAX_ATTENTE) return false; if (devant) x.unshift(e); else x.push(e); range(id, x); return true; },
    prete: id => l(id).length > 0 && !pauses.has(id),
    /** Le prochain à partir, ou null : file vide, ou en pause. */
    prendre(id) { if (pauses.has(id)) return null; const x = l(id), e = x.shift() || null; range(id, x); return e; },
    /** Un message qui n'a pas pu partir reprend sa place, et la file attend. */
    remettre(id, e) { range(id, [e, ...l(id)]); pauses.add(id); },
    retirer(id, i) { const x = l(id), [e = null] = x.splice(i, 1); range(id, x); return e; },
    premier(id, i) { const x = l(id); if (i > 0 && i < x.length) x.unshift(...x.splice(i, 1)); range(id, x); },
    /** Une panne, une question de l'IA ou un arrêt : la suite attend que la personne la relance. */
    pause(id) { if (l(id).length) pauses.add(id); }, reprendre(id) { pauses.delete(id); }, enPause: id => pauses.has(id),
    vider(id) { m.delete(id); pauses.delete(id); },
  };
};
