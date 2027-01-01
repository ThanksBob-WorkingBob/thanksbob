// Mode Auto : le tri des demandes et le choix de l'IA la moins chère qui suffit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classer, choisir, effort, force, attendu, RAISONS } from '../docs/js/auto.js';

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
// 940 demandes dans six langues, dont 480 écrites sans connaître les règles (tests/demandes.json). Quelques-unes se discutent : on veut 97 %, et jamais une grosse demande prise pour une petite.
test('au moins 97 % des 940 demandes tombent au bon niveau, sans erreur de deux niveaux', () => {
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
test('le choix parmi 400 IA prend moins d’une milliseconde', () => { const l = Array.from({ length: 400 }, (_, i) => ({ ...[H, S, O, T][i % 4], id: 'x' + i })), passe = () => { const d = performance.now(); for (let i = 0; i < 200; i++) choisir(i % 3, l); return (performance.now() - d) / 200; }; assert.ok(Math.min(passe(), passe(), passe(), passe(), passe()) < 1); });   // la meilleure de cinq passes : une machine d'essai chargée ne dit rien de l'algorithme
// Un gros travail reste gros quand il est demandé poliment, sous forme de question.
test('un gros travail demandé poliment n’est pas pris pour une question', () => {
  for (const t of ['can you rewrite the entire codebase in Rust?', 'tu peux réécrire tout le backend en Go ?', 'tu peux passer tout le code en TypeScript ?', 'on peut auditer la sécurité du dépôt ?', 'would you design a scalable architecture for a million users?', '¿puedes migrar todo el proyecto a TypeScript?', '全体を設計して実装してくれますか', '전체 구조를 설계하고 구현해 줄 수 있을까요?', 'can you set up Kubernetes with CI/CD for this repo?', 'on réécrit tout le backend en Rust ?', 'kannst du das gesamte Projekt nach TypeScript umstellen?']) assert.equal(classer(t).n, 2, t);
  // Une petite chose demandée poliment reste petite, une vraie question aussi.
  for (const t of ['tu peux fermer la fenêtre ?', 'could you hide the sidebar?', 'can you tell me what port the server uses?', 'tu connais Kubernetes ?', 'c’est quoi un compilateur ?', 'what is a distributed system?']) assert.equal(classer(t).n, 0, t);
});
test('un début de question ne suffit pas à faire une question', () => {
  for (const t of ['show me how to write a compiler in Rust', 'show me a full SaaS with auth, billing and an admin dashboard', 'what I need is a complete app with login, payments and a dashboard', 'il est temps de réécrire tout le backend en Go', 'tu sais quoi, refais toute l’architecture du projet', 'Wo wir dabei sind: schreibe das ganze Backend neu']) assert.equal(classer(t).n, 2, t);
  assert.ok(classer('is there a way to add Stripe payments, user accounts and tests').n >= 1);
  for (const t of ['show me how to center a div with flexbox', 'what I need is a function that validates emails', 'is there a way to add a dark mode?']) assert.equal(classer(t).n, 1, t);
  for (const t of ['il est quelle heure à Tokyo', 'tu sais où est le fichier de config ?', 'Wo ist die Konfigurationsdatei?', 'show me the list of files', 'is 97 prime?']) assert.equal(classer(t).n, 0, t);
});
test('en coréen, un mot interrogatif dans la phrase ne fait pas une question', () => {
  assert.equal(classer('결제 시스템과 로그인, 데이터베이스를 몇 개 만들어줘').n, 2); assert.equal(classer('전체 구조를 설계하고 뜻대로 구현해줘').n, 2); assert.ok(classer('처음부터 쇼핑몰을 만들어줘 무엇이든 좋아').n >= 1);
  assert.equal(classer('무엇이든 좋으니 인사말 페이지를 하나 만들어줘').n, 1);
  for (const t of ['이 단어 무슨 뜻이야?', '프랑스 수도가 어디야?', '세종대왕이 만든 글자 이름이 뭐야', '회의가 몇 시야?', '에베레스트 높이는?']) assert.equal(classer(t).n, 0, t);
});
test('« driver », « pilote », « noyau » ne suffisent pas à faire un gros travail', () => {
  for (const t of ['le driver', 'rename the driver field', 'ajoute un champ pilote', 'traduis « driver »', 'code zero', 'je distribue des flyers demain, écris-moi un texte', 'what does ABI stand for?', 'le noyau', 'remets le compteur à zéro', 'the taxi driver app shows the wrong fare']) assert.ok(classer(t).n < 2, t);
  for (const t of ['Écris un driver Linux pour notre carte d’acquisition PCIe', 'write a Linux kernel module that exposes a character device', 'écris un pilote USB pour ce capteur', 'implement a small kernel with paging and a scheduler', 'conçois un système de cache distribué', 'refais le site de zéro', 'rewrite this C codebase in Rust while keeping the ABI compatible']) assert.equal(classer(t).n, 2, t);
});
test('la force d’une IA se lit dans son nom', () => {
  const f = api => force({ pro: 'x', api });
  assert.equal(f('minimax/minimax-m3'), 2); assert.equal(f('llama-3.3-70b-versatile'), 2); assert.equal(f('gpt-oss-120b'), 2); assert.equal(f('gpt-5.5-2026-04-23'), 3); assert.equal(f('gpt-5.6-sol-2026-11-01'), 3); assert.equal(f('gpt-5.6-sol'), 3);
  assert.equal(f('gpt-5.5-mini'), 1); assert.equal(f('gpt-5.5-mini-2026-04-23'), 1); assert.equal(f('meta/llama-3.1-8b'), 1); assert.equal(f('claude-haiku-5-5'), 1); assert.equal(f('gemini-3-pro'), 2); assert.equal(f('claude-opus-5-6'), 3);
});
test('une IA de l’appareil sans taille connue ne tient pas une longue discussion', () => {
  const c = mo => ({ id: 'cli~' + mo, api: 'cli-claude', cli: 'claude', mo, serveur: {}, fenetre: 200000 }), l = [c('claude-haiku-5-5'), c('claude-sonnet-5-6'), c('claude-opus-5-6'), L4];
  assert.deepEqual([0, 1, 2].map(n => choisir(n, l, { contexte: 150000 }).mo), ['claude-haiku-5-5', 'claude-sonnet-5-6', 'claude-opus-5-6']);
  assert.equal(choisir(0, l, { contexte: 150000, choix: { 0: 'q4' } }).mo, 'claude-haiku-5-5'); assert.equal(choisir(0, l, { contexte: 3000 }).id, 'q4'); assert.equal(choisir(0, l, { contexte: 6000 }).mo, 'claude-haiku-5-5');
  // Seule, ou quand aucune ne tient, elle répond quand même.
  assert.equal(choisir(1, [L4], { contexte: 190000 }).id, 'q4'); assert.equal(choisir(0, l, { contexte: 190000 }).id, 'q4'); assert.equal(choisir(0, l, { contexte: 190000, choix: { 0: l[1].id } }).id, l[1].id);
  assert.equal(choisir(0, [H, { id: 'm', api: 'mistral-small', serveur: {}, chez: 'Mistral' }], { contexte: 15000 }).id, 'm'); assert.equal(choisir(0, [H, { id: 'm', api: 'mistral-small', serveur: {}, chez: 'Mistral' }], { contexte: 30000 }).id, H.id);
});
test('un appel mal formé ne plante pas, et le niveau reste 0, 1 ou 2', () => {
  for (const r of [classer('x', null), classer(123), classer(null), classer(undefined, undefined), classer({}), classer('oui', { avant: null }), classer('oui', { avant: NaN }), classer('oui', { avant: '2' }), classer('ça ne marche pas', { avant: 5 }), classer('oui', { avant: -3 })]) { assert.ok([0, 1, 2].includes(r.n), JSON.stringify(r)); assert.ok(RAISONS()[r.p]); }
  assert.equal(choisir(0, null), undefined); assert.equal(choisir(0), undefined); assert.equal(choisir(0, [H], null).id, H.id); assert.equal(choisir(0, [H], { pannes: null, sans: null, fav: null, choix: null }).id, H.id); assert.equal(choisir(0, [null, H, undefined]).id, H.id);
  for (const n of [undefined, NaN, -1, 7, '1']) assert.equal(choisir(n, [H, S], { contexte: NaN }).id, n === 7 || n === '1' ? S.id : H.id, String(n));
  assert.equal(force(null), 0); assert.equal(effort(0, null), undefined); assert.ok(attendu(H, 0, null) > 0);
});
test('un complément garde le niveau hors d’un dépôt aussi, et un bonjour a la raison qui lui va', () => {
  assert.deepEqual(classer('et aussi sur mobile', { avant: 2 }), { n: 2, p: 'suite' }); assert.equal(classer('non merci', { avant: 2 }).n, 0); assert.equal(classer('merci', { avant: 2, projet: true }).n, 0);
  for (const t of ['Bonjour', 'merci', 'thanks, looks great', '고마워']) assert.deepEqual(classer(t), { n: 0, p: 'court' }, t);
  assert.equal(classer('Traduis « bonjour » en anglais').p, 'simple');
});
