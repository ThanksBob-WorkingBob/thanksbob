// Ce que Bob consulte, dans la vraie application : l'index du dépôt, les dossiers cités, une documentation, les compétences, les règles de Cursor.
import { attends, dossier, jusqua, note, ouvrir } from './banc.js';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const D = dossier('boutique', { 'src/cart.js': 'import { tax } from "./tax.js";\n\nexport function computeCartTotal(items) {\n  return items.reduce((n, i) => n + i.price * i.qty, 0) + tax(items);\n}\n', 'src/tax.js': 'export const tax = items => items.length;\n', 'src/ui/menu.js': 'export const openMenu = () => 1;\n', '.env': 'PANIER_TOTAL=secret-abc\n',
  '.cursor/rules/style.mdc': '---\nalwaysApply: true\n---\nToujours des tabulations dans ce dépôt.\n', '.claude/skills/notes/SKILL.md': '---\nname: notes\ndescription: Écrire les notes de version\n---\nCommencer par la date. MARQUE-NOTES\n' });
const { a, p, maison, action, vus, R, dire, recu, corps, photo, projet, fin } = await ouvrir(D); await projet(); await action('atd'); const sys = () => JSON.stringify(vus.at(-1).system), noms = () => vus.at(-1).tools.map(t => t.name);

// ---------- L'index ----------
R.push([['chercher_sens', { question: 'où se calcule le total du panier' }], ['relations', { chemin: 'src/tax.js' }]], ['Trouvé.']); await dire('Où est le total ?'); const r = JSON.stringify(vus.at(-1).messages.at(-1));
note('sens : Bob trouve le bon passage', /src\/cart\.js, lines 1/.test(r) && /computeCartTotal/.test(r)); note('sens : jamais un fichier secret', !/secret-abc/.test(JSON.stringify(vus))); note('relations : qui dépend de quoi', /Used by:\\nsrc\/cart\.js/.test(r) && /Defines:\\ntax/.test(r));
note('règles de Cursor suivies', /tabulations dans ce dépôt/.test(sys())); note('compétence du dépôt annoncée', /- notes: Écrire les notes de version/.test(sys()) && noms().includes('competence') && !/MARQUE-NOTES/.test(sys()));
await action('sens'); await p.fill('#sensq', 'calcul du total du panier'); await jusqua(() => p.$('.sensr')); await photo('contexte-sens'); note('sens : la personne aussi', /src\/cart\.js/.test(await p.innerText('.sensr'))); await p.click('.sensr'); await jusqua(async () => /computeCartTotal/.test(await p.innerText('#ated').catch(() => ''))); note('sens : le fichier s’ouvre', /computeCartTotal/.test(await p.innerText('#ated')));
appendFileSync(join(D, 'src/ui/menu.js'), 'export function rembourserClient() { return 0; }\n'); await attends(50); await action('sens'); await p.fill('#sensq', 'rembourser un client'); await jusqua(async () => /menu\.js/.test(await p.innerText('.sensr').catch(() => ''))); note('sens : un fichier changé est relu', /menu\.js/.test(await p.innerText('.sensr'))); await p.click('#dlg [data-a="shut"]');

// ---------- Compétence et dossier ----------
await p.fill('#say', '/no'); await jusqua(() => p.$('#atprop')); note('compétence : proposée après /', /\/notes/.test(await p.innerText('#atprop'))); R.push(['Fait.']); await dire('/notes pour la 2.0'); note('compétence : son texte part', /MARQUE-NOTES/.test(recu()));
await p.fill('#say', ''); await p.type('#say', 'Regarde @ui'); await jusqua(() => p.$('#atprop')); note('dossier : proposé après @', /src\/ui\//.test(await p.innerText('#atprop'))); await photo('contexte-dossier'); await p.fill('#say', '');

// ---------- Documentation ----------
const U = 'https://93.184.216.34/doc/', ici = await a.evaluate(({ app }) => app.getPath('userData')); mkdirSync(join(ici, 'documentation'), { recursive: true }); writeFileSync(join(ici, 'documentation', createHash('sha256').update(U).digest('hex').slice(0, 24) + '.json'), JSON.stringify({ le: Date.now(), l: [{ u: U, t: 'Guide', x: 'Pour vider le panier, appelez clearCart.\n'.repeat(3) }] }));
await action('rg:editeur'); await p.fill('[data-at="docs"]', 'Guide ' + U + '\nMaison https://192.168.1.1/'); await p.press('[data-at="docs"]', 'Tab'); await attends(400); await photo('contexte-reglages'); await action('skneuf'); await p.fill('#skn', 'Ma façon'); await p.fill('#skdi2', 'Finir une demande à ma façon'); await p.fill('#skc', 'Toujours finir par MARQUE-PERSO.'); await p.click('[data-a="skgarde"]'); await p.waitForSelector('#dlg', { state: 'hidden' }); await p.keyboard.press('Escape'); await attends(300); if (!await p.$('#say')) await p.locator('nav.side .thr [data-a^="open:"]').first().click();
R.push(['Voilà.']); await dire('Comment vider le panier ? @docs:Guide'); note('documentation : citée, elle part avec la demande', /Documentation \\"Guide\\"/.test(recu()) && /clearCart/.test(recu())); note('documentation : Bob peut la consulter seul', noms().includes('documentation') && /Guide, Maison/.test(sys()));
R.push([['documentation', { nom: 'Maison', question: 'x' }], ['competence', { nom: 'ma-facon' }]], ['Fin.']); await dire('Et la maison ?'); const m = vus.at(-1).messages.at(-1).content; note('documentation : le réseau de la maison est refusé', m[0].is_error === true); note('compétence personnelle lue', /MARQUE-PERSO/.test(JSON.stringify(m[1])));
await fin();
