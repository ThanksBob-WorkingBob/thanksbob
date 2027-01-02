// Les règles d'un agent (docs/js/regles.js dans la page, bureau/regles.js sur l'ordinateur) : elles resserrent l'accès, jamais l'inverse.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { juger } from '../bureau/risque.js';
import { genre, reglesSures, trancher } from '../bureau/regles.js';
import * as P from '../docs/js/regles.js';

const D = mkdtempSync(join(tmpdir(), 'regles-')); writeFileSync(join(D, 'package.json'), '{"scripts":{"test":"node --test"}}');
const dit = (r, cmd) => { const x = trancher(r, cmd, juger(cmd, { racines: [D] })); return x.non ? 'non' : x.demander ? 'demander' : ''; };

test('sans règle, ou avec Oui partout : l’ordinateur juge comme d’habitude', () => {
  for (const r of [null, {}, undefined, { lancer: 'oui', publier: 'oui' }]) for (const c of ['ls', 'npm test', 'git push', 'rm -rf src']) assert.deepEqual(trancher(r, c, juger(c, { racines: [D] })), {});
});
test('Jamais est un refus, quel que soit l’accès', () => {
  for (const c of ['ls', 'npm test', 'git push']) assert.equal(dit({ lancer: 'jamais' }, c), 'non');
  for (const c of ['git push', 'git add -A && git push origin main', 'npm publish', 'curl https://exemple.fr', 'git push; ls']) assert.equal(dit({ publier: 'jamais' }, c), 'non', c);
  for (const c of ['gh pr create --fill', 'git push && gh pr create --fill', 'glab mr create', 'X=$(gh pr create)']) assert.equal(dit({ pr: 'jamais' }, c), 'non', c);
  assert.equal(dit({ publier: 'jamais' }, 'npm test'), '');
});
test('Demander repose la question, même pour une commande courante', () => {
  assert.equal(dit({ lancer: 'demander' }, 'ls'), 'demander'); assert.equal(dit({ publier: 'demander' }, 'git push'), 'demander'); assert.equal(dit({ pr: 'demander' }, 'gh pr create --fill'), 'demander');
  assert.equal(dit({ pr: 'demander', publier: 'demander' }, 'npm test'), '');
});
test('une commande qu’on ne sait pas lire se demande dès qu’il y a une règle', () => {
  for (const c of ['bash deploie.sh', 'eval "$X"', '$(echo git) push']) assert.equal(dit({ publier: 'jamais' }, c), 'demander', c);
});
test('ne jamais écrire : une commande qui change des fichiers est refusée, les essais passent', () => {
  const r = { ecrire: 'jamais' }; for (const c of ['npm test', 'ls', 'git status', 'node --test', 'pytest']) assert.equal(dit(r, c), '', c);
  for (const c of ['touch a', 'npm install', 'echo a > b', 'npm test > sortie.txt', 'git commit -am x', 'rm a']) assert.equal(dit(r, c), 'non', c);
});
test('ce qui vient de la page est vérifié : une valeur inconnue devient la plus stricte', () => {
  assert.deepEqual(reglesSures({ lancer: 'peut-être', autre: 'jamais', pr: 'oui' }), { lancer: 'jamais' }); assert.equal(reglesSures('x'), null); assert.equal(reglesSures({ pr: 'oui' }), null);
  assert.equal(genre('gh pr create', { n: 2, r: 'publie' }).publie, false);
});
test('page : la règle resserre l’accès, ne l’élargit jamais', () => {
  const RANG = ['demande', 'auto', 'complet'];
  for (const n of RANG) for (const e of ['oui', 'demander', 'jamais']) for (const l of ['oui', 'demander', 'jamais']) for (const p of ['oui', 'demander', 'jamais']) { const a = P.acces(n, { ecrire: e, lancer: l, publier: p }); assert.ok(RANG.indexOf(a) <= RANG.indexOf(n)); }
  assert.equal(P.acces('complet', null, true), 'auto'); assert.equal(P.acces('complet', null), 'complet'); assert.equal(P.ecritSeul(false, {}), false); assert.equal(P.ecritSeul(true, { ecrire: 'demander' }), false);
  assert.deepEqual(P.serrer({ ecrire: 'demander', pr: 'jamais' }, { ecrire: 'jamais', lancer: 'demander' }), { ecrire: 'jamais', lancer: 'demander', pr: 'jamais' }); assert.equal(P.serrer(null, {}), null);
  assert.ok(P.interdit({ ecrire: 'jamais' }, 'modifier') && P.interdit({ lancer: 'jamais' }, 'lancer') && !P.interdit({ ecrire: 'jamais' }, 'lire') && !P.interdit(null, 'ecrire'));
});
test('page : Claude Code et Codex', () => {
  assert.deepEqual(P.pourCli('claude', 'auto', true, null), { acces: 'auto', direct: true, lecture: false, muet: false });
  assert.deepEqual(P.pourCli('claude', 'complet', true, { publier: 'jamais' }), { acces: 'auto', direct: true, lecture: false, muet: true });
  assert.deepEqual(P.pourCli('claude', 'auto', true, { lancer: 'jamais' }), { acces: 'demande', direct: true, lecture: false, muet: true });
  assert.equal(P.pourCli('codex', 'complet', true, { lancer: 'jamais' }).lecture, true); assert.equal(P.pourCli('codex', 'auto', true, { ecrire: 'demander' }).direct, false);
});
