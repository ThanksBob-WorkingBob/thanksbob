// Le canal de mise à jour : les versions stables, ou aussi celles d'avant-première, publiées pour essai avant tout le monde.
const nombre = v => { const [a, p] = v.replace(/^v/, '').split('-'); return [...a.split('.').map(Number), p ? 0 : 1, p ? +(/\d+/.exec(p)?.[0] || 0) : 0]; };
export const compare = (a, b) => { const x = nombre(a), y = nombre(b); for (let i = 0; i < 5; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
/** Parmi les versions publiées, l'étiquette de la plus haute qui contient `fiche` (latest.yml, workingbob-linux.yml…). Vide : aucune. */
export const plusHaute = (l, fiche) => (Array.isArray(l) ? l : []).filter(x => !x.draft && /^v\d+\.\d+\.\d+(-[a-z]+\.\d+)?$/.test(x.tag_name) && (x.assets || []).some(y => y.name === fiche)).map(x => x.tag_name).sort(compare).at(-1) || '';
