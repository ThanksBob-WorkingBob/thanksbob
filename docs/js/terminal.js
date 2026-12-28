// Thème « Working Bob » : l'application en terminal. Les couleurs et les formes sont dans terminal.css ;
// ici, ce que le CSS ne sait pas faire : le nom, les icônes, la coloration du code et le raccourci de recherche.
const R = document.documentElement;
export const TERMINAL = 'terminal';
export const actif = () => R.classList.contains(TERMINAL);
export const logo = '<img class="logo" src="img/working-bob.svg" alt="Working Bob">';
export const nom = () => actif() ? 'Working Bob' : 'Thanks Bob';
export const icone = () => actif() ? 'img/working-bob-192.png' : 'img/web-192.png';
export const raccourci = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';

// Coloration sans toucher à la page : le navigateur peint des passages (CSS Custom Highlight). Le code copié reste intact.
// L'ordre compte : un mot-clé dans une chaîne ou un commentaire n'en est pas un.
const MOTS = 'abstract|and|as|async|await|break|case|catch|class|const|continue|def|default|del|do|elif|else|enum|except|export|extends|extern|false|final|finally|fn|for|from|func|function|if|impl|implements|import|in|instanceof|interface|is|lambda|let|loop|match|mut|new|nil|None|not|null|or|package|pass|private|protected|public|pub|raise|return|self|static|struct|super|switch|this|throw|throws|trait|true|True|False|try|type|typeof|undefined|use|using|var|void|where|while|with|yield|SELECT|FROM|WHERE|JOIN|INSERT|UPDATE|DELETE|CREATE|TABLE|INTO|VALUES|ORDER|GROUP|BY|AND|OR|NOT|NULL|echo|fi|then|done|export|sudo';
const LEXIQUE = new RegExp([
  String.raw`(?<note>\/\*[\s\S]*?(?:\*\/|$)|<!--[\s\S]*?(?:-->|$)|(?<![:\w])\/\/[^\n]*|(?<=^|\n)[ \t]*#(?![\w-]+\s*\{)[^\n]*|(?<=\s)# [^\n]*)`,
  String.raw`(?<texte>"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|${'`'}(?:\\.|[^${'`'}\\])*${'`'})`,
  String.raw`(?<nombre>(?<![\w#])\d[\d_]*(?:\.\d+)?(?:[a-z%]{1,3})?\b)`,
  String.raw`(?<mot>(?<![\w$.-])(?:${MOTS})(?![\w$-])|(?<=<\/?)[a-zA-Z][\w-]*)`,
].join('|'), 'g');
const GENRES = ['note', 'texte', 'nombre', 'mot'];
/** Passages à colorer : [genre, début, fin]. */
export const passages = t => [...t.matchAll(LEXIQUE)].map(m => [GENRES.find(g => m.groups[g] !== undefined), m.index, m.index + m[0].length]);

const peut = typeof Highlight === 'function' && !!CSS.highlights;
const colorer = () => {
  for (const g of GENRES) CSS.highlights.delete('code-' + g);
  if (!actif()) return;
  const h = Object.fromEntries(GENRES.map(g => [g, new Highlight()]));
  // Au-delà, colorer coûterait plus que ça n'aide.
  for (const e of document.querySelectorAll('.ai pre code, .dif pre, .dif pre span')) for (const n of e.childNodes) if (n.nodeType === 3 && n.length < 60000)
    for (const [g, a, b] of passages(n.data)) { const r = new Range(); r.setStart(n, a); r.setEnd(n, b); h[g].add(r); }
  for (const g of GENRES) CSS.highlights.set('code-' + g, h[g]);
};
let prevu = 0;
const bientot = () => { if (!peut || prevu || !actif() && !CSS.highlights.size) return; prevu = setTimeout(() => { prevu = 0; colorer(); }, 60); };

export const demarrer = () => {
  new MutationObserver(bientot).observe(document.querySelector('#app'), { childList: true, subtree: true, characterData: true });
  document.addEventListener('keydown', e => {
    if (!actif() || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'k' || document.querySelector('dialog[open]')) return;
    const c = document.querySelector('nav.side #q') || document.querySelector('#say');
    if (c) { e.preventDefault(); c.focus(); c.select(); }
  });
};
// L'onglet du navigateur : son titre et son icône. Dans l'application de bureau, le titre fait aussi changer l'icône (bureau/principal.js).
const onglet = () => {
  document.title = nom();
  for (const l of document.querySelectorAll('link[rel=icon]')) {
    l.dataset.bob ??= l.getAttribute('href');
    l.setAttribute('href', !actif() ? l.dataset.bob : l.type === 'image/png' ? icone() : 'img/working-bob-onglet.svg');
  }
};
export const appliquer = theme => {
  const avant = actif(); R.classList.toggle(TERMINAL, theme === TERMINAL);
  if (avant !== actif()) onglet();
  bientot();
};
