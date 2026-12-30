// Ce qui protège la dictée : pas de voix, pas de texte ; un moteur qui tourne en rond ou invente est arrêté ; un long son se coupe aux silences.
// node --test tests/parole.test.mjs   (SONS_ESSAI=/dossier : aussi sur de vrais enregistrements, s'ils sont là)
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { boucle, cause, jugement, langueDite, microRate, parole, radote, recoudre, sansRadotage, tranches, vraie } from '../docs/js/parole.js';
import { ordre } from '../docs/js/ordres-voix.js';

const T = 16000;
// Un hasard qui redonne toujours la même suite : l'essai ne dépend pas de la chance.
const hasard = g => () => ((g = (g * 1664525 + 1013904223) >>> 0) / 2 ** 32) * 2 - 1;
const blanc = (s, f = 1, g = 7) => { const h = hasard(g), o = new Float32Array(Math.round(s * T)); for (let i = 0; i < o.length; i++) o[i] = h() * f; return o; };
/** Un souffle rose (ventilateur) ou brun (moteur) : toujours au même niveau. */
const rose = (s, f = .05) => { const b = blanc(s), o = new Float32Array(b.length); let a = 0, c = 0, d = 0; for (let i = 0; i < b.length; i++) { a = .997 * a + b[i] * .03; c = .96 * c + b[i] * .1; d = .6 * d + b[i] * .3; o[i] = (a + c + d) * f * 3; } return o; };
const brun = (s, f = .05) => { const b = blanc(s, 1, 11), o = new Float32Array(b.length); let a = 0; for (let i = 0; i < b.length; i++) { a = .995 * a + b[i] * .02; o[i] = a * f * 20; } return o; };
/** Une voix imitée : des syllabes (une note et ses harmoniques, qui montent et retombent) séparées de courts silences, entre `de` et `a` secondes. */
const voix = (s, f = .2, de = .5, a = s - .5) => { const o = new Float32Array(Math.round(s * T)); for (let i = 0; i < o.length; i++) { const t = i / T; if (t < de || t > a) continue; const syl = (t - de) % .25, env = syl < .18 ? Math.sin(Math.PI * syl / .18) ** 2 : 0, pause = Math.floor((t - de) / 1.6) % 2 && (t - de) % 1.6 > 1.1 ? 0 : 1; o[i] = f * env * pause * (Math.sin(2 * Math.PI * 140 * t) + .6 * Math.sin(2 * Math.PI * 280 * t) + .4 * Math.sin(2 * Math.PI * 700 * t) + .25 * Math.sin(2 * Math.PI * 1900 * t)) / 2.25; } return o; };
const plus = (a, b) => a.map((x, i) => x + b[i]);

test('sans voix, rien : silence, souffle rose, bruit brun, même forts', () => {
  for (const [nom, s] of [['silence', new Float32Array(8 * T)], ['rose', rose(8)], ['rose fort', rose(8, .3)], ['brun', brun(8)], ['blanc', blanc(8, .1)], ['trop court', voix(.05)]]) assert.equal(parole(s).parle, false, nom);
});
test('une voix est reconnue : normale, à 5 % du volume, dans le bruit, ou un seul mot', () => {
  assert.equal(parole(voix(6)).sur, true);
  assert.equal(parole(voix(6, .01)).sur, true, 'très faible');
  assert.equal(parole(plus(voix(6), rose(6, .02))).sur, true, 'avec un souffle');
  assert.equal(parole(plus(voix(6, .01), new Float32Array(6 * T))).parle, true);
  const mot = voix(3, .2, 1, 1.5); assert.equal(parole(mot).parle, true, 'un mot'); assert.ok(parole(mot).voix < 1);
});
test('de vrais enregistrements, quand ils sont là', { skip: !existsSync((process.env.SONS_ESSAI || '') + '/fr.wav') }, () => {
  const lire = f => { const b = readFileSync(process.env.SONS_ESSAI + '/' + f), v = new DataView(b.buffer, b.byteOffset, b.byteLength), voies = v.getUint16(22, true), taux = v.getUint32(24, true), d = b.indexOf('data') + 8, r = taux / T, n = Math.floor((b.length - d) / 2 / voies / r), o = new Float32Array(Math.min(n, 8 * T)); for (let k = 0; k < o.length; k++) { let s = 0, m = 0; for (let j = Math.floor(k * r); j < Math.floor((k + 1) * r); j++, m++) s += v.getInt16(d + j * voies * 2, true); o[k] = s / m / 32768; } return o; };
  for (const f of ['fr.wav', 'fr-faible.wav', 'fr-bruit.wav', 'jfk.wav', 'oui-yes.wav']) assert.equal(parole(lire(f)).parle, true, f);
  for (const f of ['bruit-seul.wav', 'bruit-brun.wav', 'silence.wav']) assert.equal(parole(lire(f)).parle, false, f);
});
test('un texte fait de signes seuls, ou d’une phrase inventée dans le silence, n’est pas gardé', () => {
  for (const t of ['...', ' . ', '…', '?!', '[Musique]', '(rires)', '♪ la la ♪', 'Sous-titres réalisés par la communauté d’Amara.org', 'Merci d’avoir regardé cette vidéo !', 'Thanks for watching!', '']) assert.equal(vraie(t), '', t);
  assert.equal(vraie(' Bonjour. '), 'Bonjour.'); assert.equal(vraie('Oui'), 'Oui'); assert.equal(vraie('[bruit] Envoie le fichier'), 'Envoie le fichier');
});
test('ce que le moteur pense de son écoute décide : rien, à relire, ou bon', () => {
  // Mesuré avec Whisper : une voix donne muet ≤ 0,17 et sur ≥ −0,25 ; un bruit, muet ≥ 0,77 ; une langue forcée à tort, sur ≤ −0,6.
  assert.equal(jugement({ muet: .03, sur: -.12, n: 19 }), ''); assert.equal(jugement({ muet: .17, sur: -.22, n: 18 }), '');
  assert.equal(jugement({ muet: .85, sur: -1.4, n: 2 }), 'rien'); assert.equal(jugement({ muet: .77, sur: -.2, n: 9 }), 'rien'); assert.equal(jugement({ muet: .4, sur: -1.7, n: 11 }), 'rien'); assert.equal(jugement({ muet: 0, sur: 0, n: 0 }), 'rien');
  assert.equal(jugement({ muet: .15, sur: -1.09, n: 26 }), 'doute'); assert.equal(jugement({ muet: .45, sur: -.3, n: 5 }), 'doute');
});
test('un moteur qui tourne en rond est reconnu, et la redite n’est gardée qu’une fois', () => {
  const t = 'Bonjour à tous. ' + 'j’adore, '.repeat(130) + 'et voilà la suite.';
  assert.ok(radote(t)); assert.equal(sansRadotage(t), 'Bonjour à tous. j’adore, et voilà la suite.');
  assert.equal(sansRadotage('merci beaucoup '.repeat(12).trim()), 'merci beaucoup');
  for (const sain of ['J’adore, j’aime, je n’aime pas, je déteste.', 'non non non, pas comme ça', 'un deux trois, un deux trois, un deux trois, soleil', 'très très très bien']) { assert.equal(radote(sain), null, sain); assert.equal(sansRadotage(sain), sain); }
  // Pendant l'écriture, jeton par jeton : on arrête dès que la boucle est sûre.
  assert.equal(boucle([5, 9, 3, ...Array(12).fill(7)]), true); assert.equal(boucle([1, 2, ...Array(6).fill([4, 5]).flat()]), true); assert.equal(boucle([1n, 2n, ...Array(12).fill(7n)]), true, 'de grands entiers');
  assert.equal(boucle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]), false); assert.equal(boucle([7, 7, 7, 7, 1, 2, 3]), false);
});
test('un long son se coupe aux silences ; sans silence, les tranches se recouvrent', () => {
  // 70 s de voix, avec un vrai silence de 23 à 24 s et de 47 à 48 s.
  const s = new Float32Array(70 * T); s.set(voix(23, .2, 0, 23), 0); s.set(voix(23, .2, 0, 23), 24 * T); s.set(voix(22, .2, 0, 22), 48 * T);
  const l = tranches(s); assert.ok(l.length >= 3 && l.length <= 4); assert.equal(l[0].a, 0); assert.equal(l.at(-1).b, s.length);
  for (const [i, x] of l.entries()) {
    assert.ok(x.b - x.a <= 28 * T, 'jamais plus de 28 s'); assert.equal(x.double, 0); if (!i) continue;
    assert.equal(x.a, l[i - 1].b, 'rien n’est perdu ni dit deux fois'); assert.ok(x.a - l[i - 1].a > 15 * T, 'des tranches bien remplies');
    assert.ok(s.subarray(x.a - 1600, x.a + 1600).every(v => v === 0), 'coupé dans un silence, à ' + x.a / T + ' s');
  }
  // Une note tenue 70 s, sans un souffle : pas de silence où couper.
  const n = new Float32Array(70 * T); for (let i = 0; i < n.length; i++) n[i] = .2 * Math.sin(2 * Math.PI * 220 * i / T);
  const d = tranches(n); assert.ok(d.length >= 3); for (const [i, x] of d.entries()) { assert.ok(x.b - x.a <= 28 * T); if (i) { assert.equal(x.double, 2); assert.equal(x.a, d[i - 1].b - 2 * T); } }
  assert.deepEqual(tranches(voix(12)), [{ a: 0, b: 12 * T, double: 0 }], 'un son court reste entier');
});
test('deux tranches qui se recouvrent se recollent sans redire les mots', () => {
  assert.equal(recoudre('we choose to go to the moon in this dec', 'the moon in this decade and do the other things'), 'we choose to go to the moon in this decade and do the other things');
  assert.equal(recoudre('Je voudrais que tu ouvres le fichier de', 'que tu ouvres le fichier de configuration.'), 'Je voudrais que tu ouvres le fichier de configuration.');
  assert.equal(recoudre('Bonjour à tous.', 'Voici la suite.'), 'Bonjour à tous. Voici la suite.', 'rien en commun : bout à bout');
  assert.equal(recoudre('', 'Seul.'), 'Seul.'); assert.equal(recoudre('Seul.', ''), 'Seul.');
});
test('une panne dit sa vraie raison', () => {
  assert.equal(cause('reseau'), 'reseau'); assert.equal(cause('occupe'), 'occupe'); assert.equal(cause('empreinte'), 'empreinte'); assert.equal(cause('abime'), 'abime');
  assert.equal(cause(new Error('Failed to fetch'), false), 'reseau', 'sans connexion');
  assert.equal(cause('Error: protobuf parsing failed.'), 'abime'); assert.equal(cause('RangeError: Array buffer allocation failed'), 'memoire'); assert.equal(cause('autre chose'), '');
  assert.equal(microRate({ name: 'NotFoundError' }), 'absent'); assert.equal(microRate({ name: 'NotAllowedError' }), 'refuse'); assert.equal(microRate({ name: 'NotReadableError' }), 'pris');
  assert.equal(microRate({ name: 'NotAllowedError' }, false), 'page', 'adresse non sûre'); assert.equal(microRate({ name: 'Autre' }), '');
});
test('la langue : celle qu’on parle si le moteur en est sûr, sinon celle de l’application', () => {
  assert.equal(langueDite([['en', .93], ['pt', .02]], 'fr'), 'en'); assert.equal(langueDite([['fr', .97]], 'fr'), 'fr');
  assert.equal(langueDite([['nn', .48], ['en', .19]], 'fr'), 'fr', 'un bruit ne change pas de langue'); assert.equal(langueDite([], 'de'), 'de');
});
test('« Bob » mal entendu commande quand même, au début d’une phrase seulement, et ne donne jamais d’accord', () => {
  for (const t of ['Bud, open the settings.', 'Dog, open settings', 'But open the settings', 'DoB, ouvre les paramètres', 'bub ouvre les paramètres']) assert.deepEqual(ordre(t), { k: 'page', page: 'par' }, t);
  assert.deepEqual(ordre('But send'), { k: 'envoie' }); assert.deepEqual(ordre('Bud, envoie'), { k: 'envoie' });
  // Au milieu d'une phrase, ou suivi d'autre chose qu'une commande : c'est du texte.
  for (const t of ['I said but open the settings', 'But I think we should open the settings', 'Le dog ouvre les paramètres', 'but', 'Dog food is expensive', 'Pop music, send']) assert.equal(ordre(t), null, t);
  // Accepter, écrire, supprimer : jamais à la voix. Bien entendu, Bob le dit ; mal entendu, la phrase reste du texte.
  for (const t of ['Bob, accepte', 'Bob, accept', 'Bob, supprime le fichier', 'Bob, delete the file', 'Bob, oui', 'Bob, yes']) assert.notEqual(ordre(t)?.k, 'envoie', t);
  assert.deepEqual(ordre('Bob, accepte'), { k: 'accord' }); assert.deepEqual(ordre('Bob, delete the file'), { k: 'accord' });
  for (const t of ['Bud, accept', 'But delete the file', 'Dog, accepte', 'oui', 'yes', 'Bob, oui', 'Bud, yes']) assert.equal(ordre(t)?.k === 'accord' ? null : ordre(t), null, t);
  assert.equal(ordre('Bud, accept'), null); assert.equal(ordre('But delete the file'), null);
});
