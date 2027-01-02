// Travail de nuit : confier un projet à un serveur de la personne, qui continue quand l'ordinateur est fermé.
// Tout passe par le programme ssh de l'ordinateur, avec les clés de la personne : Working Bob n'en lit et n'en garde aucune.
// Sur le serveur, chaque travail a son dossier, ~/.workingbob/travaux/<id> : le message, une copie du projet, ce que l'IA a dit, puis ses changements.
import { spawn } from 'node:child_process';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdtemp, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { args, lireClaude, lireCodex } from './cli.js';

export const LIMITE = 5e8;   // taille d'une copie de projet, dans un sens ou dans l'autre
const refus = (m, dit) => { throw Object.assign(new Error(m), { dit }); };
const ID = /^[a-f0-9]{12}$/;
/** « nom@adresse » ou un nom écrit dans ~/.ssh/config. Rien qui puisse passer pour une option de ssh. */
export const adresse = (h, p) => {
  if (typeof h !== 'string' || h.length > 200 || !/^([a-z_][\w.-]*@)?([a-z\d][\w.-]*|\[[a-f\d:]+\])$/i.test(h)) refus('adresse');
  if (p && !(Number.isInteger(+p) && +p > 0 && +p < 65536)) refus('adresse');
  return [...p ? ['-p', String(+p)] : [], h.replace(/[[\]]/g, '')];
};
/** Ce que ssh a répondu, en un mot que l'application sait expliquer. */
export const panne = t => /host key verification|identification has changed/i.test(t) ? 'empreinte' : /permission denied|too many authentication/i.test(t) ? 'cle'
  : /resolve hostname|timed out|refused|no route|unreachable|closed by|reset by/i.test(t) ? 'injoignable' : 'serveur';

// Une commande lancée par ssh ne lit pas toujours les réglages du terminal : les endroits habituels de Claude Code et de Codex sont ajoutés.
const DEBUT = `umask 077; export NO_COLOR=1 PATH="$HOME/.local/bin:$HOME/.npm-global/bin:/usr/local/bin:/opt/homebrew/bin:$PATH"; for d in "$HOME"/.nvm/versions/node/*/bin; do [ -d "$d" ] && PATH="$PATH:$d"; done; T="$HOME/.workingbob/travaux"\n`;
const VOIR = `echo nom=$(uname -n); command -v git >/dev/null && echo git=1
command -v claude >/dev/null && echo claude=$(claude --version </dev/null 2>/dev/null | head -n 1) && claude auth status </dev/null >/dev/null 2>&1 && echo claudeok=1
command -v codex >/dev/null && echo codex=$(codex --version </dev/null 2>/dev/null | head -n 1) && codex login status </dev/null >/dev/null 2>&1 && echo codexok=1
[ -r /proc/meminfo ] && echo mem=$(awk '/MemTotal/ { print $2 }' /proc/meminfo)
# Un serveur tout neuf installe encore ses outils
[ -d /var/lib/cloud/instance ] && [ ! -f /var/lib/cloud/instance/boot-finished ] && echo prepare=1
exit 0`;
const q = t => `'${String(t).replace(/'/g, `'\\''`)}'`;
/** Le programme qui travaille sur le serveur, sans l'ordinateur. Le message arrive par l'entrée, jamais dans la ligne de commande. */
export const programme = (id, outil, modele, base) => `#!/bin/sh
cd "$(dirname "$0")" || exit 1
${DEBUT}M="$PWD"; [ -f cles ] && { set -a; . ./cles; set +a; rm -f cles; }; finir() { echo "$1" > "$M/fin.neuf"; mv "$M/fin.neuf" "$M/fin"; exit; }
trap 'finir 143' TERM INT
G="git -c user.name=Bob -c user.email=bob@localhost -c commit.gpgsign=false -c core.hooksPath=/dev/null"
{ git init -q projet && cd projet && git fetch -q "$M/depot.bundle" refs/bob/${id}:refs/heads/bob && git checkout -q bob; } 2>> "$M/erreurs" || finir 90
printf '%s\\n' node_modules .venv venv __pycache__ .env '.env.*' >> .git/info/exclude
command -v timeout >/dev/null && D="timeout 12h" || D=
$D ${outil} ${args(outil, { modele, ecrit: true }).map(q).join(' ')} < "$M/message" > "$M/sortie" 2>> "$M/erreurs" &
P=$!; trap 'kill $P 2>/dev/null; finir 143' TERM INT; wait $P; C=$?
{ $G add -A; $G diff --cached --quiet || $G commit -q --no-verify -m "Bob"; } 2>> "$M/erreurs"
[ "$(git rev-parse HEAD)" = ${base} ] || { git update-ref refs/bob/${id} HEAD && git bundle create -q "$M/retour.neuf" refs/bob/${id} ^${base} 2>> "$M/erreurs" && mv "$M/retour.neuf" "$M/retour.bundle"; } || C=91
finir $C
`;
const ETAT = ids => `for i in ${ids.join(' ')}; do d="$T/$i"
if [ ! -d "$d" ]; then e=absent; elif [ -f "$d/fin" ]; then e=fini; elif [ -f "$d/pid" ] && kill -0 "$(cat "$d/pid")" 2>/dev/null; then e=marche; elif [ -f "$d/fin" ]; then e=fini; else e=coupe; fi
echo "$i $e $(cat "$d/fin" 2>/dev/null || echo -) $([ -f "$d/retour.bundle" ] && echo 1 || echo 0) $(tail -c 60000 "$d/sortie" 2>/dev/null | base64 | tr -d '\\n') . $(tail -c 1500 "$d/erreurs" 2>/dev/null | base64 | tr -d '\\n')"
done`;

/** Une ligne d'état → { id, e: 'marche' | 'fini' | 'rate' | 'coupe' | 'absent', change, r (ce que l'IA a dit), m (l'erreur) }. */
export function lireEtat(ligne, outil) {
  const [id, e, code, change, ...x] = ligne.split(' '); if (!ID.test(id || '')) return null;
  const p = x.indexOf('.'), clair = t => Buffer.from(t || '', 'base64').toString('utf8'), lire = outil === 'codex' ? lireCodex : lireClaude;
  let r = '', m = '', o = '';
  for (const l of clair(x.slice(0, p)[0]).split('\n')) { const d = l.trim() && lire(l); if (!d) continue; if (d.dernier) r = d.dernier; if (d.r) r = d.r; if (d.e) m = d.e; if (d.o) o = d.o.at(-1); }
  const rate = e === 'fini' && (code !== '0' || !!m);
  return { id, e: rate ? 'rate' : e, change: change === '1', r: r.slice(0, 6000), o: e === 'marche' ? o : '', m: rate || e === 'coupe' ? (m || clair(x[p + 1]).trim().split('\n').slice(-3).join(' ')).slice(0, 400) : '' };
}

/** `git(dossier, arguments, options)` est celui d'atelier.js. `conf(h)` : le fichier de réglages SSH d'un serveur loué depuis Working Bob, sinon rien. */
export function serveur({ git, conf = () => '' }) {
  const ssh = (h, p, script, { entree, sortie, delai = 40000 } = {}) => new Promise((ok, non) => {
    // Le script voyage en base 64 : aucun interpréteur, des deux côtés, n'y change une lettre.
    const cmd = `sh -c 'eval "$(echo ${Buffer.from(DEBUT + script).toString('base64')} | base64 -d)"'`;
    const s = spawn('ssh', ['-T', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', '-o', 'ServerAliveInterval=15', '-o', 'StrictHostKeyChecking=accept-new', '-o', 'ForwardAgent=no', '-o', 'ClearAllForwardings=yes', ...conf(h) ? ['-F', conf(h)] : [], ...adresse(h, p), cmd], { windowsHide: true });
    let t = '', err = '', n = 0, f = null, clos = false;
    const fin = e => { if (clos) return; clos = true; clearTimeout(tt); e ? non(e) : ok(t); };
    const rate = (m, dit) => { s.kill(); fin(Object.assign(new Error(m), { dit })); };
    const tt = setTimeout(() => rate('injoignable'), delai);
    if (sortie) { f = createWriteStream(sortie); f.on('error', () => rate('ecriture')); s.stdout.on('data', d => { if ((n += d.length) > LIMITE) rate('gros'); }); s.stdout.pipe(f); }
    else { s.stdout.setEncoding('utf8'); s.stdout.on('data', d => { if ((t += d).length > 2e7) rate('gros'); }); }
    s.stderr.setEncoding('utf8'); s.stderr.on('data', d => { err = (err + d).slice(-3000); });
    s.stdin.on('error', () => {});
    s.on('error', e => fin(new Error(e.code === 'ENOENT' ? 'sansssh' : 'serveur')));
    s.on('close', c => { const suite = () => c === 0 ? fin() : fin(Object.assign(new Error(c === 255 ? panne(err) : 'serveur'), { dit: err.trim().split('\n').slice(-3).join('\n').slice(0, 400) })); f && !f.closed ? f.on('close', suite) : suite(); });
    if (entree) createReadStream(entree).on('error', () => rate('serveur')).pipe(s.stdin); else s.stdin.end();
  });
  const temporaire = async f => { const d = await mkdtemp(join(tmpdir(), 'bob-nuit-')); try { return await f(d); } finally { await rm(d, { recursive: true, force: true }).catch(() => {}); } };
  const numero = id => ID.test(id || '') ? id : refus('commande');

  /** L'état du projet, fichiers pas encore enregistrés compris, dans un commit à part. La branche et les fichiers de la personne ne bougent pas. */
  async function photo(r, id, d) {
    if (await realpath((await git(r, ['rev-parse', '--show-toplevel'])).trim()) !== r) refus('sousdossier');
    const index = { env: { GIT_INDEX_FILE: join(d, 'index') }, long: 1 }, moi = ['-c', 'user.name=Bob', '-c', 'user.email=bob@localhost', '-c', 'commit.gpgsign=false'];
    const tete = (await git(r, ['rev-parse', '--verify', '-q', 'HEAD']).catch(() => '')).trim();
    if (tete) await git(r, ['read-tree', 'HEAD'], index);
    // Les fichiers nouveaux partent aussi, sauf ceux qui ressemblent à une clé ou à des mots de passe.
    await git(r, ['add', '-A', '--', '.', ...['.env', '.env.*', '*.pem', '*.key', '*.p12', '*.pfx', '*.jks', '*.keystore', 'id_rsa*', 'id_dsa*', 'id_ecdsa*', 'id_ed25519*', '.npmrc', '.netrc', '.pypirc', '.git-credentials', 'credentials', 'credentials.json', 'secret.*', 'secrets.*'].map(x => ':(exclude,glob,icase)**/' + x)], index);
    const arbre = (await git(r, ['write-tree'], index)).trim();
    const c = tete && (await git(r, ['rev-parse', 'HEAD^{tree}'])).trim() === arbre ? tete : (await git(r, [...moi, 'commit-tree', arbre, ...tete ? ['-p', tete] : [], '-m', 'Travail en cours'])).trim();
    await git(r, ['update-ref', 'refs/bob/' + id, c]); return c;
  }
  const oublier = async (r, id) => { for (const x of [id, id + '-fait']) await git(r, ['update-ref', '-d', 'refs/bob/' + x]).catch(() => {}); };

  return {
    /** Ce qu'il y a sur le serveur : { nom, git, claude, claudeok, codex, codexok, mem, prepare }. */
    async voir(h, p) {
      const t = await ssh(h, p, VOIR), r = {};
      for (const l of t.split('\n')) { const m = /^(nom|git|claude|claudeok|codex|codexok|mem|prepare)=(.*)$/.exec(l.trim()); if (m) r[m[1]] = m[2].slice(0, 80); }
      if (!r.nom) refus('serveur'); return r;
    },
    /** Envoie la copie du projet et le message, puis lance l'IA. Rend dès qu'elle travaille. */
    async confier(h, p, id, outil, r, message, modele = '', cles = {}) {
      numero(id); adresse(h, p); if (!['claude', 'codex'].includes(outil) || typeof message !== 'string' || !message.trim() || message.length > 100000) refus('commande');
      try {
        await temporaire(async d => {
          const base = await photo(r, id, d), f = join(d, 'depot.bundle');
          await git(r, ['bundle', 'create', f, 'refs/bob/' + id], { long: 1 });
          if ((await stat(f)).size > LIMITE) refus('gros');
          const l = programme(id, outil, modele, base), g = join(d, 'message'); await writeFile(g, message);
          await ssh(h, p, `mkdir -p "$T" && mkdir "$T/${id}" && cat > "$T/${id}/depot.bundle"`, { entree: f, delai: 1800000 });
          // Les clés que la personne envoie à ce serveur (coffre-pont.js, `pourServeur`) : par l'entrée, dans un fichier à elle seule, effacé dès que le travail commence.
          if (Object.keys(cles).length) { const k = join(d, 'cles'); await writeFile(k, Object.entries(cles).map(([n, v]) => `${n}=${q(v)}\n`).join(''), { mode: 0o600 }); await ssh(h, p, `cd "$T/${id}" && umask 077 && cat > cles`, { entree: k }); }
          await ssh(h, p, `cd "$T/${id}" && cat > message && echo ${Buffer.from(l).toString('base64')} | base64 -d > lance.sh && { command -v setsid >/dev/null && S=setsid || S=; $S nohup sh ./lance.sh </dev/null >/dev/null 2>&1 & echo $! > pid; }`, { entree: g });
        });
      } catch (e) { await oublier(r, id); await ssh(h, p, `rm -rf "$T/${id}"`).catch(() => {}); throw e; }
    },
    /** Où en sont ces travaux. `l` : [[id, outil]]. */
    async etat(h, p, l) {
      if (!Array.isArray(l) || !l.length || l.length > 50) refus('commande');
      const o = new Map(l.map(([id, x]) => [numero(id), x])), t = await ssh(h, p, ETAT([...o.keys()]));
      return t.split('\n').map(x => lireEtat(x, o.get(x.split(' ')[0]))).filter(Boolean);
    },
    /** Rapporte les changements dans le dossier, sans rien enregistrer dans Git. S'ils ne vont plus avec les fichiers d'ici, ils restent dans une branche. */
    async rapporter(h, p, id, r) {
      numero(id);
      return temporaire(async d => {
        const f = join(d, 'retour.bundle'), g = join(d, 'changements'), fait = `refs/bob/${id}-fait`;
        await ssh(h, p, `cat "$T/${id}/retour.bundle"`, { sortie: f, delai: 1800000 });
        await git(r, ['fetch', '-q', '--no-tags', '--no-recurse-submodules', f, `+refs/bob/${id}:${fait}`], { long: 1 });
        const l = (await git(r, ['diff', '--name-only', '-z', '--no-renames', 'refs/bob/' + id, fait])).split('\0').filter(Boolean);
        await git(r, ['diff', '--binary', '--full-index', '--no-ext-diff', '--no-textconv', '--no-color', '--no-renames', '--output=' + g, 'refs/bob/' + id, fait], { long: 1 });
        let branche = '';
        if (l.length) try { await git(r, ['apply', '--whitespace=nowarn', g], { long: 1 }); }
        catch (e) { branche = 'bob/' + id; await git(r, ['branch', '-f', branche, fait]); }
        await oublier(r, id); await ssh(h, p, `rm -rf "$T/${id}"`).catch(e => console.error(e));
        return { l: l.slice(0, 500), branche };
      });
    },
    /** Arrête un travail et efface sa copie sur le serveur. `r` : le dossier, s'il est encore là. */
    async effacer(h, p, id, r) {
      numero(id);
      await ssh(h, p, `d="$T/${id}"; if [ -f "$d/pid" ] && [ ! -f "$d/fin" ]; then x=$(cat "$d/pid"); kill -TERM -- "-$x" 2>/dev/null || kill "$x" 2>/dev/null; sleep 1; kill -KILL -- "-$x" 2>/dev/null; fi; rm -rf "$d"`);
      if (r) await oublier(r, id);
    },
  };
}
