// Le canal de mise à jour : les versions stables, ou aussi celles d'avant-première, publiées pour essai avant tout le monde.
const nombre = v => { const [a, p] = v.replace(/^v/, '').split('-'); return [...a.split('.').map(Number), p ? 0 : 1, p ? +(/\d+/.exec(p)?.[0] || 0) : 0]; };
export const compare = (a, b) => { const x = nombre(a), y = nombre(b); for (let i = 0; i < 5; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
/** Le nom d'une publication : « v3.1.5-wb7.2.1 », « v3.1.5-wb7.2.1-avance.12 ». Le numéro de l'application est après « wb ». Celui de devant ne bouge plus :
 *  les applications déjà installées et les boutons du site (dépôt thanksbob-site) lisent cette forme. Ne la changez pas sans prévenir le propriétaire. */
export const publication = v => 'v3.1.5-wb' + v;
/** Le numéro de l'application dans le nom d'une publication. */
export const numeroDe = nom => { const m = /^v\d+\.\d+\.\d+-wb(\d+\.\d+\.\d+)(-avance\.\d+)?$/.exec(nom || ''); return m ? m[1] + (m[2] || '') : ''; };
/** Parmi les publications, le nom de celle qui porte la plus haute version et la fiche `fiche` (workingbob.yml, workingbob-linux.yml…). Vide : aucune. */
export const plusHaute = (l, fiche) => { const n = x => numeroDe(x.tag_name); return (Array.isArray(l) ? l : []).filter(x => !x.draft && n(x) && (x.assets || []).some(y => y.name === fiche)).sort((x, y) => compare(n(x), n(y))).at(-1)?.tag_name || ''; };
