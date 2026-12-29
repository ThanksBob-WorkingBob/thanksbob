// La voix de Working Bob : la découpe aux silences, et ce que Bob dit. Sans micro ni navigateur.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Coupe, phrases, recit, vraie } from '../docs/js/voix-coupe.js';

const blocs = (s, f) => Array.from({ length: Math.round(s * 16000 / 512) }, () => new Float32Array(512).map((_, i) => Math.sin(i / 6) * f));
const passer = (c, ...l) => l.flat().map(b => c.pousse(b)).filter(Boolean);

test('une phrase se finit au silence, avec son début', () => {
  const c = new Coupe({ silence: .7 }), r = passer(c, blocs(1, .002), blocs(1.5, .2), blocs(1, .002));
  assert.equal(r.length, 1); assert.ok(r[0].length > 16000 * 2 && r[0].length < 16000 * 2.8, r[0].length / 16000 + ' s');
});
test('un claquement ne compte pas, un ventilateur non plus', () => {
  assert.equal(passer(new Coupe(), blocs(1, .002), blocs(.1, .4), blocs(1.5, .002)).length, 0);
  const c = new Coupe(); passer(c, blocs(12, .015)); assert.equal(passer(c, blocs(8, .015)).length, 0, 'un bruit régulier devient le silence');
  assert.equal(passer(c, blocs(1.5, .25), blocs(1, .015)).length, 1, 'une voix passe par-dessus');
});
test('parler longtemps : coupé au premier souffle, et jamais au-delà de 24 secondes', () => {
  const c = new Coupe({ silence: .7 }); assert.equal(passer(c, blocs(16, .2), blocs(.35, .002)).length, 1);
  assert.ok(passer(new Coupe(), blocs(60, .2)).every(s => s.length <= 16000 * 24.1));
});
test('arrêter rend ce qui vient d’être dit, une seule fois', () => { const c = new Coupe(); passer(c, blocs(1, .2)); assert.ok(c.finir().length > 12000); assert.equal(c.finir(), null); });
test('ce que l’écoute invente dans un silence n’est pas écrit', () => {
  for (const t of ['', ' . ', '[Musique]', '(rires)', 'Sous-titres réalisés par la communauté d’Amara.org', 'Merci d’avoir regardé cette vidéo !', 'Thanks for watching!']) assert.equal(vraie(t), '', t);
  assert.equal(vraie(' Merci, lance les essais. '), 'Merci, lance les essais.'); assert.equal(vraie('Ajoute les sous-titres au lecteur'), 'Ajoute les sous-titres au lecteur');
});
test('dire : des phrases courtes, sans couper un nom de fichier', () => {
  assert.deepEqual(phrases('J’ai lu src/panier.js. Tout va bien !\nEt après ?'), ['J’ai lu src/panier.js.', 'Tout va bien !', 'Et après ?']);
  const l = phrases('mot '.repeat(200)); assert.ok(l.length > 2 && l.every(x => x.length <= 221)); assert.equal(l.join(' '), 'mot '.repeat(200).trim());
});
test('Raconte-moi : les fichiers, la réponse sans le code, et jamais d’accord à la voix', () => {
  assert.equal(recit(null), ''); assert.equal(recit({ ms: [{ me: 1, t: 'Bonjour' }] }), '');
  const c = { t: 'Le panier ?', ms: [{ me: 1, t: 'x' }, { t: 'C’est **prêt**.\n```js\nsecret()\n```', gh: [{ p: 'src/panier.js' }] }], gh: { ch: { 'src/panier.js': 1 } } }, t = recit(c);
  assert.match(t, /^Le panier \?\n/); assert.match(t, /préparé des changements : panier\.js/); assert.match(t, /C’est prêt\./); assert.doesNotMatch(t, /secret/); assert.match(t, /c’est à vous de cliquer/);
  c.ms[1].fait = 1; c.gh.ch = {}; assert.match(recit(c), /J’ai changé panier\.js/); assert.doesNotMatch(recit(c), /cliquer/);
});
