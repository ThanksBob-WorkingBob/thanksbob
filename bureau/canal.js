// Le canal de mise à jour : les versions stables, ou aussi celles d'avant-première, publiées pour essai avant tout le monde.
const nombre = v => { const [a, p] = v.replace(/^v/, '').split('-'); return [...a.split('.').map(Number), p ? 0 : 1, p ? +(/\d+/.exec(p)?.[0] || 0) : 0]; };
export const compare = (a, b) => { const x = nombre(a), y = nombre(b); for (let i = 0; i < 5; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
/** Le numéro d'une des deux applications dans le nom d'une publication : « v2.4.4-wb3.0.0 », « v2.4.4-wb3.0.0-avance.12 ». */
export const numeroDe = (nom, wb) => { const m = /^v(\d+\.\d+\.\d+)-wb(\d+\.\d+\.\d+)(-avance\.\d+)?$/.exec(nom || ''); return m ? (wb ? m[2] : m[1]) + (m[3] || '') : ''; };
/** Parmi les publications, le nom de celle qui porte la plus haute version de l'application dont la fiche est `fiche` (latest.yml, workingbob-linux.yml…). Vide : aucune. */
export const plusHaute = (l, fiche) => { const n = x => numeroDe(x.tag_name, fiche.startsWith('workingbob')); return (Array.isArray(l) ? l : []).filter(x => !x.draft && n(x) && (x.assets || []).some(y => y.name === fiche)).sort((x, y) => compare(n(x), n(y))).at(-1)?.tag_name || ''; };
