// Réglages de Working Bob : raccourcis clavier, thèmes, modifications côte à côte, dictée.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TOUS, commande, de, donner, ecrit, possible, touches } from '../docs/js/raccourcis.js';
import { THEMES, couleurs, ecart, palette, teinte, votre } from '../docs/js/themes.js';
import { cotes, sansEspaces } from '../docs/js/depot.js';
import { dictionnaire, nettoyer } from '../docs/js/texte.js';

test('raccourcis : touches lues, écrites, uniques au début', () => {
  assert.equal(touches({ key: 'K', ctrlKey: true, shiftKey: true }), 'ctrl+shift+k'); assert.equal(touches({ key: 'p', metaKey: true }), 'ctrl+p');
  assert.equal(touches({ key: 'Control', ctrlKey: true }), ''); assert.equal(touches({ key: '&', code: 'Digit1', ctrlKey: true }), 'ctrl+1');
  assert.equal(touches({ key: '€', ctrlKey: true, altKey: true, getModifierState: k => k === 'AltGraph' }), '');
  assert.equal(ecrit('ctrl+shift+k', false), 'Ctrl + Maj + K'); assert.equal(ecrit('ctrl+alt+arrowdown', true), '⌘ ⌥ ↓'); assert.equal(ecrit(''), '');
  const l = TOUS().map(x => x[2]).filter(Boolean); assert.equal(new Set(l).size, l.length); assert.ok(l.every(possible));
  assert.equal(new Set(TOUS().map(x => x[0])).size, TOUS().length);
  assert.ok(!possible('y') && !possible('shift+y') && possible('f6') && possible('alt+y'));
});
test('raccourcis : en changer un retire les mêmes touches à l’autre', () => {
  const a = {}; assert.equal(commande('ctrl+j', a)[0], 'terminal'); assert.equal(commande('ctrl+3', a)[4], 3); assert.equal(commande('', a), null);
  assert.equal(donner(a, 'terminal', 'ctrl+b'), 'Panneau de droite'); assert.equal(commande('ctrl+b', a)[0], 'terminal'); assert.equal(commande('ctrl+j', a), null);
  assert.equal(de(TOUS().find(x => x[0] === 'droite'), a), '');
  donner(a, 'palette', 'ctrl+3'); assert.equal(commande('ctrl+3', a)[0], 'palette');
  donner(a, 'terminal', 'ctrl+j'); donner(a, 'droite', 'ctrl+b'); donner(a, 'palette', 'ctrl+k'); assert.deepEqual(a, {});
});
test('thèmes : lisibles en clair et en sombre, rien de posé au début', () => {
  for (const [, , t] of THEMES()) for (const clair of [false, true]) for (const c of [60, 100, 160]) {
    const p = palette(t ?? 40, clair, c);
    // Texte blanc sur fond sombre, noir sur fond clair, bien lisible partout où il s'écrit.
    if (c >= 100) { assert.equal(p['--ink'], clair ? '#000000' : '#ffffff'); for (const f of ['--bg', '--cote', '--fill', '--sel', '--hit']) assert.ok(ecart(p['--ink'], p[f]) >= 9 && ecart(p['--soft'], p[f]) >= 5.5, `${f} ${t} ${clair} ${c} : ${ecart(p['--ink'], p[f]).toFixed(1)} ${ecart(p['--soft'], p[f]).toFixed(1)}`); }
    assert.ok(ecart(p['--ink'], p['--bg']) >= 7, `texte ${t} ${clair} ${c}`); assert.ok(ecart(p['--soft'], p['--bg']) >= 3.5); assert.ok(ecart(p['--on'], p['--main']) >= 4.3, `bouton ${t} ${clair}`);
  }
  assert.deepEqual(couleurs({}), { clair: false, v: {} }); assert.deepEqual(Object.keys(couleurs({ contraste: '140' }).v), ['--ink', '--soft', '--rule', '--line']);
  assert.equal(couleurs({ jeu: 'sys' }, true).clair, true); assert.equal(couleurs({ jeu: 'sys' }, false).clair, false); assert.ok(Object.keys(couleurs({ jeu: 'clair' }).v).length > 20);
  assert.equal(couleurs({ theme: 'clair' }).clair, true);
  // Graphite est écrit deux fois : dans terminal.css (rien n'est posé au début) et dans themes.js (l'aperçu, le contraste).
  { const css = readFileSync(new URL('../docs/terminal.css', import.meta.url), 'utf8'), g = palette('graphite', false); for (const k of ['--bg', '--cote', '--fill', '--sel', '--hit', '--ink', '--soft', '--main', '--on', '--bad', '--ok', '--plus', '--moins', '--c-mot', '--c-texte', '--c-nombre']) assert.equal(css.match(new RegExp(k + ':(#[0-9a-f]+)'))[1], g[k], k); }
  assert.equal(teinte('#ff0000'), 0); assert.equal(teinte('#00ff00'), 120); assert.equal(teinte('pas une couleur'), 232);
  assert.notEqual(couleurs({ theme: 'perso', couleur: '#ff8800' }).v['--bleu'], couleurs({ theme: 'ocean' }).v['--bleu']);
});
test('« Le vôtre » : la couleur choisie est posée telle quelle, et tout reste lisible', () => {
  const C = ['#ffffff', '#000000', '#808080', '#777777', '#4d68ff', '#ffe600', '#102010', '#ffc0cb', '#7a0019', '#00ff66', '#fdf6e3', '#bcbcbc'];
  for (const couleur of C) for (const jeu of ['', 'clair']) for (const contraste of [60, 100, 160]) {
    const { v } = couleurs({ theme: 'perso', couleur, jeu, contraste }); assert.equal(v['--main'], couleur);
    assert.ok(ecart(v['--main'], v['--bg']) >= 1.3, `bouton ${couleur} ${jeu} sur ${v['--bg']}`); assert.ok(ecart(v['--on'], couleur) >= 4.5); assert.ok(ecart(v['--ink'], v['--bg']) >= 7);
    for (const x of Object.values(v)) assert.ok(!/NaN|undefined/.test(x));
    for (const fond of C) for (const menu of C) {
      const { clair, v } = votre({ couleur, fond, menu }, false, contraste); assert.equal(v['--bg'], fond); assert.equal(v['--cote'], menu);
      if (fond === '#ffffff') assert.ok(clair); if (fond === '#000000') assert.ok(!clair);
      for (const [a, b] of [['ink', 'bg'], ['soft', 'bg'], ['ink', 'doux'], ['mot', 'doux'], ['ink', 'sel'], ['bad', 'bg'], ['m-ink', 'cote'], ['m-soft', 'cote'], ['m-ink', 'm-sel']]) assert.ok(ecart(v['--' + a], v['--' + b]) >= 3, `${a} sur ${b} : ${couleur} ${fond} ${menu}`);
    }
  }
  assert.equal(couleurs({ theme: 'perso', couleur: '#ffffff' }).v['--vif'], '0'); assert.equal(couleurs({ theme: 'perso', fond: '#ffffff', encre: '#7a0019' }).v['--ink'], '#7a0019');
  assert.ok(ecart(couleurs({ theme: 'perso', fond: '#ffffff', encre: '#ffffff' }).v['--ink'], '#ffffff') >= 3);
});
test('modifications : espaces masqués, côte à côte', () => {
  const l = [[' ', 'a'], ['-', '  b'], ['-', 'c'], ['+', 'b'], ['+', 'c '], ['-', 'x'], ['+', 'y'], ['+', 'z']];
  assert.deepEqual(sansEspaces(l), { l: [[' ', 'a'], [' ', 'b'], [' ', 'c '], ['-', 'x'], ['+', 'y'], ['+', 'z']], plus: 2, moins: 1 });
  assert.deepEqual(cotes(l).map(x => x[0][0] + x[1][0]), ['  ', '-+', '-+', '-+', '+']);
});
test('dictée : nettoyée, écrite avec les mots de la personne', () => {
  assert.equal(nettoyer('euh bonjour, heu je je voudrais  le le fichier , nous nous levons'), 'Bonjour, je voudrais le fichier, nous nous levons.');
  assert.equal(nettoyer('ça marche ?'), 'Ça marche ?'); assert.equal(nettoyer(' euh '), '');
  assert.equal(dictionnaire('ouvre reacte et tes scripte avec maelys', 'React, TypeScript, Maëlys'), 'ouvre React et tes scripte avec Maëlys');
  assert.equal(dictionnaire('working bob et le chat', 'Working Bob'), 'Working Bob et le chat'); assert.equal(dictionnaire('rien', ''), 'rien');
});

test('tâches planifiées, reports, mode diffusion et moteur de recherche', async () => {
  const { prochain, dues, plusTard, reportee } = await import('../docs/js/taches.js'), { masquer, chercher } = await import('../docs/js/texte.js');
  const ven = new Date(2026, 11, 25, 10, 0).getTime(), j = t => new Date(t);
  assert.equal(j(prochain({ q: 'jour', h: '09:00' }, ven)).getDate(), 26);
  assert.equal(j(prochain({ q: 'jour', h: '18:30' }, ven)).getDate(), 25);
  assert.deepEqual([j(prochain({ q: 'semaine', h: '09:00' }, ven)).getDay(), j(prochain({ q: 'semaine', h: '09:00' }, ven)).getDate()], [1, 28]);
  assert.equal(prochain({ q: 'heures', x: 6 }, ven) - ven, 6 * 36e5);
  assert.equal(prochain({ q: 'heures', x: 9999 }, ven) - ven, 168 * 36e5);
  assert.deepEqual(dues([{ on: 1, pr: ven - 1 }, { pr: ven - 1 }, { on: 1, pr: ven + 1 }], ven).length, 1);
  assert.equal(plusTard('h3', ven) - ven, 3 * 36e5);
  assert.deepEqual([j(plusTard('demain', ven, 8)).getDate(), j(plusTard('demain', ven, 8)).getHours()], [26, 8]);
  assert.deepEqual([j(plusTard('lundi', ven)).getDay(), j(plusTard('lundi', ven)).getHours()], [1, 9]);
  assert.ok(reportee({ rp: ven + 1 }, ven) && !reportee({ rp: ven - 1 }, ven) && !reportee({}, ven));
  assert.equal(masquer('Écrivez à jean.dupont@exemple.fr depuis 10.0.0.12 avec sk-abcdefgh12345678'), 'Écrivez à •••@••• depuis •••.•••.•••.••• avec sk-••••••••');
  assert.equal(masquer('La version 1.2 du 3 mai'), 'La version 1.2 du 3 mai');
  assert.equal(chercher(' chat noir ', 'qwant'), 'https://www.qwant.com/?q=chat%20noir');
  assert.ok(chercher('a&b').startsWith('https://duckduckgo.com/?q=a%26b') && chercher('x', 'inconnu').startsWith('https://duckduckgo.com/'));
});

test('profils du navigateur : noms nettoyés, sans doublon', async () => {
  const { profilNav, profilsNav } = await import('../docs/js/texte.js');
  assert.deepEqual(profilsNav('Travail, Perso, travail, , é:t<é'), ['Travail', 'Perso', 'été']);
  assert.equal(profilNav('Été 2 !'), 'ete2'); assert.equal(profilsNav('a,b,c,d,e,f,g,h').length, 6); assert.deepEqual(profilsNav(''), []);
});
