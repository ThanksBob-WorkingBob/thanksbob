// L'éditeur de Working Bob dans la vraie application : la suite avec Tab, la modification sur place, les erreurs soulignées, la correction vérifiée.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { attends, dossier, jusqua, note, ouvrir, win } from './banc.js';

const D = dossier('boutique', { 'prix.js': 'export function total(a, b) {\n  return a + b;\n}\n\nexport const taux = 0.2;\n', 'verifie.js': "import { total } from './prix.js';\nif (total(1, 2) !== 3) throw new Error('total faux');\nconsole.log('bon');\n", 'package.json': '{"type":"module"}' });
const { a, p, action, vus, R, ia, dire, envoie, calme, photo, projet, fin } = await ouvrir(D), lit = f => readFileSync(join(D, f), 'utf8'), ed = f => p.evaluate(f);
await projet(); await action('atouvre:prix.js'); await p.waitForSelector('#ated .cm-content', { timeout: 15000 });
// Le fond survolé d'un bouton est centré sur ce qu'il contient : logos seuls de tout l'écran, onglets de fichiers, et touches de la page des raccourcis.
const decales = s => p.evaluate(s => [...document.querySelectorAll(s)].filter(b => b.getClientRects().length && b.checkVisibility()).filter(b => { const r = b.getBoundingClientRect(), g = document.createRange(), v = b.querySelector('svg,kbd'); if (v && v.localName === 'svg' && b.textContent.trim()) return false; g.selectNodeContents(b); const i = (v || g).getBoundingClientRect(); return Math.abs(i.left + i.width / 2 - r.left - r.width / 2) > 1.5 || Math.abs(i.top + i.height / 2 - r.top - r.height / 2) > 2; }).map(b => b.dataset.a), s);
{ const l = await decales('button:has(>svg:only-child), #atong button'); note('survol : tous les logos et les onglets sont au milieu de leur fond ' + l, !l.length); await action('rg:clavier'); await p.waitForSelector('.touche kbd'); const t = await decales('.touche'); note('survol : les touches des raccourcis aussi ' + t, !t.length); await action('rgferme'); await attends(200); }

// ---------- La suite ----------
const n0 = vus.length; await p.click('#ated .cm-line:nth-child(5)'); await p.keyboard.press('End'); await p.keyboard.type('\nexport const r'); await attends(1200);
note('Tab : éteint, rien ne part', vus.length === n0);
await p.click('#atlig [data-a="tab"]'); await photo('editeur-tab-accord'); await p.click('[data-a="tabok"]'); await attends(400);
R.push(d => ['```js\n' + /BLOCK:\n```\n([\s\S]*?)\n```$/.exec(d.messages.at(-1).content)[1].replace('<|cursor|>', 'mise = 0.1;') + '\n```']);
await p.click('#ated .cm-line:nth-child(6)'); await p.keyboard.press('End'); await p.keyboard.type('e'); note('Tab : la suite se voit en gris', await jusqua(async () => (await p.textContent('#ated .cm-fantome')) === 'mise = 0.1;') || (console.log(await p.innerText('#ated')), false));
note('Tab : seul le morceau autour du curseur part', /export const re<\|cursor\|>/.test(JSON.stringify(vus.at(-1).messages)) && !/taux faux/.test(JSON.stringify(vus.at(-1))));
await photo('editeur-tab'); await p.keyboard.press('Tab'); note('Tab : accepte', await jusqua(async () => /export const remise = 0\.1;/.test(lit('prix.js'))));
R.push(d => ['```js\n' + /BLOCK:\n```\n([\s\S]*?)\n```$/.exec(d.messages.at(-1).content)[1].replace('<|cursor|>', ' // non') + '\n```']);
await p.keyboard.type(' '); await jusqua(() => p.$('#ated .cm-fantome')); await p.keyboard.press('Escape'); await attends(200); note('Échap : ignore', !await p.$('#ated .cm-fantome')); await attends(1200); note('Échap : rien n’est écrit', !/non/.test(lit('prix.js')));
// Plusieurs endroits : Tab les prend un par un.
R.push(d => ['```js\n' + /BLOCK:\n```\n([\s\S]*?)\n```$/.exec(d.messages.at(-1).content)[1].replace('<|cursor|>', '').replace('(a, b)', '(a, c)').replace('a + b', 'a + c') + '\n```']);
await p.click('#ated .cm-line:nth-child(1)'); await p.keyboard.press('End'); for (let i = 0; i < 4; i++) await p.keyboard.press('ArrowLeft'); await p.keyboard.type('x'); await p.keyboard.press('Backspace');
note('Tab : deux endroits proposés', await jusqua(async () => (await p.$$('#ated .cm-retire')).length === 2)); await photo('editeur-tab-plusieurs'); await p.keyboard.press('Tab'); await p.keyboard.press('Tab');
note('Tab : les deux sont pris', await jusqua(() => /total\(a, c\) \{\n  return a \+ c;/.test(lit('prix.js')))); await p.click('#atlig [data-a="tab"]'); await attends(300);

// ---------- Sur place ----------
await p.click('#ated .cm-line:nth-child(2)'); await p.keyboard.press('Control+i'); await p.waitForSelector('.cm-surplace input'); R.push(['```js\n  // la somme\n  return Number(a) + Number(c);\n```']);
await p.keyboard.type('accepte aussi du texte'); await photo('editeur-surplace'); await p.keyboard.press('Enter');
note('sur place : le changement se relit dans l’éditeur', await jusqua(async () => /Number\(a\)/.test(await p.innerText('#ated')) && await p.$('#ated .cm-garde') && await p.$('#ated .cm-refuse'))); await photo('editeur-surplace-relire'); await attends(1300);
note('sur place : rien n’est écrit avant l’accord', !/Number/.test(lit('prix.js'))); await p.locator('#ated .cm-refuse').first().click(); await attends(1300); note('sur place : refuser remet le texte', !/Number/.test(lit('prix.js')) && !/Number/.test(await p.innerText('#ated')) && !await p.$('[data-a^="revuefin"]'));
await p.click('#ated .cm-line:nth-child(2)'); await p.keyboard.press('Control+i'); await p.waitForSelector('.cm-surplace input'); R.push(['```js\n  return Number(a) + Number(c);\n```']); await p.keyboard.type('x'); await p.keyboard.press('Enter'); await p.waitForSelector('[data-a="revuefin:1"]'); await p.click('[data-a="revuefin:1"]');
note('sur place : garder écrit le fichier', await jusqua(() => /return Number\(a\) \+ Number\(c\);/.test(lit('prix.js'))));

// ---------- Erreurs ----------
await p.click('#ated .cm-line:nth-child(5)'); await p.keyboard.press('End'); await p.keyboard.type('\nconst = ;'); note('erreur d’écriture soulignée', await jusqua(() => p.$('#ated .cm-lintRange-error'))); await photo('editeur-erreur');
for (let i = 0; i < 10; i++) await p.keyboard.press('Backspace'); await jusqua(async () => !await p.$('#ated .cm-lintRange-error')); note('erreur corrigée : plus rien', !await p.$('#ated .cm-lintRange-error'));
await p.click('#ated .cm-line:nth-child(2)'); await p.keyboard.press('End'); await p.keyboard.press('Shift+Home'); await p.keyboard.type('return a - c;'); await jusqua(() => /a - c/.test(lit('prix.js')));
const commande = async t => { if (!await p.isVisible('#atcmd')) { await action('atterm'); await attends(1200); await p.click('[data-a="attty:cmd"]'); } await p.fill('#atcmd', t); await p.keyboard.press('Enter'); };
await commande('node verifie.js'); note('erreurs : la commande les met dans la liste', await jusqua(async () => /1 erreur/.test(await p.innerText('#atlig')))); await p.click('[data-a="fautes"]'); await attends(300); await photo('editeur-erreurs'); note('erreurs : fichier et ligne', /verifie\.js/.test(await p.innerText('#dlg')) && /Ligne 2/.test(await p.innerText('#dlg'))); await p.click('[data-a="fauteva:verifie.js:2"]'); note('erreurs : soulignées dans le fichier', await jusqua(() => p.$('#ated .cm-lintRange-error')));
await action('atacces'); await p.click('[data-a="ataccesok:auto"]'); await attends(300);
R.push([['modifier', { chemin: 'prix.js', avant: 'a - c', apres: 'a * c' }]], ['Corrigé.'], [['modifier', { chemin: 'prix.js', avant: 'a * c', apres: 'a + c' }]], ['Cette fois, oui.']);
await p.click('[data-a^="atrepare:"]'); note('corriger : Bob relance la commande, puis recommence tant qu’elle échoue', await jusqua(async () => /Cette fois, oui/.test(await p.innerText('#log')) && /échoue encore après votre correction/.test(await p.innerText('#log')), 120)); note('corriger : la dernière fois passe', await jusqua(async () => /bon\s*Terminée/.test((await p.innerText('#atsor')).replace(/\n/g, ' ')) && !await p.$('#atlig .fautes'))); await photo('editeur-corrige');

// ---------- Une commande qui écrit sans arrêt ----------
await commande(`node -e "for(;;)console.log('sans-fin-'+'x'.repeat(40))"`); await attends(2500);
{ const b = await p.evaluate(() => { const x = document.querySelector('#atsor [data-a^="atarrete"]')?.getBoundingClientRect(), z = document.querySelector('#atsor').getBoundingClientRect(); return x && { x: x.x + x.width / 2, y: x.y + x.height / 2, vu: x.top >= z.top - 1 && x.bottom <= z.bottom + 1 }; });
  note('commande sans fin : « Arrêter » reste sous les yeux', !!b?.vu); await photo('editeur-sans-fin'); if (b) await p.mouse.click(b.x, b.y, { delay: 80 });
  note('commande sans fin : un vrai clic l’arrête', await jusqua(async () => !await p.$('#atsor [data-a^="atarrete"]') && /Arrêtée/.test(await p.innerText('#atsor')), 24)); }

// ---------- Bob écrit dans le fichier où l'on tape ----------
writeFileSync(join(D, 'deux.js'), 'const a = 1;\nconst b = 2;\nconst c = 3;\n'); await action('atneuf'); await attends(300); await action('atrelire'); await attends(500); await action('atouvre:deux.js'); await jusqua(async () => /c = 3/.test(await p.innerText('#ated'))); await attends(300);
ia.lent = 1500; R.length = 0; R.push([['modifier', { chemin: 'deux.js', avant: 'c = 3', apres: 'c = 30' }]], ['Fait.']); await envoie('Change c'); await attends(700);
await p.click('#ated .cm-line:first-child'); await p.keyboard.press('End'); await p.keyboard.type(' // MOI', { delay: 60 });
note('à deux dans un fichier, ailleurs : c’est dit, et c’est Bob', await jusqua(async () => /Bob a aussi modifié deux\.js/.test(await p.innerText('#toast'))));
note('à deux dans un fichier : les deux textes sont réunis, sans question', await jusqua(() => lit('deux.js') === 'const a = 1; // MOI\nconst b = 2;\nconst c = 30;\n') && /MOI/.test(await p.innerText('#ated')) && /c = 30/.test(await p.innerText('#ated')) && !await p.$('#dlg[open]') || (console.log(JSON.stringify(lit('deux.js'))), false)); await calme(); await attends(400);
R.push([['modifier', { chemin: 'deux.js', avant: 'b = 2', apres: 'b = 20' }]], ['Fait.']); await envoie('Change b'); await attends(700); await p.click('#ated .cm-line:nth-child(2)'); await p.keyboard.press('End'); await p.keyboard.type(' // ICI', { delay: 60 });
note('à deux sur la même ligne : la question nomme Bob', await jusqua(async () => /Bob a modifié ce fichier/.test(await p.innerText('#dlg[open]')) && /celle de Bob/.test(await p.innerText('#dlg[open]')))); await p.click('#dlg [data-a^="atmien"]');
note('à deux sur la même ligne : ma version est gardée', await jusqua(() => /b = 2; \/\/ ICI/.test(lit('deux.js')))); await calme(); ia.lent = 120; await attends(300);

// ---------- Codages d'avant, noms inhabituels, un seul caractère ----------
writeFileSync(join(D, 'vieux.txt'), Buffer.from('Pr\xe9nom;Soci\xe9t\xe9\nRen\xe9;Caf\xe9\n', 'latin1')); writeFileSync(join(D, 'large.txt'), Buffer.from('\ufeff\u00e9t\u00e9\nhiver\n', 'utf16le')); writeFileSync(join(D, 'image.bin'), Buffer.from([0x89, 0x50, 0, 1, 2, 0xff, 0xfe, 0]));
if (!win) { writeFileSync(join(D, 'a<b>.txt'), 'x\n'); writeFileSync(join(D, 'fin.txt '), 'x\n'); }
await action('atrelire'); await attends(600); await action('atouvre:vieux.txt'); note('codage : un fichier en Latin-1 s’ouvre', await jusqua(async () => /Société/.test(await p.innerText('#ated')))); await attends(300);
await p.click('#ated .cm-line:nth-child(2)'); await p.keyboard.press('End'); await p.keyboard.type(';Noël');
note('codage : il se réécrit en Latin-1', await jusqua(() => readFileSync(join(D, 'vieux.txt')).equals(Buffer.from('Pr\xe9nom;Soci\xe9t\xe9\nRen\xe9;Caf\xe9;No\xebl\n', 'latin1'))));
await action('atouvre:large.txt'); await jusqua(async () => /hiver/.test(await p.innerText('#ated'))); await attends(300); await p.click('#ated .cm-line:nth-child(2)'); await p.keyboard.press('End'); await p.keyboard.type(' 2');
note('codage : UTF-16 s’ouvre et se réécrit en UTF-16', await jusqua(() => readFileSync(join(D, 'large.txt')).equals(Buffer.from('\ufeff\u00e9t\u00e9\nhiver 2\n', 'utf16le'))));
await action('atouvre:image.bin'); note('codage : un vrai binaire reste refusé', await jusqua(async () => /n’est pas du texte/.test(await p.innerText('#toast'))));
R.length = 0; R.push([['lire', { chemin: 'vieux.txt' }], ['chercher', { texte: 'Caf' }], ['lire', { chemin: 'image.bin' }], ...win ? [] : [['modifier', { chemin: 'a<b>.txt', avant: 'x', apres: 'y' }], ['modifier', { chemin: 'fin.txt ', avant: 'x', apres: 'y' }]]], ['Lu.']); await dire('Lis vieux.txt');
{ const r = JSON.stringify(vus.at(-1).messages.at(-1)); note('codage : l’IA lit et cherche dans le Latin-1, pas dans le binaire', /Société/.test(r) && /vieux\.txt:2/.test(r) && /binaire/.test(r) || (console.log(r), false));
  if (!win) note('noms : < > et une espace finale sont acceptés là où l’ordinateur les accepte', await jusqua(() => lit('a<b>.txt') === 'y\n' && lit('fin.txt ') === 'y\n') && !/not possible|does not exist/.test(r) || (console.log(r), false)); }
await action('atouvre:vieux.txt'); await jusqua(async () => /Noël/.test(await p.innerText('#ated'))); await attends(300); await p.click('#ated .cm-line:first-child'); await p.keyboard.press('End'); await p.keyboard.type(' →');
note('codage : un signe que le Latin-1 n’a pas : le fichier passe en UTF-8, et c’est dit', await jusqua(async () => /UTF-8/.test(await p.innerText('#toast'))) && await jusqua(() => /^Prénom;Société →\n/.test(lit('vieux.txt'))));
await p.fill('#atq', 'é'); await p.click('[data-a="atcherche"]'); note('chercher un seul caractère : il est cherché', await jusqua(async () => /vieux\.txt:1/.test(await p.innerText('#atarbre')))); await p.fill('#atq', ''); await attends(300);

// ---------- Avec le compte Claude seulement : ni clé, ni IA installée ----------
await action('pronon:anthropic'); await action('go:home'); await photo('depart-sans-ia');
note('sans IA : la saisie propose d’en choisir une, sans imposer d’installer', /Choisissez une IA/.test(await p.getAttribute('#say', 'placeholder')) && await p.$eval('.wbi button', b => b.dataset.a) !== 'besoin');
await p.fill('#say', 'bonjour'); await p.click('[data-a="send"]'); await p.waitForSelector('#dlg[open]'); note('sans IA : Claude et ChatGPT d’abord, l’installation ensuite', await p.$$eval('#dlg .btn', l => l.map(b => b.dataset.a.split(':')[0]).join()) === 'pro,pro,vite,shut'); await photo('depart-choix'); await p.keyboard.press('Escape'); await p.fill('#say', '');
const FC = join(D, '..', 'faux.cjs');
writeFileSync(FC, `const a = process.argv.slice(2); if (a.includes('--version')) { console.log('9.9.9 (Faux)'); process.exit(0); } if (a[0] === 'auth') { console.log('{"loggedIn":true}'); process.exit(0); }
let lu = '', fait = false; process.stdin.on('end', () => process.exit(0)).on('data', x => { lu += x; if (fait || !lu.includes('\\n')) return; fait = true; const t = JSON.parse(lu.split('\\n')[0]).message.content; const o = x => console.log(JSON.stringify(x)), d = /en majuscules/.test(t) ? '\`\`\`js\\nexport const TAUX = 0.2;\\n\`\`\`' : 'Bonjour du compte ' + a.join(' '); o({ type: 'system', subtype: 'init', session_id: 's-1' }); o({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: d } } }); o({ type: 'result', is_error: false, result: d, session_id: 's-1', usage: { input_tokens: 1, output_tokens: 1 } }); });`);
await p.keyboard.press((process.platform === 'darwin' ? 'Meta' : 'Control') + '+,'); await p.waitForSelector('.rwf'); await p.click('.rwn [data-a="rg:code"]'); await p.fill('[data-at="clicmdclaude"]', `"${process.execPath}" "${FC}"`); await p.press('[data-at="clicmdclaude"]', 'Tab'); await attends(300); await p.keyboard.press('Escape'); await attends(400);
await action('pro:anthropic'); await p.click('#dlg [data-a="cliactive:claude"]'); note('compte Claude relié : prêt tout de suite', await jusqua(async () => /Claude/.test(await p.innerText('.say .ia')) && !await p.$('[data-a^="besoin"]')));
await dire('bonjour'); note('compte Claude : il répond, rien d’installé', await jusqua(async () => /Bonjour du compte/.test(await p.innerText('#log'))));
await action('atouvre:prix.js'); await p.waitForSelector('#ated .cm-content'); await p.locator('#ated .cm-line', { hasText: 'taux' }).first().click(); await p.keyboard.press('Control+i'); await p.waitForSelector('.cm-surplace input'); await p.keyboard.type('en majuscules'); await p.keyboard.press('Enter');
note('compte Claude : la modification sur place marche aussi', await jusqua(async () => /TAUX/.test(await p.innerText('#ated')) && !!await p.$('[data-a="revuefin:1"]'))); await photo('editeur-surplace-compte');

// ---------- Auto avec l'abonnement seul : l'IA de chaque niveau, et celle que la personne choisit ----------
await p.keyboard.press('Escape'); await action('ciok:auto'); await dire('Quelle est la capitale du Pérou ?'); const lu = r => jusqua(async () => r.test((await p.locator('#log .ai').last().innerText()).replace(/\n/g, ' ')));
note('Auto : demande simple, petit Claude de l’abonnement, réflexion courte', await lu(/claude-haiku.*low|low.*claude-haiku/) || (console.log(await p.innerText('#log')), false));
await action('ia'); await attends(300); await photo('auto-choix'); note('Auto : le choix d’IA mène au réglage', !!await p.$('#dlg [data-a="autoregle"]')); await p.click('#dlg [data-a="autoregle"]'); await p.waitForSelector('[data-niv="2"]'); await photo('auto-reglages'); note('Auto : les trois niveaux se règlent, « Automatique » dit l’IA prise', /Haiku/.test(await p.textContent('[data-niv="0"] option')) && /Opus/.test(await p.textContent('[data-niv="2"] option')));
await p.focus('[data-niv="0"]'); await p.keyboard.press('Enter'); await attends(300); await photo('auto-liste'); note('Auto : la liste est rangée par fournisseur', /abonnement/.test(await p.innerText('.liste p'))); await p.keyboard.press('Escape');
await p.selectOption('[data-niv="0"]', { label: 'Claude Sonnet 5.6' }); await attends(300); note('Auto : le choix est gardé', /sonnet-5-6/.test(await p.inputValue('[data-niv="0"]'))); await action('rgferme'); await attends(300);
await dire('Quelle est la capitale du Chili ?'); note('Auto : l’IA choisie pour le simple répond', await lu(/claude-sonnet-5-6/)); await p.locator('[data-a^="autodit"]').last().click(); note('Auto : on lit que le choix est le sien', /Le vôtre/.test(await p.innerText('#dlg'))); await p.click('#dlg [data-a="shut"]');
await action('rg:auto'); await p.click('[data-a="autoremet"]'); await attends(300); note('Auto : tout revient en automatique', !await p.inputValue('[data-niv="0"]') && !await p.$('[data-a="autoremet"]'));
// ---------- Quitter juste après avoir tapé : rien ne se perd ----------
await action('rgferme'); await action('atneuf'); await attends(400); await action('atouvre:deux.js'); await jusqua(async () => /const c/.test(await p.innerText('#ated'))); await attends(400);
await p.click('#ated .cm-line:nth-child(3)'); await p.keyboard.press('End'); await p.keyboard.type(' // tapé avant de quitter'); await attends(150); const avantQ = lit('deux.js'); await a.evaluate(({ app }) => { app.quit(); }).catch(() => {});
note('quitter juste après la frappe : le texte est sur le disque', !/avant de quitter/.test(avantQ) && await jusqua(() => /c = 30; \/\/ tapé avant de quitter/.test(lit('deux.js')), 40));

await fin();
