// Langue de l'application. index.html choisit la langue et charge son dictionnaire (langues/xx.js) avant les modules.
// Les textes sont écrits en français dans le code : L`Bonjour ${nom}` cherche « Bonjour {0} » dans le dictionnaire,
// et garde le français s'il n'y est pas. Pour savoir ce qui manque : node outils/langues.mjs
export const LANGUES = { fr: 'Français', en: 'English', es: 'Español', de: 'Deutsch', ja: '日本語', ko: '한국어' };
const page = globalThis.document?.documentElement.lang, dico = globalThis.DICO || {};
export const LANGUE = LANGUES[page] ? page : 'fr';
/** Région de l'appareil si elle va avec la langue : elle donne la forme des dates et des nombres. */
export const REGION = globalThis.navigator?.languages?.find(x => x.startsWith(LANGUE + '-')) || { fr: 'fr-FR', en: 'en-US', es: 'es-ES', de: 'de-DE', ja: 'ja-JP', ko: 'ko-KR' }[LANGUE];
/** Nom de la langue pour la transcription. */
export const PARLEE = { fr: 'french', en: 'english', es: 'spanish', de: 'german', ja: 'japanese', ko: 'korean' }[LANGUE];

/** Traduit un texte reçu d'ailleurs, s'il est connu. */
export const traduit = t => dico[t] ?? t;
export const L = (t, ...v) => traduit(t.reduce((a, x, i) => a + '{' + (i - 1) + '}' + x)).replace(/\{(\d)\}/g, (m, i) => v[i]);
/** « A, B et C » ou « A, B ou C ». */
/** « de Anthropic » → « d’Anthropic » : en français, « de » s'élide devant le nom `n` quand il commence par une voyelle. Les autres langues ne changent pas. */
export const elider = (t, n) => LANGUE === 'fr' && /^[aeiouyhàâéèêëîïôöùûœ]/i.test(String(n)) ? t.replace('de ' + n, 'd’' + n).replace('De ' + n, 'D’' + n) : t;
export const enumerer = (l, ou) => new Intl.ListFormat(REGION, { type: ou ? 'disjunction' : 'conjunction' }).format(l);
/** Chaque langue se télécharge quand on la choisit, puis reste sur l'appareil. Ici, celle de la page n'a pas pu venir : les textes sont en français. */
export const MANQUE = !!LANGUES[page] && page !== 'fr' && !globalThis.DICO;
export const ABSENTE = { en: 'Connect to the Internet to download English.', es: 'Conéctese a Internet para descargar el español.', de: 'Verbinden Sie sich mit dem Internet, um Deutsch herunterzuladen.', ja: '日本語をダウンロードするには、インターネットに接続してください。', ko: '한국어를 내려받으려면 인터넷에 연결하세요.' }[LANGUE];
const adresse = l => `js/langues/${l}.js`;
export const recevoir = async l => l === 'fr' || await fetch(adresse(l)).then(async r => r.ok && !!await r.text(), () => false);
/** Les langues déjà sur l'appareil. */
export const recues = async () => { try { if (globalThis.thanksbobBureau) return await thanksbobBureau.langues(); const l = await Promise.all(Object.keys(LANGUES).map(async l => (l === 'fr' || await caches.match(adresse(l))) && l)); return l.filter(Boolean); } catch { return ['fr']; } };
export const changerLangue = l => { try { localStorage.setItem('thanksbob-langue', l); } catch {} location.reload(); };

// Noms donnés d'office aux profils, dans toutes les langues : ils suivent la langue choisie.
const NOMS = { moi: ['Moi', 'Me', 'Yo', 'Ich', '自分', '나'], adulte: ['Adulte', 'Adult', 'Adulto', 'Erwachsene', '大人', '성인'], enfant: ['Enfant', 'Child', 'Niño', 'Kind', '子ども', '어린이'] };
export const nomOffice = n => Object.keys(NOMS).find(k => NOMS[k].includes(n)) || '';
export const nomDe = k => NOMS[k][Object.keys(LANGUES).indexOf(LANGUE)];

// ---------- Comprendre la demande ----------
/** Minuscules, sans accents. Le japonais et le coréen restent entiers. */
export const plat = t => (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/[’]/g, "'");

// « Retiens que… » : rend ce qu'il faut retenir.
const RETIENS = {
  fr: /^\s*(?:retiens|retenez|souviens-toi|souvenez-vous|n[’']oublie(?:z)? pas)(?:\s+bien)?\s+(?:que\s+|qu[’'])?(.{3,90}?)[.!]?\s*$/i,
  en: /^\s*(?:please\s+)?(?:remember|don[’']t forget|keep in mind)\s+(?:that\s+)?(.{3,90}?)[.!]?\s*$/i,
  es: /^\s*(?:recuerd[ae]|acu[ée]rd(?:ate|ese)|no olvid(?:es|e))\s+(?:de\s+)?(?:que\s+)?(.{3,90}?)[.!]?\s*$/i,
  de: /^\s*(?:merk(?:e)? dir|merken sie sich|denk(?:e)? daran|denken sie daran|vergiss nicht|vergessen sie nicht),?\s+(?:bitte,?\s+)?(.{3,90}?)[.!]?\s*$/i,
  ja: /^\s*(.{2,90}?)(?:という?こと|こと)?(?:を|と|って)?、?(?:覚えて(?:おいて)?|忘れないで)(?:ね|ください|下さい|くださいね)?[。！!]?\s*$/,
  ko: /^\s*(.{2,90}?)(?:는|은|다는|라는|이라는)?(?:\s?(?:것|거|걸))?(?:을|를|고)?\s*(?:꼭\s*)?(?:기억해|잊지\s?마)(?:\s?(?:줘|둬|주세요|두세요|세요))?(?:요)?[.!]?\s*$/,
};
export const retenir = t => RETIENS[LANGUE].exec(t)?.[1];

// Une information récente, qu'il faut chercher sur Internet.
const FRAIS = {
  fr: /\b(meteo|temps fait-il|actualites?|nouvelles du|prix|tarifs?|combien (coute|valent|vaut)|(pas|moins) chere?s?|(meilleure?s?|quel(le)?s?) .{0,40}(acheter|choisir|marque|modele)|meilleure?s? .{2,}(20\d\d|euros?|€|qualite|marche)|comparatif|comparaison|benchmark|compare[rz]?|avis sur|test de|horaires?|ouverte?s? (le|ce|a)|derniere?s? (nouvelle|version|modele|score|resultat|match)s?|en ce moment|cette semaine|score du|resultat du|(sur|dans) (internet|le web|google)|202[6-9]|203\d)\b|\b(quel(le)?s? est le |les? |la )?meilleure?s? (?!facon|maniere|ami|moyen|solution|voeux)/,
  en: /\b(weather|forecast|news|headlines|prices?|cost of|how much (is|are|does|do)|cheap(est|er)?|best .{0,40}(buy|brand|model|20\d\d|under|for)|comparison|benchmark|compare|reviews? of|opening hours|open (on|today|now)|latest|newest|right now|currently|this week|today's|score of|who won|(on|search) the (internet|web)|google|202[6-9]|203\d)\b/,
  es: /\b(tiempo (hace|hara)|pronostico|noticias|precios?|tarifas?|cuanto (cuesta|cuestan|vale|valen)|barat[oa]s?|mejor(es)? (?!manera|forma|amig|modo|deseos)|comparativa|comparacion|compara[r]?|opiniones (de|sobre)|horarios?|abiert[oa]s? (el|hoy|ahora)|ultim[oa]s? (noticia|version|modelo)|ahora mismo|esta semana|resultado del?|(en|por) (internet|la web|google)|202[6-9]|203\d)\b/,
  de: /\b(wetter|vorhersage|nachrichten|preise?|was kostet|was kosten|wie viel kostet|gunstig(e|er|en|ste|sten|es)?|billig(e|er|en|ste|sten|es)?|beste[nrs]? (?!freund|weg|art|wunsche)|vergleich(e|en)?|testbericht|bewertung(en)?|offnungszeiten|geoffnet|neueste[nrs]?|aktuell(e|en|er)?|gerade jetzt|diese woche|ergebnis (von|des)|im (internet|web|netz)|google|202[6-9]|203\d)\b/,
  ja: /天気|気温|予報|ニュース|最新|値段|価格|料金|いくら|安い|格安|おすすめ|オススメ|比較|口コミ|レビュー|評判|営業時間|今(日|週|月)の|現在の|試合結果|ネットで|インターネットで|ウェブで|ググって|検索して|202[6-9]|203\d/,
  ko: /날씨|기온|예보|뉴스|최신|가격|요금|얼마|저렴|싼 |추천|비교|후기|리뷰|평점|영업\s?시간|오늘의|이번 주|현재|지금 .{0,12}(열|하)|경기 결과|인터넷에서|웹에서|검색해|202[6-9]|203\d/,
};
const SOMME = { fr: /\b(moins de|a|pour|budget|sous|entre|autour)\b/, en: /\b(under|below|for|budget|between|around|less than)\b/, es: /\b(menos de|por|presupuesto|entre|unos)\b/, de: /\b(unter|fur|budget|zwischen|um|weniger als|bis)\b/, ja: /以下|以内|未満|予算|くらい|前後/, ko: /이하|미만|이내|예산|정도/ };
export const recent = t => { const n = plat(t); return FRAIS[LANGUE].test(n) || /\d ?(€|euros?|円|원|dollars?|usd|£)|[$£¥₩]\s?\d/.test(n) && SOMME[LANGUE].test(n); };
// Un choix de produit.
const ACHAT = {
  fr: /\b(compar\w*|benchmark|meilleure?s?|acheter|choisir|avis sur|(pas|moins) chere?s?)\b/, en: /\b(compar\w*|benchmark|best|buy|choose|reviews? of|cheap\w*)\b/,
  es: /\b(compar\w*|mejor(es)?|comprar|elegir|opiniones|barat[oa]s?)\b/, de: /\b(vergleich\w*|beste[nrs]?|kaufen|testbericht|bewertung(en)?|gunstig\w*|billig\w*)\b/,
  ja: /比較|おすすめ|オススメ|買い|買う|選び|選ぶ|口コミ|レビュー|安い/, ko: /비교|추천|사고 싶|구매|구입|고르|후기|리뷰|저렴/,
};
export const achat = t => ACHAT[LANGUE].test(plat(t));
// Une demande de création ou de modification, dans l'outil Coder : elle ne lance pas d'elle-même une recherche sur Internet.
const CREATION = {
  fr: /\b(sites?|pages?|outils?|applis?|applications?|jeux?|formulaires?|boutons?|minuteurs?|calculatrices?|html|css|couleurs?)\b|^\s*(cree[rz]?|fabrique[rz]?|ajoute[rz]?|modifie[rz]?|agrandi[sr]|corrige[rz]?|code[rz]?)\b/,
  en: /\b(websites?|sites?|web ?pages?|pages?|tools?|apps?|games?|forms?|buttons?|timers?|calculators?|html|css|colou?rs?)\b|^\s*(create|build|make|add|change|modify|fix|code)\b/,
  es: /\b(sitios?|paginas?|herramientas?|aplicacion(es)?|apps?|juegos?|formularios?|boton(es)?|html|css|colores?)\b|^\s*(crea[r]?|haz|anade|cambia|modifica|corrige)\b/,
  de: /\b(webseiten?|websites?|seiten?|werkzeuge?|tools?|apps?|spiele?|formulare?|buttons?|schaltflachen?|html|css|farben?)\b|^\s*(erstelle|baue|fuge|andere|korrigiere)\b/,
  ja: /サイト|ページ|ツール|アプリ|ゲーム|フォーム|ボタン|html|css|色を|作って|作成|追加して|変更して|直して/, ko: /사이트|페이지|도구|앱|게임|양식|버튼|html|css|색을|만들어|추가해|바꿔|수정해|고쳐/,
};
export const creation = t => CREATION[LANGUE].test(plat(t)) || CREATION[LANGUE].test(String(t).toLowerCase());   // sans plat pour le japonais et le coréen, qu'il décompose

// Mails, agenda, fichiers ; un ordre à faire ; « mes mails », « mon agenda ».
const SERVICES = {
  fr: [/\b(e-?mails?|mails?|courriels?|boite de reception|gmail|outlook)\b/, /\b(agenda|calendrier|rendez-?vous|rdv|reunions?|planning)\b/, /\b(drive|mes (fichiers|documents))\b/, /\b(envoie|envoyer|envoyez|prepare|ajoute|ajouter|ajoutez|note|notez|planifie|mets|mettez|cree|creer)\b/, /\b(mes|mon|ma)\b.{0,25}\b(e-?mails?|mails?|courriels?|agenda|calendrier|rendez-?vous|rdv|reunions?|planning)\b/],
  en: [/\b(e-?mails?|inbox|gmail|outlook)\b/, /\b(calendar|appointments?|meetings?|schedule|agenda)\b/, /\b(drive|my (files|documents))\b/, /\b(send|prepare|draft|write|add|create|schedule|book|put|note)\b/, /\bmy\b.{0,25}\b(e-?mails?|inbox|calendar|appointments?|meetings?|schedule|agenda)\b/],
  es: [/\b(e-?mails?|correos?|bandeja de entrada|gmail|outlook)\b/, /\b(agenda|calendario|citas?|reunion(es)?)\b/, /\b(drive|mis (archivos|documentos))\b/, /\b(envia|enviar|envie|prepara|prepare|anade|anadir|anada|agrega|agregar|crea|crear|cree|apunta|apunte|pon|ponga)\b/, /\bmis?\b.{0,25}\b(e-?mails?|correos?|agenda|calendario|citas?|reunion(es)?)\b/],
  de: [/\b(e-?mails?|mails?|posteingang|gmail|outlook)\b/, /\b(kalender|termine?n?|besprechung(en)?|meetings?)\b/, /\b(drive|meine (dateien|dokumente))\b/, /\b(sende|senden|schick|schicke|schicken|schreib|schreibe|erstelle?|erstellen|trage?|eintragen|plane?|notiere?|fuge|hinzufugen)\b/, /\bmein(e|en|er|em)?\b.{0,25}\b(e-?mails?|mails?|posteingang|kalender|termine?n?|besprechung(en)?|meetings?)\b/],
  ja: [/メール|受信トレイ|受信箱|gmail|outlook/, /カレンダー|予定|会議|アポ|スケジュール/, /ドライブ|drive|(私|自分)の(ファイル|書類)/, /送って|送信|書いて|作成|作って|追加|入れて|登録|メモ/, /(私|僕|俺|自分)の.{0,12}(メール|受信|カレンダー|予定|会議|スケジュール)|(メール|予定|カレンダー|スケジュール)を?(見せて|見て|教えて|確認|読んで)/],
  ko: [/메일|받은\s?편지함|gmail|outlook/, /캘린더|달력|일정|약속|회의|스케줄/, /드라이브|drive|내 (파일|문서)/, /보내|작성|만들|추가|넣어|등록|적어|써\s?줘/, /(내|제|나의)\s.{0,12}(메일|편지함|캘린더|달력|일정|약속|회의|스케줄)|(메일|일정|캘린더)을?를?\s?(보여|알려|확인|읽어)/],
};
/** { mail, agenda, fichiers, ordre, mes } : ce que le texte évoque. */
export const evoque = t => { const n = plat(t), [mail, agenda, fichiers, ordre, mes] = SERVICES[LANGUE].map(r => r.test(n)); return { mail, agenda, fichiers, ordre, mes }; };
// Verbes de la demande vers les verbes anglais des outils.
export const VERBES = { fr: { cherche: 'search', trouve: 'search', liste: 'list', cree: 'create', ajoute: 'create', modifie: 'update', supprime: 'delete', montre: 'get', lis: 'get' }, en: { find: 'search', show: 'get', read: 'get', add: 'create', edit: 'update', change: 'update', remove: 'delete' }, es: { busca: 'search', encuentra: 'search', lista: 'list', crea: 'create', anade: 'create', agrega: 'create', modifica: 'update', elimina: 'delete', borra: 'delete', muestra: 'get', lee: 'get' }, de: { such: 'search', finde: 'search', liste: 'list', erstell: 'create', fuge: 'create', ander: 'update', losch: 'delete', zeig: 'get', lies: 'get' } }[LANGUE] || {};

// Format de l'heure choisi dans Working Bob : celui de l'ordinateur, 12 h ou 24 h.
let douze;
export const heures = v => { douze = v === '12' ? true : v === '24' ? false : undefined; };
/** Options d'heure pour toLocaleString : { hour, minute }, avec le format choisi. */
export const HM = () => ({ hour: '2-digit', minute: '2-digit', ...douze === undefined ? {} : { hour12: douze } });
