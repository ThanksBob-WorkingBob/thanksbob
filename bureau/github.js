// La connexion GitHub de l'ordinateur, comme les autres outils de code : celle de GitHub CLI (gh) ou de Git, sinon une connexion dans le navigateur.
// Le mot de passe n'est jamais demandé ici. La page ne reçoit la clé qu'après un accord donné dans une fenêtre de l'ordinateur ou sur la page de GitHub.
import { execFile, spawn } from 'node:child_process';

const CLE = /^(github_pat_|gh[a-z]_)\w{20,}$/;
const CODE = /\b[A-Z0-9]{4}-[A-Z0-9]{4}\b/;
export const PAGE_CODE = 'https://github.com/login/device';

/** `ou` : dossier de travail neutre, pour qu'aucun projet ne règle Git à notre place. */
export function githubPC({ ou, ouvrir, demander, dire, temps = 300000 }) {
  let enCours = null;
  const env = plus => { const e = { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', GH_PROMPT_DISABLED: '1', NO_COLOR: '1', ...plus }; for (const k of ['GIT_ASKPASS', 'SSH_ASKPASS', 'ELECTRON_RUN_AS_NODE']) delete e[k]; return e; };
  /** Lance un programme. Rend { ok, t }, ou { absent } s'il n'est pas installé. */
  const lancer = (prog, args, { entree = '', plus = {}, delai = 15000, recu } = {}) => new Promise(fin => {
    const p = spawn(prog, args, { cwd: ou(), env: env(plus), windowsHide: true }); let t = '', fini = false;
    const clore = r => { if (fini) return; fini = true; clearTimeout(garde); if (enCours === p) enCours = null; fin(r); };
    const tuer = () => { if (process.platform === 'win32' && p.pid) execFile('taskkill', ['/pid', String(p.pid), '/T', '/F'], { windowsHide: true }, () => {}); else p.kill(); };
    const garde = setTimeout(() => { tuer(); clore({ ok: false, t: '' }); }, delai);
    if (recu) { enCours = p; p.arreter = tuer; }
    p.on('error', e => clore({ absent: e.code === 'ENOENT', ok: false, t: '' })); p.on('close', c => clore({ ok: c === 0, t }));
    p.stdout.on('data', d => { t += d; }); for (const s of [p.stdout, p.stderr]) s.on('data', d => recu?.(String(d)));
    p.stdin.on('error', () => {}); p.stdin.end(entree);
  });
  const DEMANDE = 'protocol=https\nhost=github.com\n\n';
  const valable = t => CLE.test(t || '') ? t : null;
  const deGh = async () => { const r = await lancer('gh', ['auth', 'token', '--hostname', 'github.com']); return { absent: r.absent, cle: r.ok ? valable(r.t.trim()) : null }; };
  const deGit = async o => { const r = await lancer('git', ['-c', 'core.askPass=', 'credential', 'fill'], { entree: DEMANDE, ...o }); return { absent: r.absent, t: r.t, cle: r.ok ? valable(/^password=(.*)$/m.exec(r.t)?.[1].trim()) : null }; };

  return {
    /** Rend la clé, ou null si la personne refuse. Lève « sansgithub » quand rien sur l'ordinateur ne sait se connecter. */
    async connecter() {
      enCours?.arreter();
      const [gh, git] = await Promise.all([deGh(), deGit()]), deja = gh.cle || git.cle;
      if (deja) return await demander() ? deja : null;
      if (!git.absent && /manager/i.test((await lancer('git', ['config', '--get-all', 'credential.helper'])).t)) {
        // Git pour Windows : il ouvre lui-même la page de GitHub, puis retient la connexion.
        dire({ attend: 1 });
        const r = await deGit({ plus: { GCM_INTERACTIVE: 'auto', GCM_GITHUB_AUTHMODES: 'browser' }, delai: temps, recu: () => {} });
        if (r.cle) { await lancer('git', ['credential', 'approve'], { entree: r.t.trim() + '\n\n' }); return r.cle; }
        if (gh.absent) return null;
      }
      if (gh.absent) throw new Error('sansgithub');
      let vu = '', montre = false;
      const r = await lancer('gh', ['auth', 'login', '--hostname', 'github.com', '--git-protocol', 'https', '--skip-ssh-key', '--web'], { delai: temps, recu: d => {
        vu += d; const c = !montre && CODE.exec(vu); if (c) { montre = true; dire({ code: c[0] }); ouvrir(PAGE_CODE); }
      } });
      return r.ok ? (await deGh()).cle : null;
    },
    arreter() { enCours?.arreter(); },
  };
}
