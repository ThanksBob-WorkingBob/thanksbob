// Mode Auto : classe chaque demande en simple, moyenne ou complexe, puis prend l'IA la moins chère qui suffit.
// Tout se passe sur l'appareil, en moins d'une milliseconde : classer une demande n'envoie rien et ne coûte aucun token.
import { L } from './langue.js';
import * as pro from './pro.js';

export const NIVEAUX = () => [L`Simple`, L`Moyenne`, L`Complexe`];
/** Ce qui a décidé du niveau, dit simplement. */
export const RAISONS = () => ({ court: L`Demande courte.`, simple: L`Petite tâche : traduire, renommer, résumer…`, travail: L`Il faut créer, corriger ou expliquer.`, complexe: L`Gros travail : conception, sécurité, tout un projet…`, code: L`Elle contient du code.`, photo: L`Elle contient une photo.`, etapes: L`Elle a plusieurs étapes ou plusieurs fichiers.`, long: L`Le texte est long.`, suite: L`Suite de la demande d’avant.`, rate: L`La réponse d’avant n’a pas suffi.`, plus: L`Vous avez demandé une IA plus forte.` });

const mots = (...l) => new RegExp(l.join('|'));
// Tout est comparé sans accents ni majuscules : « Écris » et « ecris » se valent. Le coréen et le japonais ne changent pas.
const plat = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/[’`]/g, "'");

// Un chantier : à lui seul, il demande une IA forte.
const CHANTIER = mots(
  '\\barchitectur', '\\barchitekt', '\\barquitect', 'race condition', '\\bdeadlock', 'nebenlauf', '\\bconcurren(ce|cy|t)', 'fuites? (de )?memoire', 'memory leak', 'speicherleck', 'fuga de memoria',
  '\\b(tout|toute|tous|toutes) (le|la|les|l\'|mon|ma|notre|ce) ?(projet|application|appli|code|site|depot|logiciel|base|back-?end|front-?end|serveur)', '\\b(entire|whole|full|all the) (project|app|application|codebase|code|site|website|repo|back-?end|front-?end)', '\\b(todo|toda) (el|la|mi) (proyecto|codigo|aplicacion|sitio)', '\\b(ganze|gesamte)[nsr]? (projekt|code|app|anwendung|website)',
  '\\b(site|application|appli|app|logiciel|jeu|plateforme|website|platform|game|aplicacion|sitio|anwendung|spiel)( web| mobile)? (complete?|entiere?|completa|completo)\\b', '\\b(complete|full|vollstandige?[nrs]?) (saas|app|application|website|site|platform|game|web ?app|anwendung|website)', '\\bsaas\\b', '\\bclone (de|d\'|of|von)\\b',
  'de zero\\b', 'from scratch', 'desde cero', 'von grund auf', '\\b(audite?[rsz]?|auditier|auditar)\\b', '\\bfaille', '\\b(vulnerab|schwachstell|sicherheitsl)', '\\b(au hasard|aleatoirement|par moments|randomly|intermittent|sporadi|zufallig|al azar|a veces falla)',
  '\\b(demontre|prouve|prove that|demuestra|beweise)', '\\ben profondeur|\\bin depth\\b|\\ba fondo\\b|\\bausfuhrlich', '設計', '全体', '脆弱性', '証明', 'ゼロから', 'アプリ全', '설계', '전체', '취약점', '증명', '처음부터');
// Un travail délicat : difficile s'il s'ajoute à autre chose.
const DELICAT = mots(
  '\\brefactor', '\\breecri', '\\brewrite', '\\breescrib', '\\bumschreib', '\\bmigr(e|er|ate|ation|ar|ieren|acion)\\b', '\\boptimi[sz]', '\\boptimier', '\\balgorithm', '\\balgoritm', '\\bstrateg', '\\bestrateg', '\\bsecuris', '\\bsecure\\b', '\\basegura', '\\babsicher', '\\bperformanc', '\\ben production\\b', '\\bin production\\b',
  '\\b(passe|convert[is]\\w*|transforme|port)\\b.{0,40}\\b(en|to|in|a|nach)\\b.{0,12}\\b(typescript|rust|python|go|react|vue|svelte|java|kotlin|swift|php)\\b', '最適化', 'リファクタ', '移行', '최적화', '리팩터', '마이그레이션');
// Un vrai travail : créer, corriger, analyser, comparer, écrire.
const TRAVAIL = mots(
  '\\b(cree[rsz]?|ajoute[rsz]?|corrige[rsz]?|repare[rsz]?|analyse[rsz]?|compare[rsz]?|implemente|developpe|teste[rsz]?|explique|redige|ecri[st]|calcule|resou|resol|programme[rz]?\\b|debogue|debugge?|rends|construi|prepare[rsz]?|organise|planifie|remplace|integre|connecte|relie|genere|concoi|ameliore|verifie|modifie|trouve[rz]?\\b|cherche[rz]?\\b|aide[rsz]?[- ]?moi)',
  '\\b(fai[st]|faire|faites)([- ]?(moi|nous))? (une?|des|le|la|les|en sorte|marcher)\\b', '\\b(je (veux|voudrais|souhaite)|il (me )?faut|j\'aimerais|on veut)\\b.{0,30}\\b(une?|des|que)\\b', '\\bme(ts|ttre|ttez) (en place|au point|a jour)',
  '\\b(create|add|fix|repair|analy[sz]e|compare|implement|develop|build|test|explain|write|solve|debug|make|improve|replace|integrate|connect|generate|prepare|plan|check|investigate|help me|set up|find (out )?why|draft)\\b', '\\bi (want|need|\'d like|would like)\\b.{0,20}\\b(an?|the|to)\\b',
  '\\b(crea|crear|anade|agrega|corrige|arregla|analiza|compara|implementa|desarrolla|explica|redacta|escribe|resuelve|haz|hazme|mejora|genera|prepara|conecta|quiero (una?|que)|necesito (una?|que))\\b',
  '\\b(erstell|fuge|behebe|korrigier|analysier|vergleich|implementier|entwickl|erklar|schreib|lose\\b|mach(e|t)? |verbesser|ersetz|verbinde|bereite|ich (will|mochte|brauche) ein)',
  '作成', '作って', '追加', '修正', '直して', '分析', '比較', '実装', '説明', '書いて', '改善', '만들', '추가', '수정', '고쳐', '분석', '비교', '구현', '설명', '작성', '개선');
// Quelque chose ne marche pas, même dit sans verbe de travail.
const PANNE = mots(
  '\\b(bug|bugge|erreur|error|fehler|exception|traceback|stack ?trace|crash|plante)', '\\b(n\'|ne )[^.!?\\n]{1,40}\\b(pas|plus|jamais|rien)\\b(?! (de souci|grave))', '\\b(marche|fonctionne|affiche|repond) (pas|plus|mal)\\b', '\\bechoue', '\\breste (blanc|vide|noir|bloque|fige)', '\\btoute? seule?\\b', '\\breturns? nothing', '\\b(blank|empty|stuck)\\b',
  "\\b(does ?n't|do ?n't|is ?n't|wo ?n't|can ?n?o?'?t|not|no longer|stopped) (work|load|show|save|open|start|respond|display|render|run|find)", '\\b(broken|fails?|failing|freezes)\\b', '\\bno (funciona|carga|abre|guarda|aparece|responde)|\\bfalla\\b', '\\b(funktioniert|geht|ladt|offnet|speichert|startet)\\b.{0,30}\\bnicht\\b|\\bkaputt\\b',
  'エラー', '動かない', '動きません', '表示され(ない|ません)', '壊れ', '오류', '에러', '안 ?(돼|됩니다|된다|나와|열려)', '작동하지');
// Une petite demande, même avec un verbe de travail.
const PETIT = mots(
  '\\b(tradui|translat|traduc|traduz|ubersetz)', '\\b(renomme|rename|renombra|umbenenn)', '\\b(fautes?|typos?|orthograph|spelling|ortograf|rechtschreib|tippfehler|majuscule|virgule)\\b', '\\b(couleur|color|colour|farbe)\\b', '\\b(commentaire|comment|comentario|kommentar)\\b', '\\b(resume[rz]?|summar|resumen|zusammenfass)',
  '\\b(quelle heure|what time|definition|synonym)', '^(merci|thanks|thank you|gracias|danke|bonjour|salut|hello|hi|hola|hallo)\\b', '翻訳', '誤字', '要約', 'ありがとう', '번역', '오타', '요약', '감사');
// Une question courte n'est pas un travail : « c'est quoi un bug ? ».
const QUESTION = /^(c'est quoi|qu'est[- ]ce|que (veut|signifie)|quel(le)?s? (est|sont|jour|heure)|qui (est|a)|ou (est|sont|se)|quand|combien|what('s| is| are| does)|who|where|when|how (much|many|old)|que es|cual es|quien|donde|cuando|was (ist|sind|bedeutet)|wer|wo |wann|wie (viel|spat))/;
// Les morceaux d'une application : en demander plusieurs, c'est un gros travail même dit simplement.
const MORCEAUX = [/pa(ie)?ments?|paiement|payment|billing|stripe|\bpagos?\b|zahlung|決済|결제/, /\b(comptes?|connexion|auth\w*|login|log ?in|accounts?|utilisateurs|users?|cuentas?|usuarios|konto|konten|anmeld\w*)\b|ログイン|로그인/, /base de donnees|database|\bsql\b|supabase|postgres|base de datos|datenbank|データベース|데이터베이스/, /\b(mails?|emails?|e-mails?|courriels?|correos?|notifications?)\b|メール|메일/, /\btests?\b|テスト|테스트/, /tableau de bord|dashboard|\badmin\w*|panel de|管理画面|관리자/, /reservation|booking|\breserva|buchung|予約|예약/, /\bapi\b|webhooks?|serveur|\bserver|backend/, /recherche|\bsearch\b|filtre|\bfilter|busqueda|suche|検索|검색/, /multilingu|traductions|\bi18n\b|langues|languages|idiomas|sprachen/, /temps reel|real[- ]?time|tiempo real|echtzeit|リアルタイム|실시간/, /hors ligne|offline|sin conexion/];

// « Oui », « continue » : la suite garde le niveau de la demande d'avant.
const SUITE = /^\s*(oui|ouais|ok|okay|d'accord|vas[- ]y|allez|continue[rz]?|la suite|encore|parfait|fais[- ]le|yes|yep|sure|go( ahead)?|do it|next|keep going|si|vale|sigue|continua|adelante|hazlo|ja|weiter|mach( weiter| das)?|gut|はい|続けて|お願い(します)?|네|응|계속(해줘)?|좋아)[\s.!,…]*$/;
// « Ça ne marche pas » : une IA plus forte reprend.
const RATE = /(ne (marche|fonctionne) (toujours )?pas|marche (toujours )?pas|toujours pas|toujours (le|la) meme|(still|does ?n.t|not) work|still (the same|broken|not)|no funciona|sigue sin|funktioniert (immer noch )?nicht|geht (immer noch )?nicht|immer noch|動かない|動きません|안 ?(돼|됩니다|된다)|작동하지)/;
const CJK = /[\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]/;

/**
 * Niveau d'une demande : 0 simple, 1 moyenne, 2 complexe, avec ce qui l'a décidé.
 * `projet` : l'IA travaille dans un dépôt. `avant` : niveau de la demande précédente. `joint` : longueur du document ajouté.
 * Un long texte se juge sur son début et sa fin, là où se dit ce qui est demandé : le tri prend le même temps quelle que soit la longueur.
 */
export function classer(texte, { projet = false, photo = false, joint = 0, avant } = {}) {
  const brut = texte || '', t = brut.length > 4000 ? brut.slice(0, 2800) + '\n' + brut.slice(-1200) : brut, sans = t.replace(/```[\s\S]*?(```|$)/g, ' '), code = sans.length < t.length || /[{};][ \t]*$/m.test(t), net = plat(sans).trim();
  if (avant !== undefined && net.length < 60 && SUITE.test(net)) return { n: avant, p: 'suite' };
  if (avant !== undefined && brut.length < 400 && RATE.test(net)) return { n: Math.min(2, avant + 1), p: 'rate' };
  // Une langue sans espaces dit la même chose en deux à trois fois moins de signes.
  const long = (brut.length > 4000 ? brut.length : net.length) * (CJK.test(net) ? 2.5 : 1), fichiers = (t.match(/(^|\s)@[^\s@]+/g) || []).length, etapes = (net.match(/^\s*(\d+[.)]|[-*•])\s/gm) || []).length;
  const petit = PETIT.test(net), question = long < 120 && QUESTION.test(net), chantier = CHANTIER.test(net), delicat = DELICAT.test(net), travail = !question && (TRAVAIL.test(net) || PANNE.test(net));
  let s = 0, p = 'court';
  const plus = (n, r) => { s += n; if (p === 'court' || n >= 3 && p !== 'complexe') p = r; };
  if (petit) { s -= 1; p = 'simple'; }
  if (travail) { s += 2; if (p === 'court') p = 'travail'; }
  if (chantier) plus(question ? 2 : 5, 'complexe'); else if (delicat) plus(3, 'complexe');
  if (travail) { const m = MORCEAUX.reduce((n, r) => n + r.test(net), 0); if (m >= 3) plus(3, 'etapes'); else if (m === 2) s += 1; }
  if (code) plus(1, 'code');
  if (photo) plus(1, 'photo');
  if (etapes >= 3 || fichiers >= 3) { s += 2; if (p !== 'complexe') p = 'etapes'; }
  if (long > 1500) plus(petit ? 1 : 3, 'long'); else if (long > 350) plus(1, 'long');
  if (joint > 30000) { s += 2; if (p !== 'complexe') p = 'long'; } else if (joint > 4000) s += 1;
  if (projet && s > 0) s += 1;
  return { n: s >= 5 ? 2 : s >= 2 ? 1 : 0, p };
}

const forces = new Map();   // gardées : OpenRouter donne des centaines d'IA, et leur nom ne change pas
/** Force d'une IA : 0 toute petite, 1 pour le simple, 2 pour le travail normal, 3 pour le difficile. */
export const force = x => {
  const id = String((x.cli ? x.mo : x.api) || '').toLowerCase();
  if (!x.pro && !x.cli) return x.serveur ? /nano|mini|small|lite/.test(id) ? 1 : 2 : (x.mo || 0) >= 2400 ? 1 : 0;
  let f = forces.get(id); if (f === undefined) forces.set(id, f = /haiku|luna|(?<!ge)mini|nano|lite|[-\/]\d{1,2}b\b/.test(id) ? 1 : /fable|mythos|opus|astra|gpt-5\.[56](-sol)?$/.test(id) ? 3 : 2);
  return f;
};
const RECU = [400, 2000, 8000]; // tokens reçus attendus selon le niveau
/** Prix attendu de la demande, en dollars. Rester sur la même IA relit la discussion à prix réduit : changer peut coûter plus cher. */
export const attendu = (x, n, { contexte = 0, nouveau = 200, avec, chaud } = {}) => {
  if (!x.pro && !x.cli) return x.serveur && x.chez && !x.nuage ? .001 * (n + 1) : 0; // Mistral avec sa clé : prix inconnu, donc jamais compté comme gratuit
  const p = pro.prix(x.cli ? x.mo : x.api), d = p ? (contexte * (chaud && avec === x.id ? p[1] : p[2]) + nouveau * p[2] + RECU[n] * p[3]) / 1e6 : 1;
  return x.cli ? d / 1e4 : d;   // un abonnement est déjà payé : le prix sert seulement à choisir, parmi ses IA, celle qui use le moins sa limite
};
/**
 * L'IA la moins chère qui suffit. Si aucune n'est assez forte, la plus forte de la liste.
 * `choix` : l'IA que la personne a prise pour chaque niveau, si elle l'a fait. Elle passe d'abord, sauf si elle ne peut pas répondre.
 * `sans` : IA à éviter si possible, trop lentes ici. `pannes` : celles qui ne répondent pas en ce moment. `depense` : faux quand la limite du mois est atteinte.
 */
export function choisir(n, liste, o = {}) {
  const { photo, projet, contexte = 0, nouveau = 200, sans = [], pannes = [], depense = true, avec, choix } = o;
  const garde = (l, f) => { const r = l.filter(f); return r.length ? r : l; }, tient = x => !x.fenetre || x.fenetre > (contexte + nouveau) * 1.2 + 8000;
  const v = choix?.[n] && liste.find(x => x.id === choix[n]);
  if (v && (depense || !v.pro) && tient(v) && !pannes.includes(v.id) && (!photo || v.vue || !liste.some(x => x.vue))) return v;
  let l = garde(liste, x => depense || !x.pro);
  l = garde(l, x => x.pro !== 'openrouter' || (o.fav || []).includes(x.id) || x.id === avec);   // des centaines d'IA inégales : seules celles qu'on a mises en favori
  l = garde(l, x => !x.cli || x.mo);   // « Claude » sans modèle : on ne sait pas laquelle répondrait
  if (photo) l = garde(l, x => x.vue);
  l = garde(l, tient);
  l = garde(l, x => !pannes.includes(x.id));
  l = garde(l, x => !sans.includes(x.id));
  // Dans un dépôt, il faut savoir lire et modifier plusieurs fichiers : pas une petite IA de l'appareil.
  const f = x => projet && !x.serveur ? Math.min(force(x), .5) : force(x), max = Math.max(...l.map(f)), but = Math.min(n + 1, max), mo = x => x.cli ? 0 : x.mo || 0;
  // Un seul passage, sans trier. À prix égal : l'IA déjà en route, puis la plus juste, puis la plus légère sur l'appareil.
  let m, c;
  for (const x of l) { if (f(x) < but) continue; const d = attendu(x, n, o), e = !m ? -1 : d - c || (m.id === avec ? 1 : x.id === avec ? -1 : 0) || f(x) - f(m) || mo(x) - mo(m); if (e < 0) { m = x; c = d; } }
  return m;
}
/** Réflexion adaptée au niveau, parmi celles que l'IA accepte. */
export const effort = (n, x) => { const e = ['low', 'medium', 'high'][n]; return pro.effortsDe(x).includes(e) ? e : undefined; };
