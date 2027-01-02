// Les langues ne sont pas dans l'application (demande du propriétaire) : elle ne contient que le français. Chacune se télécharge quand elle sert,
// une fois, depuis la version publiée dont l'application vient, et seulement si son empreinte est celle notée à la fabrication (langues.json).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const CODES = ['en', 'es', 'de', 'ja', 'ko'];
const net = t => t.replace(/\r\n/g, '\n');   // un même texte, qu'il vienne de Windows ou de Linux
export const empreinte = t => createHash('sha256').update(net(t)).digest('hex');
/** Les empreintes des langues d'un dossier docs/. */
export const releve = docs => Object.fromEntries(CODES.map(l => [l, empreinte(readFileSync(join(docs, 'js', 'langues', l + '.js'), 'utf8'))]));

/** `docs` : le dossier de l'application, s'il a les langues ; `lieu` : où garder les téléchargées ; `sources` : (langue) => adresses, dans l'ordre ; `fetch`. */
export function langues({ docs, lieu, empreintes, sources, fetch }) {
  const fait = new Map(), place = l => join(lieu, `${l}-${(empreintes[l] || '').slice(0, 16)}.js`), ici = l => docs && join(docs, 'js', 'langues', l + '.js');
  const age = f => { try { return statSync(join(lieu, f)).mtimeMs; } catch { return 0; } };
  const gardees = l => { try { return readdirSync(lieu).filter(f => f.startsWith(l + '-') && f.endsWith('.js')).sort((a, b) => age(b) - age(a)); } catch { return []; } };
  const exacte = l => { const f = ici(l); if (f && existsSync(f)) return f; try { return empreinte(readFileSync(place(l), 'utf8')) === empreintes[l] ? place(l) : ''; } catch { return ''; } };
  async function chercher(l) {
    // Une copie d'une version d'avant dépanne : on attend moins longtemps.
    const delai = gardees(l).length ? 4000 : 20000;
    for (const u of sources(l)) try {
      const r = await fetch(u, { signal: AbortSignal.timeout(delai) }); if (!r.ok) throw new Error('HTTP ' + r.status);
      const t = net(await r.text()); if (empreinte(t) !== empreintes[l]) throw new Error('empreinte');
      mkdirSync(lieu, { recursive: true }); writeFileSync(place(l) + '.part', t); renameSync(place(l) + '.part', place(l));
      // Deux copies par langue sont gardées : celle de cette version, et celle d'avant (une version que l'on vient de quitter peut encore tourner).
      for (const f of gardees(l).slice(2)) rmSync(join(lieu, f), { force: true });
      return true;
    } catch (e) { console.error('langue', l, u, e.message); }
    return false;
  }
  return {
    /** Télécharge la langue si elle manque. Vrai si elle est là, à la bonne version. */
    async pret(l) {
      if (l === 'fr' || !CODES.includes(l)) return l === 'fr'; if (exacte(l)) return true;
      if (!fait.has(l)) fait.set(l, chercher(l).finally(() => fait.delete(l)));
      return fait.get(l);
    },
    /** Le fichier de la langue, ou celui d'une version d'avant, ou rien. */
    lire(l) { if (!CODES.includes(l)) return ''; const f = exacte(l) || gardees(l).map(f => join(lieu, f))[0]; try { return f ? readFileSync(f, 'utf8') : ''; } catch { return ''; } },
    /** Celles qui sont déjà sur l'ordinateur. */
    presentes: () => ['fr', ...CODES.filter(exacte)],
  };
}
/** Le dictionnaire d'un fichier de langue, lu comme du JSON : rien n'est exécuté. */
export const dictionnaire = t => { try { return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch { return {}; } };
