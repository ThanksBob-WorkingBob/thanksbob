// Pull requests et tickets : lire, chercher, filtrer et trier. Sans rien du navigateur, pour s'essayer seul (tests/dictee.test.mjs).
const plat = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Les demandes à garder : la recherche (mots, « label:bug », « auteur:lea », « projet:site »), le genre, le projet. Triées. */
export function trier(l, { q = '', tri = '', genre = '', projet = '' }, moi) {
  const mots = plat(q).split(/\s+/).filter(Boolean);
  const va = x => mots.every(m => { const [, k, v] = /^(label|etiquette|auteur|author|projet|repo):(.*)$/.exec(m) || [];
    return k ? (/^(label|eti)/.test(k) ? x.labels.some(y => plat(y).includes(v)) : /^aut/.test(k) ? plat(x.qui).includes(v) : plat(x.d).includes(v)) : plat([x.t, '#' + x.n, x.qui, x.d, ...x.labels].join(' ')).includes(m); });
  const g = { conflit: x => x.conflit, brouillon: x => x.brouillon, prete: x => !x.brouillon && x.conflit === false, moi: x => x.pour.includes(moi), muet: x => !x.mots }[genre];
  const s = { '': (a, b) => b.maj - a.maj, neuf: (a, b) => b.cree - a.cree, vieux: (a, b) => a.cree - b.cree, gros: (a, b) => (b.plus + b.moins || 0) - (a.plus + a.moins || 0), mots: (a, b) => b.mots - a.mots }[tri];
  return l.filter(x => (!projet || x.d === projet) && va(x) && (!g || g(x))).sort(s || (() => 0));
}
/** Une réponse de la recherche de GitHub, réduite à ce qui s'affiche. */
export const lue = x => ({ n: x.number, t: x.title, d: x.repository_url.split('/repos/')[1], qui: x.user?.login || '', img: x.user?.avatar_url || '', url: x.html_url, labels: (x.labels || []).map(y => y.name || y), mots: x.comments || 0, maj: Date.parse(x.updated_at), cree: Date.parse(x.created_at), pour: (x.assignees || []).map(y => y.login), brouillon: !!x.draft, ferme: x.state === 'closed', fusion: !!x.pull_request?.merged_at });
/** Une demande par propriétaire de projets : GitHub ne mélange pas toujours plusieurs noms dans une seule. */
export const demandes = (projets, debut) => [...new Set(projets.map(p => p.d.split('/')[0]))].slice(0, 15).map(n => `${debut} user:${n}`);
