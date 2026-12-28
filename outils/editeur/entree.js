// Éditeur de code de l'atelier, fait avec CodeMirror 6 (licence MIT, voir docs/atelier/LICENCES.txt).
import { basicSetup } from 'codemirror';
import { EditorState, Compartment, Prec } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { indentWithTab } from '@codemirror/commands';
import { HighlightStyle, syntaxHighlighting, StreamLanguage, indentUnit } from '@codemirror/language';
import { openSearchPanel } from '@codemirror/search';
import { unifiedMergeView } from '@codemirror/merge';
import { tags as t } from '@lezer/highlight';
import { javascript } from '@codemirror/lang-javascript';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { json } from '@codemirror/lang-json';
import { markdown } from '@codemirror/lang-markdown';
import { python } from '@codemirror/lang-python';
import { php } from '@codemirror/lang-php';
import { java } from '@codemirror/lang-java';
import { cpp } from '@codemirror/lang-cpp';
import { rust } from '@codemirror/lang-rust';
import { go } from '@codemirror/lang-go';
import { sql } from '@codemirror/lang-sql';
import { yaml } from '@codemirror/lang-yaml';
import { xml } from '@codemirror/lang-xml';
import { vue } from '@codemirror/lang-vue';
import { shell } from '@codemirror/legacy-modes/mode/shell';
import { ruby } from '@codemirror/legacy-modes/mode/ruby';
import { swift } from '@codemirror/legacy-modes/mode/swift';
import { toml } from '@codemirror/legacy-modes/mode/toml';
import { dockerFile } from '@codemirror/legacy-modes/mode/dockerfile';
import { powerShell } from '@codemirror/legacy-modes/mode/powershell';
import { csharp, kotlin, dart } from '@codemirror/legacy-modes/mode/clike';
import { lua } from '@codemirror/legacy-modes/mode/lua';
import { properties } from '@codemirror/legacy-modes/mode/properties';

const v = m => StreamLanguage.define(m);
const LANGUES = [
  [/\.(m?js|cjs|jsx)$/i, () => javascript({ jsx: true })], [/\.[mc]?tsx?$/i, n => javascript({ typescript: true, jsx: /x$/i.test(n) })],
  [/\.(html?|svelte|astro|ejs|njk|hbs)$/i, () => html()], [/\.vue$/i, () => vue()], [/\.(css|scss|sass|less)$/i, () => css()], [/\.(json|map|webmanifest)$/i, () => json()],
  [/\.(mdx?|markdown)$/i, () => markdown()], [/\.py$/i, () => python()], [/\.php$/i, () => php()], [/\.java$/i, () => java()], [/\.(c|h|cc|cpp|hpp|ino)$/i, () => cpp()],
  [/\.rs$/i, () => rust()], [/\.go$/i, () => go()], [/\.sql$/i, () => sql()], [/\.ya?ml$/i, () => yaml()], [/\.(xml|svg|plist|xaml)$/i, () => xml()],
  [/\.(sh|bash|zsh)$/i, () => v(shell)], [/(\.(rb|gemspec)|gemfile|rakefile)$/i, () => v(ruby)], [/\.swift$/i, () => v(swift)], [/\.toml$/i, () => v(toml)], [/dockerfile$/i, () => v(dockerFile)],
  [/\.ps1$/i, () => v(powerShell)], [/\.cs$/i, () => v(csharp)], [/\.kts?$/i, () => v(kotlin)], [/\.dart$/i, () => v(dart)], [/\.lua$/i, () => v(lua)], [/\.(ini|cfg|conf|properties|env.*)$/i, () => v(properties)],
];
// Les couleurs viennent de style.css : elles suivent le thème clair ou sombre.
const couleurs = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.operatorKeyword], color: 'var(--c-mot)' }, { tag: [t.string, t.special(t.string), t.regexp, t.attributeValue], color: 'var(--c-texte)' },
  { tag: [t.comment, t.meta], color: 'var(--c-note)', fontStyle: 'italic' }, { tag: [t.number, t.bool, t.null, t.atom, t.unit, t.color], color: 'var(--c-nombre)' },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.labelName], color: 'var(--c-action)' }, { tag: [t.typeName, t.className, t.tagName, t.namespace], color: 'var(--c-type)' },
  { tag: [t.propertyName, t.attributeName, t.definition(t.variableName)], color: 'var(--c-nom)' }, { tag: t.heading, fontWeight: '700' }, { tag: t.strong, fontWeight: '700' }, { tag: t.emphasis, fontStyle: 'italic' }, { tag: t.link, textDecoration: 'underline' }, { tag: t.invalid, color: 'var(--bad)' },
]);

/** `o` : change(), curseur(), garder(), mots (textes de la recherche), retour (aller à la ligne), clavier ([[touche, action]]). */
export function creer(parent, o) {
  const ligne = new Compartment(); let retour = o.retour;
  const vue = new EditorView({ parent, state: EditorState.create({}) });
  return {
    vue,
    etat(nom, texte, avant) {
      const l = LANGUES.find(x => x[0].test(nom.split('/').at(-1)));
      const tab = /^\t/m.test(texte), pas = tab ? '\t' : ' '.repeat(Math.min(8, /^( +)\S/m.exec(texte)?.[1].length || 2));
      return EditorState.create({ doc: texte, extensions: [
        Prec.highest(keymap.of([{ key: 'Mod-s', run: () => { o.garder(); return true; } }])), basicSetup, keymap.of([indentWithTab]), indentUnit.of(pas), EditorState.lineSeparator.of(/\r\n/.test(texte) ? '\r\n' : '\n'),
        syntaxHighlighting(couleurs), l && texte.length < 1e6 ? l[1](nom) : [], ligne.of(retour ? EditorView.lineWrapping : []), EditorState.phrases.of(o.mots || {}),
        EditorView.contentAttributes.of({ 'aria-label': nom, spellcheck: 'false' }),
        EditorView.updateListener.of(u => { if (u.docChanged && !u.transactions.some(x => x.isUserEvent('dehors'))) o.change(); if (u.docChanged || u.selectionSet) o.curseur(); }),
        avant === undefined ? [] : [EditorState.readOnly.of(true), unifiedMergeView({ original: avant, mergeControls: false, collapseUnchanged: { margin: 3, minSize: 6 } })],
      ] });
    },
    poser(e) { vue.setState(e); vue.dispatch({ effects: ligne.reconfigure(retour ? EditorView.lineWrapping : []) }); },
    texte: e => (e || vue.state).sliceDoc(),
    /** Le fichier a changé hors de l'éditeur : seul ce qui diffère est remplacé, le curseur reste en place. */
    remplacer(x) {
      const a = vue.state.sliceDoc(); if (a === x) return;
      const s = vue.state.lineBreak.length; // positions comptées avec un seul signe par fin de ligne
      const [p, q] = s === 2 ? [a.replace(/\r\n/g, '\n'), x.replace(/\r\n/g, '\n')] : [a, x];
      let d = 0, f = 0; while (d < p.length && d < q.length && p[d] === q[d]) d++; while (f < p.length - d && f < q.length - d && p[p.length - 1 - f] === q[q.length - 1 - f]) f++;
      vue.dispatch({ changes: { from: d, to: p.length - f, insert: vue.state.toText(s === 2 ? q.slice(d, q.length - f).replace(/\n/g, '\r\n') : q.slice(d, q.length - f)) }, userEvent: 'dehors' });
    },
    choix() { const r = vue.state.selection.main, d = vue.state.doc; return { t: vue.state.sliceDoc(r.from, r.to), a: d.lineAt(r.from).number, b: d.lineAt(r.to).number, c: r.head - d.lineAt(r.head).from + 1, l: d.lineAt(r.head).number }; },
    aller(n) { const l = vue.state.doc.line(Math.max(1, Math.min(n, vue.state.doc.lines))); vue.dispatch({ selection: { anchor: l.from }, effects: EditorView.scrollIntoView(l.from, { y: 'center' }) }); vue.focus(); },
    chercher() { openSearchPanel(vue); },
    retour(x) { retour = x; vue.dispatch({ effects: ligne.reconfigure(x ? EditorView.lineWrapping : []) }); },
  };
}
