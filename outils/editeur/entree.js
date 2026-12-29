// Éditeur de code de l'atelier, fait avec CodeMirror 6 (licence MIT, voir docs/atelier/LICENCES.txt).
import { basicSetup } from 'codemirror';
import { EditorState, Compartment, Prec, StateField, StateEffect, Text } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin, WidgetType, keymap } from '@codemirror/view';
import { indentWithTab } from '@codemirror/commands';
import { HighlightStyle, syntaxHighlighting, syntaxTree, StreamLanguage, indentUnit } from '@codemirror/language';
import { forceLinting, lintGutter, linter } from '@codemirror/lint';
import { openSearchPanel } from '@codemirror/search';
import { getChunks, unifiedMergeView } from '@codemirror/merge';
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

const enTexte = t => Text.of(t.split('\n'));   // le texte des demandes n'a que des fins de ligne simples
// ---------- La suite proposée (touche Tab) ----------
// Une proposition est une liste de remplacements { from, to, insert }, dans l'ordre du texte. Tab prend le premier ; les suivants restent proposés.
const poserSuite = StateEffect.define();
class Fantome extends WidgetType {
  constructor(t, bloc) { super(); this.t = t; this.bloc = bloc; }
  eq(x) { return x.t === this.t && x.bloc === this.bloc; }
  toDOM() { const e = document.createElement('span'); e.className = 'cm-fantome' + (this.bloc ? ' cm-neuf' : ''); e.setAttribute('aria-hidden', 'true'); e.textContent = this.t; return e; }
  ignoreEvent() { return true; }
}
const suiteF = StateField.define({
  create: () => [],
  update(l, tr) {
    for (const e of tr.effects) if (e.is(poserSuite)) return e.value;
    if (!l.length) return l;
    if (!tr.docChanged) return tr.selection && !tr.isUserEvent('suite') ? [] : l;
    if (tr.isUserEvent('suite')) return l.map(x => ({ from: tr.changes.mapPos(x.from, 1), to: tr.changes.mapPos(x.to, 1), insert: x.insert }));
    // La personne tape elle-même le début de ce qui est proposé : le reste demeure.
    let tape = null, n = 0; tr.changes.iterChanges((a, b, c, d, t) => { n++; tape = { a, b, t: t.toString() }; });
    const x = l[0]; return n === 1 && x.from === x.to && tape.a === x.from && tape.b === x.from && tape.t && x.insert.startsWith(tape.t) && x.insert.length > tape.t.length ? [{ from: x.from + tape.t.length, to: x.from + tape.t.length, insert: x.insert.slice(tape.t.length) }] : [];
  },
  provide: f => EditorView.decorations.from(f, l => Decoration.set(l.flatMap(x => [...x.to > x.from ? [Decoration.mark({ class: 'cm-retire' }).range(x.from, x.to)] : [], ...x.insert ? [Decoration.widget({ widget: new Fantome(x.insert, x.to > x.from), side: 1 }).range(x.to)] : []]), true)),
});
const prendreSuite = v => {
  const [x, ...reste] = v.state.field(suiteF); if (!x) return false; const n = enTexte(x.insert), d = n.length - (x.to - x.from);
  v.dispatch({ changes: { from: x.from, to: x.to, insert: n }, selection: { anchor: x.from + n.length }, scrollIntoView: true, userEvent: 'suite', effects: poserSuite.of(reste.map(y => ({ ...y, from: y.from + d, to: y.to + d }))) }); return true;
};
const prendreMot = v => {
  const [x] = v.state.field(suiteF); if (!x || x.to > x.from) return false; const m = /^\s*\S+/.exec(x.insert)?.[0]; if (!m || m === x.insert) return prendreSuite(v);
  v.dispatch({ changes: { from: x.from, insert: enTexte(m) }, selection: { anchor: x.from + m.length }, userEvent: 'input.type' }); return true;
};
/** Attend une pause dans la frappe, puis demande la suite à `o.suite`. Une nouvelle touche annule la demande. */
const suites = o => ViewPlugin.fromClass(class {
  constructor(v) { this.v = v; this.m = 0; this.a = null; }
  update(u) {
    if (!u.docChanged && !u.selectionSet) return;
    clearTimeout(this.m); this.a?.abort(); this.a = null;
    if (!u.docChanged || !u.transactions.some(x => x.isUserEvent('input') || x.isUserEvent('delete') || x.isUserEvent('suite')) || u.state.field(suiteF).length) return;
    this.m = setTimeout(() => this.demander(), 450);
  }
  async demander() {
    const s = this.v.state, r = s.selection.main; if (!r.empty || s.readOnly || s.field(placeF) || s.field(revueF) !== null || !this.v.hasFocus || !o.suite) return;
    const a = this.a = new AbortController();
    try { const l = await o.suite({ texte: s.doc.toString(), pos: r.head, signal: a.signal }); if (!a.signal.aborted && l?.length && this.v.state.doc === s.doc) this.v.dispatch({ effects: poserSuite.of(l) }); }
    catch (e) { if (!a.signal.aborted) console.error(e.message); }
  }
  destroy() { clearTimeout(this.m); this.a?.abort(); }
});

// ---------- Modifier sur place ----------
const poserPlace = StateEffect.define();   // { from, to } ou null
class Saisie extends WidgetType {
  constructor(o, r) { super(); this.o = o; this.r = r; }
  eq(x) { return x.r === this.r; }
  toDOM(v) {
    const e = document.createElement('form'), z = document.createElement('input'), b = document.createElement('button'), x = document.createElement('button'), m = this.o.mots || {}; e.className = 'cm-surplace';
    z.placeholder = m.surplace || ''; z.setAttribute('aria-label', m.surplace || ''); z.autocomplete = 'off'; b.textContent = m.surplaceok || 'OK'; x.type = 'button'; x.textContent = m.surplacenon || 'x'; x.className = 'alt'; e.append(z, b, x);
    const fin = () => { this.a?.abort(); v.dispatch({ effects: poserPlace.of(null) }); v.focus(); };
    x.onclick = fin; e.onkeydown = k => { k.stopPropagation(); if (k.key === 'Escape') { k.preventDefault(); fin(); } };
    e.onsubmit = async k => {
      k.preventDefault(); const t = z.value.trim(); if (!t || b.disabled) return; const s = v.state, { from, to } = s.field(placeF); b.disabled = z.disabled = true; b.textContent = m.surplacevif || '…'; this.a = new AbortController();
      try {
        const n = await this.o.surplace({ consigne: t, texte: s.doc.toString(), from, to, signal: this.a.signal }); if (this.a.signal.aborted) return;
        const p = v.state.field(placeF); if (!p) return; if (n === null || n === undefined) throw new Error('vide');
        v.dispatch({ effects: poserPlace.of(null) }); relire(v, { from: p.from, to: p.to, insert: enTexte(n) }, this.o); v.focus();
      } catch (y) { if (this.a.signal.aborted) return; console.error(y.message); b.disabled = z.disabled = false; b.textContent = m.surplaceok || 'OK'; this.o.rate?.(y); z.focus(); }
    };
    setTimeout(() => z.focus(), 0); return e;
  }
  ignoreEvent() { return true; }
}
const placeF = StateField.define({
  create: () => null,
  update(p, tr) { for (const e of tr.effects) if (e.is(poserPlace)) return e.value; return p && tr.docChanged ? { ...p, from: tr.changes.mapPos(p.from, 1), to: tr.changes.mapPos(p.to, -1) } : p; },
});
const placeV = o => EditorView.decorations.compute([placeF], s => { const p = s.field(placeF); return p ? Decoration.set([Decoration.widget({ widget: new Saisie(o, p.k), block: true, side: -1 }).range(s.doc.lineAt(p.from).from), ...p.to > p.from ? [Decoration.mark({ class: 'cm-vise' }).range(p.from, p.to)] : []], true) : Decoration.none; });

// ---------- Relire dans l'éditeur ce qui vient d'être changé, passage par passage ----------
const revue = new Compartment(), poserRevue = StateEffect.define();
const revueF = StateField.define({ create: () => null, update(r, tr) { for (const e of tr.effects) if (e.is(poserRevue)) return e.value; return r; } });
function relire(v, changes, o) {
  const avant = v.state.doc; if (v.state.field(revueF) !== null) finir(v, true, o);
  v.dispatch({ changes, userEvent: 'dehors', effects: [poserRevue.of(avant), revue.reconfigure(unifiedMergeView({ original: avant, mergeControls: (type, action) => { const b = document.createElement('button'), m = o.mots || {}; b.textContent = type === 'accept' ? m.garder : m.refuser; b.className = type === 'accept' ? 'cm-garde' : 'cm-refuse'; b.onmousedown = action; return b; }, allowInlineDiffs: true }))] });
  o.revue?.(true);
}
function finir(v, garder, o) {
  const avant = v.state.field(revueF); if (avant === null) return;
  v.dispatch({ ...garder ? {} : { changes: { from: 0, to: v.state.doc.length, insert: avant }, userEvent: 'dehors' }, effects: [poserRevue.of(null), revue.reconfigure([])] });
  o.revue?.(false);
}

// ---------- Erreurs soulignées ----------
const ERREURS = /\.([mc]?[jt]sx?|json|py|css)$/i;
const syntaxe = (v, nom, mots) => {
  const l = [], d = v.state.doc; if (!ERREURS.test(nom) || d.length > 400000) return l;
  if (/\.json$/i.test(nom) && /(^|\/)(tsconfig|jsconfig|\.eslintrc)|\.vscode\//.test(nom)) return l;   // ces fichiers acceptent les commentaires
  syntaxTree(v.state).iterate({ enter: n => { if (!n.type.isError || l.length >= 20) return; const li = d.lineAt(n.from); if (l.some(x => d.lineAt(x.from).number === li.number)) return; const from = Math.min(n.from, d.length), to = Math.max(n.to, Math.min(li.to, from + 1)); l.push({ from: to > from ? from : Math.max(0, from - 1), to, severity: 'error', message: mots.syntaxe || 'Syntax' }); } });
  return l;
};

/** `o` : change(), curseur(), garder(), mots (textes de la recherche), retour (aller à la ligne), clavier ([[touche, action]]).
 * `suite({ texte, pos, signal })` : les remplacements proposés pendant l'écriture. `surplace({ consigne, texte, from, to, signal })` : le nouveau texte du passage.
 * `revue(ouverte)` : une relecture commence ou finit. `corriger({ l, t })` : la personne veut faire corriger une erreur. */
export function creer(parent, o) {
  const ligne = new Compartment(); let retour = o.retour, dehors = [], nomVu = '';
  const problemes = v => { const d = v.state.doc, corr = m => o.corriger ? [{ name: o.mots?.corriger || 'Fix', apply: (w, from) => o.corriger({ l: w.state.doc.lineAt(from).number, t: m }) }] : [];
    return [...syntaxe(v, nomVu, o.mots || {}), ...dehors.filter(x => x.l >= 1 && x.l <= d.lines && d.line(x.l).text === x.vu).map(x => { const li = d.line(x.l), from = Math.min(li.to, li.from + Math.max(0, (x.c || 1) - 1)), mot = /^[\w$]+/.exec(li.text.slice(from - li.from))?.[0].length || 1; return { from: x.c ? from : li.from, to: x.c ? Math.min(li.to, from + mot) : li.to, severity: x.g === 'a' ? 'warning' : 'error', message: x.t, source: x.s }; })].map(x => ({ ...x, actions: corr(x.message) })); };
  const vue = new EditorView({ parent, state: EditorState.create({}) });
  return {
    vue,
    etat(nom, texte, avant) {
      nomVu = nom;
      const l = LANGUES.find(x => x[0].test(nom.split('/').at(-1)));
      const tab = /^\t/m.test(texte), pas = tab ? '\t' : ' '.repeat(Math.min(8, /^( +)\S/m.exec(texte)?.[1].length || 2));
      return EditorState.create({ doc: texte, extensions: [
        Prec.highest(keymap.of([{ key: 'Mod-s', run: () => { o.garder(); return true; } }])), basicSetup, keymap.of([indentWithTab]), indentUnit.of(pas), EditorState.lineSeparator.of(/\r\n/.test(texte) ? '\r\n' : '\n'),
        syntaxHighlighting(couleurs), l && texte.length < 1e6 ? l[1](nom) : [], ligne.of(retour ? EditorView.lineWrapping : []), EditorState.phrases.of(o.mots || {}),
        EditorView.contentAttributes.of({ 'aria-label': nom, spellcheck: 'false' }),
        EditorView.updateListener.of(u => { if (u.docChanged && !u.transactions.some(x => x.isUserEvent('dehors'))) o.change(); if (u.docChanged || u.selectionSet) o.curseur(); if (u.state.field(revueF, false) && (u.docChanged || u.transactions.some(x => x.isUserEvent('accept'))) && !getChunks(u.state)?.chunks.length) setTimeout(() => finir(vue, true, o)); }),
        suiteF, placeF, revueF, revue.of([]), placeV(o), avant === undefined ? suites(o) : [], Prec.highest(keymap.of([{ key: 'Tab', run: prendreSuite }, { key: 'Mod-ArrowRight', run: prendreMot }, { key: 'Escape', run: v => v.state.field(suiteF).length ? (v.dispatch({ effects: poserSuite.of([]) }), true) : false }])),
        avant === undefined ? [lintGutter(), linter(problemes, { delay: 600 })] : [],
        avant === undefined ? [] : [EditorState.readOnly.of(true), unifiedMergeView({ original: avant, mergeControls: false, collapseUnchanged: { margin: 3, minSize: 6 } })],
      ] });
    },
    /** Les erreurs trouvées par une commande, pour le fichier montré : [{ l, c, t, s, g }] (ligne, colonne, texte, source, 'a' pour un avertissement). */
    signaler(l) { const d = vue.state.doc; dehors = l.map(x => ({ ...x, vu: x.l <= d.lines && x.l > 0 ? d.line(x.l).text : null })); forceLinting(vue); },
    fautes: () => problemes(vue),
    surPlace() { if (vue.state.readOnly || vue.state.field(placeF)) return; const r = vue.state.selection.main, d = vue.state.doc; let { from, to } = r; if (r.empty) { const l = d.lineAt(r.head); from = to = l.text.trim() ? l.from : r.head; if (l.text.trim()) to = l.to; } else { from = d.lineAt(from).from; const f = d.lineAt(to); to = f.from === to && to > from ? to - 1 : f.to; } vue.dispatch({ effects: poserPlace.of({ from, to, k: {} }) }); },
    revoir: () => vue.state.field(revueF, false) ? getChunks(vue.state)?.chunks.length || 0 : 0,
    finirRevue: garder => finir(vue, garder, o),
    proposer(l) { vue.dispatch({ effects: poserSuite.of(l) }); }, propose: () => vue.state.field(suiteF, false) || [],
    poser(e, nom) { if (nom) nomVu = nom; vue.setState(e); vue.dispatch({ effects: ligne.reconfigure(retour ? EditorView.lineWrapping : []) }); },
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
