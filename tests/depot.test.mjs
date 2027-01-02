import test from 'node:test';
import assert from 'node:assert/strict';
import { appliquer, chemin, classer, decouper, differences, lisibles, marques, montrer, morceaux, reunir, tenir } from '../docs/js/depot.js';

const f = (path, size = 100, type = 'blob') => ({ path, size, type, sha: 's' + path, mode: '100644' });

test('seuls les fichiers de texte utiles sont lus', () => {
  const l = lisibles([f('index.html'), f('node_modules/a/index.js'), f('logo.png'), f('package-lock.json'), f('gros.js', 9e6), f('src', 0, 'tree'), f('README'), f('js/app.min.js'), f('src/app.ts')]).map(x => x.p);
  assert.deepEqual(l, ['index.html', 'README', 'src/app.ts']);
});
test('les fichiers liés à la demande passent en premier', () => {
  const l = lisibles([f('src/panier.js'), f('index.html'), f('style.css'), f('contact.html')]);
  assert.equal(classer(l, 'Corrige le bug du panier')[0].p, 'src/panier.js');
  assert.equal(classer(l, 'Regarde contact.html')[0].p, 'contact.html');
  assert.equal(classer(l, 'Quels sont les horaires ?', [], { 'contact.html': 'Nos horaires : 9 h' })[0].p, 'contact.html');
  assert.ok(classer(l, 'Change la couleur du fond').findIndex(x => x.p === 'style.css') < 2);
});
test('un fichier trop long n’est montré que si la personne le nomme, et il est marqué coupé', () => {
  const l = [{ p: 'a.js' }, { p: 'b.js' }], t = { 'a.js': 'x'.repeat(5000), 'b.js': 'court' };
  assert.deepEqual(tenir(l, t, 'aide-moi', 2000).map(x => x.p), ['b.js']);
  const [a] = tenir(l, t, 'dans a.js', 2000); assert.equal(a.p, 'a.js'); assert.ok(a.coupe && a.h.length < 2000);
});
test('un chemin ne sort jamais du projet', () => {
  const c = ['src/app.js', 'index.html'];
  for (const p of ['../secret', 'a/../../b', '.git/config', 'a//b', 'x\0y', 'a/.git/hooks/x']) assert.equal(chemin(p, c), '', p);
  assert.equal(chemin('`app.js`', c), 'src/app.js');
  assert.equal(chemin('/index.html', c), 'index.html');
  assert.equal(chemin('.gitignore', c), '.gitignore');
  assert.equal(chemin('nouveau/page.html', c), 'nouveau/page.html');
});
test('un fichier du projet garde son nom exact, même avec < > ou une espace finale ; un fichier neuf ne les prend pas', () => {
  const c = ['a<b>.txt', 'fin.txt ', 'quoi?.md'];
  assert.equal(chemin('a<b>.txt', c), 'a<b>.txt'); assert.equal(chemin('./a<b>.txt', c), 'a<b>.txt'); assert.equal(chemin('fin.txt ', c), 'fin.txt '); assert.equal(chemin('quoi?.md', c), 'quoi?.md');
  for (const p of ['src/*.js', '<chemin>', 'a|b', '../a<b>.txt']) assert.equal(chemin(p, c), '', p);
});
test('deux textes partis du même se réunissent quand ils ne changent pas les mêmes lignes', () => {
  const b = 'a\nb\nc\nd\n';
  assert.equal(reunir(b, 'A\nb\nc\nd\n', 'a\nb\nC\nd\n'), 'A\nb\nC\nd\n');
  assert.equal(reunir(b, 'a\nb\nc\nd\ne\n', '0\na\nb\nc\nd\n'), '0\na\nb\nc\nd\ne\n');
  assert.equal(reunir(b, 'b\nc\nd\n', 'a\nb\nc\nD\n'), 'b\nc\nD\n');
  assert.equal(reunir('a\r\nb\r\nc\r\n', 'A\r\nb\r\nc\r\n', 'a\r\nb\r\nC\r\n'), 'A\r\nb\r\nC\r\n');
  assert.equal(reunir(b, b, 'x\n'), 'x\n'); assert.equal(reunir(b, 'x\n', b), 'x\n'); assert.equal(reunir(b, 'x\n', 'x\n'), 'x\n');
  // La même ligne, deux lignes qui se touchent, deux ajouts au même endroit : quelqu'un doit choisir.
  for (const [n, e] of [['A\nb\nc\nd\n', 'Z\nb\nc\nd\n'], ['A\nb\nc\nd\n', 'a\nB\nc\nd\n'], ['a\nx\nb\nc\nd\n', 'a\ny\nb\nc\nd\n']]) assert.equal(reunir(b, n, e), null);
});
test('la réponse est découpée en fichiers', () => {
  const r = decouper('Voici.\n\n**FILE: index.html**\n```html\n<p>1</p>\n```\n\nFichier : README.md\n```markdown\n# T\n```js\na\n```\nfin\n```\nLe titre est changé.');
  assert.deepEqual(r.fichiers, [{ p: 'index.html', h: '<p>1</p>' }, { p: 'README.md', h: '# T\n```js\na\n```\nfin' }]);
  assert.equal(r.reste, 'Voici.\n\nLe titre est changé.'); assert.ok(r.entier);
  const c = decouper('FILE: a.js\n```\nconst a'); assert.equal(c.entier, false); assert.equal(c.fichiers[0].coupe, 1);
  assert.deepEqual(decouper('Un exemple :\n```js\na()\n```').fichiers, [], 'un extrait sans nom de fichier n’est pas une modification');
  assert.equal(decouper(montrer([{ p: 'a', h: 'x' }])).fichiers[0].h, 'x');
});
test('remplacer un passage, ou refuser', () => {
  const avant = 'un\ndeux\ntrois\n', m = (a, b) => `<<<<<<< AVANT\n${a}\n=======\n${b}\n>>>>>>> APRES`;
  assert.equal(appliquer(avant, m('deux', '2')), 'un\n2\ntrois\n');
  assert.equal(appliquer(avant, m('un', '1') + '\n' + m('trois', '3')), '1\ndeux\n3\n');
  assert.throws(() => appliquer(avant, m('quatre', '4')), /piece/);
  assert.throws(() => appliquer('a\na\n', m('a', 'b')), /piece/, 'un passage présent deux fois est ambigu');
  assert.equal(appliquer(avant, m('deux', '$& $1')), 'un\n$& $1\ntrois\n');
});
test('un fichier abrégé par l’IA est refusé', () => {
  const avant = 'const a = 1;\n'.repeat(200);
  assert.throws(() => appliquer(avant, 'const a = 2;\n// ... reste du code'), /incomplet/);
  assert.throws(() => appliquer(avant, 'const a = 2;'), /incomplet/);
  assert.equal(appliquer('a\r\nb\r\n', 'a\nc'), 'a\r\nc\r\n');
  assert.equal(appliquer('a', 'b\n'), 'b'); assert.equal(appliquer(undefined, 'neuf'), 'neuf\n');
});
test('les différences', () => {
  const d = differences('a\nb\nc\nd\ne\nf\ng\n', 'a\nb\nX\nd\ne\nf\ng\nh\n');
  assert.equal(d.plus, 2); assert.equal(d.moins, 1);
  assert.deepEqual(d.l.filter(x => x[0] !== ' ' && x[0] !== '…'), [['-', 'c', 3, 0], ['+', 'X', 0, 3], ['+', 'h', 0, 8]]);
  assert.equal(differences('', 'a\nb\n').plus, 2);
});

const lignes = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('\n') + '\n';
const tiers = n => [lignes(n, i => 'ligne ' + i), lignes(n, i => i % 3 ? 'ligne ' + i : 'neuve ' + i)];
/** Ce qui est dit gardé est bien pareil des deux côtés, dans le même ordre. */
const juste = (x, y) => { const { dx, dy } = marques(x, y); assert.deepEqual(x.filter((_, i) => !dx[i]), y.filter((_, i) => !dy[i])); };
const enLignes = t => t.split('\n').slice(0, -1);
test('les différences : 1 500 lignes dont une sur trois changée ne sont pas « tout retiré, tout ajouté »', () => {
  const [a, b] = tiers(1500), d = differences(a, b, 1e6);
  assert.equal(d.plus, 500); assert.equal(d.moins, 500);
  juste(enLignes(a), enLignes(b));
});
test('les différences : deux fichiers pareils, tout ajouté, tout retiré', () => {
  const [a] = tiers(3000);
  assert.deepEqual(differences(a, a), { plus: 0, moins: 0, l: [] });
  assert.deepEqual(differences('', ''), { plus: 0, moins: 0, l: [] });
  const plus = differences(undefined, a, 1e6), moins = differences(a, '', 1e6);
  assert.equal(plus.plus, 3000); assert.equal(plus.moins, 0); assert.ok(plus.l.every(x => x[0] === '+'));
  assert.equal(moins.plus, 0); assert.equal(moins.moins, 3000); assert.ok(moins.l.every(x => x[0] === '-'));
  const autre = differences(a, lignes(3000, i => 'autre ' + i), 0);
  assert.equal(autre.plus, 3000); assert.equal(autre.moins, 3000);
});
test('les différences : deux gros fichiers se comparent juste et sans attendre', () => {
  // Le meilleur de trois : une machine d'essai ralentie un instant ne dit rien de la comparaison.
  const [a, b] = tiers(20000); let d, ms = Infinity; for (let k = 0; k < 3; k++) { const t = performance.now(); d = differences(a, b); ms = Math.min(ms, performance.now() - t); }
  assert.equal(d.plus, 6667); assert.equal(d.moins, 6667);
  assert.ok(ms < 1500, `${Math.round(ms)} ms pour 20 000 lignes`);
  // Du code : beaucoup de lignes qui se répètent, des ajouts et des retraits. Le compte ne dépasse pas ce qui a vraiment changé.
  let s = 42; const al = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  const x = Array.from({ length: 20000 }, (_, i) => al() < .6 ? ['}', '', '  }', '  return x;'][al() * 4 | 0] : 'f' + i + '()'); let retires = 0, ajoutes = 0;
  const y = x.flatMap(l => al() > 1 / 3 ? [l] : al() < .3 ? (retires++, []) : al() < .5 ? (retires++, ajoutes += 2, ['n' + al(), '}']) : (retires++, ajoutes++, ['}']));
  const c = differences(x.join('\n'), y.join('\n'), 1e6);
  assert.ok(c.moins <= retires && c.plus <= ajoutes, `+${c.plus} −${c.moins} pour +${ajoutes} −${retires}`);
  assert.equal(c.moins - c.plus, x.length - y.length);
  juste(x, y);
});
test('les différences : le compte est le plus petit possible sur de petits textes', () => {
  let s = 7; const al = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  const commun = (x, y) => { const T = Array.from({ length: x.length + 1 }, () => new Uint16Array(y.length + 1)); for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) T[i][j] = x[i] === y[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]); return T[0][0]; };
  for (let z = 0; z < 400; z++) {
    const k = 1 + (al() * 6 | 0), x = Array.from({ length: 1 + (al() * 30 | 0) }, () => 'l' + (al() * k | 0)), y = Array.from({ length: 1 + (al() * 30 | 0) }, () => 'l' + (al() * k | 0)), n = commun(x, y);
    const d = differences(x.join('\n'), y.join('\n'), 1e6);
    assert.equal(d.moins, x.length - n); assert.equal(d.plus, y.length - n);
    juste(x, y);
  }
});
test('les différences : les fins de ligne ne comptent pas', () => {
  assert.deepEqual(differences('a\r\nb\r\nc\r\n', 'a\nb\nc\n'), { plus: 0, moins: 0, l: [] });
  assert.deepEqual(differences('a\nb', 'a\nb\n'), { plus: 0, moins: 0, l: [] });
  const d = differences('a\r\nb\r\nc\r\n', 'a\nB\nc');
  assert.equal(d.plus, 1); assert.equal(d.moins, 1);
  assert.deepEqual(d.l, [[' ', 'a', 1, 1], ['-', 'b', 2, 0], ['+', 'B', 0, 2], [' ', 'c', 3, 3]]);
});
test('les différences : les numéros de ligne, les passages sautés et ce qui n’est pas montré', () => {
  const a = lignes(40, i => 'l' + (i + 1)), b = a.replace('l5\n', 'cinq\n').replace('l30\n', '').replace('l31\n', 'l31\nneuve\n'), d = differences(a, b);
  assert.deepEqual(d.l, [[' ', 'l3', 3, 3], [' ', 'l4', 4, 4], ['-', 'l5', 5, 0], ['+', 'cinq', 0, 5], [' ', 'l6', 6, 6], [' ', 'l7', 7, 7], ['…', ''],
    [' ', 'l28', 28, 28], [' ', 'l29', 29, 29], ['-', 'l30', 30, 0], [' ', 'l31', 31, 30], ['+', 'neuve', 0, 31], [' ', 'l32', 32, 32], [' ', 'l33', 33, 33]]);
  assert.deepEqual(differences(a, b, 0), { plus: 2, moins: 2, l: [] });
  const c = differences(a, b, 4);
  assert.equal(c.l.length, 5); assert.deepEqual(c.l.at(-1), ['…', '', 0, 0, 9]); assert.equal(c.plus, 2);
  const [x, y] = tiers(1500), e = differences(x, y);
  assert.equal(e.l.length, 301); assert.deepEqual(e.l.at(-1), ['…', '', 0, 0, 1700]);
});
test('les passages qui changent dans un gros fichier restent séparés', () => {
  const a = lignes(3000, i => 'ligne ' + i), b = lignes(3000, i => i % 5 ? 'ligne ' + i : 'neuve ' + i), l = morceaux(a, b);
  assert.equal(l.length, 600); assert.deepEqual(l[1], { a: 5, n: 1, b: 5, m: 1, moins: ['ligne 5'], plus: ['neuve 5'] });
  assert.equal(reunir(a, b, a.replace('ligne 2\n', 'la mienne\n')), b.replace('ligne 2\n', 'la mienne\n'));
});
