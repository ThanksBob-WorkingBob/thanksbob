// Ce qu'un outil d'une application reliée peut faire sans demander. Un service dit lui-même si son outil ne fait que lire : ce n'est cru que pour ceux livrés avec Working Bob, et encore, tant que l'outil ne change pas.
// Rien de la page ici : essayé seul (tests/confiance.test.mjs).
import { AGIT, PAIE, mots } from './cles-connues.js';

// Dans une description, « créé le », « mis à jour » sont partout : seuls comptent envoyer, payer et effacer.
const DIT = /(?:^|[^a-z])(?:sends?|sending|deletes?|deleting|erases?|erasing|pays?|paying|refunds?|refunding|purchases?|(?:make|makes|create|creates|issue|issues|send|sends)\s+(?:an?\s+)?(?:payments?|payouts?|transfers?)|transfers?\s+(?:money|funds)|envoie|envoyer|efface|effacer|supprime|supprimer|paie|payer|rembourse[rz]?)(?![a-z])/i;
const LIT = /^(?:list|get|search|find|read|fetch|show|retrieve|query|lookup|describe)\b/i;
const nomDe = o => mots(o.name) + ' ' + mots(o.annotations?.title || o.title || '');
/** L'outil parle-t-il de payer, rembourser ou virer ? Chez un service livré avec l'application, « list_payments » ne fait que lire. */
export const argent = (o, livre) => !(livre && LIT.test(mots(o.name))) && PAIE.test(nomDe(o)) || /(?:^|[^a-z])(?:refunds?|pays?|paie|rembourse)(?![a-z])/i.test(mots(o.name)) && !(livre && LIT.test(mots(o.name)));
/** Parle-t-il d'agir ? */
export const agit = o => o.annotations?.destructiveHint === true || AGIT.test(nomDe(o)) || DIT.test(o.description || '');
/** Ce qu'est cet outil aujourd'hui : son nom, ce qu'il dit faire, ce qu'il demande. Le moindre mot changé donne une autre empreinte. */
export const empreinte = async o => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([o.name, o.title, o.description, o.inputSchema, o.annotations]))))].slice(0, 16).map(x => x.toString(16).padStart(2, '0')).join('');

/**
 * livre : un service livré avec l'application ; su : { o : { outil : empreinte connue }, ok : { outil : empreinte toujours autorisée } } ou rien la première fois ; e : l'empreinte d'aujourd'hui.
 * Rend { lecture : il part sans demander ; toujours : « Toujours autoriser cet outil » peut se proposer ; neuf, change : pourquoi il se redemande }.
 */
export function juger(o, { livre, su, e }) {
  const paie = argent(o, livre), lit = o.annotations?.readOnlyHint === true && !paie && !agit(o), av = su?.o?.[o.name];
  const neuf = !!su && !av, change = !!av && av !== e, permis = lit && su?.ok?.[o.name] === e;
  return { lecture: lit && (permis || !!livre && !neuf && !change), toujours: lit, neuf, change, ...paie ? { argent: 1 } : {} };
}
/** Ce que l'on sait des outils d'un service, après les avoir listés. La première fois, tous sont connus ; ensuite, un outil nouveau ou changé attend le oui de la personne. */
export const apprendre = (su, l) => su || { o: Object.fromEntries(l.map(([o, e]) => [o.name, e])), ok: {} };
/** La personne a dit oui : l'outil est connu tel qu'il est. `toujours` : il ne se demande plus. */
export const accepter = (su, nom, e, toujours) => ({ o: { ...su?.o, [nom]: e }, ok: { ...Object.fromEntries(Object.entries(su?.ok || {}).filter(([k, x]) => k !== nom || x === e)), ...toujours ? { [nom]: e } : {} } });
