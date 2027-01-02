// Les clés écrites en clair dans les fichiers .env d'un dépôt : trouvées par du code ordinaire, jamais par une IA. Seuls leurs noms sortent d'ici.
import { chmodSync, existsSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FICHIER = /^\.env(\.(?!example$|sample$|template$|dist$|defaults$)[\w.-]{1,40})?$/, SAUTE = new Set(['node_modules', '.git', 'dist', 'build', 'out', 'target', 'vendor', 'coverage', '.venv', 'venv', '__pycache__', '.next', '.nuxt', '.cache', '.bob-prepare']);
const LIGNE = /^(\s*(?:export\s+)?([A-Za-z_]\w{0,100})\s*=\s*)(.*?)(\r?)$/;
const SECRET = /(^|_)(API_?KEY|KEY|TOKEN|SECRET|PASSWORD|PASSWD|PASS|PWD|CREDENTIALS?|PRIVATE|DSN|WEBHOOK(_URL)?|DATABASE_URL|DB_URL|MONGO(DB)?_URI|REDIS_URL|CONNECTION_STRING)(_|$)/i;
const PUBLIQUE = /PUBLIC|PUBLISHABLE|_KEY_ID$|KEYCLOAK_URL|TOKEN_(TTL|EXPIR|LIFETIME|URL)|PASSWORD_MIN|SECRET_NAME/i, FAUSSE = /^(|x{3,}|\*{3,}|\.{3,}|<.*>|\[.*\]|\{\{.*\}\}|\$\{.*\}|change[-_ ]?me|your[-_ ].*|votre[-_ ].*|todo|example|secret|password|test|dev|null|undefined|true|false|none|\d{1,6})$/i;
/** La valeur d'une ligne, sans ses guillemets ni sa remarque. */
const valeur = t => { const m = /^(["'`])((?:\\.|(?!\1).)*)\1/.exec(t.trim()); if (m) return m[1] === '"' ? m[2].replace(/\\n/g, '\n').replace(/\\(["\\$])/g, '$1') : m[2]; return t.replace(/\s+#.*$/, '').trim(); };
/** Un texte .env → [[NOM, valeur]] de ce qui ressemble à une clé. Une adresse avec un mot de passe dedans en est une, quel que soit son nom. */
export function clesDe(t) {
  const l = []; for (const x of String(t).split('\n')) {
    const m = LIGNE.exec(x); if (!m || /^\s*#/.test(x)) continue; const v = valeur(m[3]);
    if (/^["'`]/.test(m[3].trim()) && !/^(["'`])(?:\\.|(?!\1).)*\1/.test(m[3].trim())) continue;   // une valeur sur plusieurs lignes : elle reste où elle est, la moitié d'une clé ne vaut rien
    if (FAUSSE.test(v) || v.length < 6 || PUBLIQUE.test(m[2])) continue;
    if (SECRET.test(m[2]) && !/^https?:\/\/(localhost|127\.)/.test(v) || /^[a-z][\w+.-]*:\/\/[^/\s:@]*:[^@\s]+@/i.test(v)) l.push([m[2], v]);
  } return l;
}
/** Le même texte, ces clés sans leur valeur. Le nom reste : le programme sait encore ce qu'il lui faut. */
export const sansCles = (t, noms) => { const s = new Set(noms), c = new Map(clesDe(t)); return String(t).split('\n').map(x => { const m = LIGNE.exec(x); return m && !/^\s*#/.test(x) && s.has(m[2]) && c.has(m[2]) ? m[1].trimEnd() + m[4] : x; }).join('\n'); };
/** Les fichiers .env d'un dossier, jusqu'à trois dossiers de profondeur. */
export function fichiersEnv(r) {
  const l = [], va = (d, pre, n) => { let t; try { t = readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const x of t) if (x.isFile() && FICHIER.test(x.name)) { if (l.length < 40) l.push(pre + x.name); } else if (x.isDirectory() && n && !SAUTE.has(x.name) && (!x.name.startsWith('.') || n === 3)) va(join(d, x.name), pre + x.name + '/', n - 1); };
  va(r, '', 3); return l;
}
export const lireEnv = (r, f) => { try { const c = join(r, f); return statSync(c).size < 500000 ? readFileSync(c, 'utf8') : ''; } catch { return ''; } };
/** Retire ces clés d'un fichier, d'un seul geste : il est entier avant comme après. Aucune copie n'en est gardée. */
export function effacerDe(r, f, noms) {
  const c = join(r, f); if (!existsSync(c)) return 0; const t = readFileSync(c, 'utf8'), n = sansCles(t, noms); if (n === t) return 0;
  writeFileSync(c + '.bob-part', n, { mode: 0o600 }); try { chmodSync(c + '.bob-part', statSync(c).mode & 0o777); } catch {} renameSync(c + '.bob-part', c); return 1;
}
