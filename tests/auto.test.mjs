// Mode Auto : le tri des demandes et le choix de l'IA la moins chère qui suffit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classer, choisir, effort } from '../docs/js/auto.js';

const p = (api, k = 'anthropic', c = 1e6) => ({ id: 'p-' + api, api, pro: k, serveur: {}, vue: true, fenetre: c, chez: k });
const H = p('claude-haiku-5-5'), S = p('claude-sonnet-5-6'), O = p('claude-opus-5-6'), F = p('claude-fable-5-2'), T = p('gpt-6.1-terra', 'openai'), L4 = { id: 'q4', mo: 2741, vue: true }, L0 = { id: 'q08', mo: 533 };

test('les demandes sont classées, dans les six langues', () => {
  const attendu = [
    ['Bonjour', 'Quelle est la capitale du Pérou ?', 'Traduis « bonjour » en anglais', 'What is the capital of Peru?', 'Hola, ¿qué tal?', 'Wie spät ist es?', 'こんにちは', '안녕하세요'],
    ['Corrige cette erreur dans le panier', 'Explique ce que fait cette fonction', 'Add a dark mode button', 'Arregla el formulario', 'Behebe den Fehler im Formular', 'このエラーを修正して', '이 오류를 수정해줘'],
    ['Crée une architecture pour gérer les paiements et la sécurisation', 'Refactor the entire codebase and fix the race condition', 'Optimiza y crea todo el proyecto desde cero', 'Erstelle die Architektur und optimiere den Code', '全体を設計して実装して', '전체 구조를 설계하고 구현해줘'],
  ];
  attendu.forEach((l, n) => { for (const t of l) assert.equal(classer(t).n, n, t); });
});
// Des demandes comme on les écrit vraiment, sans mot savant.
test('les demandes de tous les jours tombent au bon niveau', () => {
  for (const l of [[['mets le bouton en bleu','change le titre en « Accueil »','merci beaucoup','c’est quoi un webhook ?','donne-moi une idée de prénom','où est défini le panier ?','supprime cette ligne','What does this mean?','lance le serveur','quel jour on est','mets une majuscule au début'],
['fais-moi une page de contact','je veux un menu qui se replie sur mobile','le panier ne garde pas les articles','le bouton ne s’affiche plus depuis hier','peux-tu regarder pourquoi le test échoue ?','écris un mail à mon propriétaire','mets en place la connexion Google','remplace axios par fetch dans api.js','I want a login page','the page crashes when I click save','aide-moi à préparer un entretien'],
['fais-moi un site complet pour mon restaurant avec réservation et paiement','crée une application de gestion de stock avec comptes, base de données et tableau de bord','passe tout le code en TypeScript','audite la sécurité du dépôt','build a full SaaS with auth, billing and an admin dashboard','ajoute les paiements Stripe, les comptes utilisateurs, les mails de confirmation et les tests','trouve pourquoi le serveur plante au hasard en production','compare trois architectures et choisis la meilleure pour un million d’utilisateurs']],
[['salut ça va ?','il est quelle heure à Tokyo','comment on dit merci en japonais','combien font 18% de 240','change la police du titre','enlève le logo du pied de page','c’est quoi la différence entre let et const','raconte une blague','quel fichier contient le menu ?','augmente un peu la marge','montre-moi le dernier commit','Rename this variable to total','what is a closure?','remove the console.log','¿Qué significa API?','cambia el color del botón','Was ist ein Hook?','ändere die Farbe des Knopfs','ボタンの色を変えて','이 단어 무슨 뜻이야?','résume ce texte en une phrase','ok merci'],
['ajoute un bouton pour exporter en PDF','la page reste blanche quand je clique sur valider','écris une lettre de résiliation pour ma salle de sport','j’ai une erreur 500 sur la page produit','fais une fonction qui trie les commandes par date','le menu se ferme tout seul sur iPhone','propose-moi un programme de sport sur 4 semaines','je voudrais un mode sombre','explique-moi les impôts sur les plus-values','relis mon code et dis-moi ce qui ne va pas','the search bar returns nothing','write unit tests for cart.js','why is my build failing?','can you make the header sticky','crea un formulario de contacto','la página no carga en el móvil','schreib eine Bewerbung als Koch','der Login geht nicht mehr','検索機能を追加してください','ログイン画面が表示されない','장바구니 기능을 만들어줘','저장 버튼이 안 돼요'],
['développe un clone de Airbnb avec réservation, paiement et messagerie','réécris tout le backend en Go','il y a une fuite mémoire, trouve d’où elle vient et corrige','mets en place l’authentification, les rôles admin, les tests et le déploiement','fais un audit de sécurité complet de l’application','conçois l’architecture d’une appli de livraison','crée un jeu de plateforme complet avec niveaux, sons et sauvegarde','migre la base de données vers Postgres sans perdre les données et ajoute les tests','rewrite the whole app using Svelte','design a scalable architecture for a chat app','the server crashes randomly in production, investigate and fix','build an online store with payments, accounts and admin panel','rediseña toda la aplicación desde cero','entwickle einen kompletten Onlineshop mit Zahlung, Konten und Admin-Bereich','アプリ全体を設計して、決済とログインを実装して','쇼핑몰 전체를 설계하고 결제, 로그인, 관리자 페이지를 구현해줘']]]) l.forEach((x, n) => { for (const d of x) assert.equal(classer(d).n, n, d); });
});
// 800 demandes dans six langues, dont 480 écrites sans connaître les règles (tests/demandes.json). Quelques-unes se discutent : on veut 97 %, et jamais une grosse demande prise pour une petite.
test('au moins 97 % des 800 demandes tombent au bon niveau, sans erreur de deux niveaux', () => {
  const l = Object.values(JSON.parse(readFileSync(new URL('./demandes.json', import.meta.url), 'utf8'))), rates = l.flatMap((x, n) => x.map(d => [n, classer(d).n, d]).filter(([a, b]) => a !== b)), t = l.flat().length;
  assert.ok(rates.length / t <= .03, rates.map(r => r.join(' ')).join('\n')); assert.deepEqual(rates.filter(([a, b]) => Math.abs(a - b) > 1), []);
});
test('un complément garde le niveau du travail en cours, une vraie question non', () => {
  assert.equal(classer('et aussi sur mobile', { avant: 2, projet: true }).n, 2); assert.equal(classer('non, plutôt à gauche', { avant: 1 }).n, 1); assert.equal(classer('et c’est quoi un hook ?', { avant: 2, projet: true }).n, 0);
});
test('« oui » garde le niveau d’avant, « ça ne marche pas » monte d’un cran', () => {
  assert.equal(classer('Oui', { avant: 2 }).n, 2); assert.equal(classer('vas-y', { avant: 1 }).n, 1); assert.equal(classer('Continue.', { avant: 2 }).n, 2);
  assert.equal(classer('ça ne marche toujours pas', { avant: 1 }).n, 2); assert.equal(classer('Merci, et la capitale du Chili ?', { avant: 2 }).n, 0);
});
test('la moins chère qui suffit', () => {
  const l = [F, O, S, H, T];
  assert.deepEqual([0, 1, 2].map(n => choisir(n, l).id), [H.id, T.id, O.id]);
  assert.equal(choisir(0, [O, H, L4]).id, 'q4'); assert.equal(choisir(0, [O, H, L0]).id, H.id); assert.equal(choisir(2, [H, S]).id, S.id); assert.equal(choisir(0, [O]).id, O.id); assert.equal(choisir(1, []), undefined);
});
test('un projet ne va pas à une petite IA de l’appareil', () => { assert.equal(choisir(0, [O, H, L4], { projet: true }).id, H.id); assert.equal(choisir(0, [L4], { projet: true }).id, 'q4'); });
test('une longue discussion reste sur la même IA quand la relire ailleurs coûte plus cher', () => {
  const l = [O, S], o = { avec: O.id, chaud: true };
  assert.equal(choisir(1, l, { ...o, contexte: 1000 }).id, S.id); assert.equal(choisir(1, l, { ...o, contexte: 200000 }).id, O.id); assert.equal(choisir(1, l, { ...o, contexte: 200000, chaud: false }).id, S.id);
});
test('photo, place, lenteur et limite de dépense', () => {
  assert.equal(choisir(0, [H, { id: 'x', mo: 3000 }], { photo: true }).id, H.id); assert.equal(choisir(0, [H, p('claude-haiku-4-5', 'anthropic', 200000)], { contexte: 300000 }).id, H.id);
  assert.equal(choisir(0, [H, L4], { sans: ['q4'] }).id, H.id); assert.equal(choisir(2, [O, L4], { depense: false }).id, 'q4');
});
test('réflexion selon le niveau', () => { assert.deepEqual([0, 1, 2].map(n => effort(n, O)), ['low', 'medium', 'high']); assert.equal(effort(1, p('claude-haiku-4-5')), undefined); });
test('le tri prend moins d’une milliseconde', () => { const t = 'Ajoute une page de contact et corrige le menu. '.repeat(40), d = performance.now(); for (let i = 0; i < 200; i++) classer(t); assert.ok((performance.now() - d) / 200 < 1); });
test('l’IA que la personne prend pour un niveau passe d’abord, sauf si elle ne peut pas répondre', () => {
  const l = [F, O, S, H, L4], choix = { 0: S.id, 2: F.id };
  assert.deepEqual([0, 1, 2].map(n => choisir(n, l, { choix }).id), [S.id, S.id, F.id]); assert.equal(choisir(1, l, { choix: { 1: H.id } }).id, H.id);
  assert.equal(choisir(2, l, { choix, pannes: [F.id] }).id, O.id); assert.equal(choisir(2, l, { choix: { 2: 'partie' } }).id, O.id); assert.equal(choisir(2, l, { choix, depense: false }).id, 'q4');
  assert.equal(choisir(0, [H, { id: 'x', mo: 3000 }], { choix: { 0: 'x' }, photo: true }).id, H.id);
});
test('un abonnement compte comme déjà payé, et use le moins possible de sa limite', () => {
  const c = mo => ({ id: 'cli-claude' + (mo && '~' + mo), api: 'cli-claude', cli: 'claude', mo, serveur: {}, chez: 'Anthropic', fenetre: 200000 }), l = ['', 'claude-fable-5-2', 'claude-opus-5-6', 'claude-sonnet-5-6', 'claude-haiku-5-5'].map(c);
  assert.deepEqual([0, 1, 2].map(n => choisir(n, l).mo), ['claude-haiku-5-5', 'claude-sonnet-5-6', 'claude-opus-5-6']); assert.equal(choisir(2, [O, ...l]).cli, 'claude'); assert.equal(choisir(2, [O, ...l], { pannes: l.map(x => x.id) }).id, O.id);
  assert.equal(effort(0, l[4]), 'low'); assert.equal(choisir(0, [c('')]).id, 'cli-claude');
});
test('le choix parmi 400 IA prend moins d’une milliseconde', () => { const l = Array.from({ length: 400 }, (_, i) => ({ ...[H, S, O, T][i % 4], id: 'x' + i })), d = performance.now(); for (let i = 0; i < 200; i++) choisir(i % 3, l); assert.ok((performance.now() - d) / 200 < 1); });
