// Ce que Bob peut faire dans une application reliée, choisi par la personne : chercher et lire, créer et modifier, supprimer.
// Une règle resserre, elle n'élargit jamais : « Créer et modifier » et « Supprimer » se demandent à chaque fois, ou jamais. Rien de la page ici : essayé seul (tests/applications.test.mjs).
export const GENRES = ['lire', 'ecrire', 'suppr'], CHOIX = { lire: ['oui', 'demander', 'jamais'], ecrire: ['demander', 'jamais'], suppr: ['demander', 'jamais'] };
const SUPPR = /(?:^|[^a-z])(?:delete|remove|destroy|erase|trash|purge|drop|archive|unpublish|cancel|void|supprime|supprimer|efface|effacer|annule|annuler)(?![a-z])/i;
const mots = t => String(t || '').replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/[_\-./]+/g, ' ');
/** De quel genre est cet outil ? `lecture` : le jugement de Working Bob, jamais la seule parole du service. */
export const genre = o => o.lecture || o.toujours ? 'lire' : SUPPR.test(mots(o.name) + ' ' + mots(o.titre)) ? 'suppr' : 'ecrire';
export const propres = r => Object.fromEntries(GENRES.filter(k => CHOIX[k].includes(r?.[k]) && r[k] !== CHOIX[k][0]).map(k => [k, r[k]]));
export const regle = (r, k) => CHOIX[k].includes(r?.[k]) ? r[k] : CHOIX[k][0];
/** Les outils qui restent à l'IA : ceux qui ne sont pas « Jamais ». Une lecture mise sur « Demander » se demande. */
export const appliquer = (l, r) => l.filter(o => regle(r, genre(o)) !== 'jamais').map(o => o.lecture && regle(r, 'lire') === 'demander' ? { ...o, lecture: false, toujours: false } : o);
