// Dans la vraie application : discussions côte à côte, la même demande à plusieurs IA, l'éditeur au milieu, les réglages repris de VS Code.
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { attends, dossier, git, jusqua, note, ouvrir } from './banc.js';

const D = dossier('atelier', { 'a.js': 'const a = 1;\n', 'b.js': 'const b = 2;\n', 'LISEZ.md': '# Atelier\n' }); writeFileSync(join(D, 'b.js'), 'const b = 22;\n');
git(D, 'config', 'core.autocrlf', 'true');   // comme Git pour Windows : la copie de chaque IA a d'autres fins de ligne que le dossier
const { a, p, maison, action, vus, R, ia, dire, envoie, calme, corps, photo, projet, fin } = await ouvrir(D), lit = f => readFileSync(join(D, f), 'utf8');
await projet();

// ---------- Côte à côte ----------
await action('atd'); R.push(['Bonjour de la première.']); await dire('Première demande'); await action('tuiles'); await p.click('[data-a="tuileneuve"]'); await attends(400); note('côte à côte : deux discussions', await p.$$eval('.tuile', l => l.length) === 2);
R.push(['Bonjour de la seconde.']); await dire('Seconde demande'); const t = await p.$$eval('.tuile', l => l.map(x => x.innerText)); note('côte à côte : chacune garde ses messages', /de la première/.test(t[0]) && !/de la seconde/.test(t[0]) && /de la seconde/.test(t[1]) && !/de la première/.test(t[1]));
await p.click('.tuile:first-child .sc'); await attends(400); note('côte à côte : un clic choisit', await p.$eval('.tuile.la', x => /Première/.test(x.innerText)));
ia.lent = 1500; R.push(['Encore la première.'], ['Encore la seconde.']); await envoie('Suite de la première'); await attends(200); await p.click('.tuile:nth-child(2) .sc'); await attends(300); await envoie('Suite de la seconde'); await attends(300); note('côte à côte : les deux travaillent ensemble', await p.$$eval('.tuile [data-a^="tuilestop"]', l => l.length) === 2); await photo('cote-deux');
await jusqua(async () => !await p.$('.tuile [data-a^="tuilestop"]')); ia.lent = 120; const u = await p.$$eval('.tuile', l => l.map(x => x.innerText)); note('côte à côte : chaque réponse à sa place', /Encore la première/.test(u[0]) && /Encore la seconde/.test(u[1]));
const place = await p.evaluate(() => { const g = document.querySelector('.grille').getBoundingClientRect(), f = document.querySelector('.say').getBoundingClientRect(); return g.bottom <= f.top + 2 && g.width > 700; }); note('côte à côte : rien ne passe sous la zone d’écriture', place);
await p.click('.tuile:nth-child(2) [data-a^="tuileseul"]'); await attends(300); note('côte à côte : une seule de nouveau', !await p.$('.grille') && /Encore la seconde/.test(await corps()));

// ---------- La même demande à plusieurs IA ----------
await action('atneuf'); await p.fill('#say', 'Change a'); await action('concours'); const l = await p.$$('#col .rang'); note('plusieurs IA : la liste', l.length >= 3 && await p.inputValue('#cot') === 'Change a');
for (const b of await p.$$('#col .rang')) { const n = await b.innerText(), on = await b.getAttribute('aria-pressed') === 'true'; if (/Opus|Haiku/.test(n) !== on) await b.click(); }
const rep = d => { const m = /opus/.test(d.model) ? 10 : 99, fait = d.messages.some(x => JSON.stringify(x.content).includes('tool_result')); return fait ? [`J’ai mis ${m}.`] : [['lire', { chemin: 'b.js' }], ['modifier', { chemin: 'a.js', avant: 'const a = 1;', apres: `const a = ${m};` }]]; }; for (let i = 0; i < 8; i++) R.push(rep);
await photo('cote-choix'); const n0 = vus.length; await p.click('[data-a="concva"]'); await p.waitForSelector('.lot', { timeout: 30000 }); await jusqua(async () => await p.$$eval('.lotl', l => l.length === 2 && l.every(x => /Terminé.*\+1/s.test(x.innerText))), 120); R.length = 0; await photo('cote-lot');
note('plusieurs IA : chacune a fini, avec ses chiffres', await p.$$eval('.lotl', l => l.every(x => /Terminé.*\+1 −1/s.test(x.innerText)))); note('plusieurs IA : deux modèles ont répondu', new Set(vus.slice(n0).map(x => x.model)).size >= 2);
note('plusieurs IA : le dossier de la personne ne change pas', lit('a.js') === 'const a = 1;\n' && lit('b.js') === 'const b = 22;\n'); note('plusieurs IA : chacune a sa copie', git(D, 'worktree', 'list').trim().split('\n').length === 3);
note('plusieurs IA : elles voient le travail pas encore enregistré', vus.slice(n0).some(x => JSON.stringify(x.messages).includes('b = 22')));
await p.click('[data-a="conccomp"]'); await p.waitForSelector('.rlz .dif'); note('plusieurs IA : seuls ses changements sont montrés', await p.$$eval('.rlz .dif', l => l.length) === 1); await photo('cote-compare');
await p.click('.cos button:has-text("Haiku")'); await jusqua(async () => /a = 99/.test(await p.innerText('.rlz'))); await p.click('[data-a^="concgarde"]'); await attends(900);
note('plusieurs IA : le travail choisi attend l’accord', lit('a.js') === 'const a = 1;\n' && /J’ai mis 99/.test(await corps()) && !!await p.$('[data-a="atecrit"]')); await photo('cote-garde'); await p.click('[data-a="atecrit"]'); note('plusieurs IA : puis il s’écrit', await jusqua(() => lit('a.js') === 'const a = 99;\n') && lit('b.js') === 'const b = 22;\n');

// Une image jointe à la demande part à chacune.
{ const n = vus.length; for (let i = 0; i < 4; i++) R.push(['Vu.']); await p.evaluate(async () => { const o = new OffscreenCanvas(300, 200), g = o.getContext('2d'); g.fillStyle = 'red'; g.fillRect(0, 0, 300, 200); const d = new DataTransfer(); d.items.add(new File([await o.convertToBlob()], 'a.png', { type: 'image/png' })); dispatchEvent(new ClipboardEvent('paste', { clipboardData: d })); }); await p.waitForSelector('.piece', { timeout: 15000 });
  await p.fill('#say', 'Que vois-tu ?'); await action('concours'); for (const b of await p.$$('#col .rang')) { const t = await b.innerText(), on = await b.getAttribute('aria-pressed') === 'true'; if (/Opus|Haiku/.test(t) !== on) await b.click(); } await p.click('[data-a="concva"]'); await jusqua(() => vus.length >= n + 2, 60); await attends(1500); R.length = 0;
  const l = vus.slice(n).map(d => d.messages.filter(m => m.role === 'user').at(-1).content); note('plusieurs IA : l’image jointe part à chacune', l.length === 2 && l.every(c => Array.isArray(c) && c.filter(x => x.type === 'image' && x.source.media_type === 'image/jpeg').length === 1)); note('plusieurs IA : la pièce jointe est partie', !await p.$('.piece')); }

// Sans Git, pas de copie à part : même avec l'accès direct, aucune IA n'écrit dans le dossier avant le choix.
const N = mkdtempSync(join(tmpdir(), 'nu-')); writeFileSync(join(N, 'a.js'), 'const a = 1;\n'); await a.evaluate((_, N) => { globalThis.choisi = N; }, N); await action('atdossier'); await jusqua(async () => (await p.innerText('.sousay')).includes(basename(N))); await action('ataccesok:direct');
for (let i = 0; i < 8; i++) R.push(rep); await p.fill('#say', 'Change a'); await action('concours'); for (const b of await p.$$('#col .rang')) { const n = await b.innerText(), on = await b.getAttribute('aria-pressed') === 'true'; if (/Opus|Haiku/.test(n) !== on) await b.click(); } await p.click('[data-a="concva"]'); await p.waitForSelector('.lot', { timeout: 30000 }); await jusqua(async () => await p.$$eval('.lotl', l => l.length === 2 && l.every(x => /Terminé.*\+1/s.test(x.innerText))), 120); R.length = 0;
note('sans Git : rien ne s’écrit avant le choix', readFileSync(join(N, 'a.js'), 'utf8') === 'const a = 1;\n' && await p.$$eval('.lotl', l => l.every(x => /1 fichier\s+\+1 −1/.test(x.innerText)))); await p.click('[data-a="conccomp"]'); await p.waitForSelector('.rlz .dif'); await p.click('[data-a^="concgarde"]'); await attends(800); note('sans Git : le choix attend aussi l’accord', readFileSync(join(N, 'a.js'), 'utf8') === 'const a = 1;\n' && !!await p.$('[data-a="atecrit"]')); await p.click('[data-a="atecrit"]'); note('sans Git : puis il s’écrit', await jusqua(() => /a = 10;/.test(readFileSync(join(N, 'a.js'), 'utf8')))); await action('ataccesok:');

// ---------- L'éditeur au milieu ----------
await action('atdispo'); await action('atouvre:a.js'); await attends(600); const o = await p.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(), e = r('#atd'), s = r('.say'), m = r('nav.side'); return { l: e.width, ok: e.right <= s.left + 2 && e.left >= m.right - 2, s: s.width }; }); note('éditeur au milieu, discussion à droite', o.ok && o.l > 600 && o.s > 300); await action('atterm'); await attends(500); await photo('cote-editeur'); await action('atterm'); await action('atdispo'); note('et retour', !await p.evaluate(() => document.documentElement.classList.contains('ide')));

// ---------- VS Code ----------
if (process.platform === 'linux') {
  const U = join(maison, '.config', 'Code', 'User'); mkdirSync(U, { recursive: true }); writeFileSync(join(U, 'settings.json'), '{ // moi\n "editor.fontSize": 16, "editor.wordWrap": "on", "workbench.colorTheme": "Default Light Modern", }'); writeFileSync(join(U, 'keybindings.json'), '[{ "key": "ctrl+e", "command": "workbench.action.quickOpen" }]');
  if (process.env.XDG_CONFIG_HOME) note('XDG_CONFIG_HOME est posé : essai de VS Code sauté'); else {
    await action('vscode'); await a.evaluate(() => { globalThis.demandes.length = 0; }); await p.click('[data-a="vsprend:code"]'); await p.waitForSelector('[data-a="vsok"]'); note('VS Code : l’accord est demandé', /VS Code/.test(await a.evaluate(() => globalThis.demandes.join()))); await photo('cote-vscode'); await p.click('[data-a="vsok"]'); await attends(400);
    note('VS Code : l’apparence suit', await p.evaluate(() => document.documentElement.classList.contains('clair'))); await p.keyboard.press('Escape'); await p.keyboard.press('Control+e'); await attends(400); note('VS Code : le raccourci aussi', await p.evaluate(() => document.activeElement.id === 'atq')); await photo('cote-clair');
  }
}
await fin();
