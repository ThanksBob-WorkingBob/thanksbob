import test from 'node:test';
import assert from 'node:assert/strict';
import { esc, md, nu, renvois, extraire, pageDe } from '../docs/js/texte.js';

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

test('citations, listes imbriquées, cases à cocher', () => {
  assert.equal(md('> Une citation.\n> Suite **forte**\n\naprès'), '<blockquote><p>Une citation.<br>Suite <b>forte</b></p></blockquote><p>après</p>');
  assert.equal(md('> a\n>\n> - b'), '<blockquote><p>a</p><ul><li>b</li></ul></blockquote>');
  // La liste numérotée reprend son compte après les points imbriqués.
  assert.equal(md('1. Premier\n2. Deuxième\n   - sous-point\n   - autre\n3. Trois'), '<ol><li>Premier</li><li>Deuxième<ul><li>sous-point</li><li>autre</li></ul></li><li>Trois</li></ol>');
  assert.equal(md('- a\n  - b\n    1. c\n- d\n\nfin'), '<ul><li>a<ul><li>b<ol><li>c</li></ol></li></ul></li><li>d</li></ul><p>fin</p>');
  assert.equal(md('- a\n  suite'), '<ul><li>a<br>suite</li></ul>');
  assert.equal(md('- [ ] acheter\n- [x] payer\n- reste'), '<ul><li class="tache"><span class="case" role="img" aria-label="À faire">☐</span> acheter</li><li class="tache"><span class="case" role="img" aria-label="Fait">☑</span> payer</li><li>reste</li></ul>');
  // Pendant que la réponse arrive : une liste ou une citation pas encore finie se ferme proprement.
  assert.equal(md('1. a\n   - b'), '<ol><li>a<ul><li>b</li></ul></li></ol>');
  assert.equal(md('> en cours'), '<blockquote><p>en cours</p></blockquote>');
  // Rien de dangereux ne passe par une citation, et des milliers de « > » ne bloquent rien.
  assert.ok(!/<(img|script)/i.test(md('> <img src=x onerror=alert(1)>\n> - <script>x</script>')));
  assert.match(md('>'.repeat(20000) + ' x'), /^(<blockquote>){5}<p>x<\/p>/);
  // Dans un bloc de code, « > » reste du code.
  assert.match(md('```\n> pas une citation\n```'), /<code>&#62; pas une citation<\/code>/);
});

test('barré, gras et italique soulignés, sans toucher aux noms ni aux adresses', () => {
  assert.equal(md('~~barré~~ __gras__ _italique_'), '<p><s>barré</s> <b>gras</b> <i>italique</i></p>');
  assert.equal(md('snake_case_nom, a_b_c, été_ok_x et __init__.py'), '<p>snake_case_nom, a_b_c, été_ok_x et __init__.py</p>');
  assert.equal(md('`_code_ ~~x~~`'), '<p><code>_code_ ~~x~~</code></p>');
  assert.match(md('Voir https://a.fr/x_y_z/_k_/ ici'), /href="https:\/\/a\.fr\/x_y_z\/_k_\/"[^>]*>a\.fr<\/a> ici/);
  assert.equal(md('https://a.fr/_a_/~~b~~', { liens: false }), '<p>https://a.fr/_a_/~~b~~</p>');
  assert.match(md('[un _mot_](https://a.fr/a_b_)'), /href="https:\/\/a\.fr\/a_b_"[^>]*>un <i>mot<\/i><i>a\.fr<\/i><\/a>/);
  assert.ok(!/<(img|script|u>)/i.test(md('~~<img src=x>~~ __<script>__ _<u>x</u>_')));
});

test('une adresse garde sa parenthèse quand elle en ouvre une', () => {
  const u = 'https://fr.wikipedia.org/wiki/Paris_(homonymie)';
  assert.match(md(`Voir ${u}.`), /href="https:\/\/fr\.wikipedia\.org\/wiki\/Paris_\(homonymie\)"[^>]*>fr\.wikipedia\.org<\/a>\.<\/p>$/);
  assert.match(md(`(voir ${u})`), /Paris_\(homonymie\)"[^>]*>fr\.wikipedia\.org<\/a>\)<\/p>$/);
  assert.match(md(`[Paris](${u}) !`), /href="https:\/\/fr\.wikipedia\.org\/wiki\/Paris_\(homonymie\)"[^>]*>Paris<i>fr\.wikipedia\.org<\/i><\/a> !/);
  assert.match(md('(https://a.fr/x). Puis https://a.fr/?a=1&b=2; fin'), /\(<a class="ln" href="https:\/\/a\.fr\/x"[^>]*>a\.fr<\/a>\)\. Puis <a class="ln" href="https:\/\/a\.fr\/\?a=1&#38;b=2"[^>]*>a\.fr<\/a>; fin/);
});

test('texte nu pour la voix', () => {
  assert.equal(nu('**Bonjour** [1] voir [ici](https://a.fr/x).'), 'Bonjour  voir ici.');
  assert.equal(nu('> cité\n- [x] payé ~~non~~'), 'cité\n- payé non');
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

test('outil Coder : une réponse en mots n’est pas une page', () => {
  const page = '<!DOCTYPE html>\n<html><body>Bonjour</body></html>';
  assert.deepEqual(pageDe('Je ne connais pas ce score.'), { h: '', entier: false, debut: false, avant: 'Je ne connais pas ce score.', apres: '' });
  // Un bloc d'un autre langage, ou « <html> » cité dans une phrase, reste du texte.
  for (const t of ['Essayez :\n```js\nconst a = "<b>";\n```\nVoilà.', 'La balise <html> entoure toute la page.', 'Écrivez `<!DOCTYPE html>` en premier.']) assert.equal(pageDe(t).debut, false, t);
  // Le texte autour de la page est gardé, des deux côtés.
  assert.deepEqual(pageDe('Voici :\n```html\n' + page + '\n```\nC’est fait.'), { h: page, entier: true, debut: true, avant: 'Voici :\n', apres: '\nC’est fait.' });
  assert.deepEqual(pageDe('Voici.\n' + page + '\nVoilà.'), { h: page, entier: true, debut: true, avant: 'Voici.', apres: '\nVoilà.' });
  // Pendant l'écriture : la page a commencé dès que son bloc s'ouvre.
  assert.deepEqual(pageDe('Je la prépare.\n```html\n'), { h: '', entier: false, debut: true, avant: 'Je la prépare.\n', apres: '' });
  assert.equal(pageDe('Je la prépare.\n``').debut, false);
  // Un bloc sans nom de langage compte s'il contient du HTML ; celui qui suit un bloc d'un autre langage n'est pas pris pour sa fin.
  assert.equal(pageDe('```\n<h1>Titre</h1>\n```').h, '<h1>Titre</h1>');
  assert.equal(pageDe('```js\nlet a;\n```\nPuis <b>ceci</b>.\n').debut, false);
});

test('esc', () => assert.equal(esc(`<a href="x">'&`), '&#60;a href=&#34;x&#34;&#62;&#39;&#38;'));
