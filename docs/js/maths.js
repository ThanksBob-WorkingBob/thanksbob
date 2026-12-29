// Formules écrites en LaTeX dans une réponse → MathML, que les navigateurs dessinent seuls. Les commandes inconnues restent lisibles telles quelles.
const e = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const GREC = Object.fromEntries('alpha α beta β gamma γ delta δ epsilon ϵ varepsilon ε zeta ζ eta η theta θ vartheta ϑ iota ι kappa κ lambda λ mu μ nu ν xi ξ pi π rho ρ sigma σ tau τ upsilon υ phi ϕ varphi φ chi χ psi ψ omega ω Gamma Γ Delta Δ Theta Θ Lambda Λ Xi Ξ Pi Π Sigma Σ Phi Φ Psi Ψ Omega Ω infty ∞ partial ∂ nabla ∇ ell ℓ hbar ℏ emptyset ∅ varnothing ∅ Re ℜ Im ℑ aleph ℵ prime ′'.split(' ').reduce((l, x, i) => (i % 2 ? l.at(-1).push(x) : l.push([x]), l), []));
const SIGNES = Object.fromEntries('times × cdot ⋅ div ÷ pm ± mp ∓ leq ≤ le ≤ geq ≥ ge ≥ neq ≠ ne ≠ approx ≈ equiv ≡ sim ∼ simeq ≃ propto ∝ in ∈ notin ∉ subset ⊂ subseteq ⊆ supset ⊃ cup ∪ cap ∩ setminus ∖ forall ∀ exists ∃ neg ¬ land ∧ lor ∨ wedge ∧ vee ∨ to → rightarrow → leftarrow ← Rightarrow ⇒ implies ⇒ Leftarrow ⇐ iff ⇔ Leftrightarrow ⇔ leftrightarrow ↔ mapsto ↦ ldots … cdots ⋯ dots … vdots ⋮ ddots ⋱ mid ∣ parallel ∥ perp ⊥ angle ∠ circ ∘ bullet ∙ star ⋆ oplus ⊕ otimes ⊗ langle ⟨ rangle ⟩ lfloor ⌊ rfloor ⌋ lceil ⌈ rceil ⌉ ll ≪ gg ≫ therefore ∴ because ∵ degree °'.split(' ').reduce((l, x, i) => (i % 2 ? l.at(-1).push(x) : l.push([x]), l), []));
const GRANDS = { sum: '∑', prod: '∏', int: '∫', iint: '∬', oint: '∮', bigcup: '⋃', bigcap: '⋂', lim: 'lim', max: 'max', min: 'min', sup: 'sup', inf: 'inf' };
const FONCTIONS = 'sin cos tan cot arcsin arccos arctan sinh cosh tanh log ln exp det dim ker gcd arg deg Pr'.split(' ');
const ACCENTS = { hat: '^', bar: '¯', overline: '¯', vec: '→', tilde: '~', dot: '˙', ddot: '¨', widehat: '^' };
const DOUBLE = { R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ', P: 'ℙ', E: '𝔼' };

/** `t` : la formule sans ses signes de début et de fin. `seule` : sur sa propre ligne. */
export function maths(t, seule = false) {
  const l = String(t).slice(0, 4000).match(/\\[a-zA-Z]+|\\.|[0-9]+(?:[.,][0-9]+)?|\s+|[\s\S]/gu) || []; let i = 0, prof = 0;
  const sp = () => { while (l[i] && !l[i].trim()) i++; };
  const g = x => x.length === 1 ? x[0] : `<mrow>${x.join('')}</mrow>`, texte = () => { sp(); if (l[i] !== '{') return l[i++] || ''; let n = 0, r = ''; do { if (l[i] === '{' && n++) r += '{'; else if (l[i] === '}' && --n) r += '}'; else if (!/^[{}]$/.test(l[i])) r += l[i]; i++; } while (i < l.length && n); return r; };
  const arg = () => (sp(), l[i]) === '{' ? (i++, g(suite('}'))) : un() || '<mrow></mrow>';
  const op = x => `<mo>${e(x)}</mo>`;
  function suite(fin) { const r = []; if (++prof > 60) { i = l.length; return r; } while (i < l.length) { if (l[i] === fin) { i++; break; } if (fin === '&' && /^(&|\\\\|\\end)$/.test(l[i])) break; const x = indices(); if (x) r.push(x); } prof--; return r; }
  function indices() {
    const grand = GRANDS[l[i]?.slice(1)] && l[i][0] === '\\' && !/int$/.test(l[i]); let b = un(), bas, haut; if (b === '') return ''; sp();
    while (l[i] === '_' || l[i] === '^' || l[i] === "'") { if (l[i] === "'") { i++; haut = (haut || '') + '<mo>′</mo>'; } else if (l[i++] === '_') bas = arg(); else haut = arg(); sp(); }
    if (!bas && !haut) return b; const k = grand && seule ? ['munder', 'mover', 'munderover'] : ['msub', 'msup', 'msubsup'], h = haut && /^(<mo>′<\/mo>){2,}$/.test(haut) ? `<mrow>${haut}</mrow>` : haut;
    return bas && h ? `<${k[2]}>${b}${bas}${h}</${k[2]}>` : bas ? `<${k[0]}>${b}${bas}</${k[0]}>` : `<${k[1]}>${b}${h}</${k[1]}>`;
  }
  function borne() { sp(); const x = l[i++] || '.', y = x[0] === '\\' ? SIGNES[x.slice(1)] || x.slice(1) : x; return y === '.' ? '' : `<mo stretchy="true">${e(y)}</mo>`; }
  function tableau(nom) {
    if (nom === 'array' && l[i] === '{') texte(); const L = [[]]; while (i < l.length && l[i] !== '\\end') { if (l[i] === '\\\\') { i++; L.push([]); continue; } if (l[i] === '&') { i++; if (l[i] === '&') L.at(-1).push(''); continue; } const d = i; L.at(-1).push(suite('&').join('')); if (i === d) i++; } if (l[i] === '\\end') { i++; texte(); }
    const b = { pmatrix: '()', bmatrix: '[]', vmatrix: '||', cases: '{' }[nom] || '', h = `<mtable${nom === 'cases' || /^align/.test(nom) ? ' columnalign="left"' : ''}>${L.filter(x => x.length).map(x => `<mtr>${x.map(y => `<mtd>${y}</mtd>`).join('')}</mtr>`).join('')}</mtable>`;
    return `<mrow>${b[0] ? `<mo stretchy="true">${b[0]}</mo>` : ''}${h}${b[1] ? `<mo stretchy="true">${b[1]}</mo>` : ''}</mrow>`;
  }
  function un() {
    const x = l[i++]; if (x === undefined || !x.trim()) return '';
    if (x === '{') return g(suite('}')); if (x === '}' || x === '&') return ''; if (/^\d/.test(x)) return `<mn>${x}</mn>`; if (/^\p{L}$/u.test(x)) return `<mi>${e(x)}</mi>`; if (x[0] !== '\\' || x === '\\') return op(x === '-' ? '−' : x);
    const c = x.slice(1);
    if (GREC[c]) return `<mi>${GREC[c]}</mi>`; if (SIGNES[c]) return op(SIGNES[c]); if (GRANDS[c]) return /^\W/.test(GRANDS[c]) ? `<mo largeop="${seule}">${GRANDS[c]}</mo>` : `<mo>${GRANDS[c]}</mo>`; if (FONCTIONS.includes(c)) return `<mi>${c}</mi>`;
    if (/^[dt]?frac$/.test(c)) { const a = arg(); return `<mfrac>${a}${arg()}</mfrac>`; } if (c === 'binom') { const a = arg(); return `<mrow><mo>(</mo><mfrac linethickness="0">${a}${arg()}</mfrac><mo>)</mo></mrow>`; }
    if (c === 'sqrt') { sp(); if (l[i] === '[') { i++; const n = g(suite(']')); return `<mroot>${arg()}${n}</mroot>`; } return `<msqrt>${arg()}</msqrt>`; }
    if (ACCENTS[c]) return `<mover accent="true">${arg()}<mo>${ACCENTS[c]}</mo></mover>`; if (c === 'underline') return `<munder>${arg()}<mo>_</mo></munder>`;
    if (/^(text|textbf|textit|mathrm|operatorname|mbox)$/.test(c)) { const m = c === 'text' || c[0] === 't' || c === 'mbox'; return m ? `<mtext>${e(texte())}</mtext>` : `<mi mathvariant="normal">${e(texte())}</mi>`; }
    if (/^math(bf|cal|it|sf|bb|frak)$/.test(c)) { const y = texte(); return `<mi>${e(c === 'mathbb' ? [...y].map(z => DOUBLE[z] || z).join('') : y)}</mi>`; }
    if (c === 'left') { const a = borne(), r = []; while (i < l.length && l[i] !== '\\right') { const d = i, y = indices(); if (y) r.push(y); if (i === d) i++; } i++; return `<mrow>${a}${r.join('')}${borne()}</mrow>`; }
    if (c === 'begin') return tableau(texte().replace('*', '')); if (/^(quad|qquad|,|;|:|!| )$/.test(c)) return c === '!' ? '' : `<mspace width="${{ quad: 1, qquad: 2 }[c] || .2}em"></mspace>`;
    if (c === '\\') return '<mspace linebreak="newline"></mspace>'; if (/^(displaystyle|textstyle|limits|nolimits|big|Big|bigg|Bigg|bigl|bigr)$/.test(c)) return ''; if (/^[{}%$#_&|]$/.test(c)) return op(c === '|' ? '‖' : c);
    return `<mtext>${e(x)}</mtext>`;
  }
  const r = []; while (i < l.length) { const d = i, x = indices(); if (x) r.push(x); if (i === d) i++; }
  return `<math${seule ? ' display="block"' : ''}><mrow>${r.join('')}</mrow></math>`;
}
/** Un passage entre deux $ est-il une formule, et pas deux prix ? */
export const formule = t => !/^\s|\s$/.test(t) && (/[\\^_=]/.test(t) || /^[a-zA-Z]$/.test(t) || /^[a-zA-Z0-9\s+\-*/().,<>]+$/.test(t) && /[a-zA-Z]/.test(t) && /[+\-*/<>]/.test(t) && !/[a-zA-Z]{4,}/.test(t));
