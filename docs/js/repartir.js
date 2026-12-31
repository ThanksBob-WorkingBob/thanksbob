// Le répartiteur d'un classeur : une IA découpe une grosse demande en plusieurs travaux, chacun dans sa discussion.
// Elle propose, la personne choisit et corrige, puis l'application ouvre les discussions : l'IA n'en ouvre aucune seule.
// Un travail : { t : titre, d : dépôt, m : message, id : sa discussion une fois ouverte, att : 1 (il attend qu'une place se libère) }.
export const TRAVAUX_MAX = 8;

export const DIT_REPARTIR = noms => `Splitting mode, chosen by the person: this discussion only organises the work. Nothing is changed here and no command that changes anything is run: the app refuses it. When the request contains several separate pieces of work, the answer can end with one block \`\`\`travaux holding only JSON: [{"t":"Short title","d":"Repository","m":"The whole request for this piece of work"}] (${TRAVAUX_MAX} at most). Each piece opens its own discussion with its own AI, which does not see this one: "m" says everything it needs. The person reviews the list before anything opens. ${noms.length ? `Repositories: ${noms.join(', ')}. "d" is one of these names.` : 'There is no repository: leave "d" empty.'} The results of the open discussions can be asked for later, in this same discussion.`;

/** Les travaux proposés à la fin d'une réponse : { t : la réponse sans eux, l : [{ t, d, m }] }. */
export function travauxDe(t, noms = []) {
  const m = /```travaux\s*\n([\s\S]*?)\n?```/.exec(t); if (!m) return { t: t.replace(/```travaux[\s\S]*$/, '').trimEnd(), l: [] };
  let l; try { l = JSON.parse(m[1]); } catch { l = null; }
  const r = (Array.isArray(l) ? l : []).filter(x => typeof x?.m === 'string' && x.m.trim()).slice(0, TRAVAUX_MAX).map(x => ({ t: String(x.t || x.m).trim().split('\n')[0].slice(0, 70), d: noms.includes(x.d) ? x.d : noms[0] || '', m: x.m.trim().slice(0, 12000) }));
  return { t: r.length ? (t.slice(0, m.index) + t.slice(m.index + m[0].length)).trim() : t, l: r };
}
