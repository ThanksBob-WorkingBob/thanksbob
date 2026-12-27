// Lecture des réponses des moteurs de recherche (web.js). Chaque fonction rend [{ t: titre, u: adresse, d: date, x: extrait }].
// Les moteurs changent parfois la forme de leurs réponses : auMieux() sait en lire d'autres que celle prévue.

/** Exa : des blocs « Title: … URL: … », séparés par « --- ». */
export const lireExa = t => t.split(/\n+---\n+(?=Title: )/).map(b => ({ t: /^Title: (.*)$/m.exec(b)?.[1], u: /^URL: (.*)$/m.exec(b)?.[1], d: /^Published: (\d{4}-\d\d-\d\d)/m.exec(b)?.[1], x: b.split(/^(?:Highlights|Text):\s*$/m)[1] || '' }));

/** Parallel : du JSON, { results: [{ title, url, publish_date, excerpts }] }. */
export const lireParallel = t => JSON.parse(t).results.map(r => ({ t: r.title, u: r.url, d: /^\d{4}-\d\d-\d\d/.exec(r.publish_date || '')?.[0], x: (r.excerpts || []).join('\n') }));

const adresse = /https?:\/\/[^\s<>"')\]]+/;
const jour = v => /\d{4}-\d\d-\d\d/.exec(typeof v === 'string' ? v : '')?.[0];
const texteDe = v => Array.isArray(v) ? v.filter(x => typeof x === 'string').join('\n') : typeof v === 'string' ? v : '';

// Du JSON, quelle que soit la profondeur : on garde les objets qui ont une adresse et du texte.
function depuisJson(o, l = [], niveau = 0) {
  if (!o || typeof o !== 'object' || niveau > 6) return l;
  if (Array.isArray(o)) { for (const x of o) depuisJson(x, l, niveau + 1); return l; }
  const u = [o.url, o.link, o.href, o.source].find(v => typeof v === 'string' && adresse.test(v));
  const x = ['excerpts', 'highlights', 'text', 'snippet', 'summary', 'content', 'description'].map(k => texteDe(o[k])).find(Boolean);
  if (u && x) l.push({ t: texteDe(o.title ?? o.name) || u, u, d: jour(o.publish_date ?? o.published_date ?? o.publishedDate ?? o.date), x });
  else for (const v of Object.values(o)) depuisJson(v, l, niveau + 1);
  return l;
}

// Du texte : un résultat par bloc, un bloc par adresse.
function depuisTexte(t) {
  const blocs = t.split(/\n\s*(?:-{3,}|\*{3,}|={3,})\s*\n|\n(?=(?:Title|Titre)\s*:)|\n(?=#{1,4} )|\n(?=\d{1,2}[.)] )/);
  return blocs.map(b => {
    const u = adresse.exec(b)?.[0].replace(/[.,;:]+$/, '');
    if (!u) return null;
    const lignes = b.split('\n').map(l => l.trim()).filter(Boolean);
    const lien = /\[([^\]]+)\]\(https?:/.exec(b)?.[1];
    const titre = /^(?:Title|Titre)\s*:\s*(.+)$/im.exec(b)?.[1] || lien || lignes.find(l => !adresse.test(l))?.replace(/^(?:#{1,4}|\d{1,2}[.)]|[-*•])\s*/, '').replace(/\*\*/g, '') || u;
    const x = lignes.filter(l => !/^(?:Title|Titre|URL|Link|Lien|Source|Published|Date|Author|Auteur)\s*:/i.test(l) && !/^(?:Highlights|Text|Excerpts?)\s*:\s*$/i.test(l) && l.replace(/^(?:#{1,4}|\d{1,2}[.)]|[-*•])\s*/, '').replace(/\*\*/g, '') !== titre && !l.includes('[' + titre + '](') && l.replace(adresse, '').replace(/[[\]()\s]/g, '').length > 3).join('\n');
    return { t: titre.trim(), u, d: jour(/^(?:Published|Date)\s*:\s*(.+)$/im.exec(b)?.[1]), x };
  }).filter(Boolean);
}

/** Lit une réponse dont la forme n'est pas celle attendue : JSON s'il y en a, sinon texte. */
export function auMieux(t) {
  const debut = t.search(/[[{]/);
  if (debut >= 0) for (const fin of [t.length, t.lastIndexOf('}') + 1, t.lastIndexOf(']') + 1]) {
    try { const l = depuisJson(JSON.parse(t.slice(debut, fin))); if (l.length) return l; } catch {}
  }
  return depuisTexte(t);
}

/** Les résultats d'un moteur : sa forme habituelle d'abord, la lecture large si elle ne donne rien. */
export function lire(prevue, t) {
  let l = [];
  try { l = prevue(t).filter(x => x.u && x.x); } catch {}
  return l.length ? l : auMieux(t);
}
