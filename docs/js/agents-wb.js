// Les agents de Working Bob : une demande qui repart seule, ou quand la personne la lance, depuis n'importe où (discussion, menu « / », palette, voix, menus).
// L'IA propose, la personne crée : rien n'est enregistré ni lancé sans un clic. Les calculs sont dans taches.js.
import { L } from './langue.js';
import { ic } from './images.js';
import { esc } from './texte.js';
import { quand, rythme } from './fenetre.js';
import { aLancer, agentNomme, ditAgents, nomCourt, parleAgent, prochain } from './taches.js';

export function agentsWB(o, E, { regl }) {
  const { conv, dlg, shut, toast, draw, btn, fermerBtn } = o, liste = () => regl().taches || [];
  /** Range un agent, neuf ou modifié. Rend son numéro. */
  function poser(t) {
    const a = E.S.at ||= { d: true }, l = a.taches ||= []; let id = +t.id || Date.now(); if (!t.id) while (l.some(x => x.id === id)) id++;
    const x = { ...t, id }; if (x.q === 'main') { delete x.on; delete x.pr; } else { x.on = 1; x.pr = prochain(x); }
    const j = l.findIndex(y => y.id === id); j < 0 ? l.push(x) : l[j] = x; return id;
  }
  /** Ce que l'IA apprend, seulement si la discussion parle d'un agent. Jamais quand un agent vient de partir, ni pour un message venu d'une autre IA. */
  const concerne = (c, d) => o.wb() && !o.kid() && !d?.de && !(c.agent && c.ms.filter(g => g.me).length < 2) && c.ms.filter(g => g.me && !g.de).slice(-3).some(g => parleAgent(g.t));
  const dit = (c, d) => concerne(c, d) ? ditAgents(liste()) : '';

  // ---------- La carte sous une réponse ----------
  const depot = c => c?.gh ? c.gh.local ? { id: c.gh.local, d: c.gh.d } : { d: c.gh.d, b: c.gh.b || 'main' } : null;
  function vue(g, i) {
    return (g.ag || []).map((x, k) => {
      const fait = x.id && liste().find(t => t.id === x.id), deja = agentNomme(liste(), x.va || x.n), c = conv(), t = fait || (x.va ? deja : x);
      if (x.va && !t) return `<div class="agc"><p class="soft">${L`L’agent « ${esc(x.va)} » n’existe pas ou plus.`}</p></div>`;
      const p = fait || x.va ? t.p : depot(c), b = (a, n, alt) => `<button class="mini${alt ? '' : ' fort'}" data-a="${a}">${n}</button>`;
      return `<div class="agc"><div class="agt">${ic('horloge')}<span><b>${esc(t.n)}</b><span class="soft">${rythme(t)} · ${p ? esc(p.d) : L`Sans dépôt`}${t.on ? ' · ' + L`Prochain départ : ${quand(t.pr)}` : ''}</span></span>${fait ? `<em>${ic('ok')}${L`Créé`}</em>` : ''}</div>${fait ? '' : `<p class="agm">${esc(t.m)}</p>`}<div class="agb">${fait || x.va ? b('tachelance:' + t.id, L`Lancer maintenant`) + b('tacheneuve:' + t.id, L`Modifier`, 1) : b(`agcree:${i}:${k}:1`, deja ? L`Mettre à jour et lancer` : L`Créer et lancer`) + b(`agcree:${i}:${k}`, deja ? L`Mettre à jour` : L`Créer`, 1) + b(`agmodif:${i}:${k}`, L`Modifier`, 1)}</div>${!fait && !x.va && t.q !== 'main' ? `<p class="soft">${L`Il part tout seul tant que Working Bob est ouvert ; un départ manqué se rattrape à l’ouverture suivante.`}</p>` : ''}</div>`;
    }).join('');
  }
  const propose = (i, k) => { const g = conv()?.ms[+i], x = g?.ag?.[+k]; return x && !x.va ? { x, t: { n: x.n, m: x.m, q: x.q, h: x.h, j: x.j, x: x.x, ...depot(conv()) ? { p: depot(conv()) } : {}, ...agentNomme(liste(), x.n) ? { id: agentNomme(liste(), x.n).id } : {} } } : null; };

  // ---------- La liste, ouverte de partout ----------
  const rang = t => `<div class="rwl tache"><span><b>${esc(t.n)}</b><span class="soft">${rythme(t)}${t.p ? ' · ' + esc(t.p.d) : ''}</span></span><button class="mini" data-a="tachelance:${t.id}" aria-label="${L`Lancer ${esc(t.n)}`}">${L`Lancer`}</button><button class="mini" data-a="tacheneuve:${t.id}" aria-label="${L`Modifier ${esc(t.n)}`}">${L`Modifier`}</button></div>`;
  const actions = {
    agents() { const l = liste(); dlg(`<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${L`Agents`}</h1></div>${l.length ? `<div class="grp agl">${l.map(rang).join('')}</div>` : `<p class="soft">${L`Un agent refait une demande tout seul, à l’heure choisie, ou quand vous le lancez. Vous pouvez aussi le demander dans une discussion : « toutes les semaines, fais… ».`}</p>`}${btn('tacheneuve', L`Nouvel agent`)}${l.length ? btn('aggere', L`Gérer les agents`, 'alt') : fermerBtn()}`, 'feuille'); },
    aggere() { shut(); o.X.rg('taches'); },
    agcree(i, k, va) { const r = propose(i, k); if (!r) return; r.x.id = poser(r.t); draw(1); if (va) o.X.tachelance(r.x.id); else toast(L`Agent créé : ${r.t.n}`); },
    agmodif(i, k) { const r = propose(i, k); if (r) o.X.tacheneuve('', { ...r.t, fait: id => { r.x.id = id; } }); },
  };
  return {
    actions, vue, dit, poser, concerne, liste,
    /** Le menu « / » : la liste, puis chaque agent. */
    menu: () => [['agents', L`Voir, créer ou lancer un agent`, () => actions.agents()], ...liste().map(t => ['agent-' + nomCourt(t.n), L`Lance l’agent « ${t.n} »`, () => o.X.tachelance(t.id)])],
    /** Un message qui ne fait que lancer un agent n'a pas besoin d'une IA pour être compris. */
    direct(t) { if (!o.wb() || o.kid()) return null; return /^\/agents?$/.test(t.trim()) ? () => actions.agents() : (x => x && (() => o.X.tachelance(x.id)))(aLancer(t, liste())); },
  };
}
