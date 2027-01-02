// Raccourcis clavier de Working Bob : la liste, les touches du début, et celles que la personne a choisies (S.at.touches).
import { L } from './langue.js';
import { quandOk } from './regles-wb.js';

export const MAC = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform);
/** Raccourci en cours de choix dans les paramètres : la prochaine touche lui revient. */
export const prise = { id: '' };
/** Touches d'un appui, par exemple « ctrl+shift+k ». Ctrl et ⌘ comptent pour la même touche. Vide tant que seule une touche d'appoint est tenue. */
export function touches(e) {
  if (e.getModifierState?.('AltGraph')) return '';   // AltGr écrit un caractère (€, [, @) : ce n'est pas un raccourci
  let k = /^Digit\d$/.test(e.code || '') ? e.code[5] : e.altKey && /^Key[A-Z]$/.test(e.code || '') ? e.code[3].toLowerCase() : (e.key || '').toLowerCase();
  if (['control', 'meta', 'shift', 'alt', 'altgraph', 'dead', 'process', 'unidentified', ''].includes(k)) return '';
  if (k === ' ') k = 'espace';
  return (e.ctrlKey || e.metaKey ? 'ctrl+' : '') + (e.altKey ? 'alt+' : '') + (e.shiftKey ? 'shift+' : '') + k;
}
const NOMS = () => ({ espace: L`Espace`, enter: L`Entrée`, escape: L`Échap`, arrowup: '↑', arrowdown: '↓', arrowleft: '←', arrowright: '→', tab: 'Tab', backspace: '⌫', delete: L`Suppr` });
/** Le raccourci tel qu'il s'écrit sur les touches. */
export const ecrit = (c, mac = MAC) => c ? c.split('+').map(k => k === 'ctrl' ? mac ? '⌘' : 'Ctrl' : k === 'alt' ? mac ? '⌥' : 'Alt' : k === 'shift' ? mac ? '⇧' : L`Maj` : NOMS()[k] || (k.length === 1 ? k.toUpperCase() : k[0].toUpperCase() + k.slice(1))).join(mac ? ' ' : ' + ') : '';

/** Dans un navigateur : ce qui demande l'application pour ordinateur, un dossier ou un terminal n'y est pas, et Ctrl + N appartient au navigateur. */
const WEB = typeof window !== 'undefined' && !window.thanksbobBureau, ORDI = 'dossier droite grand terminal neufterm cote fermeterm nuit vscode nav recharger adresse navcherche navarriere navavant navdehors rouvrir fermer reglecopies'.split(' ');
const ici = l => !WEB ? l : l.map(([g, x]) => [g, x.filter(y => y[3] !== 'projet' && !ORDI.includes(y[0])).map(y => y[0] === 'neuve' ? [y[0], y[1], 'alt+n'] : y)]).filter(([, x]) => x.length);

/** [nom du groupe, [[clé, nom, touches du début, « projet » si un dossier doit être ouvert]]] */
export const GROUPES = () => ici([
  [L`Navigation`, [['palette', L`Toutes les commandes`, 'ctrl+k'], ['dossier', L`Ouvrir un dossier`, 'ctrl+o'], ['fichier', L`Chercher un fichier`, 'ctrl+p', 'projet'], ['cherche', L`Chercher dans le dépôt`, 'ctrl+shift+f', 'projet'],
    ['droite', L`Panneau de droite`, 'ctrl+b'], ['grand', L`Agrandir le panneau de droite`, ''], ['dispo', L`Éditeur au milieu ou à droite`, 'ctrl+alt+e', 'projet'], ['vscode', L`Reprendre de VS Code ou Cursor`, ''], ['menu', L`Menu de gauche`, 'ctrl+shift+h'], ['param', L`Paramètres`, 'ctrl+,'], ['usage', L`Utilisation`, 'ctrl+shift+u'], ['details', L`Détails de la discussion`, 'ctrl+shift+b'], ['zone', L`Zone suivante`, 'f6'], ['zoneprec', L`Zone précédente`, 'shift+f6'], ['prs', L`Pull requests`, ''], ['tickets', L`Tickets`, ''], ['reglecopies', L`Réglages des worktrees`, ''], ['reglepartage', L`Partage et tunnels`, '']]],
  [L`Utilisation`, [['consojour', L`Voir les dernières 24 heures`, ''], ['consosem', L`Voir 7 jours`, ''], ['consomois', L`Voir 30 jours`, '']]],
  [L`Discussions`, [['neuve', L`Nouvelle discussion`, 'ctrl+n'], ['sansprojet', L`Nouvelle discussion sans dépôt`, ''], ['chercherfil', L`Rechercher une discussion`, 'ctrl+shift+o'], ['classeurs', L`Choisir ce que le menu montre`, 'ctrl+shift+l'], ['suiv', L`Discussion suivante`, 'ctrl+alt+arrowdown'], ['prec', L`Discussion précédente`, 'ctrl+alt+arrowup'],
    ['cotefils', L`Discussions côte à côte`, 'ctrl+alt+c'], ['epingler', L`Épingler ou désépingler`, 'ctrl+shift+p'], ['archiver', L`Archiver`, 'ctrl+shift+s'], ['reporter', L`Reporter la discussion`, ''], ['grouper', L`Ranger dans un groupe`, ''], ['fenetre', L`Ouvrir dans une fenêtre à part`, ''], ['inviter', L`Créer un lien invité`, ''], ['agents', L`Agents : voir, créer ou lancer`, 'ctrl+alt+a'], ['agentneuf', L`Nouvel agent`, ''], ['nuit', L`Confier un travail pour la nuit`, ''], ['arreter', L`Arrêter la réponse`, 'ctrl+.'], ['refaire', L`Refaire la dernière réponse`, ''], ['copier', L`Copier la dernière réponse`, 'ctrl+shift+c'], ['citer', L`Citer le texte choisi`, ''], ['lu', L`Marquer comme non lue`, ''], ['retitrer', L`Refaire le titre`, ''], ['renommer', L`Renommer la discussion`, ''], ['nomfil', L`Copier le numéro de la discussion`, '']]],
  [L`Zone d’écriture`, [['ecrire', L`Écrire à Bob`, 'ctrl+l'], ['dictee', L`Dicter`, 'ctrl+shift+d'], ['appel', L`Appeler Bob`, 'ctrl+shift+y'], ['raconte', L`Raconte-moi`, ''], ['yaps', L`Mes yaps`, ''], ['capture', L`Joindre une capture d’écran`, 'ctrl+shift+x'], ['video', L`Enregistrer une vidéo de l’écran`, ''], ['ia', L`Changer d’IA`, 'ctrl+shift+m'], ['mode', L`Mode suivant : agent, question, plan`, 'alt+m'], ['concours', L`La même demande à plusieurs IA`, ''], ['acces', L`Changer l’accès de Bob`, 'ctrl+shift+a', 'projet'], ['branche', L`Changer de branche`, 'ctrl+shift+g', 'projet'], ['effortplus', L`Réfléchir davantage`, ''], ['effortmoins', L`Réfléchir moins`, ''], ['fond', L`Envoyer et laisser Bob travailler`, 'ctrl+alt+enter'], ['fondsuiv', L`Envoyer et passer à la discussion suivante`, ''], ['joindre', L`Joindre un fichier`, ''], ['compacter', L`Résumer la discussion`, '']]],
  [L`Terminal`, [['terminal', L`Afficher ou masquer le terminal`, 'ctrl+j'], ['neufterm', L`Nouveau terminal`, ''], ['cote', L`Terminaux côte à côte`, ''], ['fermeterm', L`Arrêter ce terminal`, '']]],
  [L`Fichiers et modifications`, [['enregistrer', L`Enregistrer`, 'ctrl+s', 'projet'], ['surplace', L`Modifier le passage avec l’IA`, 'ctrl+i', 'projet'], ['tab', L`Allumer ou éteindre la complétion avec Tab`, '', 'projet'], ['fautes', L`Voir les erreurs`, 'f8', 'projet'], ['relire', L`Relire passage par passage`, ''], ['sens', L`Chercher par le sens`, 'ctrl+alt+f', 'projet'], ['choisirel', L`Choisir un élément de la page`, 'ctrl+shift+k'], ['annoter', L`Dessiner sur la page`, ''], ['modifs', L`Voir les modifications`, 'ctrl+shift+e', 'projet'], ['version', L`Enregistrer une version`, '', 'projet'], ['copies', L`Worktrees`, '', 'projet'], ['nav', L`Ouvrir le navigateur`, ''], ['recharger', L`Recharger la page du navigateur`, ''], ['rouvrir', L`Rouvrir le dernier onglet fermé`, 'ctrl+shift+t'], ['fermer', L`Fermer l’onglet`, 'ctrl+w'], ['explorer', L`Ouvrir le dossier`, '', 'projet']]],
  [L`Navigateur`, [['adresse', L`Aller à la barre d’adresse`, ''], ['navcherche', L`Chercher dans la page`, ''], ['navarriere', L`Page précédente`, ''], ['navavant', L`Page suivante`, ''], ['navdehors', L`Ouvrir dans votre navigateur`, '']]],
  [L`Apparence`, [['jeu', L`Passer du sombre au clair`, ''], ['themesuiv', L`Thème suivant`, ''], ['zoomplus', L`Agrandir le texte`, 'ctrl+='], ['zoommoins', L`Réduire le texte`, 'ctrl+-'], ['zoomzero', L`Taille normale du texte`, 'ctrl+0']]],
]);
export const TOUS = () => GROUPES().flatMap(g => g[1]);
/** Les touches d'une commande : celles choisies, sinon celles du début. '' : aucune. */
export const de = (x, a = {}) => a.touches?.[x[0]] ?? x[2];
/** La commande que lancent ces touches. `ici` : { term, nav, discussion }, pour les raccourcis qui ne valent qu'à un endroit. Ctrl + 1 … 9 ouvre la discussion de ce rang, sauf si la personne a donné ces touches à autre chose. */
export function commande(c, a = {}, ici = {}) {
  if (!c) return null;
  const x = TOUS().find(x => de(x, a) === c && quandOk(a.quand?.[x[0]], ici)); if (x) return x;
  const m = /^ctrl\+([1-9])$/.exec(c); return m ? ['fil', '', c, '', +m[1]] : null;
}
/** Donne des touches à une commande. Rend le nom de celle qui les avait et les perd. */
export function donner(a, id, c) {
  const t = a.touches ||= {}; let perd = '';
  if (c) for (const x of TOUS()) if (x[0] !== id && de(x, a) === c && (a.quand?.[x[0]] || '') === (a.quand?.[id] || '')) { t[x[0]] = ''; perd = x[1]; }
  const x = TOUS().find(x => x[0] === id);
  if (c === x[2]) delete t[id]; else t[id] = c;
  if (!Object.keys(t).length) delete a.touches;
  return perd;
}
/** Des touches peuvent-elles servir de raccourci ? Il faut Ctrl, ⌘ ou Alt, ou une touche F1 … F12 : une lettre seule doit rester une lettre. */
export const possible = c => /^(ctrl\+|alt\+)/.test(c) || /^(shift\+)?f\d{1,2}$/.test(c);
