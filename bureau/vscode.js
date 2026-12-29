// Les réglages de VS Code, de Cursor ou de VSCodium sur cet ordinateur. Lus seulement après l'accord de la personne, jamais changés.
import { existsSync } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve, sep } from 'node:path';

const refus = m => { throw new Error(m); };
export const EDITEURS = { code: ['VS Code', 'Code', '.vscode'], cursor: ['Cursor', 'Cursor', '.cursor'], codium: ['VSCodium', 'VSCodium', '.vscode-oss'], insiders: ['VS Code Insiders', 'Code - Insiders', '.vscode-insiders'] };
const lire = async (f, max = 2e6) => { try { return (await stat(f)).size > max ? '' : await readFile(f, 'utf8'); } catch { return ''; } };
/** Le JSON de VS Code admet commentaires et virgules de trop. */
const json = t => { try { return JSON.parse(t); } catch { try { return JSON.parse(t.replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m, s) => s || '').replace(/,(\s*[}\]])/g, '$1')); } catch { return null; } } };

/** oui({ message, detail, oui }) : la fenêtre d'accord ; L : les textes. `maison` et `plateforme` : pour les essais. */
export const vscode = ({ oui, L, maison = homedir(), plateforme = process.platform, env = process.env }) => {
  const ou = n => plateforme === 'win32' ? join(env.APPDATA || join(maison, 'AppData', 'Roaming'), n, 'User') : plateforme === 'darwin' ? join(maison, 'Library', 'Application Support', n, 'User') : join(env.XDG_CONFIG_HOME || join(maison, '.config'), n, 'User');
  /** Le fichier de couleurs du thème choisi, s'il vient d'une extension installée. */
  async function theme(d, nom) {
    if (!nom) return null; const base = join(maison, d, 'extensions');
    for (const x of (await readdir(base).catch(() => [])).slice(0, 500)) { const p = json(await lire(join(base, x, 'package.json'))), t = p?.contributes?.themes?.find?.(y => y && (y.id === nom || y.label === nom)); if (!t || typeof t.path !== 'string') continue; const f = resolve(base, x, t.path); if (!f.startsWith(resolve(base, x) + sep)) return null; const j = json(await lire(f)); return j ? { type: /vs$|light/i.test(t.uiTheme || '') && !/dark|black/i.test(t.uiTheme || '') ? 'light' : 'dark', colors: Object.fromEntries(Object.entries(j.colors || {}).filter(([, v]) => typeof v === 'string').slice(0, 800)) } : null; } return null;
  }
  return {
    /** Les éditeurs trouvés : [{ k, nom }]. Rien n'est lu. */
    async vsliste() { return Object.entries(EDITEURS).filter(([, [, n]]) => existsSync(ou(n))).map(([k, [nom]]) => ({ k, nom })); },
    /** Ses réglages, ses touches, son thème et les noms de ses extensions. null : la personne refuse. */
    async vslire(k) {
      const e = Object.hasOwn(EDITEURS, k) && EDITEURS[k]; if (!e || !existsSync(ou(e[1]))) refus('absent'); const d = ou(e[1]);
      if (!await oui({ message: L`Reprendre vos réglages de ${e[0]} ?`, detail: L`Working Bob lit ses réglages, ses raccourcis, son thème et la liste de ses extensions. Il n’y change rien.`, oui: L`Reprendre` })) return null;
      const reglages = await lire(join(d, 'settings.json')), nom = json(reglages)?.['workbench.colorTheme'];
      const l = json(await lire(join(maison, e[2], 'extensions', 'extensions.json'), 2e7)); return { nom: e[0], reglages, touches: await lire(join(d, 'keybindings.json')), theme: await theme(e[2], nom), extensions: (Array.isArray(l) ? l : []).map(x => x?.identifier?.id).filter(x => typeof x === 'string').slice(0, 300) };
    },
  };
};
