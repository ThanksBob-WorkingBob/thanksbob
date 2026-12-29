// L'index d'un dépôt : trouver un passage par ce qu'il fait, sans connaître son nom exact, et savoir quels fichiers dépendent l'un de l'autre.
// Tout se calcule sur l'appareil, sans IA et sans rien envoyer : les noms sont découpés (chargerPanier : charger, panier), les mots de même sens sont rapprochés
// (panier, cart), puis les passages sont classés selon la rareté des mots trouvés (BM25). Ce ne sont pas des vecteurs : un sens très éloigné des mots écrits peut être manqué.
const FAMILLES = `connexion login signin auth authentification authentication session connecter identifier identification
inscription signup register registration inscrire
motdepasse password passwd pwd mdp
utilisateur user personne person compte account membre member profil profile client customer
deconnexion logout signout deconnecter
panier cart basket
paiement payment pay payer checkout stripe facture invoice billing facturation abonnement subscription
commande order achat purchase
prix price cost cout tarif montant amount total
remise discount coupon promo reduction taxe tax tva vat
produit product article item
supprimer delete remove effacer retirer destroy enlever
ajouter add create creer nouveau new insert inserer
modifier edit update changer change maj mise patch
enregistrer save sauver store persist ecrire write garder keep
lire read load charger get fetch recuperer retrieve obtenir
envoyer send post submit soumettre expedier emettre emit
recevoir receive reception
chercher search find query recherche trouver lookup filtrer filter
trier sort order ordre classer rank
afficher show display render montrer draw dessiner view vue ecran screen
cacher hide masquer hidden
bouton button btn clic click
fenetre window modal dialog dialogue popup
menu nav navigation sidebar barre
formulaire form champ field input saisie
erreur error exception fail echec failure panne bug
verifier check validate validation valider verify controle controler
message mail email courriel notification notifier notify alerte alert toast
fichier file dossier folder directory repertoire
image picture photo img
couleur color colour theme sombre dark clair light
taille size largeur width hauteur height
date time temps heure hour jour day horaire calendar calendrier
langue language locale traduction translation translate i18n traduire lang
base database db sql table requete migration schema
serveur server backend api route endpoint
requete request req reponse response res
essai test spec tester essayer
reglage setting config configuration option parametre preference parameter
demarrer start launch lancer run init initialiser begin boot
arreter stop cancel annuler abort end finir fin
attendre wait delay timeout delai
liste list array tableau collection
telecharger download upload importer import exporter export
cle key token jeton secret
droit permission role access acces autorisation authorize autoriser
cache memoire memory
synchroniser sync synchronisation synchronize
fermer close ouvrir open
copier copy dupliquer duplicate clone cloner
calculer compute calculate calcul
arrondir round
adresse address url lien link
page site web navigateur browser
son sound audio voix voice
video film recording
reseau network connection hors ligne offline
journal log logger trace
deployer deploy release publier publish livraison`.split('\n').map(l => l.trim().split(/\s+/));
const plat = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const VIDES = new Set('le la les un une des du de et ou en a au aux dans par pour sur avec sans que qui quoi est sont ce cette ces se sa son ses je tu il nous vous mon mes votre vos nos the an and or of to in on for with is are be this that it its how where what which when does do comment quel quelle quels quelles fait faire const let var function return if else true false null undefined class public private static void self'.split(' '));
/** Une racine courte : pluriels et terminaisons courantes en français et en anglais. */
export const racine = m => { let r = m; if (r.length > 4) r = r.replace(/(ations?|ements?|ings?|ers?|ees?|es|ed|ez|s|x|e)$/, ''); return r.length < 3 ? m : r; };
const FAM = new Map(); FAMILLES.forEach((l, i) => l.forEach(m => { const r = racine(m); if (!FAM.has(r)) FAM.set(r, []); if (!FAM.get(r).includes(i)) FAM.get(r).push(i); }));
/** Les mots d'un texte ou d'un nom : chargerPanier, charger_panier et « charger le panier » donnent les mêmes. */
export const termes = t => plat(t).replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]+/).filter(m => m.length > 1 && m.length < 40 && !VIDES.has(m) && !/^\d+$/.test(m)).map(racine);

const DEF = /(?:\b(?:function\*?|class|interface|type|enum|struct|trait|impl|def|fn|func|module|namespace|object|record|sub|procedure|macro)\s+|\b(?:const|let|var|val)\s+(?=[\w$]+\s*(?::[^=\n]+)?=\s*(?:async\s*)?(?:\(|function|[\w$]+\s*=>|class)))([\p{L}_$][\p{L}\p{N}_$]*)/gu;
/** Les noms définis dans un passage. */
export const symboles = t => [...new Set([...t.matchAll(DEF)].map(m => m[1]))].slice(0, 60);
const LONG = 40, PAS = 32;
export const decouper = t => { const l = t.split('\n'), r = []; for (let i = 0; i < l.length; i += PAS) { const x = l.slice(i, i + LONG).join('\n').slice(0, 6000); if (x.trim()) r.push({ a: i + 1, b: Math.min(l.length, i + LONG), t: x }); if (i + LONG >= l.length) break; } return r; };

/** Un index vide. `m` : l'état de chaque fichier déjà lu (date, empreinte), pour ne relire que ce qui change. */
export const neuf = () => ({ f: new Map(), l: new Map(), n: 0, long: 0 });
export function retirer(x, p) { const f = x.f.get(p); if (!f) return; for (const m of f.m) { x.n--; x.long -= m.long; for (const t of m.tf.keys()) { const s = x.l.get(t); s?.delete(m); if (s && !s.size) x.l.delete(t); } } x.f.delete(p); }
export function poser(x, p, texte, marque = '') {
  retirer(x, p); const noms = termes(p), f = { marque, m: [], imp: imports(p, texte), sym: symboles(texte) };
  for (const c of decouper(texte)) {
    const tf = new Map(), plus = (t, n) => tf.set(t, (tf.get(t) || 0) + n); for (const t of termes(c.t)) plus(t, 1); for (const s of symboles(c.t)) for (const t of termes(s)) plus(t, 3); for (const t of noms) plus(t, 2);
    const m = { p, a: c.a, b: c.b, tf, long: [...tf.values()].reduce((a, b) => a + b, 0) }; f.m.push(m); x.n++; x.long += m.long; for (const t of tf.keys()) { if (!x.l.has(t)) x.l.set(t, new Set()); x.l.get(t).add(m); }
  }
  x.f.set(p, f);
}
/** Les passages les plus proches d'une question : [{ p, a, b, note }]. Au plus deux par fichier. */
export function chercher(x, q, max = 12) {
  const notes = new Map(), moy = x.long / (x.n || 1), voulus = new Map(); for (const t of termes(q)) { voulus.set(t, 1); }
  for (const t of [...voulus.keys()]) for (const i of FAM.get(t) || []) for (const s of FAMILLES[i]) { const r = racine(s); if (!voulus.has(r)) voulus.set(r, .55); }
  // Un mot et ses synonymes ne comptent qu'une fois par passage : le meilleur des deux.
  const groupes = [...new Set(termes(q))].map(t => [[t, 1], ...(FAM.get(t) || []).flatMap(i => FAMILLES[i].map(racine)).filter((s, i, l) => s !== t && l.indexOf(s) === i).map(s => [s, .55])]);
  for (const g of groupes) { const ici = new Map(); for (const [t, k] of g) { const s = x.l.get(t); if (!s) continue; const idf = Math.log(1 + (x.n - s.size + .5) / (s.size + .5)); for (const m of s) { const f = m.tf.get(t), v = k * idf * f * 2.2 / (f + 1.2 * (.25 + .75 * m.long / moy)); if (v > (ici.get(m) || 0)) ici.set(m, v); } } for (const [m, v] of ici) { const n = notes.get(m) || [0, 0]; notes.set(m, [n[0] + v, n[1] + 1]); } }
  const l = [...notes].map(([m, [v, n]]) => ({ p: m.p, a: m.a, b: m.b, note: v * (.5 + .5 * n / groupes.length) * (/(^|\/)(tests?|__tests__|spec|vendor|dist|build)\/|\.(test|spec|min)\./i.test(m.p) && !/test|essai|spec/i.test(q) ? .55 : 1) * (/\.(md|txt|json|ya?ml|lock|svg)$/i.test(m.p) ? .7 : 1) })).sort((a, b) => b.note - a.note), par = {}, r = [];
  for (const y of l) { if ((par[y.p] = (par[y.p] || 0) + 1) > 2) continue; r.push(y); if (r.length >= max) break; } return r;
}

// ---------- Relations ----------
/** Ce qu'un fichier demande : les chemins écrits dans ses imports. */
export function imports(p, t) {
  const r = new Set(), e = p.split('.').at(-1).toLowerCase(), va = re => { for (const m of t.matchAll(re)) { const x = m[1] || m[2]; if (x) r.add(x); } };
  if (/^(m?[jt]sx?|cjs|cts|mts|vue|svelte|astro)$/.test(e)) { va(/\bfrom\s*['"]([^'"\n]+)['"]/g); va(/\bimport\s*\(?\s*['"]([^'"\n]+)['"]/g); va(/\brequire\s*\(\s*['"]([^'"\n]+)['"]/g); }
  else if (e === 'py') { va(/^\s*from\s+([.\w]+)\s+import/gm); va(/^\s*import\s+([\w.]+)/gm); }
  else if (/^(css|scss|sass|less)$/.test(e)) va(/@(?:import|use|forward)\s+(?:url\()?['"]?([^'")\s;]+)/g);
  else if (/^html?$/.test(e)) va(/<(?:script|link|img|iframe)\b[^>]*?\b(?:src|href)\s*=\s*["']([^"'#?]+)/gi);
  else if (/^(c|h|cc|cpp|hpp|cxx|m|mm)$/.test(e)) va(/#\s*(?:include|import)\s*"([^"]+)"/g);
  else if (/^(java|kt|kts|scala|cs|swift|dart)$/.test(e)) va(/^\s*(?:import|using)\s+(?:static\s+)?['"]?([\w./:-]+)/gm);
  else if (e === 'php') { va(/^\s*use\s+([\w\\]+)/gm); va(/\b(?:require|include)(?:_once)?\s*\(?\s*['"]([^'"\n]+)['"]/g); }
  else if (e === 'rb') va(/\brequire(?:_relative)?\s*\(?\s*['"]([^'"\n]+)['"]/g);
  else if (e === 'rs') { va(/^\s*(?:pub\s+)?mod\s+(\w+)\s*;/gm); va(/^\s*use\s+((?:crate|super|self)::[\w:]+)/gm); }
  else if (e === 'go') va(/^\s*(?:import\s+)?(?:[\w.]+\s+)?"([\w./-]+)"\s*$/gm);
  return [...r].slice(0, 200);
}
const joindre = (d, x) => { const l = d ? d.split('/') : []; for (const y of x.split('/')) { if (!y || y === '.') continue; if (y === '..') l.pop(); else l.push(y); } return l.join('/'); };
/** Le fichier du dépôt visé par un import, ou '' si c'est une bibliothèque. */
export function resoudre(p, i, tous) {
  const d = p.split('/').slice(0, -1).join('/'), e = p.split('.').at(-1).toLowerCase(), l = []; let x = i.split(/[?#]/)[0];
  if (e === 'py') { const m = /^(\.*)(.*)$/.exec(x), h = m[1] ? joindre(d, '../'.repeat(m[1].length - 1)) : ''; x = m[2].replace(/\./g, '/'); l.push(joindre(h, x)); if (!m[1]) l.push(joindre(d, x)); }
  else if (/::|\\/.test(x)) l.push(joindre(e === 'rs' ? 'src' : '', x.replace(/^(crate|self|super)::/, '').replace(/::|\\/g, '/')), joindre('', x.replace(/::|\\/g, '/').split('/').slice(1).join('/')), joindre('', x.replace(/^(crate|self|super)::/, 'src/').replace(/::|\\/g, '/').split('/').slice(0, -1).join('/')));
  else if (/^(java|kt|kts|scala|cs)$/.test(e)) { const q = x.replace(/\./g, '/') + '.' + e; for (const y of tous) if (y === q || y.endsWith('/' + q)) return y; return ''; }
  else if (/^\./.test(x)) l.push(joindre(d, x)); else if (/^[@~]\//.test(x)) l.push(joindre('src', x.slice(2)), x.slice(2)); else if (x[0] === '/') l.push(x.slice(1), joindre('public', x.slice(1))); else l.push(joindre(d, x), x);
  for (const b of l) if (b) for (const s of ['', '.js', '.ts', '.tsx', '.jsx', '.mjs', '.cjs', '.vue', '.svelte', '.py', '.rb', '.rs', '.php', '.scss', '.css', '/index.js', '/index.ts', '/index.tsx', '/index.jsx', '/__init__.py', '/mod.rs']) if (tous.has(b + s)) return b + s;
  const js = l.map(b => b.replace(/\.js$/, '')).find(b => tous.has(b + '.ts') || tous.has(b + '.tsx')); return js === undefined ? '' : tous.has(js + '.ts') ? js + '.ts' : js + '.tsx';
}
/** Ce qu'un fichier utilise, et ce qui l'utilise : { utilise, parQui, sym }. */
export function relations(x, p) {
  const tous = new Set(x.f.keys()), f = x.f.get(p); if (!f) return null; const va = (q, g) => [...new Set(g.imp.map(i => resoudre(q, i, tous)).filter(y => y && y !== q))];
  return { utilise: va(p, f), parQui: [...x.f].filter(([q, g]) => q !== p && g.imp.length && va(q, g).includes(p)).map(y => y[0]), sym: f.sym };
}

// ---------- Documentations et compétences ----------
/** Un nom écrit en petit, sans accent ni espace : « Mise en page » donne mise-en-page. */
export const nomme = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** « Nom https://adresse », une par ligne. */
export const docsDe = t => String(t || '').split('\n').map(l => /^\s*(.*?)\s*(https:\/\/\S+)\s*$/.exec(l)).filter(Boolean).map(m => { let n = m[1]; try { n ||= new URL(m[2]).hostname; } catch { return null; } return { n: n.replace(/[\s\]@[]+/g, '-').slice(0, 40), u: m[2] }; }).filter((x, i, l) => x && l.findIndex(y => y?.n === x.n) === i).slice(0, 20);
/** L'en-tête d'une compétence ou d'une règle : { nom, dit, reste, tete }. */
export function entete(t) {
  const m = /^\ufeff?---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(t), tete = {}; if (!m) return { tete, reste: t.trim() }; let k = '';
  for (const l of m[1].split(/\r?\n/)) { const x = /^([\w-]+):\s*(.*)$/.exec(l); if (x) { k = x[1].toLowerCase(); tete[k] = /^[|>][-+]?$/.test(x[2]) ? '' : x[2].replace(/^(["'])([\s\S]*)\1$/, '$2'); } else if (k && /^\s/.test(l)) tete[k] = (tete[k] + ' ' + l.trim().replace(/^- /, '')).trim(); }
  return { tete, reste: t.slice(m[0].length).trim() };
}
const OU = /^(?:\.claude|\.cursor|\.agents|\.codex|\.github)\/(?:skills\/([^/]+)\/SKILL\.md|(?:commands|prompts)\/([^/]+?)(?:\.prompt)?\.md)$/i;
/** Les compétences d'un dépôt : { nom, p }. */
export const competencesDe = l => l.map(p => { const m = OU.exec(p); return m && { nom: nomme(m[1] || m[2]), p, cmd: !!m[2] }; }).filter((x, i, t) => x?.nom && t.findIndex(y => y?.nom === x.nom) === i).slice(0, 60);

/** Les extraits d'une documentation les plus proches d'une question. */
export function extraits(pages, q, max = 12000) {
  const x = neuf(), t = {}; pages.forEach((p, i) => { t[i] = p.x.split('\n'); poser(x, String(i), p.x); }); const l = chercher(x, q, 10), vus = []; let r = '';
  for (const y of l.length ? l : [{ p: '0', a: 1, b: 60 }]) { if (vus.some(v => v.p === y.p && y.a <= v.b && y.b >= v.a)) continue; vus.push(y); const m = `\n--- ${pages[y.p].t} — ${pages[y.p].u} ---\n${t[y.p].slice(y.a - 1, y.b).join('\n').trim()}\n`; if (r.length + m.length > max) { if (!r) r = m.slice(0, max); break; } r += m; } return r.trim();
}
