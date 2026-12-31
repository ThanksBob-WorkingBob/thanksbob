// Les mots du mode Auto et de la recherche sur Internet, pour l'application Mac : les mêmes que sur PC (docs/js/auto.js, docs/js/langue.js).
// node outils/auto-mac.mjs [dossier js] : refait apple/Atelier/Sources/Atelier/AutoMots.swift. « verifie » à la place : dit s'il est à jour.
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const NOMS = ['CHANTIER', 'OUTIL', 'REUNIT', 'COMME', 'VAETVIENT', 'ENNUI', 'LIVRE', 'DELICAT', 'CONSTRUIT', 'BATIT', 'RETOUCHE', 'BREF', 'OUVRAGE', 'PETIT', 'SALUT', 'QUESTION', 'POLI', 'DIRE', 'ACTE', 'EXPLIQUE', 'PANNE', 'MORCEAUX', 'SUITE', 'AJOUT', 'RATE', 'CJK'];
const verifie = process.argv[2] === 'verifie', lire = f => readFileSync(process.argv[2] && !verifie ? join(process.argv[2], f) : new URL('../docs/js/' + f, import.meta.url), 'utf8');
const js = lire('auto.js').replace(/^import .*$/gm, ''), l1 = lire('langue.js'), langues = ['FRAIS', 'SOMME', 'ACHAT', 'CREATION'], tables = langues.map(n => new RegExp(`^const ${n} = \\{[\\s\\S]*?\\};$`, 'm').exec(l1)[0]).join('\n'), f = join(tmpdir(), `auto-mac-${process.pid}.mjs`);
writeFileSync(f, `const L = s => s.raw[0], pro = {};\n${js}\n${tables}\nexport { ${[...NOMS, ...langues]} };`);
const m = await import(pathToFileURL(f)); rmSync(f);
/** Coupe aux « | » qui ne sont dans aucune parenthèse. */
const couper = s => {
  const l = ['']; let p = 0, dans = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\\') { l[l.length - 1] += c + s[++i]; continue; }
    if (dans) dans = c !== ']'; else if (c === '[') dans = true; else if (c === '(') p++; else if (c === ')') p--; else if (c === '|' && !p) { l.push(''); continue; }
    l[l.length - 1] += c;
  }
  return l;
};
/** Où finit la parenthèse ouverte au début. */
const ferme = s => { let p = 0, dans = false; for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === '\\') { i++; continue; } if (dans) dans = c !== ']'; else if (c === '[') dans = true; else if (c === '(') p++; else if (c === ')' && !--p) return i; } return -1; };
/** Une longue liste se coupe en paquets, essayés l'un après l'autre : la même chose, cinq fois plus vite dans un long message. Les mots d'Asie attendent un signe qui n'est pas latin. */
const paquets = s => {
  const l = couper(s); if (l.length < 8 && s.length < 600) return [s];
  const b = l.filter(x => x.startsWith('\\b')).flatMap(x => { const n = x.slice(2); return n[0] === '(' && n[1] !== '?' && ferme(n) === n.length - 1 ? couper(n.slice(1, -1)) : [n]; }), autres = l.filter(x => !x.startsWith('\\b')), asie = autres.filter(x => /^[^\x00-\x7f]/.test(x)), latin = autres.filter(x => !asie.includes(x));
  const r = []; for (let i = 0; i < b.length; i += 8) r.push(`\\b(?:${b.slice(i, i + 8).join('|')})`);
  if (latin.length) r.push(latin.join('|')); if (asie.length) r.push(`(?=[^\\x00-\\x7f])(?:${asie.join('|')})`); return r;
};
// Les mots de JavaScript n'ont que l'alphabet latin sans accent, ceux de Swift ont tous les alphabets : « \w » s'écrit en entier, « \b » se remplace à la lecture (M).
const pourSwift = r => {
  if (r.flags.replace('u', '')) throw new Error('drapeau inconnu : ' + r);
  let o = '', dans = false; const s = r.source;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\') { const n = s[++i]; o += n === 'w' ? dans ? 'A-Za-z0-9_' : '[A-Za-z0-9_]' : n === 'W' ? '[^A-Za-z0-9_]' : '\\' + n; continue; }
    if (s[i] === '[') { o += dans ? '\\[' : '['; dans = true; continue; }
    if (s[i] === ']') dans = false;
    o += s[i];
  }
  return `M(${paquets(o).map(x => `#"${x}"#`).join(', ')})`;
};
const l = NOMS.map(n => { const v = m[n], k = n.toLowerCase(); return Array.isArray(v) ? `    static let ${k}: [M] = [\n${v.map(r => '        ' + pourSwift(r)).join(',\n')},\n    ]` : `    static let ${k} = ${pourSwift(v)}`; });
const sortie = new URL('../apple/Atelier/Sources/Atelier/AutoMots.swift', import.meta.url), texte = `// Fait par outils/auto-mac.mjs, depuis docs/js/auto.js et docs/js/langue.js : ne pas changer ici.\nextension Auto {\n${l.join('\n')}\n}\nextension Recherche {\n${langues.map(n => `    static let ${n.toLowerCase()}: [String: Auto.M] = [\n${Object.entries(m[n]).map(([k, r]) => `        "${k}": ` + pourSwift(r).replace('M(', '.init(')).join(',\n')},\n    ]`).join('\n')}\n}\n`;
if (!verifie) writeFileSync(sortie, texte);
else if (readFileSync(sortie, 'utf8') !== texte) { console.error('Les mots du mode Auto ont changé sur PC : lancez node outils/auto-mac.mjs'); process.exit(1); } else console.log('mots du mode Auto à jour');
