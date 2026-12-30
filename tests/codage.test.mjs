// Le codage des fichiers texte (bureau/codage.js) : un fichier s'ouvre dans le sien et s'y réécrit, un binaire reste refusé.
import test from 'node:test';
import assert from 'node:assert/strict';
import { coder, decoder } from '../bureau/codage.js';

test('UTF-8, avec ou sans marque de début, revient à l’identique', () => {
  for (const t of ['été\n', '\ufeffconst x = 1;\r\n', '']) { const o = Buffer.from(t, 'utf8'), d = decoder(o); assert.equal(d.c, 'utf-8'); assert.equal(d.h, t); assert.ok(coder(d.h, d.c).equals(o)); }
});
test('UTF-16, petit et grand boutiste, se lit et se réécrit avec sa marque', () => {
  const le = Buffer.from('\ufeffété\r\nhiver 🎉\n', 'utf16le'), be = Buffer.from(le).swap16();
  for (const [o, c] of [[le, 'utf-16le'], [be, 'utf-16be']]) { const d = decoder(o); assert.equal(d.c, c); assert.equal(d.h, 'été\r\nhiver 🎉\n'); assert.ok(coder(d.h, c).equals(o)); }
});
test('Latin-1 et Windows-1252 : lus quand ce n’est pas de l’UTF-8, réécrits octet pour octet', () => {
  const o = Buffer.from([0x50, 0x72, 0xe9, 0x6e, 0x6f, 0x6d, 0x20, 0x80, 0x20, 0x9c, 0x75, 0x66, 0x0d, 0x0a]), d = decoder(o);
  assert.equal(d.c, 'windows-1252'); assert.equal(d.h, 'Prénom € œuf\r\n'); assert.ok(coder(d.h, d.c).equals(o));
  assert.ok(coder('Noël', 'windows-1252').equals(Buffer.from([0x4e, 0x6f, 0xeb, 0x6c])));
  assert.equal(coder('a → b', 'windows-1252'), null);   // ce signe n'existe pas en Windows-1252 : à écrire en UTF-8
});
test('un vrai binaire reste refusé', () => {
  for (const o of [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0], [0x41, 0, 0x42], [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10], [0xe9, 0x01, 0x41], [0xff, 0xfe, 0x00, 0x00, 0x00]]) assert.deepEqual(decoder(Buffer.from(o)), { e: 'binaire' });
});
