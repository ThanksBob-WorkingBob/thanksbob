// Ce qu'une commande demandée par l'IA peut faire, pour ne demander l'accord que quand il compte (réglage « Accès de Bob », demande du propriétaire).
// Rien n'est lancé ici. La règle est à sens unique : ce qui n'est pas compris se demande. Une variable, une commande dans une commande ou un programme inconnu ne sont donc jamais « courants ».
// Limite connue : un programme du dépôt (node x.js, npm test) fait ce qu'il veut une fois lancé. Le point de retour rend les fichiers du dépôt, pas ceux d'ailleurs.
import { lstatSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';

/** 0 : lecture seule ; 1 : courante, dans le dépôt ; 2 : à demander. `r` dit pourquoi : efface, publie, internet, hors, inconnue. */
const LIT = { n: 0 }, COURANT = { n: 1 }, non = r => ({ n: 2, r }), INCONNUE = non('inconnue'), EFFACE = non('efface'), PUBLIE = non('publie'), INTERNET = non('internet'), HORS = non('hors');
// Ce qu'un outil refait tout seul : l'effacer ne perd rien.
const REFAIT = 'node_modules|dist|build|out|target|coverage|__pycache__|\\.next|\\.nuxt|\\.cache|\\.turbo|\\.pytest_cache|\\.parcel-cache|tmp', REFAITS = new RegExp(`^(${REFAIT})$`);
const DANGER = new RegExp(`\\b(sudo|doas|curl|wget|ssh|scp|sftp|rsync|shutdown|reboot|mkfs\\S*|dd|chown|killall|pkill|crontab|gh|aws|gcloud|kubectl|terraform|deploy|publish)\\b|\\brm\\s+(-\\w+\\s+)*-\\w*[rR]\\w*\\s+(?!["']?(\\./)?(${REFAIT})["']?/?(\\s|$|[;&|]))|\\brm\\b[^;&|\\n]*(\\.\\.|~|\\$|\\s/)|\\bgit\\s+(push|clean|reset\\s+--hard)|\\$HOME|\\beval\\b`);
// Du code écrit dans la commande elle-même (node -e, python -c) : seuls un calcul et l'affichage d'un texte simple passent. Une liste de mots interdits se contourne toujours ('chil'+'d_process').
const CALCUL = '[\\d\\s+\\-*/%().,]', TEXTE_SIMPLE = `'[\\w .,:!?-]*'|"[\\w .,:!?-]*"`, SIMPLE = new RegExp(`^(?:${CALCUL}+|\\s*(?:console\\.log|print)\\s*\\((?:${CALCUL}|${TEXTE_SIMPLE})*\\)\\s*;?\\s*)$`);
// Un programme du dépôt qui nomme un fichier de clés se demande : lancé, il pourrait l'écrire à l'écran, donc à l'IA.
const CLES = /['"`\/\\]\.env\b(?!\.(example|sample|template))|id_(rsa|dsa|ecdsa|ed25519)|\.(pem|p12|pfx|keystore)\b|\.ssh\b|\.(npmrc|netrc|pypirc|git-credentials)\b/i;
// Ce qui fait suivre les liens à une commande : elle peut alors sortir du dépôt sans qu'aucun mot ne le dise.
const SUIT = { grep: /^(-\w*[RS]|--deref)/, rg: /^(-\w*L|--follow)/, fd: /^(-\w*L|--follow)/, find: /^(-[HP]*L|-follow$)/, ls: /^(-\w*L|--deref|-[Ff][Oo][Ll])/, du: /^(-\w*[LD]|--deref)/, tree: /^-\w*l/, cp: /^(-\w*[LH]|--deref)/, diff: /^(-\w*r|--rec)/ }, MAX = 20000;
/** Une étoile, en règle. Large exprès : au moindre doute, tout correspond. */
const motif = x => x.includes('[') || x.split('*').length > 6 ? /^/ : new RegExp('^' + x.replace(/[.+^${}()|\]\\]/g, '\\$&').replace(/\*+/g, '.*').replace(/\?/g, '.') + '$', 'i');
const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?([/?#]|$)/i;

// Ce qui lance des commandes sans repasser ici : les hooks de Git, les réglages et hooks des outils d'IA, les serveurs MCP du dépôt, les actions de GitHub, les tâches de VS Code. Y écrire se demande.
const LANCEUR = /(^|[\\/])(\.git|\.claude|\.husky)([\\/]|$)|(^|[\\/])\.mcp\.json$|(^|[\\/])\.github[\\/]workflows([\\/]|$)|(^|[\\/])\.vscode[\\/]tasks\.json$/i;
/** Un fichier du dépôt qui lance des commandes tout seul. */
export const lanceur = p => LANCEUR.test(String(p ?? ''));

/** Coupe une commande en morceaux : { mots: [{ t, g, h, c }], redir: [{ t, e }] }. null : une forme qu'on ne sait pas lire à coup sûr. */
export function morceaux(cmd, dial = 'sh') {
  let c = String(cmd).replace(/\r\n/g, '\n');
  if (/[^\S \t\n]/.test(c)) return null;   // une espace insécable sépare des mots pour nous, pas pour le terminal
  if (dial === 'ps' && /[\u2013-\u2015\u2018-\u201f]/.test(c)) return null;   // PowerShell les lit comme des tirets et des guillemets
  // Un texte donné tel quel (<<'FIN') n'est lu par personne : il s'en va. Il n'est reconnu qu'ici, mot après mot, là où le terminal le reconnaît aussi :
  // entre guillemets ou après « # », « <<'FIN' » n'est qu'un texte, et les lignes qui suivent sont de vraies commandes.
  const l = [], textes = []; let mots = [], redir = [], m = null, vers = null, texte = false;
  /** La fin du texte annoncé par « << » : la place du dernier caractère de sa ligne de fin, ou -1. `de` : le début d'une ligne. */
  const finTexte = (de, mot, tabs) => { for (let d = de; d <= c.length;) { let f = c.indexOf('\n', d); if (f < 0) f = c.length; let ligne = c.slice(d, f); if (tabs) ligne = ligne.replace(/^\t+/, ''); if (ligne === mot) return f - 1; d = f + 1; } return -1; };
  const mot = () => m ||= { t: '', g: false, h: false, c: false };
  const fini = () => { if (!m) return true; if (vers) { redir.push({ t: m.t, g: m.g, h: m.h, e: vers === 'e' }); vers = null; } else mots.push(m); m = null; return true; };
  const coupe = () => { fini(); if (vers) return false; if (mots.length || redir.length) l.push({ mots, redir, texte }); mots = []; redir = []; texte = false; return true; };
  const etend = x => x !== undefined && /[\w{(@*#?!$-]/.test(x);
  for (let i = 0; i < c.length; i++) {
    const x = c[i], y = c[i + 1];
    if (x === '"') {
      const h = dial === 'sh' && /^"\$\(cat[ \t]*<<(-?)[ \t]*(['"])(\w+)\2[ \t]*\n/.exec(c.slice(i, i + 200));
      if (h) { const f = finTexte(i + h[0].length, h[3], h[1]), s = f < 0 ? null : /^\n?[ \t]*\)"/.exec(c.slice(f + 1)); if (!s) return null; mot().c = true; m.t += 'TEXTE'; i = f + s[0].length; continue; }
      mot().c = true; let ferme = false;
      for (i++; i < c.length; i++) {
        const z = c[i];
        if (z === '"') { ferme = true; break; } if (z === '\n' && textes.length) return null;
        if (dial === 'sh') { if (z === '`' || z === '$' && etend(c[i + 1])) return null; if (z === '\\' && /[$`"\\\n]/.test(c[i + 1] || '')) { i++; if (c[i] !== '\n') m.t += c[i]; continue; } }
        else if (dial === 'ps' ? /[$`]/.test(z) : /[%\n]/.test(z)) return null;
        m.t += z;
      }
      if (!ferme) return null; continue;
    }
    if (x === "'" && dial !== 'cmd') { const j = c.indexOf("'", i + 1); if (j < 0 || textes.length && c.slice(i, j).includes('\n')) return null; mot().c = true; m.t += c.slice(i + 1, j); i = j; continue; }
    if (x === '\\' && dial === 'sh') { if (y === undefined || y === '\n' && textes.length) return null; i++; if (y !== '\n') { mot().t += y; m.c = true; } continue; }
    if (x === '\n') { if (dial === 'cmd' || !coupe()) return null; for (const h of textes.splice(0)) { const f = finTexte(i + 1, h.mot, h.tabs); if (f < 0) return null; i = f; } continue; }
    if (/\s/.test(x)) { fini(); continue; }
    if (dial === 'sh' ? /[`(){}]/.test(x) || x === '$' && (etend(y) || /['"]/.test(y || '')) : dial === 'ps' ? /[$`(){}@%,]/.test(x) : /[%^(),;!]/.test(x)) return null;
    if (x === '#' && !m && dial !== 'cmd') { while (i + 1 < c.length && c[i + 1] !== '\n') i++; continue; }
    if (x === ';') { if (!coupe()) return null; continue; }
    if (x === '|') { if (!coupe()) return null; if (y === '|' || y === '&' && dial === 'sh') i++; continue; }
    if (x === '&' && y !== '>') { if (!coupe()) return null; if (y === '&') i++; continue; }
    if (x === '>' || x === '<' || x === '&') {
      if (x === '&') i++;
      if (m && /^[\d*]$/.test(m.t) && !m.c && x !== '&') m = null; else fini(); if (vers) return null;   // le numéro d'une sortie : 2>
      if (x === '<' && y === '<') { const h = dial === 'sh' && /^<<(-?)[ \t]*(['"])(\w+)\2/.exec(c.slice(i, i + 200)); if (!h) return null; textes.push({ mot: h[3], tabs: !!h[1] }); texte = true; i += h[0].length - 1; continue; }
      if (x === '<') { if (y === '>' || y === '(' || y === '&') return null; vers = 'l'; continue; }
      if (c[i + 1] === '>' || c[i + 1] === '|') i++;
      if (/^&?[|!]/.test(c.slice(i + 1))) return null;   // zsh (Mac) : « >! fichier » écrit dans fichier, bash dans « ! »
      if (c[i + 1] === '&') { const d = /^&[012](?=[\s;|&)]|$)/.exec(c.slice(i + 1)); if (!d) return null; i += d[0].length; continue; }
      vers = 'e'; continue;
    }
    if (/[*?[]/.test(x)) mot().g = true;
    if (x === '~' && (!m || /[=:]$/.test(m.t))) mot().h = true;
    mot().t += x;
  }
  return coupe() && !textes.length ? l : null;
}

const vraiDe = (P, f) => { let d = f, reste = ''; for (let i = 0; i < 80; i++) { try { return P.join(realpathSync(d), reste); } catch { try { if (lstatSync(d).isSymbolicLink()) return null; } catch {} } const h = P.dirname(d); if (h === d) return f; reste = P.join(P.basename(d), reste); d = h; } return null; };   // null : un lien qui ne mène nulle part encore
const lireFichier = f => { try { const s = statSync(f); return s.isFile() && s.size < 400000 ? readFileSync(f, 'utf8') : null; } catch { return null; } };

/** `racines` : les dossiers ouverts, le premier est celui où la commande part. `dial` : sh, cmd (Windows) ou ps (PowerShell). */
export function juger(cmd, { racines, dial = 'sh', P = path, lire = lireFichier, vrai = f => vraiDe(P, f) } = {}, prof = 0) {
  const l = morceaux(cmd, dial); if (!l || prof > 2) return INCONNUE; if (!l.length) return LIT;
  const vraies = racines.map(vrai);
  let ici = racines[0], pire = LIT;
  const dans = (d, f) => { if (!d) return false; const x = P.relative(d, f); return x === '' || x !== '..' && !x.startsWith('..' + P.sep) && !P.isAbsolute(x); };
  const ou = t => P.resolve(ici, t);
  const dehors = f => { const v = vrai(f); return !v || !vraies.some(d => dans(d, v)); }, lien = f => { try { return lstatSync(f).isSymbolicLink(); } catch { return false; } };
  const contenu = d => { try { return readdirSync(d, { withFileTypes: true }); } catch { return []; } };
  /** Un lien qui sort du dépôt, quelque part là-dessous : pour les commandes qui suivent les liens. Trop de fichiers pour le savoir : oui. */
  const fuit = l => { const vus = new Set(), pile = [...l]; let reste = MAX; while (pile.length) { const d = vrai(pile.pop()); if (!d || !vraies.some(r => dans(r, d))) return true; if (vus.has(d)) continue; vus.add(d); for (const e of contenu(d)) { if (!--reste) return true; if (e.isDirectory() || e.isSymbolicLink()) pile.push(P.join(d, e.name)); } } return false; };
  /** Un mot qui désigne un endroit hors des dossiers ouverts. */
  const sort = w => {
    if (w.h || dial === 'ps' && /^\w{2,}:(?!\/\/)/.test(w.t)) return true; const t = w.t; if (!t || /^[a-z][a-z\d+.-]+:\/\//i.test(t) || t === '/dev/null' || dial !== 'sh' && /^nul$/i.test(t)) return false;
    const f = ou(t); if (!racines.some(d => dans(d, f))) return true;
    // Morceau par morceau, comme le système : « lien/../x » part de l'endroit où mène le lien, pas du dépôt, et une étoile peut tomber sur un lien.
    let ids = [P.isAbsolute(t) ? P.parse(f).root : ici], reste = MAX;
    for (const x of t.split(P.sep === '\\' ? /[\\/]+/ : /\/+/)) {
      if (!x || x === '.' || P.isAbsolute(t) && /^[a-z]:$/i.test(x)) continue;
      if (x === '..') { if (ids.some(lien)) return true; ids = ids.map(d => P.dirname(d)); continue; }
      if (w.g && x.includes('***')) return true;   // zsh y descend aussi dans les liens
      if (!w.g || !/[*?[]/.test(x)) { ids = ids.map(d => P.join(d, x)); continue; }
      const re = motif(x), suite = [];
      for (const pile = [...ids]; pile.length;) {
        const d = pile.pop(); if (dehors(d)) return true; if (x === '**') suite.push(d);
        for (const e of contenu(d)) {
          if (!--reste) return true; const g = P.join(d, e.name);
          if (x === '**' && e.isDirectory()) pile.push(g);
          if (re.test(e.name)) { if (e.isSymbolicLink() && dehors(g)) return true; suite.push(g); }
        }
      }
      ids = [...new Set(suite)];
    }
    return ids.some(dehors);
  };
  // Ce que la commande vient d'écrire elle-même : le lancer ensuite se demande, car le contenu relu serait l'ancien.
  // Un dossier compte pour ce qu'il contient (cp x/a.sh .), et les majuscules pour rien : Windows et Mac les confondent.
  const ecrits = new Set(), note = a => { for (const w of a) if (!opt(w)) ecrits.add(ou(w.t).toLowerCase()); }, vientDe = f => [...ecrits].some(d => dans(d, f.toLowerCase()));
  const opt = w => !w.c && w.t.startsWith('-') && w.t !== '-' || w.c && /^-/.test(w.t) || dial === 'cmd' && /^\/[a-z?]{1,2}(:[\w-]*)?$/i.test(w.t);
  /** Ce qu'un mot peut cacher comme chemin : lui-même, ce qui suit « = », ce qui est collé à une option. */
  const chemins = w => { const e = w.t.indexOf('='), r = []; if (!opt(w)) r.push(w); if (e > 0) r.push({ ...w, t: w.t.slice(e + 1) }); if (opt(w)) { const c = /^-+\w+?[:=]?((?:\/|\.\.|~|[a-z]:[\\/]).*)$/i.exec(w.t); if (c) r.push({ ...w, t: c[1], h: c[1][0] === '~' }); } return r; };
  const GIT = LANCEUR, git = w => GIT.test(w.t) || [ou(w.t), vrai(ou(w.t))].some(f => f && [...racines, ...vraies].some(d => d && dans(d, f) && GIT.test(P.relative(d, f))));
  const horsDe = a => a.some(w => chemins(w).some(sort));
  /** La destination est dans un dossier qu'un outil refait (dist, tmp…) : ce qu'on y déplace s'efface ensuite sans demander. */
  const versRefait = a => { const v = a.filter(w => !opt(w)).at(-1); if (!v) return false; const f = ou(v.t), d = racines.find(x => dans(x, f)); return !!d && P.relative(d, f).split(/[\\/]+/).some(x => REFAITS.test(x)); };

  const PROG = {
    // ---------- Git ----------
    git(a) {
      let i = 0, d = ici; const retour = ici;
      for (; i < a.length && opt(a[i]); i++) { if (/^(--no-pager|-P)$/.test(a[i].t)) continue; if (a[i].t === '--version') return LIT; if (a[i].t === '-C' && a[i + 1]) { if (sort(a[++i])) return HORS; d = ou(a[i].t); continue; } return INCONNUE; }
      const s = a[i]?.t, r = a.slice(i + 1), o = r.filter(opt).map(w => w.t), n = r.filter(w => !opt(w)), a1 = n[0]?.t; if (!s) return LIT;
      ici = d;
      try {
        const sansTexte = /^(commit|tag|merge|stash|notes)$/.test(s) ? r.filter((w, k) => !(k && /^(-\w*m|--message)$/.test(r[k - 1].t)) && !/^--message=/.test(w.t)) : /^(log|shortlog|rev-list)$/.test(s) ? r.filter((w, k) => !/^--(grep|author|format|pretty|since|until|date)/.test(w.t) && !(k && /^(--(grep|author|format|since|until|date)|-S|-G)$/.test(r[k - 1].t)) && !/^-[SGL]/.test(w.t)) : s === 'grep' ? r.filter(w => w !== n[0]) : r;
        if (horsDe(sansTexte)) return HORS; if (r.some(w => w.t.includes('::'))) return INCONNUE;
        const o1 = x => o.some(y => x.test(y));
        if (/^(status|log|diff|show|rev-parse|ls-files|ls-tree|blame|describe|shortlog|cat-file|merge-base|rev-list|name-rev|grep|count-objects|for-each-ref|show-ref|check-ignore|diff-tree|diff-index)$/.test(s)) return o1(/^--ou/) || s === 'grep' && o1(/^(--op|-[a-z]*O)/) ? INCONNUE : LIT;
        if (s === 'reflog') return !a1 || a1 === 'show' ? LIT : EFFACE;
        if (s === 'branch') return !o1(/^(?!(-[arv]+|--(all|remotes|list|show-current|verbose|merged|no-merged|contains)(=.*)?)$)/) && (!n.length || o1(/^--(list|merged|no-merged|contains)/)) ? LIT : o.every(x => /^(-d|-m|--delete|--move|--track|-t|--no-track|-q)$/.test(x)) ? COURANT : EFFACE;
        if (s === 'tag') return !n.length && o.every(x => /^(-l|--list|-n\d*)$/.test(x)) || o1(/^(-l|--list)$/) ? LIT : o.every(x => /^(-a|-m|-am|--annotate|--message(=.*)?)$/.test(x)) ? COURANT : EFFACE;
        if (s === 'remote') return !a1 && o.every(x => /^(-v|--verbose)$/.test(x)) || a1 === 'get-url' ? COURANT : INCONNUE;
        if (s === 'config') return /^--get$/.test(o[0] || '') && o.length === 1 && n.length === 1 && /^user\.(name|email)$/.test(a1) ? LIT : INCONNUE;
        if (s === 'worktree') return a1 === 'list' ? LIT : a1 === 'add' && !o1(/^(-\w*[fB]|--f)/) ? COURANT : EFFACE;
        if (s === 'stash') return /^(list|show)$/.test(a1 || '') ? LIT : !a1 || /^(push|save|pop|apply)$/.test(a1) ? COURANT : EFFACE;
        if (s === 'mv' && versRefait(n)) return EFFACE;
        if (/^(add|commit|mv|init)$/.test(s)) return s === 'init' && o1(/^--(te|se)/) || s === 'mv' && o1(/^(-\w*f|--f)/) ? INCONNUE : COURANT;
        if (/^(merge|cherry-pick|revert)$/.test(s)) return o1(/^(-s|--str|-X)/) ? INCONNUE : COURANT;
        if (s === 'switch') return o1(/^(--f|--di|-\w*[fC])/) ? EFFACE : COURANT;
        if (s === 'checkout') return r.some(w => w.t === '--') || o1(/^(?!(-b|-q|--quiet|--track|-t|--detach)$)/) || !n.length || n.length > (o1(/^-b$/) ? 2 : 1) || !o1(/^-b$/) && n.some(w => w.g || w.t === '.' || existe(ou(w.t))) ? EFFACE : COURANT;
        if (s === 'restore') return o1(/^(--staged|-S)$/) && o.every(x => /^(--staged|-S|-q|--quiet)$/.test(x)) ? COURANT : EFFACE;
        if (s === 'reset') return o.every(x => /^(--soft|--mixed|-q|--quiet|--)$/.test(x)) ? COURANT : EFFACE;
        if (s === 'rm') return o.includes('--cached') || o.every(x => /^(-q|--quiet|--)$/.test(x)) && n.length <= 5 && !n.some(w => w.g) && n.every(w => lire(ou(w.t)) !== null) ? COURANT : EFFACE;
        if (/^(fetch|pull)$/.test(s)) return o.every(x => /^(--all|--tags|--no-tags|--prune|-p|--ff-only|--rebase|--no-rebase|--no-edit|-q|--quiet|-v|--verbose|--depth=\d+|--autostash)$/.test(x)) && n.every(w => /^[\w./-]+$/.test(w.t)) ? COURANT : INCONNUE;
        if (/^(push|send-email|request-pull)$/.test(s)) return PUBLIE; if (/^(clone|submodule|lfs)$/.test(s)) return INTERNET;
        return /^(clean|rebase|gc|prune|filter-branch|filter-repo|update-ref)$/.test(s) ? EFFACE : INCONNUE;
      } finally { ici = retour; }
    },
    // ---------- Node et ses paquets ----------
    node(a) {
      if (a.length === 1 && /^(-v|--version)$/.test(a[0].t)) return LIT;
      for (let i = 0; i < a.length; i++) {
        const t = a[i].t;
        if (!opt(a[i])) return horsDe(a.slice(i)) ? HORS : lance(ou(a[i].t));
        if (/^(-e|-p|-pe|--eval|--print)$/.test(t)) return a[i + 1] && SIMPLE.test(a[i + 1].t) && !horsDe(a.slice(i + 2)) ? COURANT : INCONNUE;
        if (t === '--test' && !a.slice(i).some(w => opt(w) && !/^--(test|experimental-[\w-]+|no-warnings)/.test(w.t))) return horsDe(a.slice(i + 1)) ? HORS : COURANT;
        if (!/^(-c|--check|--watch|--no-warnings|--enable-source-maps|--trace-[\w-]+|--experimental-[\w-]+|--max-old-space-size=\d+|--input-type=module)$/.test(t)) return INCONNUE;
      }
      return INCONNUE;
    },
    npm(a, nom) {
      if (a.length === 1 && /^(-v|--version)$/.test(a[0].t)) return LIT;
      if (a[0] && opt(a[0]) && !/^(-s|--silent)$/.test(a[0].t)) return INCONNUE; if (a[0] && opt(a[0])) a = a.slice(1);
      let s = a[0]?.t, r = a.slice(1); if (!s) return nom === 'npm' ? LIT : INTERNET;   // « yarn » et « pnpm » seuls installent
      if (/^(exec|x|dlx)$/.test(s)) return PROG.npx(r);
      if (/^(publish|deploy|login|logout|adduser|token|owner|access|dist-tag|unpublish|deprecate|version|release)$/.test(s)) return PUBLIE;
      if (/^(ls|list|ll|outdated|why|explain|fund)$/.test(s)) return r.some(opt) && r.some(w => /^(-g|--global|--prefix|--location)/.test(w.t)) ? HORS : COURANT;
      if (/^(i|install|in|ci|clean-install|add|update|up|upgrade|link|rebuild|audit|create|init|import|patch|dedupe|cache|store|global|set|config|get|uninstall|remove|rm|un|prune)$/.test(s)) return /^(set|config|get|cache|store)$/.test(s) ? INCONNUE : INTERNET;
      const k = /^(run|run-script|rum)$/.test(s) ? r[0]?.t : /^(test|t|tst|start)$/.test(s) ? s.replace(/^t(st)?$/, 'test') : nom === 'npm' ? null : s; if (k === null) return INCONNUE; if (k === undefined) return LIT;
      if (k === r[0]?.t) r = r.slice(1); const fin = r.findIndex(w => w.t === '--'), av = fin < 0 ? r : r.slice(0, fin);
      if (av.some(w => opt(w) && !/^(-s|--silent|-w|--workspace(=.*)?|--workspaces|--if-present|--watch|--run|--coverage|--ci|--fix)$/.test(w.t))) return INCONNUE;
      const pj = P.join(ici, 'package.json'), p = vientDe(pj) ? '?' : lire(pj); let sc = {}; try { sc = JSON.parse(p || '{}').scripts || {}; } catch { return INCONNUE; }
      if (!/^(run|run-script|rum|test|t|tst|start)$/.test(s) && !sc[k]) return INCONNUE;
      if (/(^|[:_-])(publish|deploy|release|push|upload)([:_-]|$)/i.test(k)) return PUBLIE;
      return [sc['pre' + k], sc[k], sc['post' + k]].some(x => typeof x === 'string' && DANGER.test(x)) ? INCONNUE : horsDe(r) ? HORS : COURANT;
    },
    npx(a) {
      while (a[0] && /^(-y|--yes|--no-install|--no)$/.test(a[0].t)) a = a.slice(1);
      const k = a[0]?.t; if (!k || opt(a[0]) || !/^[\w.-]+$/.test(k)) return INTERNET;
      return ['', '.cmd'].some(x => existe(P.join(racines[0], 'node_modules', '.bin', k + x))) ? outil(a.slice(1), k) : INTERNET;
    },
    python(a) {
      const t = a[0]?.t; if (a.length === 1 && /^(-V|--version)$/.test(t)) return LIT;
      if (t === '-c') return a[1] && SIMPLE.test(a[1].t) && !horsDe(a.slice(2)) ? COURANT : INCONNUE;
      if (t === '-m') { const k = a[1]?.t, r = a.slice(2); if (k === 'pip') return PROG.pip(r); return /^(pytest|unittest|json\.tool|venv|compileall|py_compile|mypy|black|ruff|flake8|isort|pylint|coverage|doctest)$/.test(k || '') ? horsDe(r) ? HORS : COURANT : INCONNUE; }
      if (!t || opt(a[0]) && t !== '-u') return INCONNUE; if (t === '-u') a = a.slice(1);
      return !a.length || opt(a[0]) ? INCONNUE : horsDe(a) ? HORS : lance(ou(a[0].t));
    },
    pip: a => /^(list|show|freeze|check)$/.test(a[0]?.t || '') ? COURANT : INTERNET,
    script: a => !a.length || opt(a[0]) ? /^(-v|--version)$/.test(a[0]?.t || '') ? LIT : INCONNUE : horsDe(a) ? HORS : lance(ou(a[0].t)),
    sh(a) {
      if (a.length === 2 && /^-l?c$/.test(a[0].t)) return juger(a[1].t, { racines: [ici, ...racines], dial: 'sh', P, lire, vrai }, prof + 1);
      if (a[0]?.t === '-n') a = a.slice(1); if (!a.length || opt(a[0])) return INCONNUE; return horsDe(a) ? HORS : lance(ou(a[0].t), true);
    },
    // ---------- Fichiers ----------
    rm(a) {
      const o = a.filter(opt), n = a.filter(w => !opt(w)); if (!n.length || o.some(w => !/^-[fivdrR]+$|^--$/.test(w.t))) return EFFACE;
      if (n.some(w => w.g)) return EFFACE; if (n.some(sort)) return HORS; const rec = o.some(w => /[rR]/.test(w.t));
      return n.length > 5 || n.some(w => racines.some(d => ou(w.t) === d) || (rec || lire(ou(w.t)) === null && existe(ou(w.t))) && !REFAITS.test(P.basename(ou(w.t)))) ? EFFACE : COURANT;
    },
    chmod: a => a.length > 1 && /^([ugoa]*\+x|[67][0-7][0-7])$/.test(a[0].t) && !a.some((w, i) => i && (opt(w) || w.g)) ? horsDe(a.slice(1)) ? HORS : COURANT : INCONNUE,
    ecrit: a => a.some(w => /^--(ta|su|ba)/.test(w.t)) ? INCONNUE : horsDe(a) ? HORS : (note(a), COURANT),
    sed(a) {
      const s = [], n = []; let p = false, i = false, e = false;
      for (let k = 0; k < a.length; k++) { const t = a[k].t; if (opt(a[k])) { if (t === '-n') p = true; else if (/^-i(\.\w+)?$/.test(t)) { i = true; if (a[k + 1]?.t === '') k++; } else if (t === '-e' && a[k + 1]) { e = true; s.push(a[++k].t); } else if (!/^-[Er]$/.test(t)) return INCONNUE; } else n.push(a[k]); }
      if (!e && n.length) s.push(n.shift().t); if (i) note(n); if (!s.length || horsDe(n)) return s.length ? HORS : INCONNUE;
      return s.every(x => /^(\d+|\$)(,(\d+|\$))?[pd]$/.test(x) || /^(\d+(,(\d+|\$))?)?s([/|#,@:!])(?:\\.|(?!\4)[^\\\n])*\4(?:\\.|(?!\4)[^\\\n])*\4[gIip\d]*$/.test(x)) ? i ? COURANT : LIT : INCONNUE;
    },
    awk(a) {
      while (a[0] && opt(a[0])) { if (/^-F.+$/.test(a[0].t)) a = a.slice(1); else if (/^-[Fv]$/.test(a[0].t)) a = a.slice(2); else return INCONNUE; }
      return !a.length || /system|getline|[|>@]|ENVIRON|ARGV|ARGC|\/inet/.test(a[0].t) ? INCONNUE : horsDe(a.slice(1)) ? HORS : LIT;
    },
    jq(a) { const n = a.filter(w => !opt(w)); return a.some(w => opt(w) && !/^-[a-zA-Z]*$|^--(raw-output|compact-output|slurp|arg|exit-status|null-input|sort-keys)$/.test(w.t)) || a.some(w => /^-\w*[fL]/.test(w.t)) || !n.length || /\benv\b|\$ENV|input_filename|\binclude\b|\bimport\b/i.test(n[0].t) ? INCONNUE : horsDe(n.slice(1)) ? HORS : LIT; },
    find: a => a.some(w => w.t === '-delete') ? EFFACE : a.some(w => /^-(exec|ok|fprint|fls)/.test(w.t)) ? INCONNUE : horsDe(a.filter((w, i) => !(i && /^-(i?name|i?path|i?regex|i?wholename)$/.test(a[i - 1].t)))) ? HORS : LIT,
    grep(a) { const e = a.some(w => /^(-\w*[ef]$|--(regexp|file))/.test(w.t)), i = a.findIndex(w => !opt(w)); return a.some(w => /^--(pre|hostname-bin)($|=)/.test(w.t)) ? INCONNUE : horsDe(e ? a : a.filter((w, k) => k !== i)) ? HORS : LIT; },
    curl: a => { const n = a.filter(w => !opt(w)); return n.length && n.every(w => LOCAL.test(w.t)) && a.every(w => !opt(w) || /^(-[sSiIfv]+|--(silent|show-error|fail|head|include))$/.test(w.t)) ? COURANT : INTERNET; },
  };
  const existe = f => { try { lstatSync(f); return true; } catch { return lire !== lireFichier && lire(f) !== null; } };
  /** Un outil de fabrication ou de vérification : il travaille dans le dépôt, avec les réglages du dépôt. */
  const outil = (a, nom) => {
    const s = a.find(w => !opt(w))?.t || '';
    if (/^(publish|deploy|release|release:\w+|upload|push|login|logout|sync|site-deploy)$/i.test(s)) return PUBLIE;
    if (/^(install|add|get|update|upgrade|fetch|download|global|pub|package|restore|tool|new|migrate|db)$/.test(s)) return INTERNET;
    if (nom === 'go' && a.some(w => /@/.test(w.t) || /^-(exec|toolexec|overlay|modfile)/.test(w.t)) || nom === 'cargo' && a.some(w => /^--(config|git)/.test(w.t))) return INTERNET;
    return horsDe(a) ? HORS : COURANT;
  };
  /** Un script du dépôt : ce qu'il contient est relu, car il en dit plus que son nom. */
  const lance = (f, sh) => { const t = vientDe(f) ? null : lire(f); if (t === null || CLES.test(t)) return INCONNUE; return (sh || /\.(sh|bash|zsh|bat|cmd|ps1)$/i.test(f) || /^#!.*\b(ba|z|da|k)?sh\b/.test(t)) && !/^(gradlew|mvnw)(\.\w+)?$/.test(P.basename(f)) && DANGER.test(t) ? INCONNUE : COURANT; };
  const lit = (a, mauvais) => mauvais && a.some(w => mauvais.test(w.t)) ? INCONNUE : horsDe(a) ? HORS : LIT, OUTILS = /^(tsc|eslint|prettier|stylelint|biome|jest|vitest|mocha|ava|c8|nyc|playwright|cypress|webpack|vite|rollup|esbuild|parcel|next|nuxt|astro|svelte-check|turbo|nx|pytest|mypy|ruff|black|flake8|isort|pylint|tox|coverage|cargo|go|gofmt|rustc|rustfmt|gcc|g\+\+|cc|c\+\+|clang|clang\+\+|make|cmake|ninja|dotnet|mvn|gradle|rspec|rubocop|rake|phpunit|phpstan|javac|java|swift|swiftc|flutter|dart|shellcheck|markdownlint)$/;

  const un = ({ mots, redir, texte }) => {
    for (const w of redir) { if (sort(w)) return HORS; if (w.e && (git(w) || w.g)) return INCONNUE; }
    note(redir.filter(w => w.e));
    const ecrit = redir.some(w => w.e && !/^(\/dev\/null|nul)$/i.test(w.t));
    let a = mots; while (a[0] && !a[0].c && a[0].t === '!') a = a.slice(1);
    while (a[0] && dial === 'sh' && /^[A-Za-z_]\w*=/.test(a[0].t)) { if (!/^(NODE_ENV|CI|FORCE_COLOR|NO_COLOR|PORT|TZ|LANG|LC_ALL|HOST|PYTHONDONTWRITEBYTECODE|RUST_BACKTRACE)=[\w.:-]*$/.test(a[0].t)) return INCONNUE; a = a.slice(1); }
    while (a[0]?.t === 'time' || a[0]?.t === 'timeout' && /^\d+[smh]?$/.test(a[1]?.t || '')) a = a.slice(a[0].t === 'time' ? 1 : 2);
    if (!a.length) return ecrit ? COURANT : LIT; const w = a[0]; if (w.g || w.h || opt(w)) return INCONNUE;
    let k = w.t; a = a.slice(1); if (dial !== 'sh' || P.sep === '\\') k = k.toLowerCase().replace(/\.(exe|cmd|bat)$/, '');
    const r = (() => {
      const suit = SUIT[/^[ef]grep$/.test(k) ? 'grep' : /^(dir|gci|get-childitem)$/.test(k) ? 'ls' : k]; if (suit && a.some(x => suit.test(x.t)) && fuit([ici, ...a.filter(x => !opt(x)).map(x => ou(x.t)).filter(existe)])) return HORS;
      if (/[\\/]/.test(k)) return sort(w) ? HORS : horsDe(a) ? HORS : lance(ou(w.t));
      if (k === 'cd' || k === 'chdir' || k === 'set-location') { if (dial === 'cmd') a = a.filter(x => !/^\/d$/i.test(x.t)); if (a.length !== 1 || opt(a[0]) || a[0].t === '-' || sort(a[0])) return HORS; if (a[0].g || git(a[0])) return INCONNUE; ici = ou(a[0].t); return LIT; }
      if (/^(echo|printf|write-output|write-host|true|false|sleep|start-sleep|:)$/.test(k)) return a.some(x => x.h) ? HORS : k === 'printf' && a[0]?.t === '-v' ? INCONNUE : LIT;
      if (k === 'set' && dial === 'sh') return a.length && a.every(x => /^[-+][euxo]+$|^pipefail$/.test(x.t)) ? LIT : INCONNUE;
      if (/^(ls|dir|gci|get-childitem|cat|type|gc|get-content|head|tail|wc|stat|du|df|pwd|get-location|which|where|whoami|date|uname|basename|dirname|realpath|readlink|diff|cmp|comm|cut|tr|nl|test|\[|column|md5sum|sha1sum|sha256sum|shasum|test-path|get-item|measure-object|select-object|findstr)$/.test(k)) return lit(k === 'tr' || k === 'cut' || k === 'findstr' ? a.filter((x, i) => k !== 'tr' && !(k === 'findstr' && x === a.find(y => !opt(y)))) : a, k === 'date' ? /^(-\w*s|--s)/ : null);
      if (k === 'sort') return dial === 'sh' ? lit(a, /^(-\w*[oT]|--(o|com|te|files0))/) : INCONNUE; if (k === 'uniq') return a.filter(x => !opt(x)).length > 1 ? INCONNUE : lit(a); if (k === 'tree') return lit(a, /^-\w*o/); if (k === 'file') return lit(a, /^(-\w*C|--com)/); if (k === 'fd') return lit(a, /^(-\w*[xX]|--exec)/);
      if (/^(grep|egrep|fgrep|rg)$/.test(k)) return PROG.grep(a); if (/^(awk|gawk|mawk)$/.test(k)) return PROG.awk(a);
      if (/^(npm|pnpm|yarn|bun)$/.test(k)) return k === 'bun' && /\.\w+$/.test(a[0]?.t || '') ? PROG.script(a) : PROG.npm(a, k); if (/^(npx|bunx)$/.test(k)) return PROG.npx(a);
      if (/^(python[\d.]*|py)$/.test(k)) return PROG.python(a); if (/^pip[\d.]*$/.test(k)) return PROG.pip(a); if (/^(bash|sh|zsh|dash)$/.test(k)) return dial === 'sh' ? PROG.sh(a) : INCONNUE;
      if (/^(tsx|ts-node|ruby|php|perl)$/.test(k)) return PROG.script(a); if (/^(git|node|sed|jq|find|curl|rm|chmod)$/.test(k)) return k === 'find' && dial !== 'sh' ? INCONNUE : PROG[k](a);
      if (/^(cp|mv)$/.test(k) && a.some(x => /^(-\w*t|--(ta|pa))/.test(x.t))) return INCONNUE;   // la destination n'est plus le dernier mot
      if (/^(cp|copy)$/.test(k)) {   // copier vers un dossier écrit à travers les liens qui y sont déjà
        const n = a.filter(x => !opt(x)), v = n.length > 1 ? n.at(-1) : null, rec = a.some(x => opt(x) && /^(-\w*[aRr]|--(rec|arc))/.test(x.t));
        if (v && !sort(v) && (rec || a.some(x => x.g) ? fuit((rec ? n : [v]).map(x => x.g ? P.dirname(ou(x.t.slice(0, x.t.search(/[*?[]/)) + 'x')) : ou(x.t)).filter(existe)) : n.slice(0, -1).some(x => dehors(P.join(ou(v.t), P.basename(ou(x.t))))))) return HORS;
      }
      if (/^(mv|move)$/.test(k) && versRefait(a)) return EFFACE;
      if (/^(mkdir|md|touch|cp|copy|mv|move|tee)$/.test(k)) return a.some(git) ? INCONNUE : PROG.ecrit(a);
      if (/^(rmdir|rd|del|erase|unlink|remove-item|ri|shred|truncate)$/.test(k)) return EFFACE;
      if (/^(gh|glab|vercel|netlify|firebase|wrangler|fly|flyctl|heroku|twine|docker|aws|gcloud|az|kubectl|terraform|ssh|scp|rsync)$/.test(k)) return PUBLIE;
      if (/^(wget|brew|apt|apt-get|dnf|yum|pacman|snap|winget|choco|scoop|gem|bundle|composer|poetry|uv|uvx|pipx|conda|rustup|nvm|corepack|invoke-webrequest|iwr|invoke-restmethod|irm)$/.test(k)) return INTERNET;
      if (/^(sudo|su|doas|chown|mount|systemctl|launchctl|reg|schtasks|crontab)$/.test(k)) return HORS;
      return OUTILS.test(k) ? a.length === 1 && /^(-v|-V|--version)$/.test(a[0].t) ? LIT : outil(a, k) : INCONNUE;
    })();
    if (r.n === 1 && a.some(x => chemins(x).some(git))) return INCONNUE;
    if (texte && r.n < 2 && !/^(cat|tee|git|wc|head|tail|grep|egrep|fgrep|rg|sed|tr|cut|sort|uniq|nl|jq|column)$/.test(k)) return INCONNUE;
    return r.n === 0 && ecrit ? COURANT : r;
  };
  for (const x of l) { const r = un(x); if (r.n === 2) return r; if (r.n > pire.n) pire = r; }
  return pire;
}
