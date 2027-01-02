// Les couleurs qui veulent dire quelque chose (docs/couleurs.css) : chaque texte se lit sur son fond, dans tous les thèmes. Puis ce qui les place : la partie d'une commande qui efface, les essais lus, ce qui est cité.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import { ecart, palette, THEMES } from '../docs/js/themes.js';
import { parties, quoi } from '../docs/js/danger.js';
import { essaisDe } from '../docs/js/essais-lus.js';
import { colorer } from '../docs/js/cites.js';
import { suivreSorties } from '../bureau/sorties.js';

const css = readFileSync(new URL('../docs/couleurs.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const six = h => h.length === 4 ? '#' + [...h.slice(1)].map(x => x + x).join('') : h;
const jeu = clair => Object.fromEntries([...css.slice(0, css.indexOf('}')).matchAll(/(--[\w-]+):(?:light-dark\((#\w+),(#\w+)\)|(#\w+))/g)].map(m => [m[1], six(m[4] || (clair ? m[2] : m[3]))]));
const mele = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * k + parseInt(b.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, '0')).join('');
const CLASSEURS = ['#4d68ff', ...[...css.matchAll(/& \[data-k=\w+\]\{--k:(#\w+)\}/g)].map(m => m[1])];

test('styles : chaque accolade ouverte se referme (une règle mal écrite en efface d’autres, sans rien dire)', () => {
  for (const f of readdirSync(new URL('../docs/', import.meta.url)).filter(f => f.endsWith('.css'))) { const t = readFileSync(new URL('../docs/' + f, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|"[^"]*"/g, ''); assert.equal(t.split('{').length, t.split('}').length, f); }
});
test('couleurs : au moins 4,5 pour 1 pour un texte, 3 pour un signe, dans tous les thèmes', () => {
  assert.equal(CLASSEURS.length, 8);
  for (const [cle, nom, t] of THEMES()) for (const clair of [false, true]) {
    const p = { ...jeu(clair), ...palette(t ?? 40, clair) }, v = k => k[0] === '#' ? k : p['--' + k], vu = (a, b, min = 4.5) => assert.ok(ecart(v(a), v(b)) >= min, `${nom} ${clair ? 'clair' : 'sombre'} : ${a} sur ${b}, ${ecart(v(a), v(b)).toFixed(2)}`);
    // Ce qui agit
    vu('suragit', 'agit'); vu('suragit', 'agit2'); vu('#ffffff', 'garde'); vu('#ffffff', 'refus'); vu('crayon', 'cote', 3); vu('#ffffff', 'suit', 3); vu('#ffffff', 'eteint2', 3);
    // La carte d'accord
    for (const f of ['acc-f', 'acc-c', 'acc-b']) vu('ink', f); vu('acc-t', 'acc-f'); vu('acc-s', 'acc-f', 3); vu('eff-t', 'eff-f'); vu('eff-r', 'acc-f');
    // Comptes, noms de fichiers, petits messages, jauge : là où ils s'écrivent
    for (const f of ['bg', 'cote', 'fill']) for (const c of ['vert', 'rouge', 'orange']) vu(c, f);
    vu('surtrouve', 'trouve'); vu('sk-t', 'sk-f'); vu('fic-t', 'fic-f'); vu('fil-t', 'fil-f'); vu('auto-t', 'auto-f'); vu('tout-t', 'tout-f'); vu('ink', 'choisi');
    vu('ink', 'ess-f'); vu('ess-t', 'ess-f'); vu('vert', 'ess-f', 3); vu('ink', 'rate-f'); vu('ink', 'rate-b'); vu('rouge', 'rate-f', 3); vu('ink', 'plus'); vu('ink', 'moins');
    for (const k of CLASSEURS) { vu('ink', mele(k, clair ? '#ffffff' : '#1b1b1b', .3)); const tete = mele(k, clair ? '#ffffff' : '#1a1d1b', .55); vu('ink', tete); vu(clair ? '#1f1f1e' : '#e6e6e6', tete); }
  }
  assert.ok(!/outline|box-shadow/.test(css), 'aucun contour'); for (const m of css.matchAll(/border(?:-width)?:([^;}]+)/g)) assert.match(m[1], /^0$|^solid #fff$|^0 2px 2px 0$/);
});
test('commande : la partie qui efface est montrée, sans rien perdre du texte', () => {
  const rouge = c => { const l = parties(c); assert.equal(l.map(x => x[0]).join(''), c); return l.filter(x => x[1]).map(x => x[0]); };
  assert.deepEqual(rouge('rm -r photos && npm run build'), ['rm -r photos']); assert.deepEqual(rouge('npm test'), []); assert.deepEqual(rouge('echo "rm -rf x; y" && ls'), []); assert.deepEqual(rouge(''), []);
  assert.deepEqual(rouge('cd a; sudo rm -rf b | cat\ngit clean -fd'), ['sudo rm -rf b', 'git clean -fd']); assert.deepEqual(rouge('git status && git reset --hard HEAD~1'), ['git reset --hard HEAD~1']); assert.deepEqual(rouge('git restore --staged a.js'), []);
  assert.deepEqual(rouge('find . -name "*.log" -delete'), ['find . -name "*.log" -delete']); assert.deepEqual(rouge('git push --force origin main'), ['git push --force origin main']); assert.deepEqual(rouge('format a.js && ls rm'), []);
  assert.deepEqual(quoi('rm -r photos && npm run build'), { n: 'photos', d: true }); assert.deepEqual(quoi('rm a.txt'), { n: 'a.txt', d: false }); assert.deepEqual(quoi('rm -rf "mes photos"/'), null); assert.deepEqual(quoi('rm -rf "mes photos"'), { n: 'mes photos', d: true });
  for (const c of ['rm -rf a b', 'rm -rf *', 'rm -rf .', 'rm -rf /', 'rm -rf ../', 'rm -rf $X', 'rm a && rm b', 'git clean -fd', 'rm -rf "$X"']) assert.equal(quoi(c), null, c);
});
test('essais : le résultat est lu quand il est sûr, sinon rien', () => {
  const e = essaisDe;
  assert.deepEqual(e('node --test', 'ℹ tests 42\nℹ pass 42\nℹ fail 0\nℹ duration_ms 18000.5'), { n: 42, ko: 0, ms: 18001 }); assert.deepEqual(e('npm test', '# pass 40\n# fail 2\n# duration_ms 90'), { n: 42, ko: 2, ms: 90 });
  assert.deepEqual(e('npx jest', 'Tests:       2 failed, 40 passed, 42 total\nSnapshots:   0 total\nTime:        1.5 s'), { n: 42, ko: 2, ms: 1500 }); assert.deepEqual(e('npm test', '\x1b[2m      Tests \x1b[22m \x1b[1m\x1b[32m7 passed\x1b[39m (7)\n   Duration  312ms'), { n: 7, ko: 0, ms: 312 });
  assert.deepEqual(e('pytest', '===== 1 failed, 3 passed, 1 error in 0.52s ====='), { n: 5, ko: 2, ms: 520 }); assert.deepEqual(e('cargo test', 'test result: ok. 3 passed; 0 failed; 0 ignored\ntest result: FAILED. 1 passed; 1 failed; 0 ignored'), { n: 5, ko: 1 });
  assert.deepEqual(e('npx mocha', '  12 passing (34ms)\n  1 failing\n'), { n: 13, ko: 1, ms: 34 }); assert.deepEqual(e('phpunit tests', 'Tests: 5, Assertions: 9, Failures: 1, Errors: 1.'), { n: 5, ko: 2 }); assert.deepEqual(e('rspec', '4 examples, 0 failures'), { n: 4, ko: 0 });
  for (const [c, t] of [['ls', '# pass 42\n# fail 0'], ['npm test', 'tout va bien'], ['npm test', ''], ['npm test', '# pass 0\n# fail 0'], ['cat essais.txt', 'les 42 essais passent']]) assert.equal(e(c, t), null, c + t);
});
test('essais : ce que Claude Code et Codex ont lancé, et rien d’autre', () => {
  const s = suivreSorties(), j = x => s(JSON.stringify(x));
  assert.deepEqual(j({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'a', name: 'Bash', input: { command: 'npm test' } }, { type: 'tool_use', id: 'b', name: 'Bash', input: { command: 'cat .env' } }] } }), []);
  assert.deepEqual(j({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'b', content: 'SECRET' }, { type: 'tool_result', tool_use_id: 'a', is_error: true, content: [{ type: 'text', text: '# pass 1' }] }] } }), [['cat .env', ''], ['npm test', '# pass 1']], 'd’une commande ordinaire, rien de ce qu’elle a écrit ne sort');
  assert.deepEqual(j({ method: 'item/completed', params: { item: { type: 'commandExecution', command: '/bin/bash -lc "npm test"', aggregatedOutput: '# pass 2' } } }), [['/bin/bash -lc "npm test"', '# pass 2']]); assert.deepEqual(j({ method: 'item/started', params: { item: { type: 'commandExecution', command: 'npm test' } } }), []); assert.deepEqual(s('pas du json "tool_use"'), []);
});
test('message : un skill, un fichier et une discussion cités prennent une couleur', () => {
  const nu = h => h.replace(/<[^>]+>/g, ''), m = '/relecture de @panier.js avec ce qu’on a dit dans @[Les prix en euros], ok ?', h = colorer(m, ['relecture']);
  assert.equal(nu(h), m); assert.deepEqual([...h.matchAll(/class="cit (\w+)">([^<]+)/g)].map(x => [x[1], x[2]]), [['csk', '/relecture'], ['cfic', '@panier.js'], ['cfil', '@[Les prix en euros]']]);
  for (const t of ['/relecture', 'dans /etc/passwd', 'moi@exemple.fr', '@maman', 'a / b', '$5 de plus']) assert.equal(colorer(t, []), t); assert.equal(colorer('voir @src/a.js.'), 'voir <span class="cit cfic">@src/a.js</span>.'); assert.equal(colorer('/relecture/x', ['relecture']), '/relecture/x');
  assert.equal(colorer('@[&lt;b&gt;]'), '<span class="cit cfil">@[&lt;b&gt;]</span>');
});
