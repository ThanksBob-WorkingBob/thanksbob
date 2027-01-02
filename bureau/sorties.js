// Ce qu'une commande d'essais lancée par Claude Code ou Codex a écrit : la page en tire une ligne à la fin de la réponse (docs/js/essais-lus.js).
// Seules les commandes qui ressemblent à des essais donnent ce qu'elles ont écrit ; des autres, la page apprend seulement qu'elles sont finies.
const ESSAIS = /\b(tests?|essais?|jest|vitest|pytest|mocha|rspec|phpunit|playwright|ava|tap|cargo|check)\b/i, BOUT = 8000;
const texte = c => typeof c === 'string' ? c : Array.isArray(c) ? c.filter(x => x?.type === 'text').map(x => x.text).join('\n') : '';
/** Rend une fonction à qui donner chaque ligne de l'outil ; elle rend [[commande finie, fin de ce qu'elle a écrit]]. */
export const suivreSorties = () => {
  const vues = new Map(), rend = (c, t) => c ? [[String(c).slice(0, 300), ESSAIS.test(c) ? String(t ?? '').slice(-BOUT) : '']] : [];
  return l => {
    if (!/"(tool_use|tool_result|commandExecution|command_execution)"/.test(l)) return []; let d; try { d = JSON.parse(l); } catch { return []; }
    const x = d.params?.item || d.item; if (x) return /^(item\/completed|item\.completed)$/.test(d.method || d.type) ? rend(x.command || '', x.aggregatedOutput ?? x.aggregated_output) : [];
    const b = Array.isArray(d.message?.content) ? d.message.content : [], r = [];
    for (const y of b) { if (y.type === 'tool_use' && /^(Bash|PowerShell)$/.test(y.name) && y.input?.command) vues.set(y.id, y.input.command); else if (y.type === 'tool_result' && vues.has(y.tool_use_id)) { r.push(...rend(vues.get(y.tool_use_id), texte(y.content))); vues.delete(y.tool_use_id); } }
    return r;
  };
};
