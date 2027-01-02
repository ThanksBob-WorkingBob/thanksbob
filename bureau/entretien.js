// Entretien de l'application : journal des erreurs, état de l'ordinateur, commande de terminal, travaux à étapes, versions des outils, texte d'une fenêtre.
import { execFile } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { cpus, freemem, homedir, release, totalmem, type } from 'node:os';
import { join } from 'node:path';

const WIN = process.platform === 'win32', refus = m => { throw new Error(m); };
const faire = (p, a, o = {}) => new Promise((ok, non) => execFile(p, a, { timeout: 20000, windowsHide: true, maxBuffer: 4e6, ...o }, (e, out) => e ? non(e) : ok(out)));

/** Le journal ne garde que les erreurs de l'application, un fichier par jour. Les adresses e-mail et ce qui ressemble à une clé en sont retirés. */
export const sansSecret = t => String(t).replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '…@…').replace(/\b(sk|pk|ghp|gho|github_pat|glpat|xox[a-z]|AKIA|Bearer)[-_ ]?[\w-]{12,}/gi, '$1…').replace(/([?&](?:key|token|code|access_token|secret)=)[^&\s]+/gi, '$1…');
export function journal(dossier) {
  const avant = console.error;
  console.error = (...a) => { avant(...a); try { mkdirSync(dossier, { recursive: true }); appendFileSync(join(dossier, new Date().toISOString().slice(0, 10) + '.log'), new Date().toISOString().slice(11, 19) + ' ' + sansSecret(a.map(x => x?.stack || x?.message || String(x)).join(' ')).slice(0, 4000) + '\n'); } catch {} };
}
/** Les journaux plus vieux que `jours`, celui d'aujourd'hui jamais. */
export const vieux = (noms, jours, t = Date.now()) => noms.filter(n => /^\d{4}-\d\d-\d\d\.log$/.test(n) && t - Date.parse(n.slice(0, 10)) > (jours + 1) * 864e5);

/** Compare deux versions « 1.2.10 (x) » : vrai si b est plus haute que a. */
export function plusNeuve(a, b) { const v = t => (/(\d+)\.(\d+)\.(\d+)/.exec(t || '') || []).slice(1).map(Number), x = v(a), y = v(b); if (x.length < 3 || y.length < 3) return false; for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return y[i] > x[i]; return false; }
const PAQUETS = { claude: '@anthropic-ai/claude-code', codex: '@openai/codex' };

/** Le petit programme « workingbob » : il ouvre le dossier où l'on se trouve. */
export const script = (prog, win) => win ? `@echo off\r\nsetlocal\r\nset "ELECTRON_RUN_AS_NODE="\r\nset "D=%~f1"\r\nif "%~1"=="" set "D=%CD%"\r\nstart "" "${prog}" "--dossier=%D%\\."\r\n`
  : `#!/bin/sh\nunset ELECTRON_RUN_AS_NODE\nD=$(cd "\${1:-.}" && pwd) || exit 1\nnohup '${prog.replace(/'/g, `'\\''`)}' "--dossier=$D" >/dev/null 2>&1 &\n`;

const EXEMPLE = `# Relire avant de publier

Chaque titre « ## » est une étape. Bob les fait l'une après l'autre, dans la même discussion.
{{sujet}} est demandé au départ.

## Comprendre
Lis les fichiers modifiés et résume ce qui change à propos de : {{sujet}}. Ne modifie rien.

## Vérifier
Cherche les erreurs et les cas oubliés, du plus grave au moins grave.

## Corriger
Corrige ce qui est grave, puis dis ce qu'il reste à faire.
`;

/** Le texte et les boutons d'une fenêtre, par les outils d'accessibilité de Windows. */
const LIRE = `$ErrorActionPreference='Stop';[Console]::OutputEncoding=[Text.Encoding]::UTF8;Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
$h=[IntPtr][long]$env:BOB_FENETRE;$r=[Windows.Automation.AutomationElement]::FromHandle($h);$w=[Windows.Automation.TreeWalker]::ContentViewWalker
$q=New-Object Collections.Queue;$q.Enqueue($r);$n=0;$t0=Get-Date
while($q.Count -and $n -lt 1500 -and ((Get-Date)-$t0).TotalSeconds -lt 6){$e=$q.Dequeue();$n++;try{if(-not $e.Current.IsPassword){$s=$e.Current.Name;$p=$null;if($e.TryGetCurrentPattern([Windows.Automation.ValuePattern]::Pattern,[ref]$p)){$v=$p.Current.Value;if($v -and $v -ne $s){$s="$s : $v"}};if($s){$s}};$c=$w.GetFirstChild($e);while($c){$q.Enqueue($c);$c=$w.GetNextSibling($c)}}catch{}}`;

/** ou() : dossier des données ; app, shell : Electron ; demander : fenêtre de l'ordinateur ; marches() : ce qui tourne ; permis() : la capture est acceptée. */
export function entretien({ L, app, shell, ou, demander, marches, permis }) {
  const J = () => join(ou(), 'journaux'), W = () => join(ou(), 'workflows'), noms = d => { try { return readdirSync(d); } catch { return []; } };
  const lieu = () => WIN ? join(process.env.LOCALAPPDATA || homedir(), 'WorkingBob', 'bin') : join(homedir(), '.local', 'bin'), cmd = () => join(lieu(), WIN ? 'workingbob.cmd' : 'workingbob');
  // Le PATH de la personne, dans Windows : lu et écrit entier, par PowerShell, pour ne rien couper.
  const chemin = async v => { if (WIN) await faire('powershell.exe', ['-NoProfile', '-Command', `$d=$env:BOB_LIEU;$p=@([Environment]::GetEnvironmentVariable('Path','User') -split ';' | ?{$_ -and $_ -ne $d});${v ? '$p+=$d;' : ''}[Environment]::SetEnvironmentVariable('Path',($p -join ';'),'User')`], { env: { ...process.env, BOB_LIEU: lieu() } }); };
  return {
    /** Ce qui tourne, ce que cela prend et les dernières erreurs. Rien ne part de l'ordinateur. */
    async diagnostics() {
      const l = noms(J()).filter(n => n.endsWith('.log')).sort(); let t = ''; try { t = l.length ? readFileSync(join(J(), l.at(-1)), 'utf8').slice(-12000) : ''; } catch {}
      return { version: app.getVersion(), electron: process.versions.electron, systeme: type() + ' ' + release() + ' ' + process.arch, coeurs: cpus().length, libre: freemem(), total: totalmem(), depuis: Math.round(process.uptime()), marches: marches(),
        proc: app.getAppMetrics().map(p => ({ k: p.type, n: p.name || p.serviceName || '', id: p.pid, cpu: Math.round(p.cpu.percentCPUUsage * 10) / 10, mem: (p.memory.workingSetSize || 0) * 1024 })), journaux: { n: l.length, o: l.reduce((a, n) => a + (statSync(join(J(), n), { throwIfNoEntry: false })?.size || 0), 0), t } };
    },
    async journauxvide(jours) { if (!Number.isInteger(jours) || jours < 0 || jours > 3650) refus('nom'); const l = vieux(noms(J()), jours); for (const n of l) rmSync(join(J(), n), { force: true }); return l.length; },

    /** La version installée est-elle la dernière ? Le numéro vient du registre public où l'éditeur la publie. */
    async clineuve(o, v) {
      if (!Object.hasOwn(PAQUETS, o)) refus('commande');
      const u = !app.isPackaged && /^http:\/\/127\.0\.0\.1:\d+$/.exec(process.env.WORKINGBOB_REGISTRE || '')?.[0] || 'https://registry.npmjs.org'; let d;
      try { const r = await fetch(`${u}/${PAQUETS[o]}/latest`, { signal: AbortSignal.timeout(15000) }); if (!r.ok) refus('reseau'); d = await r.json(); } catch { refus('reseau'); }
      return { v: String(d.version).slice(0, 40), neuve: plusNeuve(v, d.version) };
    },

    /** La commande « workingbob » : '' pour savoir où elle en est, 'pose', 'retire'. */
    async commande(quoi = '') {
      if (quoi === 'pose') {
        const prog = process.env.APPIMAGE || process.execPath; if (!app.isPackaged && !process.env.WORKINGBOB_DONNEES) refus('commande');
        if (!await demander({ message: L`Installer la commande « workingbob » ?`, detail: cmd() + '\n\n' + L`Tapée dans un terminal, elle ouvre dans Working Bob le dossier où vous êtes.`, oui: L`Installer` })) return null;
        if (existsSync(cmd()) && !/--dossier=/.test(readFileSync(cmd(), 'utf8'))) refus('existe');
        mkdirSync(lieu(), { recursive: true }); writeFileSync(cmd(), script(prog, WIN), { mode: 0o755 }); await chemin(true);
      } else if (quoi === 'retire' && existsSync(cmd()) && /--dossier=/.test(readFileSync(cmd(), 'utf8'))) { rmSync(cmd()); await chemin(false); }
      return { ou: cmd(), la: existsSync(cmd()), connu: WIN || (process.env.PATH || '').split(':').includes(lieu()) };
    },

    /** Les travaux à étapes : des fichiers Markdown, dans un dossier de l'application. */
    async workflows() { return noms(W()).filter(n => /\.md$/i.test(n) && !/[\\/\0-\x1f]/.test(n)).sort().slice(0, 100).flatMap(n => { try { const f = join(W(), n); return statSync(f).size > 200000 ? [] : [{ n: n.replace(/\.md$/i, ''), t: readFileSync(f, 'utf8') }]; } catch { return []; } }); },
    async workflowsdossier() { mkdirSync(W(), { recursive: true }); if (!noms(W()).some(n => /\.md$/i.test(n))) writeFileSync(join(W(), 'Relire avant de publier.md'), EXEMPLE); await shell.openPath(W()); return true; },

    /** Le texte d'une fenêtre de la liste (ecrans). Les mots de passe sont laissés. Seul Windows sait le donner sans autre réglage. */
    async textefenetre(id) {
      const h = /^window:(\d+):/.exec(String(id))?.[1]; if (!permis() || !h) refus('chemin'); if (!WIN) return '';
      return (await faire('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(LIRE, 'utf16le').toString('base64')], { env: { ...process.env, BOB_FENETRE: h } }).catch(() => '')).split(/\r?\n/).map(x => x.trim()).filter((x, i, l) => x && x !== l[i - 1]).join('\n').slice(0, 20000);
    },
  };
}
