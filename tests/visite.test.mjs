// Le guide : proposé une fois en entier, puis seulement les nouveautés quand il a changé.
import assert from 'node:assert/strict';
import { test } from 'node:test';

globalThis.window ||= {};
globalThis.location ||= { search: '', hostname: 'essai', protocol: 'https:', href: 'https://essai/' };
const { GUIDE, aVoir } = await import('../docs/js/config.js');

test('guide : entier la première fois, les nouveautés après une mise à jour, puis plus rien', () => {
  assert.equal(aVoir(undefined), 'visite:0'); assert.equal(aVoir(1), 'visiteneuf'); assert.equal(aVoir(GUIDE), '');
});
