// Mode Auto : classe chaque demande en simple, moyenne ou complexe, puis prend l'IA la moins chère qui suffit.
// Tout se passe sur l'appareil, en moins d'une milliseconde : classer une demande n'envoie rien et ne coûte aucun token.
import { L } from './langue.js';
import * as pro from './pro.js';

export const NIVEAUX = () => [L`Simple`, L`Moyenne`, L`Complexe`];
/** Ce qui a décidé du niveau, dit simplement. */
export const RAISONS = () => ({ court: L`Demande courte.`, simple: L`Petite tâche : traduire, renommer, résumer…`, travail: L`Il faut créer, corriger ou expliquer.`, complexe: L`Gros travail : conception, sécurité, tout un projet…`, code: L`Elle contient du code.`, photo: L`Elle contient une photo.`, etapes: L`Elle a plusieurs étapes ou plusieurs fichiers.`, long: L`Le texte est long.`, suite: L`Suite de la demande d’avant.`, rate: L`La réponse d’avant n’a pas suffi.`, plus: L`Vous avez demandé une IA plus forte.` });

const mots = (...l) => new RegExp(l.join('|'), 'i');
// Mots qui annoncent un gros travail, dans les six langues de l'application.
const COMPLEXE = mots(
  'architectur', 'refactor', 'réécri[rst]', 'migr(e|er|ate|ation|ar|ieren)\\b', 'optimis', 'optimiz', 'optimier', 'concurren', 'nebenläufig', 'deadlock', 'race condition', 'fuite (de )?mémoire', 'memory leak', 'speicherleck',
  'sécuris', 'vulnérab', 'vulnerab', 'sicherheitsl', 'algorithm', 'démontr', '\\bprouve', '\\bprove\\b', 'demuestra', 'beweise', 'stratégi', 'strateg(y|ie)\\b', 'estrategia', 'en profondeur', 'in depth', 'a fondo', 'ausführlich',
  '(tout|toute) (le |la |l’|l\')?(projet|application|code|site)', 'entire (project|app|codebase|site)', 'whole (project|app|codebase|site)', 'todo el (proyecto|código)', '(ganze|gesamte)[ns]? (projekt|code|app)', '(de zéro|from scratch|desde cero|von grund auf)',
  '設計', '最適化', 'リファクタ', '移行', '脆弱性', '全体', '証明', '設計して', '설계', '최적화', '리팩터', '마이그레이션', '취약점', '전체', '증명');
// Travail normal : créer, corriger, analyser, comparer.
const MOYEN = mots(
  '\\b(crée|créer|ajoute|corrige|répare|analyse|compare|implémente|développe|teste|explique|rédige|calcule|résous|programme|débogue|rends)', '\\b(create|add|fix|repair|analy[sz]e|compare|implement|develop|build|test|explain|write|solve|debug|make)\\b',
  '\\b(crea|añade|agrega|corrige|arregla|analiza|compara|implementa|desarrolla|explica|redacta|resuelve|haz)\\b', '\\b(erstell|füge|behebe|korrigier|analysier|vergleich|implementier|entwickl|erklär|schreib|löse|mach)',
  '\\b(bug|erreur|error|fehler|exception|traceback)\\b', '作成', '追加', '修正', '分析', '比較', '実装', '説明', '書いて', 'エラー', 'して', '만들', '추가', '수정', '분석', '비교', '구현', '설명', '작성', '오류', '해줘');
// Petites demandes, même quand elles contiennent un verbe de travail.
const SIMPLE = mots(
  '\\b(tradui|translat|traduc|traduz|übersetz)', '翻訳', '번역', '\\b(renomme|rename|renombra|umbenenn)', '(faute|typo|orthograph|spelling|ortograf|rechtschreib|tippfehler)', '誤字', '오타', '\\b(couleur|color|colour|farbe)\\b',
  '\\b(commentaire|comment|comentario|kommentar)\\b', '\\b(résum|summar|resum|zusammenfass)', '要約', '요약', '(quelle heure|what time|définition|definition|synonym)');
// « Oui », « continue » : la suite garde le niveau de la demande d'avant.
const SUITE = /^\s*(oui|ouais|ok|d.accord|vas[- ]y|continue[rz]?|la suite|encore|parfait|yes|yep|go( ahead)?|do it|next|keep going|sí|si|vale|sigue|continúa|adelante|ja|weiter|mach( weiter)?|gut|はい|続けて|お願い(します)?|네|응|계속(해줘)?|좋아)[\s.!,…]*$/iu;
// « Ça ne marche pas » : une IA plus forte reprend.
const RATE = /(ne (marche|fonctionne) (toujours )?pas|marche pas|toujours pas|(still|does ?n.t|not) work|no funciona|sigue sin|funktioniert (immer noch )?nicht|geht (immer noch )?nicht|動かない|動きません|안 ?(돼|됩니다|된다)|작동하지)/iu;

/**
 * Niveau d'une demande : 0 simple, 1 moyenne, 2 complexe, avec ce qui l'a décidé.
 * `projet` : l'IA travaille dans un projet. `avant` : niveau de la demande précédente. `joint` : longueur du document ajouté.
 */
export function classer(texte, { projet = false, photo = false, joint = 0, avant } = {}) {
  const t = (texte || '').slice(0, 20000), net = t.replace(/```[\s\S]*?(```|$)/g, ' '), code = net.length < t.length || /[{};]\s*$/m.test(t);
  if (avant !== undefined && SUITE.test(t)) return { n: avant, p: 'suite' };
  if (avant !== undefined && t.length < 400 && RATE.test(t)) return { n: Math.min(2, avant + 1), p: 'rate' };
  // Une langue sans espaces dit la même chose en deux à trois fois moins de signes.
  const long = net.length * (/[\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]/.test(net) ? 2.5 : 1), fichiers = (t.match(/(^|\s)@[^\s@]+/g) || []).length;
  const etapes = (net.match(/^\s*(\d+[.)]|[-*•])\s/gm) || []).length;
  let s = 0, p = 'court';
  if (SIMPLE.test(net)) { s -= 1; p = 'simple'; }
  if (MOYEN.test(net)) { s += 2; if (p === 'court') p = 'travail'; }
  if (COMPLEXE.test(net)) { s += 4; p = 'complexe'; }
  if (code) { s += 1; if (p === 'court') p = 'code'; }
  if (photo) { s += 1; if (p === 'court') p = 'photo'; }
  if (etapes >= 3 || fichiers >= 3) { s += 2; if (p !== 'complexe') p = 'etapes'; }
  if (long > 1500) { s += 3; if (p !== 'complexe') p = 'long'; } else if (long > 350) { s += 1; if (p === 'court') p = 'long'; }
  if (joint > 30000) { s += 2; if (p !== 'complexe') p = 'long'; } else if (joint > 4000) s += 1;
  if (projet && s > 0) s += 1;
  return { n: s >= 5 ? 2 : s >= 2 ? 1 : 0, p };
}

/** Force d'une IA : 0 toute petite, 1 pour le simple, 2 pour le travail normal, 3 pour le difficile. */
export const force = x => {
  const id = (x.api || '').toLowerCase();
  if (x.pro) return /haiku|luna|(?<!ge)mini|nano|lite|[-\/]\d{1,2}b\b/.test(id) ? 1 : /fable|mythos|opus|astra|gpt-5\.[56](-sol)?$/.test(id) ? 3 : 2;
  if (x.serveur) return /nano|mini|small|lite/.test(id) ? 1 : 2;
  return (x.mo || 0) >= 2400 ? 1 : 0;
};
const RECU = [400, 2000, 8000]; // tokens reçus attendus selon le niveau
/** Prix attendu de la demande, en dollars. Rester sur la même IA relit la discussion à prix réduit : changer peut coûter plus cher. */
export const attendu = (x, n, { contexte = 0, nouveau = 200, avec, chaud } = {}) => {
  if (!x.pro) return x.serveur && x.chez && !x.nuage ? .001 * (n + 1) : 0; // Mistral avec sa clé : prix inconnu, donc jamais compté comme gratuit
  const p = pro.prix(x.api); if (!p) return 1;
  return (contexte * (chaud && avec === x.id ? p[1] : p[2]) + nouveau * p[2] + RECU[n] * p[3]) / 1e6;
};
/**
 * L'IA la moins chère qui suffit. Si aucune n'est assez forte, la plus forte de la liste.
 * `sans` : IA à éviter si possible, trop lentes ici. `depense` : faux quand la limite du mois est atteinte.
 */
export function choisir(n, liste, o = {}) {
  const { photo, projet, contexte = 0, nouveau = 200, sans = [], depense = true, avec } = o;
  const garde = (l, f) => { const r = l.filter(f); return r.length ? r : l; };
  let l = garde(liste, x => depense || !x.pro);
  l = garde(l, x => x.pro !== 'openrouter' || (o.fav || []).includes(x.id) || x.id === avec);   // des centaines d'IA inégales : seules celles qu'on a mises en favori
  if (photo) l = garde(l, x => x.vue);
  l = garde(l, x => !x.fenetre || x.fenetre > (contexte + nouveau) * 1.2 + 8000);
  l = garde(l, x => !sans.includes(x.id));
  // Dans un projet, il faut savoir lire et modifier plusieurs fichiers : pas une petite IA de l'appareil.
  const f = x => projet && !x.serveur ? Math.min(force(x), .5) : force(x), max = Math.max(...l.map(f)), but = Math.min(n + 1, max);
  l = l.filter(x => f(x) >= but);
  const c = new Map(l.map(x => [x, attendu(x, n, o)]));
  // À prix égal : l'IA déjà en route, puis la plus juste, puis la plus légère sur l'appareil.
  return l.map((x, i) => [x, i]).sort(([a, i], [b, j]) => c.get(a) - c.get(b) || (b.id === avec) - (a.id === avec) || f(a) - f(b) || (a.mo || 0) - (b.mo || 0) || i - j)[0]?.[0];
}
/** Réflexion adaptée au niveau, parmi celles que l'IA accepte. */
export const effort = (n, x) => { const e = ['low', 'medium', 'high'][n]; return pro.efforts(x.api).includes(e) ? e : undefined; };
