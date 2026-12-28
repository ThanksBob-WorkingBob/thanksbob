import test from 'node:test';
import assert from 'node:assert/strict';
import { esc, md, nu, renvois, extraire } from '../docs/js/texte.js';

test('le HTML d’une réponse est toujours neutralisé', () => {
  for (const t of ['<img src=x onerror=alert(1)>', '<script>alert(1)</script>', '| <b>a</b> | <i onclick=x>b</i> |', '# <svg onload=alert(1)>', '- <a href="javascript:alert(1)">x</a>', '`<img src=x onerror=alert(1)>`', '**<u>x</u>**']) {
    const h = md(t);
    assert.ok(!/<(img|script|svg|a href="javascript|u>|b>a|i onclick)/i.test(h), t + ' → ' + h);
  }
  assert.equal(md('```\n<script>alert(1)</script>\n```').includes('<script>'), false);
});

test('les liens : seulement http(s), avec le site visible', () => {
  assert.equal(md('Voir [la page](https://www.exemple.fr/a?b=1&c=2).'), '<p>Voir <a class="ln" href="https://www.exemple.fr/a?b=1&#38;c=2" target="_blank" rel="noopener noreferrer">la page<i>exemple.fr</i></a>.</p>');
  assert.equal(md('[clic](javascript:alert(1))'), '<p>[clic](javascript:alert(1))</p>');
  assert.equal(md('[clic](data:text/html,x)'), '<p>[clic](data:text/html,x)</p>');
  assert.match(md('Allez sur https://exemple.fr/page, puis revenez.'), /<a class="ln" href="https:\/\/exemple\.fr\/page"[^>]*>exemple\.fr<\/a>, puis/);
  // Un lien ne peut pas sortir de son attribut.
  const h = md('[x](https://a.fr/"onmouseover="alert(1))');
  assert.ok(!/href="[^"]*"\s*onmouseover/i.test(h), h);
});

test('sans liens : le texte et le nom du site, rien de cliquable', () => {
  assert.equal(md('[Votre colis](https://colis-suivi.exemple.com/x)', { liens: false }), '<p>Votre colis (colis-suivi.exemple.com)</p>');
  assert.equal(md('https://exemple.fr/a', { liens: false }), '<p>https://exemple.fr/a</p>');
});

test('le code entre accents graves reste tel quel', () => {
  assert.equal(md('Écrivez `**gras**` ou `https://a.fr`.'), '<p>Écrivez <code>**gras**</code> ou <code>https://a.fr</code>.</p>');
  assert.match(md('```js\nconst a = 1 < 2;\n```'), /<pre><button class="cop" data-a="copie"[^>]*>Copier<\/button><code>const a = 1 &#60; 2;<\/code><\/pre>/);
});

test('listes, titres et tableaux', () => {
  assert.equal(md('# Titre\n\n- un\n- deux\n\n1. a\n2. b'), '<h3>Titre</h3><ul><li>un</li><li>deux</li></ul><ol><li>a</li><li>b</li></ol>');
  assert.equal(md('| A | B |\n|---|---|\n| 1 | 2 |'), '<div class="tab"><table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table></div>');
  assert.equal(md('Un **mot** et *un autre*.'), '<p>Un <b>mot</b> et <i>un autre</i>.</p>');
});

test('texte nu pour la voix', () => {
  assert.equal(nu('**Bonjour** [1] voir [ici](https://a.fr/x).'), 'Bonjour  voir ici.');
});

test('renvois vers les sources', () => {
  assert.match(renvois('Oui [1] et [3].', [{ u: 'https://a.fr/?x="y' }]), /^Oui <a class="rv" href="https:\/\/a\.fr\/\?x=&#34;y"[^>]*>1<\/a> et \.$/);
  assert.equal(renvois('Oui [1].'), 'Oui [1].');
});

test('fichier de l’outil Coder : complet ou coupé', () => {
  const page = '<!DOCTYPE html>\n<html><body>Bonjour</body></html>';
  assert.deepEqual(extraire('Voici :\n```html\n' + page + '\n```\nC’est fait.'), { h: page, entier: true });
  assert.deepEqual(extraire(page + '\nVoilà.'), { h: page, entier: true });
  assert.equal(extraire('```html\n<!DOCTYPE html>\n<html><body><p>Bonj').entier, false);
  assert.equal(extraire('<!DOCTYPE html><html><body><script>let a = 1').entier, false);
  assert.deepEqual(extraire('Je ne sais pas.'), { h: '', entier: false });
});

test('esc', () => assert.equal(esc(`<a href="x">'&`), '&#60;a href=&#34;x&#34;&#62;&#39;&#38;'));
