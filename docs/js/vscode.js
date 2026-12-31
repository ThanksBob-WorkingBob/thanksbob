// Reprendre ses réglages, ses touches et ses couleurs de VS Code ou de Cursor. Ici, seulement la traduction ; les fichiers sont lus par l'ordinateur, avec l'accord de la personne (bureau/vscode.js).
/** Le JSON de VS Code : avec des commentaires et des virgules de trop. Rend `vide` s'il est illisible. */
export function lireJson(t, vide = {}) {
  let r = '', i = 0; t = String(t || '').replace(/^\ufeff/, '');
  while (i < t.length) { const c = t[i]; if (c === '"') { let j = i + 1; while (j < t.length && t[j] !== '"') j += t[j] === '\\' ? 2 : 1; r += t.slice(i, j + 1); i = j + 1; } else if (c === '/' && t[i + 1] === '/') { while (i < t.length && t[i] !== '\n') i++; } else if (c === '/' && t[i + 1] === '*') { const j = t.indexOf('*/', i + 2); i = j < 0 ? t.length : j + 2; } else if (c === ',' && /^\s*(?:(?:\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)\s*)*[}\]]/.test(t.slice(i + 1, i + 2000))) i++; else { r += c; i++; } }
  try { return JSON.parse(r) ?? vide; } catch { return vide; }
}
/** « ctrl+shift+K » ou « cmd+k » en touches d'ici. Une suite de deux appuis n'existe pas ici : ''. */
export function touche(k) {
  const l = String(k || '').toLowerCase().trim(); if (!l || /\s/.test(l)) return ''; const p = l.split('+').filter(Boolean); if (l.endsWith('++')) p.push('+'); let x = p.pop(); const m = new Set(p.map(y => /^(ctrl|cmd|meta|win)$/.test(y) ? 'ctrl' : y));
  x = { up: 'arrowup', down: 'arrowdown', left: 'arrowleft', right: 'arrowright', space: 'espace', oem_plus: '=', oem_minus: '-', oem_comma: ',', oem_period: '.', '`': '`' }[x] || x; if (!/^([a-z0-9]|f\d{1,2}|arrow\w+|espace|enter|escape|tab|delete|backspace|[=\-,.;'/\\[\]`])$/.test(x)) return '';
  return (m.has('ctrl') ? 'ctrl+' : '') + (m.has('alt') ? 'alt+' : '') + (m.has('shift') ? 'shift+' : '') + x;
}
/** Les commandes de VS Code et de Cursor qui ont leur pareille ici, avec leurs touches d'origine. */
export const COMMANDES = { 'workbench.action.showCommands': ['palette', 'ctrl+shift+p'], 'workbench.action.quickOpen': ['fichier', 'ctrl+p'], 'workbench.action.findInFiles': ['cherche', 'ctrl+shift+f'], 'workbench.view.search': ['cherche'], 'workbench.action.files.openFolder': ['dossier', 'ctrl+o'], 'workbench.action.toggleSidebarVisibility': ['menu', 'ctrl+b'], 'workbench.action.toggleAuxiliaryBar': ['droite', 'ctrl+alt+b'], 'workbench.action.terminal.toggleTerminal': ['terminal', 'ctrl+`'], 'workbench.action.togglePanel': ['terminal'], 'workbench.action.terminal.new': ['neufterm', 'ctrl+shift+`'],
  'workbench.action.openSettings': ['param', 'ctrl+,'], 'workbench.view.scm': ['modifs', 'ctrl+shift+g'], 'editor.action.marker.next': ['fautes'], 'editor.action.marker.nextInFiles': ['fautes', 'f8'], 'workbench.action.files.save': ['enregistrer', 'ctrl+s'], 'workbench.action.closeActiveEditor': ['fermer', 'ctrl+w'], 'workbench.action.reopenClosedEditor': ['rouvrir', 'ctrl+shift+t'], 'workbench.action.zoomIn': ['zoomplus', 'ctrl+='], 'workbench.action.zoomOut': ['zoommoins', 'ctrl+-'], 'workbench.action.zoomReset': ['zoomzero', 'ctrl+0'],
  'inlineChat.start': ['surplace', 'ctrl+i'], 'aipopup.action.modal.generate': ['surplace', 'ctrl+k'], 'composer.createNew': ['neuve'], 'workbench.action.chat.newChat': ['neuve'], 'workbench.action.chat.open': ['ecrire'], 'aichat.newchataction': ['ecrire'] };
/** Les touches à poser : { commande d'ici : touches }. `base` : prendre aussi celles que VS Code a au départ. */
export function touchesDe(l, base = false) {
  const r = {}, sans = new Set(); for (const x of Array.isArray(l) ? l : []) if (typeof x?.command === 'string' && x.command[0] === '-') sans.add(x.command.slice(1));
  if (base) for (const [k, [n, t]] of Object.entries(COMMANDES)) if (t && !sans.has(k) && !r[n]) r[n] = t;
  for (const x of Array.isArray(l) ? l : []) { const c = COMMANDES[x?.command], t = c && touche(x.key); if (t) r[c[0]] = t; }
  return r;
}
const NOIR = /dark|dracula|monokai|night|nord|noir|abyss|kimbie|red|tokyo|one ?dark|gruvbox(?!.*light)|mocha|macchiato|frapp/i, CLAIR = /light|clair|quiet|latte|day/i;
/** Ce que deviennent ses réglages ici : { at : réglages à poser, dit : [ce qui est repris] }. */
export function traduire({ reglages, touches, theme }, base = false) {
  const s = lireJson(reglages), at = {}, dit = [], n = +s['editor.fontSize']; if (n > 0) { at.taille = Math.max(11, Math.min(18, Math.round(n))); dit.push('taille'); }
  const f = String(s['editor.fontFamily'] || '').split(',')[0].trim().replace(/^['"]|['"]$/g, ''); if (f && f.length < 60 && !/[;{}<>\\]/.test(f)) { at.mono = f; dit.push('police'); }
  if ('editor.wordWrap' in s) { at.retour = s['editor.wordWrap'] !== 'off'; dit.push('retour'); }
  if (typeof s['editor.inlineSuggest.enabled'] === 'boolean' || typeof s['cursor.cpp.enabled'] === 'boolean') { at.tab = s['cursor.cpp.enabled'] ?? s['editor.inlineSuggest.enabled']; dit.push('tab'); }
  const nom = String(s['workbench.colorTheme'] || ''), c = theme?.colors || {}, genre = theme?.type || (CLAIR.test(nom) && !NOIR.test(nom) ? 'light' : nom ? 'dark' : ''); if (genre) { at.jeu = s['window.autoDetectColorScheme'] ? 'sys' : /light/i.test(genre) ? 'clair' : ''; dit.push('jeu'); }
  const t = ['button.background', 'activityBarBadge.background', 'statusBar.background', 'focusBorder', 'editor.background'].map(k => String(c[k] || '').match(/^#[0-9a-f]{6}/i)?.[0]).find(Boolean); if (t) { at.theme = 'perso'; at.couleur = t.toLowerCase(); dit.push('couleur'); }
  const k = touchesDe(lireJson(touches, []), base); if (Object.keys(k).length) { at.touches = k; dit.push('touches'); }
  return { at, dit, nom };
}
