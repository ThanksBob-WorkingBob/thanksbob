import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { COMMANDES, lireJson, touche, touchesDe, traduire } = await import('../docs/js/vscode.js');
const { vscode } = await import('../bureau/vscode.js');

test('côte à côte : la discussion ouverte prend la place de la précédente', async () => {
  const g = globalThis.document; globalThis.document ||= { addEventListener() {}, querySelector: () => null, documentElement: {} }; const { rangees } = await import('../docs/js/tuiles.js'); globalThis.document = g; const ok = id => id < 9;
  assert.deepEqual(rangees([1, 2, 3], ok, 2, 1), [1, 2, 3]); assert.deepEqual(rangees([1, 2, 3], ok, 5, 2), [1, 5, 3]); assert.deepEqual(rangees([1, 2], ok, 5, 9), [5, 2]); assert.deepEqual(rangees([1, 9], ok, 1, 1), []); assert.deepEqual(rangees([1, 2, 3, 4, 5], ok, 1, 1), [1, 2, 3, 4]); assert.deepEqual(rangees(undefined, ok, 1, 1), []);
});
test('VS Code : réglages, touches et couleurs traduits', () => {
  assert.deepEqual(lireJson('{ // note\n "a": "http://x", /* b */ "l": [1, 2,], }'), { a: 'http://x', l: [1, 2] }); assert.deepEqual(lireJson('cassé'), {});
  assert.equal(touche('ctrl+shift+K'), 'ctrl+shift+k'); assert.equal(touche('cmd+k'), 'ctrl+k'); assert.equal(touche('ctrl+k ctrl+s'), ''); assert.equal(touche('shift+alt+down'), 'alt+shift+arrowdown'); assert.equal(touche('ctrl+volume'), '');
  const k = touchesDe([{ key: 'ctrl+e', command: 'workbench.action.quickOpen' }, { command: '-workbench.action.showCommands', key: 'ctrl+shift+p' }, { key: 'x', command: 'inconnue' }], true); assert.equal(k.fichier, 'ctrl+e'); assert.ok(!('palette' in k)); assert.equal(k.terminal, 'ctrl+`');
  const r = traduire({ reglages: '{"editor.fontSize": 30, "editor.fontFamily": "\'Fira Code\', monospace", "editor.wordWrap": "on", "workbench.colorTheme": "Mon thème"}', touches: '[]', theme: { type: 'light', colors: { 'button.background': '#FF8800cc' } } }); assert.deepEqual(r.at, { taille: 18, mono: 'Fira Code', retour: true, jeu: 'clair', theme: 'perso', couleur: '#ff8800' });
  assert.equal(traduire({ reglages: '{"workbench.colorTheme":"Default Light Modern"}' }).at.jeu, 'clair'); assert.equal(traduire({ reglages: '{"workbench.colorTheme":"Monokai"}' }).at.jeu, ''); assert.deepEqual(traduire({ reglages: '' }).at, {});
});
test('VS Code : les commandes citées existent dans Working Bob', async () => { const { TOUS } = await import('../docs/js/raccourcis.js'), l = TOUS().map(x => x[0]); for (const [n] of Object.values(COMMANDES)) assert.ok(l.includes(n), n); });
test('VS Code : rien n’est lu sans accord, et rien hors de l’extension', async () => {
  const m = mkdtempSync(join(tmpdir(), 'vs-')), u = join(m, '.config', 'Code', 'User'), x = join(m, '.vscode', 'extensions', 'a.b-1'); mkdirSync(u, { recursive: true }); mkdirSync(x, { recursive: true }); let dit = false, demandes = 0;
  writeFileSync(join(u, 'settings.json'), '{ "workbench.colorTheme": "Beau", }'); writeFileSync(join(x, 'package.json'), JSON.stringify({ contributes: { themes: [{ label: 'Beau', uiTheme: 'vs-dark', path: './t.json' }, { label: 'Piège', path: '../../../secret.json' }] } })); writeFileSync(join(x, 't.json'), '{"colors":{"button.background":"#112233"}}'); writeFileSync(join(m, 'secret.json'), '{"colors":{"button.background":"#999999"}}');
  const V = vscode({ oui: async () => { demandes++; return dit; }, L: (s, ...a) => String.raw({ raw: s }, ...a), maison: m, plateforme: 'linux', env: {} });
  assert.deepEqual(await V.vsliste(), [{ k: 'code', nom: 'VS Code' }]); assert.equal(await V.vslire('code'), null); assert.equal(demandes, 1); dit = true; const r = await V.vslire('code'); assert.equal(r.theme.colors['button.background'], '#112233'); assert.equal(r.theme.type, 'dark'); await assert.rejects(V.vslire('cursor'), /absent/); await assert.rejects(V.vslire('__proto__'), /absent/);
  writeFileSync(join(u, 'settings.json'), '{"workbench.colorTheme":"Piège"}'); assert.equal((await V.vslire('code')).theme, null);
});
