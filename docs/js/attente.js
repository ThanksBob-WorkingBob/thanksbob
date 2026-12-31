// File d'attente : les messages écrits pendant que l'IA répond partent ensuite, un par un, dans l'ordre.
// Un message : { t : texte, p : pièce jointe, rp : passage auquel il répond }.
// Elle vit le temps de l'application ouverte : rien ne part tout seul après une fermeture.
// Dès qu'un message attend, une deuxième IA le prépare (demande du propriétaire) : elle lit, cherche et réfléchit, sans rien modifier,
// puis ses notes partent avec le message vers l'IA de la discussion, qui seule modifie les fichiers.
// `pr` sur un message : { etat : 'cours' | 'fait' | 'rate' | 'sans', t : les notes, m : le nom de l'IA, c : sa copie de la discussion, le temps qu'elle travaille }.
export const MAX_ATTENTE = 20, MAX_PREPA = 6000;

/** Ce que la deuxième IA apprend de sa situation : des faits, rien d'autre. */
export const DIT_PREPA = 'Queued message. The person wrote the last message while another AI was still answering in this discussion; the answer just above it may be unfinished. That other AI handles the message as soon as it is free, and it alone changes files. Here nothing is changed and no command that changes anything is run: the app refuses it. Reading and searching work. What is written here is shown to the person right away, then handed to the other AI together with the message.';
/** Ce que l'IA de la discussion reçoit avec le message : les notes de la deuxième. */
export const remise = t => t?.trim() ? `\n\n[Working Bob: while this message waited, another AI prepared it without changing anything. Its notes:]\n${t.trim().slice(0, MAX_PREPA)}` : '';
/** La première ligne utile des notes, pour la ligne « En attente ». */
export const apercuPrepa = t => (t || '').split('\n').map(l => l.replace(/^[#>*\-\s]+/, '').replace(/[*_`]/g, '').trim()).find(Boolean)?.slice(0, 160) || '';
/** Le prochain message à préparer : le premier qui ne l'est pas, une préparation à la fois. */
export const aPreparer = l => l.some(e => e.pr?.etat === 'cours') ? null : l.find(e => !e.pr) || null;
/** Un message part quand sa préparation est finie, ou n'a pas pu se faire. */
export const peutPartir = e => !!e && e.pr?.etat !== 'cours';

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
