// « Bob, nouvelle discussion dans le dépôt boutique sur la branche main » : ce que la voix peut commander dans Working Bob.
// Une commande commence toujours par « Bob » : le reste d'un yap est du texte. Sans rien de la page : s'essaie seul (tests/ordres-voix.test.mjs).
// La voix ne donne jamais d'accord : accepter, écrire, supprimer ou envoyer sur GitHub reste un clic.
export const plat = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, ' ').replace(/\s+/g, ' ').trim();
const serre = t => plat(t).replace(/\b(slash|barre oblique|tiret|dash|underscore|point)\b/g, '').replace(/[^\p{L}\p{N}]/gu, '');
const ecart = (a, b) => { let l = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const m = [i]; for (let j = 1; j <= b.length; j++) m[j] = Math.min(l[j] + 1, m[j - 1] + 1, l[j - 1] + (a[i - 1] !== b[j - 1])); l = m; } return l[b.length]; };
/** Le nom le plus proche de ce qui a été dit, ou null. `l` : [[nom, valeur]]. Un nom entendu de travers est accepté à un tiers de lettres près. */
export function proche(dit, l) {
  const q = serre(dit); if (!q) return null; let m = null, s0 = .34;
  for (const [n, v] of l) for (const x of new Set([serre(n), serre(String(n).split('/').at(-1))])) { if (!x) continue; const s = x === q ? 0 : x.startsWith(q) && q.length > 2 ? .08 : x.includes(q) && q.length > 3 ? .15 : q.includes(x) && x.length > 3 ? .25 : ecart(q, x) / Math.max(q.length, x.length); if (s < s0) { s0 = s; m = v; } }
  return m;
}
/** Un nom de branche dicté : « feature slash paiement tiret deux » donne feature/paiement-deux. */
export const nomBranche = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s*\b(slash|barre oblique)\b\s*/g, '/').replace(/\s*\b(tiret|dash)\b\s*/g, '-').replace(/\s*\b(underscore)\b\s*/g, '_').trim().replace(/[.!?,;:]+$/, '').replace(/\s+/g, '-').replace(/[^\w./-]/g, '').replace(/^[-./]+|[-./]+$/g, '').slice(0, 80);

const S = '(?:session|discussion|conversation|travail|tache|chat|task|thread|sitzung|unterhaltung|gesprach|sesion|conversacion)', PR = '(?:projet|project|projekt|proyecto)s?', P = '(?:repo(?:sitory|sitorio)?|depot|dossier|folder|ordner|carpeta)', B = '(?:branche|branch|zweig|rama)', LE = '(?:l |le |la |les |un |une |du |de la |the |a |an |ein |eine |einen |una |uno |los |las |the |my |mon |ma |mes |das |dem |den |der |die |el |en |mi )*';
const re = t => new RegExp('^' + t + '$', 'u');
const PAGES = [['par', /^(parametres|reglages|settings|preferences|einstellungen|ajustes|configuracion)$/], ['prs', /^(pull requests?|demandes de fusion|prs?)$/], ['tickets', /^(tickets?|issues?)$/], ['usage', /^(utilisation|usage|consommation|nutzung|uso)$/], ['atvue:nav', /^(navigateur|browser|navegador)$/], ['atvue:fichiers', /^(fichiers|files|dateien|archivos)$/], ['atvue:git', /^(modifications|changements|changes|anderungen|cambios)$/], ['atterm', /^(terminal|terminale)$/], ['ia', /^(liste des ia|ia|modeles?|models?|modelle|modelos?)$/], ['home', /^(accueil|home|startseite|inicio)$/]];
/** Ce que la phrase commande : { k, … }, ou null si elle n'en est pas une. */
export const ordre = t => { const x = lu(t); return souple && (!x || x.k === 'accord' || x.k === 'projet') ? null : x; };
// « Bob » s'entend souvent de travers (« bud », « but », « dog »…) : ces mots proches sont acceptés au tout début d'une phrase, jamais au milieu,
// et seulement si la suite est une vraie commande. Un refus (« la voix ne peut pas ») ne se dit que pour un « Bob » bien entendu.
let souple = false;
function lu(t) {
  const m = /^(?:(?:ok|okay|dis|hey|he|eh|salut|hola|hallo)[ ,]+)?(bobb?|bobe|bobby|bop|bab|bub|bud|bod|but|dob|dog|bog|baub|pop|vob)[ ,.:!]+(.+)$/.exec(plat(t).replace(/-(toi|moi|tu|vous|nous|la|le|les)\b/g, ' $1')); if (!m) return null;
  souple = !/^bobb?$/.test(m[1]); m.splice(1, 1);
  const q = m[1].replace(/[.!?。]+$/, '').replace(/,/g, ' ').replace(/^(s il te plait|s il vous plait|peux tu|pouvez vous|tu peux|please|can you|could you|bitte|por favor) /, '').replace(/ (s il te plait|s il vous plait|please|bitte|por favor)$/, '').replace(/\s+/g, ' ').trim(); let x;
  // Un projet n'est pas un dépôt : le mot est gardé pour une fonction à venir, et Bob le dit au lieu de se tromper.
  { const V = '(?:va|vas|passe|change|choisis|prends|ouvre|ouvrir|cree|creer|ajoute|ajouter|create|new|add|open|go|switch|use|erstelle|fuge|offne|wechsle|nimm|crea|anade|agrega|abre|cambia|usa|ve)', D = '(?:dans|sur|a|de|avec|to|in|on|im|zu|zum|auf|en)', N = '(?:nouveau |new |neues |nuevo )?';
    if (re(`(?:${V}(?: ${D})? )?${LE}${N}${PR}(?: .+)?`).test(q) || re(`(?:[a-z]+ ){0,4}${S} ${D} ${LE}${PR} .+`).test(q)) return { k: 'projet' }; }
  const net = s => (s || '').trim();
  // Un agent a été écrit par la personne : le lancer à la voix envoie son message, rien de plus.
  if (/^(?:(?:ouvre|montre|affiche|open|show|zeige|offne|abre|muestra) )?(?:mes |les |my |the |meine |die |mis |los )?agente?[ns]$/.test(q)) return { k: 'agent', nom: '' };
  if (/^(?:cree|creer|ajoute|nouvel|new|create|add|neuer|neuen|erstelle|nuevo|crea)(?: (?:un|an|a|einen|ein|nouvel|new|neuen|nuevo))* agente?n?$/.test(q)) return { k: 'faire', a: 'agentneuf' };
  if (x = /^(?:lance|lancer|relance|demarre|execute|run|start|launch|starte|lanza|ejecuta|inicia) (?:l |le |mon |un |the |my |an |den |meinen |einen |el |mi )?agente?n?(?: (.+))?$/.exec(q)) return { k: 'agent', nom: net(x[1]) };
  if (/^(accepte|valide|approuve|ecris dans|enregistre|supprime|efface la (discussion|session)|fusionne|publie|accept|approve|confirm|write to|save|delete|merge|publish|akzeptier|bestatig|losch|speicher|acepta|confirma|elimina|guarda)/.test(q)) return { k: 'accord' };
  if (x = re(`(?:(?:cree|creer|ouvre|ouvrir|lance|lancer|demarre|commence|fais|create|open|start|make|erstelle|offne|starte|crea|abre|inicia) )?${LE}(?:nouvelle |nouveau |autre |new |neue |neues |nueva |nuevo )?${S}(?: (?:dans|sur|avec|in|on|with|im|auf|en|con) ${LE}(?:${P} )?(.+?))?(?: (?:sur|avec|et|on|with|auf|mit|en|con) ${LE}${B} (.+))?`).exec(q)) if (/nouvel|nouveau|new|neue|nuev|cree|create|erstelle|crea|lance|start|demarre|commence|inicia/.test(q)) { const b = /^(?:branche|branch|zweig|rama) (.+)$/.exec(x[1] || ''); return { k: 'neuve', depot: b ? '' : net(x[1]), branche: net(b ? b[1] : x[2]) }; }
  // Les modes et les écrans de Working Bob : ils ne changent aucun fichier.
  if (x = /^(?:(?:passe|mets toi|mets|va|active|allume|switch|go|use|turn on|wechsle|cambia|pasa)(?: (?:en|au|sur|to|in|into|zu|a|al))? )?(?:le |the |den |el )?(?:mode? (plan|question|agent|normal)|(plan|question|ask|agent|normal|frage|fragen|pregunta) mod(?:e|us)|modus (plan|frage|agent)|modo (plan|pregunta|agente))$/.exec(q)) { const v = x.slice(1).find(Boolean); return { k: 'mode', mode: /plan/.test(v) ? 1 : /agent|normal/.test(v) ? '' : 'q' }; }
  if (/^(?:(?:ouvre|montre|mets|affiche|passe|open|show|zeige|muestra)(?: \S+){0,3} )?(?:cote a cote|side by side|nebeneinander|lado a lado)$/.test(q)) return { k: 'faire', a: 'cotefils' };
  if (/^(?:relis|relire|montre moi|review|prufe|revisa)(?: (?:les|the|die|los))? (?:modifications|changements|passages|changes|anderungen|cambios)$/.test(q)) return { k: 'faire', a: 'relire' };
  if (/^(?:(?:demande a|lance|utilise|ask|use|frag|pregunta a) )?(?:plusieurs|several|mehrere|varias) (?:ia|ias|ais?|kis?)$/.test(q)) return { k: 'faire', a: 'concours' };
  if (x = re(`(?:cree|creer|nouvelle|nouveau|create|new|erstelle|neue|neuer|crea|nueva) ${LE}(?:nouvelle |new |neue |neuen |nueva )?${B}(?: (?:nommee|appelee|qui s appelle|called|named|namens|llamada))? (.+)`).exec(q)) return { k: 'branche', branche: net(x[1]), neuve: 1 };
  if (x = re(`(?:va|vas|passe|change|bascule|choisis|prends|mets toi|ouvre|switch|go|use|open|checkout|wechsle|nimm|cambia|usa|ve)(?: (?:sur|a|de|to|auf|zu|zur|zum))? ${LE}${B} (.+)`).exec(q) || re(`${B} (.+)`).exec(q)) return { k: 'branche', branche: net(x[1]) };
  if (x = re(`(?:ajoute|ajouter|add|fuge|anade|agrega) ${LE}${P} (.+?)(?: (?:a|to|zu|hinzu)\\b.*)?`).exec(q)) return { k: 'ajoute', depot: net(x[1]) };
  if (x = re(`(?:va|vas|passe|change|choisis|prends|ouvre|ouvrir|switch|go|use|open|wechsle|offne|nimm|cambia|usa|abre|ve)(?: (?:dans|sur|a|de|to|in|zu|zum|auf))? ${LE}${P} (?:pour |vers |to )?(.+?)(?: (?:et|sur|avec|and|on|with|und|auf|y|en|con) ${LE}${B} (.+))?`).exec(q) || re(`${P} (.+)`).exec(q)) return { k: 'depot', depot: net(x[1]), ...x[2] ? { branche: net(x[2]) } : {} };
  if (re(`(?:va a )?${LE}${S} (?:suivante|suivant|next|siguiente|nachste)|(?:next|nachste|siguiente) ${S}`).test(q)) return { k: 'faire', a: 'suiv' };
  if (re(`(?:va a )?${LE}${S} (?:precedente|precedent|anterior)|(?:previous|vorherige) ${S}`).test(q)) return { k: 'faire', a: 'prec' };
  if (x = re(`(?:va|vas|ouvre|ouvrir|reprends|montre|open|go|resume|show|offne|zeige|abre|ve)(?: (?:dans|sur|a|to|in|zu))? ${LE}${S} (.+)`).exec(q)) return { k: 'fil', titre: net(x[1]) };
  if (/^(envoie|envoyer|envoie (le message|ca|la demande)|send|send (it|the message)|senden|absenden|enviar|envia|envialo)$/.test(q)) return { k: 'envoie' };
  if (/^(efface|efface (tout|le texte|le message)|clear|clear (it|the text)|text loschen|borra|borrar)$/.test(q)) return { k: 'efface' };
  if (/^(arrete|arrete toi|stop|stopp|para|detente)$/.test(q)) return { k: 'faire', a: 'arreter' };
  if (/^(retour|reviens|retourne en arriere|reviens en arriere|go back|back|zuruck|volver|atras)$/.test(q)) return { k: 'retour' };
  if (/^(aide|aide moi|help|hilfe|ayuda|commandes|que sais tu faire|what can you do)$/.test(q)) return { k: 'aide' };
  if (x = re(`(?:utilise|prends|choisis|passe(?: a| sur)?|mets|change(?: d ia)? pour|use|switch to|take|nimm|benutze|wechsle zu|usa|cambia a) ${LE}(?:(?:ia|modele|model|modell|modelo) )?(.+)`).exec(q)) return { k: 'ia', ia: net(x[1]) };
  if (x = re(`(?:ouvre|ouvrir|montre|affiche|va|vas|open|show|go|offne|zeige|abre|muestra|ve)(?: (?:dans|a|aux|to|zu|zur))? ${LE}(.+)`).exec(q)) { const p = PAGES.find(y => y[1].test(x[1])); if (p) return { k: 'page', page: p[0] }; }
  { const p = PAGES.find(y => y[1].test(q)); if (p) return { k: 'page', page: p[0] }; }
  return null;
}
