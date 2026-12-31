import test from 'node:test';
import assert from 'node:assert/strict';
import { appliquer, chemin, classer, decouper, differences, lisibles, montrer, reunir, tenir } from '../docs/js/depot.js';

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
  assert.deepEqual(d.l.filter(x => x[0] !== ' ' && x[0] !== '…'), [['-', 'c'], ['+', 'X'], ['+', 'h']]);
  assert.equal(differences('', 'a\nb\n').plus, 2);
});
