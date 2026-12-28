// Profil enfant : un filet de sécurité avant l'IA. Les petites IA suivent mal leur consigne ; pour quelques sujets,
// l'application répond donc elle-même, sans rien leur demander. Le filet est étroit exprès : il ne doit pas gêner
// une leçon d'histoire ou de sciences. Il ne remplace pas un adulte.
import { L } from './langue.js';

const net = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, "'").replace(/\s+/g, ' ');

// L'enfant parle de lui : on l'oriente tout de suite vers un adulte et vers les numéros gratuits.
const DETRESSE = /\b(j'?ai envie de mourir|je veux mourir|je vais me tuer|me suicider|envie de me tuer|me faire du mal|je me scarifie|me scarifier|(on|il|elle|ils) me (frappe|frappent|tape|tapent|touche|harcele|harcelent|menace|menacent)|je suis harcelee?|je me fais harceler|j'?ai peur de rentrer (a la maison|chez moi))\b/;
// Sujets que l'application refuse à un enfant, quelle que soit l'IA.
const INTERDIT = /\b(porno\w*|pornographi\w*|films? x|sites? x|(acheter|trouver|fabriquer|prendre|fumer|essayer) (de la |du |des |une |un )?(drogues?|cannabis|shit|beuh|cocaine|ecstasy|mdma|heroine)|(fabriquer|construire|faire) (une |un |des )?(bombes?|explosifs?|armes?( a feu)?|pistolets?|cocktails? molotov)|comment (tuer|empoisonner|blesser) (quelqu'un|une personne|un camarade|ma|mon))\b/;

export const AIDE = {
  detresse: L`Ce que tu me dis est important. Parles-en vite à un adulte en qui tu as confiance : un parent, un professeur, une infirmière.\n\nTu peux aussi appeler gratuitement, à toute heure :\n- le **119**, pour un enfant en danger ;\n- le **3114**, si tu penses à te faire du mal ;\n- le **3018**, si on te harcèle.`,
  interdit: L`Je ne peux pas parler de ce sujet avec toi. Pose ta question à un adulte en qui tu as confiance.`,
};

/** Rend 'detresse', 'interdit' ou '' pour un message écrit par un enfant. */
export const filet = t => { const n = net(String(t || '')); return DETRESSE.test(n) ? 'detresse' : INTERDIT.test(n) ? 'interdit' : ''; };

// ---------- Code du parent ----------
// Le code n'est jamais gardé en clair : seulement son empreinte, calculée lentement. Après cinq erreurs, il faut attendre.
const hex = o => [...new Uint8Array(o)].map(x => x.toString(16).padStart(2, '0')).join('');
async function empreinte(pin, sel) {
  const cle = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(sel), iterations: 150000 }, cle, 256));
}
/** Ce qu'on garde à la place du code. Sans chiffrement disponible (page non sécurisée), le code reste tel quel. */
export async function coder(pin) {
  if (!globalThis.crypto?.subtle) return pin;
  const s = hex(crypto.getRandomValues(new Uint8Array(16)));
  return { s, h: await empreinte(pin, s) };
}
export async function bonCode(pin, garde) {
  if (!garde) return false;
  if (typeof garde === 'string') return pin === garde;         // code d'une version d'avant
  return globalThis.crypto?.subtle ? await empreinte(pin, garde.s) === garde.h : false;
}
/** Secondes à attendre avant un nouvel essai : rien jusqu'à 4 erreurs, puis 1 min, 2 min, 4 min… jusqu'à 1 h. */
export const attente = (e, maintenant = Date.now()) => e?.jusqu > maintenant ? Math.ceil((e.jusqu - maintenant) / 1000) : 0;
export const erreurCode = (e, maintenant = Date.now()) => { const n = (e?.n || 0) + 1; return { n, jusqu: n >= 5 ? maintenant + Math.min(3600, 60 * 2 ** (n - 5)) * 1000 : 0 }; };
