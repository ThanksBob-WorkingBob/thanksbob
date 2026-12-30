// Mode Auto : classe chaque demande en simple, moyenne ou complexe, puis prend l'IA la moins chère qui suffit.
// Tout se passe sur l'appareil, en moins d'une milliseconde : classer une demande n'envoie rien et ne coûte aucun token.
import { L } from './langue.js';
import * as pro from './pro.js';

export const NIVEAUX = () => [L`Simple`, L`Moyenne`, L`Complexe`];
/** Ce qui a décidé du niveau, dit simplement. */
export const RAISONS = () => ({ court: L`Demande courte.`, simple: L`Petite tâche : traduire, renommer, résumer…`, travail: L`Il faut créer, corriger ou expliquer.`, complexe: L`Gros travail : conception, sécurité, tout un projet…`, code: L`Elle contient du code.`, photo: L`Elle contient une photo.`, etapes: L`Elle a plusieurs étapes ou plusieurs fichiers.`, long: L`Le texte est long.`, suite: L`Suite de la demande d’avant.`, rate: L`La réponse d’avant n’a pas suffi.`, plus: L`Vous avez demandé une IA plus forte.` });

const mots = (...l) => new RegExp(l.join('|'));
// Tout est comparé sans accents ni majuscules : « Écris » et « ecris » se valent. Le coréen et le japonais ne changent pas.
const plat = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/[’`]/g, "'").replace(/ß/g, 'ss');

// Le tri va dans ce sens : ce qui est petit se reconnaît (question, retouche, merci), ce qui est gros aussi (sujet difficile, tout le projet, plusieurs morceaux).
// Le reste est un travail normal. Une demande qu'on ne reconnaît pas ne passe donc jamais pour simple si elle dit quelque chose.

// Un chantier : à lui seul, il demande une IA forte. D'abord les sujets difficiles, puis « tout le projet », puis les pannes qui vont et viennent.
const CHANTIER = mots(
  'archite[ck]tu(r|re|ra)(s|en)?\\b', '\\barquitect', 'race condition', '\\binterblocage', '\\b(raft|paxos|crdt|lsm|lock-?free|owasp|hindley|type checker|threat model|bedrohungsmodell)\\b', '\\babi[- ](stable|compatib\\w*)|\\b(stable|binary|compatible) abi\\b', '並行|再現でき|根本原因', '\\bdeadlock', 'nebenlauf', '\\bconcurren(ce|cy|t)', 'fuites? (de )?memoire', 'memory leak', 'speicherleck', 'fuga de memoria', '\\b(memoire|memory|memoria|speicher)\\b.{0,20}\\b(augmente|grow|crece|wachst|steigt)',
  '\\b(garbage collector|ramasse-miettes|bootloader|kernel ?modul\\w*|module noyau|geratetreiber)\\b', '\\b(noyau|kernel|drivers?|pilotes?|treiber|controlador(es)?) (linux|windows|unix|usb|pcie|temps reel|de peripherique|materiel)\\b|\\b(linux|windows|unix|usb|pcie|device|os) (kernel|drivers?)\\b', '\\b(ecri[rstv]\\w*|developpe\\w*|implement\\w*|programme\\w*|write|writing|build|develop|port|schreib\\w*|entwickle|escrib\\w*|desarrolla\\w*) (moi |me |nous |us |mir |uns )?(un|le|a|an|the|my|our|notre|mon|einen?|el|mi) ((small|simple|minimal|tiny|custom|new|petit|nouveau|mini|kleinen) )?(noyau|kernel|driver|pilote|treiber|controlador)\\b(?! (de (ligne|course|chasse|formule|serie|taxi)|episode|script|field|class|name))', '\\b(emulat(eur|or)|emulador|machine virtuelle|virtual machine|toy vm|systeme d\'exploitation|operating system|sistema operativo|betriebssystem|blockchain|consensus|reseau de neurones|neural net\\w*|red neuronal|moteur d\'echecs|chess engine|schachengine|(video|photo|image|audio) editor|(editeur|montage) (video|photo|audio))\\b', '\\b(rgpd|gdpr|hipaa|dsgvo|sans (interruption|coupure|arreter|parar)|sin parar|without (any )?downtime|zero[- ]downtime|ohne (ausfall|unterbrechung))\\b', '\\b(reproduire|reproducible|reproduce it|reproduzier\\w*)\\b', '\\b(plusieurs personnes|several people|varias personas|mehrere (leute|personen)|multiple users)\\b.{0,60}\\b(en meme temps|same time|a la vez|gleichzeitig)\\b', '\\b(mon propre|ma propre|notre propre|my own|our own|mi propio|mein(en)? eigene[nrs]?) (shopify|uber|airbnb|netflix|youtube|spotify|slack|notion|figma|trello|discord|twitter|instagram|dropbox|gmail|chatgpt|\\w+ (engine|language|os))\\b',
  '\\bmicro-?servi[cz]', '\\bmonolit', '\\bkubernetes\\b', '\\b(systemes?|caches?|bases?|calculs?|stockages?|files?|verrous?|ordonnanceurs?|architectures?|traitements?|registres?|applications?|sistemas?|consenso|colas?|arquitecturas?) (d[e\'] ?\\w+ )?distribu(e|ee|es|ees|ido|ida|idos|idas)\\b|\\bdistributed\\b', '\\bverteilte', '\\bmulti-?(tenant|joueur|player|jugador|utilisateur|user)', '\\bmehrspieler', '\\bcompil(ateur|er|ador)\\b', '\\binterpret(eur|er) (pour|for)', '\\bmoteur (de (recherche|jeu|rendu|recommandation|base)|physique|3d)', '\\b(search|physics|game|rendering|database|recommendation|rules) engine\\b', '\\brecomm(a|e)ndation(s)? (engine|system)', 'systeme de recommandation',
  '\\b(chiffrement|encryption|cifrado|verschlussel)', '\\bcollaborati[fv]', '(hors ligne|offline|sin conexion|オフライン|오프라인).{0,40}(sync|同期|동기화)', '\\b(pipeline|ci/cd|integration continue|continuous integration)\\b', '\\b(crm|erp|saas|marketplace|marktplatz|e-?commerce|onlineshop)\\b', '\\btienda (online|en linea)', 'boutique en ligne', 'assistant vocal|voice assistant|asistente de voz|sprachassistent', '\\bclone? (de|d\'|of|von)\\b', '\\bcomme (google docs|figma|notion|trello|uber|airbnb)', '\\b(like|como|wie) (google docs|figma|notion|trello|uber|airbnb)',
  '\\b(tout|toute|tous|toutes) (le|la|les|l\'|mon|ma|mes|notre|ce) ?(\\w+ (de|du|d\'|des) )?(projet|application|appli|code|site|depot|logiciel|base|back-?end|front-?end|serveur|dossier|modules?|failles?|interface|plateforme|systeme|gestion|architecture|textes)', '\\b(entire|whole|full|every|all (of )?(the|our|my)?) ?(project|app|application|codebase|code|site|website|repo|repository|back-?end|front-?end|engine|ui|interface|state|strings?|modules?|security|system)\\b', '\\b(todo|toda|todos|todas) (el|la|los|las|mi) (proyecto|codigo|aplicacion|sitio|repositorio|fallos|interfaz|back-?end|front-?end|sistema|plataforma)', '\\b(ganze|gesamte|alle)[nsrm]? (projekt|code|app|plattform|system|module?n?|back-?end|anwendung|website|repo\\w*|sicherheits\\w*|zustand\\w*|oberflache)',
  '\\b(site|application|appli|app|logiciel|jeu|plateforme|website|platform|game|store|aplicacion|sitio|anwendung|spiel|business plan|strategie( \\w+)?|audit( de securite)?)( web| mobile)? (complete?|entiere?|completa|completo)\\b', '\\b(complete|full|vollstandige?[nrs]?|komplette?[nrs]?) (\\w+ )?(app|application|website|site|platform|game|store|shop|anwendung|system)', '\\b(completement|entierement|completely|from the ground up)\\b', '\\bpartout\\b(?! (dans|sur) (cette|ce|la|le) )|\\beverywhere\\b|\\bpor todas partes\\b|\\buberall\\b',
  '\\bde zero\\b', 'from scratch', 'desde cero', 'von grund auf', '\\b(audite?[rsz]?|auditier|auditar)\\b', '\\bfailles?\\b', '\\b(vulnerab|schwachstell|sicherheitsl)', 'fallos de seguridad', 'security (issues|holes|audit|review)', '\\b(au hasard|aleatoirement|randomly|intermittent|sporadi|zufallig|al azar)',
  '\\b(parfois|de temps en temps|sometimes|occasionally|a veces|manchmal)\\b.{0,80}\\b(corrige|trouve|cause|fix|find|arregla\\w*|encuentra|behebe|finde|perd\\w*|lose|lost|pierden|verlier\\w*|double|twice)', '\\b(root cause|cause profonde)\\b', '\\b(perd|perdent|lose|loses|pierde|pierden|verliert|verlieren)\\b.{0,20}\\b(donnees|data|datos|daten)\\b',
  '\\b(demontre|prouve|prove that|demuestra|beweise)', '\\b(these|thesis|tesis|doktorarbeit)\\b', '\\b([2-9]\\d|\\d{3,}) ?-?(pages?|paginas|seiten)\\b', '\\b(trentaine|quarantaine|cinquantaine|centaine) de pages', '\\d{2,} ?(ページ|페이지|쪽)', '\\btransactions?\\b.{0,30}\\b(database|base)|\\b(database|base)\\b.{0,40}\\btransactions?\\b',
  '\\b(separe|split|separa|trenne|teile|divi[ds]e)\\b.{0,40}\\b(front|back|modul|servi)', '\\b(front|back)\\w* (et|and|y|und) (le |the |el |das )?(front|back)', '\\b(reorganise|restructur|umstrukturier|reestructur|repense|redesign|reimagin)',
  '設計', '全体', '脆弱性', '証明', 'ゼロから', 'アプリ全', 'モノリス', 'マイクロサービス', '分散', '暗号', 'マーケットプレイス', 'ecサイト', '同時に編集', '共同編集', 'ことがある.*(原因|直)', '論文', 'カーネル', '(デバイス|usb|linux)ドライバ|ドライバー?(を|の)?(書|実装|開発)', 'コンパイラ', '원인을 찾', '커널', '운영체제', '컴파일러', '설계', '전체', '취약점', '증명', '처음부터', '모놀리스', '마이크로서비스', '분산', '암호화', '마켓플레이스', '쇼핑몰', '동시에 편집', '공동 편집', '논문');
// La forme d'un gros travail, sans mot savant : un outil entier qui réunit plusieurs choses, un outil « comme » un autre, une panne qui va et vient, un texte de la taille d'un livre.
const OUTIL = mots("\\b(applis?|applications?|apps?|sites?|logiciels?|systemes?|plateformes?|outil|portail|web ?apps?|websites?|software|systems?|platforms?|portal|tool|programma?|programa|aplicacion|sistema|plataforma|anwendung|programm|system|plattform|webseite)\\b", 'アプリ|システム|サイト|ソフト|ツール', '앱|시스템|사이트|프로그램|플랫폼|서비스');
const REUNIT = mots("\\b(tout|toute|tous) (gerer|au meme endroit|en un|dedans|compris)|\\b(gerer|pilote[rz]?) (toute?|tous|l'ensemble|mon|ma|mes|notre|nos)\\b", '\\b(all in one|one (place|thing|tool|app)|the lot|run it all|run (my|the|our) (whole|entire)|from nothing|start to finish|end to end|soup to nuts)\\b', '\\b(todo en uno|gestionar (todo|toda|mi)|alles in einem|alles (an einem|zusammen)|komplett)\\b', '全部入り|一から|まとめて管理|丸ごと', '전부|한 ?번에 관리|통합|다 따로');
const COMME = mots('\\b(comme|facon|genre|style|a la|like|similar to|como|wie|ahnlich)\\b', '(みたい|のよう)な', '(같은|처럼)');
const VAETVIENT = mots('\\b(seulement|juste|que|uniquement) (chez |sur |pour |dans |a )?(certaine?s|quelques|une? (client|serveur|jour))', '\\bcertains (jours|clients|soirs|matins|utilisateurs)', "\\b(au bout de|apres|tous les|toutes les) (\\d|quelques|deux|trois)[^.,]{0,20}(jours?|heures?|semaines?)", '\\b(une fois sur|(une|deux|trois) fois par|de temps (a autre|en temps)|aleatoire\\w*|sans (raison|logique)|personne (ne )?(comprend|sait|trouve))',
  '\\b(only|just) (some|sometimes|on (some|certain|two|one)|for (some|certain)|certain|when)\\b', '\\b(every (few|couple|other)|once (every|in a while|a week)|now and then|for a few (minutes|hours|seconds)|after (a few|several|\\d+) (hours|days|weeks))\\b', '\\b(work out|figure out|track down) (what|why)', '\\b(alle paar|nur (auf|bei|manchmal)|ab und zu|hin und wieder|gelegentlich)\\b', '\\b(solo (en|a) (algunos|ciertos)|cada (pocos|cierto|\\d)|de vez en cuando)\\b', 'たまに|時々|ときどき|数日(に|ごと)|だけ.*(遅|落ち|止ま)', '가끔|며칠(마다|에)|이따금|어떤 .*만');
const ENNUI = mots('\\b(rame|ralenti\\w*|plante\\w*|bloque\\w*|faux|fausses?|bizarre|disparai\\w*|tombe|monte|incoherent\\w*|mal|double|deux fois|twice|slow\\w*|hangs?|disagree\\w*|drops?|disappear\\w*|mismatch|off|down|hangt|langsam|falsch|abst\\w+|lento|cae|mal|desaparec\\w*)\\b', '遅|落ち|止ま|消え|ずれ|合わない', '느려|느린|멈춰|멈추|죽|사라|틀려|안 맞');
const LIVRE = mots('\\b(\\d{2,}|dix|douze|quinze|vingt|trente|ten|twelve|fifteen|twenty|thirty|veinte|zwanzig) (chapitres?|chapters?|capitulos|kapitel)', "\\b(ecris|redige|ecrire|write|escribe|schreib\\w*)\\b.{0,30}\\b(roman|novel|novela|livre|book|libro|buch|scenario complet)\\b", '\\b(\\d{2,}|cent|deux cents|hundred|all \\d+) (\\w+ )?(\\w+ )?(classes|fichiers|files|repositories|depots|tables|services|modules|ecrans|screens|composants|components|pages|jobs|endpoints|routes|ecoles|archivos|dateien)\\b', '小説|長編|(\\d{2,}|二十|三十)章', '소설|장편');
// Un travail délicat : difficile s'il s'ajoute à autre chose.
const DELICAT = mots(
  '\\ben profondeur|\\bin depth\\b|\\ba fondo\\b', '\\brefactor', '\\breecri', '\\brefai(s|re|tes)\\b', '\\brewrite', '\\breescrib', '\\bumschreib', '\\bmigr(e|er|ate|ation|ar|ieren|acion)\\b', '\\boptimi[sz]', '\\boptimier', '\\balgorithm', '\\balgoritm', '\\bstrateg', '\\bestrateg', '\\bsecuris', '\\bsecure\\b', '\\basegura', '\\babsicher', '\\bperformanc', '\\b(en|in) production\\b', '\\bsynchroni', '\\b(systeme|system|sistema)\\b', '\\b(assistant|bot)\\b.{0,20}\\b(qui|that)\\b', '\\bplusieurs fichiers|\\bmultiple files',
  '\\b(passe|convert[is]\\w*|transforme|port|move|stelle|umstell\\w*)\\b.{0,50}\\b(en|to|in|a|nach|auf)\\b.{0,12}\\b(typescript|rust|python|go|react|vue|svelte|java|kotlin|swift|php)\\b', '最適化', 'リファクタ', '移行', '仕組み', '同期', '최적화', '리팩터', '마이그레이션', '시스템', '동기화');
// Ce qui lance une construction : avec un sujet à plusieurs morceaux, c'est un gros travail.
const CONSTRUIT = mots('\\b(cree[rsz]?|fai[st]|faire|developpe|construi|concoi|code|programme|implement|realise|(mets?|mettre) en place|monte|\\w+ (veux|voudrais|voudrait|voudrions|aimerait|aimerions)|besoin d.une?|il (me )?faut|ajoute|integre|deploie|migre|rends|corrige|repare|explique|analyse|ameliore|redige)', '\\b(create|build|make|put together|develop|design|add|set up|deploy|write|fix|repair|debug|explain|improve|i (want|need))\\b', '\\b(crea|construye|desarrolla|haz|monta|migra|quiero|anade|anadir|agregar?|arregla|corrige|explica|mejora)\\b', '\\b(baue|erstelle|entwickle|entwirf|mach|richte|behebe|korrigiere|erklare|verbessere)\\b', '作って|作成|実装|構築|追加|修正|直して|説明', '만들|구현|개발|구축|추가|수정|고쳐|설명');
const BATIT = mots('\\b(cree[rsz]?|fai[st]|faire|developpe\\w*|construi\\w*|concoi\\w*|concevoir|code[rz]?|programme[rz]?|implement\\w*|realise\\w*|(mets?|mettre) en place|monte[rz]?|\\w+ (veux|voudrais|voudrait|voudrions|aimerait|aimerions)|besoin d.une?|il (me )?faut|migre[rz]?)\\b', '\\b(create|build|make|put together|develop|design|set up|write|implement|(i|we) (want|need))\\b', '\\b(crea|construye|desarrolla|haz|hazme|monta|quiero|necesito)\\b', '\\b(baue|erstelle|entwickle|entwirf|mach|programmiere|ich (will|brauche|mochte))\\b', '作って|作成|実装|構築|ほしい|欲しい', '만들|구현|개발|구축|필요');
// Une retouche : un geste, un objet. « Mets le bouton en bleu », « hide the footer ».
const RETOUCHE = mots(
  '^(et |puis |maintenant |bon |ok |please |now |and |then |por favor |bitte |tu peux |can you |peux-tu )*(change[rsz]?|mets(?! (en place|au point|a jour))|met|passe|agrandis|augmente|baisse|diminue|reduis|cache(?! the)|masque|montre(?![- ]moi comment)|affiche|ouvre|ferme|vire|enleve|retire|supprime|efface|decale[rz]?|raccourcis|arrondis|centre|aligne|deplace|inverse|echange|desactive|active|annule|remets|renomme|remplace (le |la )?(mot|phrase|texte|titre|image)|lance|arrete|rends (le|la|les) \\w+ plus (grand|petit|large|haut|bas|gras|fonce|clair|court|long|fin|epais|gros)\\w*|renvoie|donne (le|la|les|l\')|convertis \\d+)\\b',
  '\\b(doit|doivent) (etre|dire|s\'appeler) [«"]', '^make (the|it|this) (\\w+ ){0,3}(navy|teal|grey|gray|orange|purple|pink|yellow|centered|smaller|bigger)$', '^remplace (le|la|les|l\') ?\\w+( \\S+)? par (un|une|le|la|des) ', '^(please |now |and |then |ok |can you )*(change|set|put|hide|show(?! me how)|remove|delete|drop|center|align|move|swap|rename|undo|revert|bump|increase|decrease|bigger|smaller|open|close|run|stop|disable|enable|toggle|turn (on|off)|convert \\d|make (the|it|this) (\\w+ )?(\\w+ )?(red|blue|green|white|black|bigger|smaller|bold|larger|wider|darker|lighter)|spell ?check)\\b',
  '^(por favor )?(cambia|pon|quita|borra|elimina|muestra (el|la) \\w+$|oculta|abre|cierra|mueve|renombra|deshaz|haz (el|la|los) \\w+ mas)\\b', '^(remplace|replace|change|reemplaza|ersetze) [«"“].{1,60}[»"”]', '\\b(change|mets|modifie|remplace|just|juste) .{1,40}\\b(au lieu de|instead of) [\\d"«]', '^(bitte )?(andere|setze|losche|entferne|verstecke|offne|schliesse|verschiebe|mach (den|die|das) \\w+ (bitte )?(etwas )?(\\w+er|\\w*(blau|rot|grun|weiss|schwarz|fett)))\\b', '\\b(entfernen|loschen|andern|ausblenden)$',
  '(削除して|消して|変えて|大きくして|小さくして|隠して|開いて|戻して)', '(삭제해|지워|바꿔|키워|줄여|숨겨|열어|없애|되돌려)');
const BREF = /\ben (une|deux) (phrase|mot|ligne)s?\b|\bin (one|a single) (sentence|word|line)\b|\ben una (sola )?(frase|palabra)\b|\bin einem (satz|wort)\b|一言で|한 ?(마디|문장)(으)?로/;
// Demander un travail sous forme de question : « tu pourrais m'écrire… ? », « comment je fais pour… ? ».
const OUVRAGE = mots("\\b(ecri[rstv]\\w*|redige\\w*|prepare\\w*|cree\\w*|fais|corrige\\w*|repare\\w*|detaille\\w*|relire|relis|aide[rz]?|explique\\w*|propose[rz]?|conseill\\w*|idees?|plan|organise\\w*|compare\\w*|ameliore\\w*|trouve[rz]?|repondre|reponds|calcule\\w*|analyse\\w*|verifie[rz]?|comment (je|on|faire|puis|peut|eviter|gerer|bien))\\b", '\\b(write|draft|add|prepare|create|build|make|fix|review|help|explain|suggest|ideas?|plan|organi[sz]e|compare|improve|find|reply|analy[sz]e|check|look (at|over|into)|how (can|should|would|could|do) (i|we|you)|advice|best way|should i)\\b', '\\b(escrib\\w*|redact\\w*|prepar\\w*|crea\\w*|hacer|haz\\w*|corri\\w*|ayud\\w*|explic\\w*|idea|plan|como (puedo|hago|se hace)|mejor\\w*|revis\\w*|arregl\\w*|compar\\w*)\\b', '\\b(schreib\\w*|erstell\\w*|mach\\w*|korrigier\\w*|hilf\\w*|helfen|erklar\\w*|ideen?|plan\\w*|wie (kann|soll|mache|konnte)|verbesser\\w*|pruf\\w*|vergleich\\w*|beheb\\w*)\\b',
  '書いて|作って|直して|教えて.*(方法|やり方)|どうすれば|どうやって|考えて|手伝|説明|見て|添削|比較', '써 ?줘|만들|고쳐|어떻게 (해|하면|하)|도와|설명|추천|봐 ?줘|짜 ?줘|비교|정리');
// Petits mots, politesse, réponse d'une phrase.
const PETIT = mots(
  '\\b(tradui|translat|traduc|traduz|ubersetz)', '\\b(renomme|rename the|rename this|renombra|umbenenn)', '\\b(fautes?|typos?|orthograph|spelling|ortograf|rechtschreib|tippfehler|majuscule|virgule|comma|coma|komma)\\b', '\\b(couleur|color|colour|farbe)\\b', '\\b(commentaires?|comments|(a|the|this|code) comment|comentarios?|kommentar\\w*)\\b', '\\b(resume[rz]?|summarize this|resumen|zusammenfass)',
  '\\b(quelle heure|what time|definition|synonym)', '\\ben (une|deux) (phrase|mot|ligne)s?\\b|\\bin (one|a) (sentence|word|line)\\b|\\ben una frase\\b|\\bin einem satz\\b', '\\b(ecris|dis|write|say|escribe|schreib) \\w+ (en|in|auf) \\w+$', '\\b(laisse tomber|c.?(est)? bon|on s.arrete|a demain|a plus|never ?mind|see you|forget it|dejalo|schon gut|bis morgen)\\b', '\\b(un mot|a word|une rime|rime avec|une idee de)\\b', '\\bca fait combien\\b', '^\\d[\\d .,%]* (de|of|x|\\*|\\+|fois|times|por|mal)', '色を.{1,4}に(して|変)', '(맞아|맞나요)[?？]?$', '翻訳', '誤字', '要約', '번역', '오타', '요약');
const SALUT = /^(merci|thanks|thank you|gracias|danke|coucou|nice one|great|super|genial|top|cheers|cool|bravo|nickel|bonjour|bonsoir|bonne nuit|salut|hello|hi|hola|hallo)\b|\b(merci|thanks|thank you|gracias|danke|cheers( mate)?)[ .!]*$|ありがとう|감사|고마워/;
// Une question de fait se répond en une phrase ; « pourquoi », « comment je peux » ou « compare » demandent un vrai travail.
const QUESTION = /^(et |and |y |und )?((tu peux|peux-tu|can you) (me |m')?(donner|dire|tell me|give me) (le|la|l'|the|quel|what|who)|(le mot|on ecrit)|c'est (quoi|qui|ou|quand|combien|bon|l'heure)|ca (veut dire|s'ecrit|fait)|il est (quel|ou|comment|combien)|il fait quoi|qu'est[- ]ce|que (veut|signifie)|(en |a |de |dans )?quel(le)?s? |.{0,40}c'est (quel|combien|quoi|qui|ou)|(il faut )?.{0,20}combien de|comment (je |on )?(ferme|quitte|ouvre|sors|s'ecrit)|qui |a? ?quoi sert|ou (est|sont|se)|quand (est|a|sont)|combien|comment on (dit|ecrit)|tu connais|tu sais (ou|qui|quand|quel|combien|si|comment on|ce que (veut|signifie))|est-ce que c'est|la touche|la commande|¿?se escribe|schreibt man|.{0,60}(tell(ing)? me|me dire|decirme|mir sagen) (combien|quel|which|what|who|when|how (many|much)|ou |quand|que |was |wie viel)|le raccourci|how do (you|i) (say|spell)|tell me a (quick |short )?(joke|fact)|raconte.{0,10} blague|.{0,4}como se (escribe|dice)|what('?s| is| are| does| do| was| time| port| version)?\b(?! (i|we) ('d|need|want|would))|who\b|whose|where\b|when (is|was|did|are)|which\b(?! is why)|is (?!there (a|any) way)\w+ |are \w+ |how (do i (exit|quit|open|save|close)|much|many|old|far|tall|long is)|capital of|(¿ ?)?(que (es|significa|hora)|cual|quien|donde|cuando|cuanto|cuantos)|was (ist|sind|bedeutet|heisst)|wer |wo (ist|sind|war|liegt|steht|finde|kann|gibt|befinde)|wann|welche|wie (viel|viele|spat|heisst|heissen|alt|hoch|gross|lang)|.{0,30}(とは|は|ですか|かな|何)[?？]$)|(어디|뭐|무엇|무슨|누구|언제|얼마|몇|높이|뜻)[^,.、]{0,12}([?？]|(야|니|냐|죠|지|까|가요|나요|예요|에요|인가요?))$/;
// Une demande polie n'est pas une question : « tu pourrais réécrire tout le code ? » demande le même travail que « réécris tout le code ».
const POLI = /\b((tu|vous|on) (peux|pourrais|pouvez|pourriez|peut|pourrait|saurais|veux bien)|(peux|pourrais)-tu|(pouvez|pourriez)-vous|peut-on|(c'est|est-ce|serait-il|il est|il serait) possible d|y a-t-il (un )?moyen|il y a moyen|(can|could|would|will|won't|couldn't) (you|we|u)|(is|would) it (be )?possible to|is there (a|any) way to|are you able to|(do|would) you mind|i was wondering if|puedes|podrias|puede|podria|podemos|podriamos|(seria|es) posible|hay (alguna )?(forma|manera) de|(kannst|konntest|wurdest) du|(konnen|konnten|wurden) (sie|wir)|ist es moglich|gibt es eine moglichkeit)\b|(くれますか|くれませんか|くれる|もらえますか|もらえませんか|いただけますか|いただけませんか|できますか|ください|お願いします)[。.?？]?$|(줄 ?수 ?있(을까요|나요|어요|어|니)|줄래요?|주실 ?수 ?있\S*|주세요|주시겠어요|줘)[.?？]?$/;
const DIRE = /\b(tell me|give me|me dire|me donner|m'indiquer|decirme|dime|darme|mir sagen|sag mir|on (peut|doit) dire)\b|教えて|알려/;
// Les verbes d'un vrai travail : avec eux, un point d'interrogation ne fait pas une question.
const ACTE = mots('\\b(refactor\\w*|reecri\\w*|refai(s|re|tes|sons)|rewrit\\w*|reescrib\\w*|umschreib\\w*|neu ?schreib\\w*|migr(e|er|es|ez|ons|ait|ate|ating|ar|as|amos|ieren?|iert)|optimi[sz]\\w*|optimier\\w*|securis\\w*|redesign\\w*|restructur\\w*|reorganis\\w*|audite[rsz]?|auditar|auditier\\w*|audit (the|my|our|this)|build|implement\\w*|develop|deploy|set ?up|design (a|an|the|me|us|and)|concevoir|concoi\\w*|construi\\w*|developpe\\w*|deploie\\w*|deployer|mettre en place|mets? en place|construir|construye|desarrolla\\w*|disena\\w*|despleg\\w*|baue[nt]?|entwickl\\w*|entwirf|entwerfen|umstell\\w*|aufsetzen|einrichten)\\b', '\\b(pass|convert|transform|port|move|bring|stell)\\w*\\b.{0,50}\\b(en|to|in|a|nach|auf)\\b.{0,12}\\b(typescript|rust|python|go|react|vue|svelte|java|kotlin|swift|php)\\b', '実装|構築|設計して|書き直|作り直|移行|リファクタ', '구현|구축|개발|설계하|설계해|다시 (짜|작성)|리팩터|마이그레이션|만들어');
const EXPLIQUE = /\b(pourquoi|why|por que|warum|wieso|compare|avantages|pros and cons|lent|lente|slow|lento|langsam)\b|느린|なぜ|왜/;
// Quelque chose ne marche pas.
const PANNE = mots(
  '\\b(bug|bugge|erreur|error|fehler|exception|traceback|stack ?trace|crash|plante|undefined|null)\\b', '\\b(n\'|ne )[^.!?\\n]{1,40}\\b(pas|plus|jamais|rien)\\b(?! (de souci|grave))', '\\b(marche|fonctionne|affiche|repond|arrive|comprends) (pas|plus|mal)\\b', '\\bechoue', '\\bau lieu (de|du) (?!\\d)', '\\binstead of\\b', '\\breste (blanc|vide|noir|bloque|fige)', '\\btoute? seule?\\b',
  "\\b(does ?n't|do ?n't|is ?n't|wo ?n't|can ?n?o?'?t|not|no longer|stopped) (work|load|show|save|open|start|respond|display|render|run|find|close)", '\\b(broken|breaks|fails?|failing|freezes|wrong|crashes|returns? nothing|blank|stuck)\\b', '\\bno (funciona|carga|abre|guarda|aparece|responde|hace|encuentra)|\\bfalla\\b', '\\bnicht\\b|\\bnichts\\b|\\bkaputt\\b',
  'エラー', '動かない', '動きません', '(され|出てこ|開か)(ない|ません)', '壊れ', '오류', '에러', '안 ?(돼|됩니다|된다|나와|열려|보여)', '작동하지');
// Les morceaux d'une application : en demander plusieurs, c'est un gros travail même dit simplement.
const MORCEAUX = [/pa(ie)?ments?|paiement|payment|billing|abonnement|subscription|stripe|\bpagos?\b|zahlung|決済|결제/, /\b(comptes?|connexion|auth\w*|login|log ?in|accounts?|utilisateurs|users?|cuentas?|usuarios|\w*konto|\w*konten|anmeld\w*)\b|ログイン|로그인/, /base de donnees|database|\bsql\b|supabase|postgres|base de datos|datenbank|データベース|데이터베이스/, /\b(mails?|emails?|e-mails?|courriels?|correos?|(push )?notifications?|messagerie|messaging|mensajeria|nachrichten|relances?|reminders?|recordatorios|mahnungen)\b|メール|メッセージ|督促|메일|메시지/, /\b(tests?|teste)\b|テスト|테스트/, /tableau de bord|dashboard|\badmin\w*|\bpanel\b|leaderboards?|monitoring|surveillance|管理画面|관리자/, /reservation|booking|\breserva|buchung|planning|matchmaking|予約|예약/, /\bapi\b|webhooks?|serveur|\bserver|backend|deploi|deploy/, /recherche|\bsearch\b|filtre|\bfilter|busqueda|indexation|classement|検索|검색/, /multilingu|traductions|translation|\bi18n\b|langues|languages|idiomas|sprachen/, /temps reel|real[- ]?time|tiempo real|echtzeit|リアルタイム|실시간/, /hors ligne|offline|sin conexion|synchroni|\bsync\b|sauvegardes|backups|retries|オフライン|오프라인/, /\b(roles?|droits|permissions?|equipes?|teams?|invitations?|journal d'audit|audit log)\b|権限|招待|監査|권한|초대|감사 로그/, /\b(clients?|customers?|clientes|kunden\w*|contacts|adherents|vendeurs|vendedores|sellers|verkaufern|artisans)\b|顧客|出品者|고객|판매자/, /\b(factures?|facturation|invoic\w*|devis|quotes|comptab\w*|accounting|commissions?|comisiones|provisionen|presupuestos|facturacion|angeboten|rechnung\w*|budget)\b|請求書|見積|手数料|会計|수수료|견적|청구/, /drag and drop|glisser-deposer|\bboards?\b|niveaux|\blevels\b/];

// « Oui », « continue » : la suite garde le niveau de la demande d'avant.
const SUITE = /^\s*(oui|ouais|ok|okay|d'accord|vas[- ]y|allez|continue[rz]?|la suite|encore|parfait|fais[- ]le|yes|yep|sure|go( ahead)?|do it|next|keep going|si|vale|sigue|continua|adelante|hazlo|ja|weiter|mach( weiter| das)?|gut|はい|続けて|お願い(します)?|네|응|계속(해줘)?|좋아)[\s.!,…]*$/;
// « Et aussi sur mobile », « non, plutôt à gauche » : un complément du travail en cours.
const AJOUT = /^(et (aussi|pour|sur|avec|que|ajoute|fais)|aussi|mais |non[, ]|plutot|pareil|idem|and (also|on|for|add)|also|but |no,|instead|same|tambien|pero |y (tambien|en|con)|auch|aber |und (auch|noch)|それと|あと|그리고|또)/;
// « Ça ne marche pas » : une IA plus forte reprend.
const RATE = /(ne (marche|fonctionne) (toujours )?pas|marche (toujours )?pas|toujours pas|toujours (le|la) meme|(still|does ?n.t|not) work|still (the same|broken|not)|no funciona|sigue sin|funktioniert (immer noch )?nicht|geht (immer noch )?nicht|immer noch|動かない|動きません|안 ?(돼|됩니다|된다)|작동하지)/;
const CJK = /[\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]/;

/**
 * Niveau d'une demande : 0 simple, 1 moyenne, 2 complexe, avec ce qui l'a décidé.
 * `projet` : l'IA travaille dans un dépôt. `avant` : niveau de la demande précédente. `joint` : longueur du document ajouté.
 * Un long texte se juge sur son début et sa fin, là où se dit ce qui est demandé : le tri prend le même temps quelle que soit la longueur.
 */
export function classer(texte, o) {
  const { projet = false, photo = false, joint = 0 } = o || {}, avant = Number.isFinite(o?.avant) ? Math.max(0, Math.min(2, Math.round(o.avant))) : undefined;
  const brut = typeof texte === 'string' ? texte : texte == null ? '' : String(texte), t = brut.length > 4000 ? brut.slice(0, 2800) + '\n' + brut.slice(-1200) : brut, sans = t.includes('```') ? t.replace(/```[\s\S]*?(```|$)/g, ' ') : t, code = sans.length < t.length || /[{};][ \t]*$/m.test(t), net = plat(sans).trim();
  const suivi = avant !== undefined;
  if (suivi && net.length < 60 && SUITE.test(net)) return { n: avant, p: 'suite' };
  if (suivi && brut.length < 400 && RATE.test(net)) return { n: Math.min(2, avant + 1), p: 'rate' };
  // Une langue sans espaces dit la même chose en deux à trois fois moins de signes.
  const cjk = CJK.test(net), long = (brut.length > 4000 ? brut.length : net.length) * (cjk ? 2.5 : 1), mot = cjk ? net.length / 2.5 : net.split(/\s+/).length;
  const fichiers = (t.match(/(^|\s)@[^\s@]+/g) || []).length, etapes = (net.match(/^\s*(\d+[.)]|[-*•])\s/gm) || []).length;
  const gros = etapes >= 3 || fichiers >= 3 ? 'etapes' : long > 1500 || joint > 30000 ? 'long' : '', panne = PANNE.test(net), explique = EXPLIQUE.test(net);
  const queue = net.slice(-160), demande = /[?？][\s"'»)]*$/.test(queue) || /(ですか|ますか|かな|까요)[。.]?$/.test(queue), batit = BATIT.test(net), outil = OUTIL.test(net), bati = outil && (batit || net.search(OUTIL) < 8);
  // Petit d'abord : la plupart des demandes s'arrêtent ici.
  const bref = mot <= 30 && BREF.test(net), q1 = mot <= (/me dire|tell(ing)? me|decirme|mir sagen/.test(net) ? 40 : 14) && !panne && !explique && QUESTION.test(net), q2 = q1 || demande && mot <= 60 && !explique && !bati && !OUVRAGE.test(net) && !(panne && mot > 6 && /\b(erreur|error|fehler|crash|marche|fonctionne|work|bug)/.test(net));
  // Ni un travail demandé poliment, ni un verbe de vrai travail : sinon « tu peux réécrire tout le code ? » passerait pour une question.
  const question = bref || q2 && !(ACTE.test(net) && !(q1 && mot <= 7) || POLI.test(net) && !DIRE.test(net) && (CONSTRUIT.test(net) || DELICAT.test(net) || CHANTIER.test(net))), retouche = mot <= (/[«"]|\bjust|\d/.test(net) ? 18 : 10) && !panne && RETOUCHE.test(net), menu = PETIT.test(net), petit = menu || SALUT.test(net);
  const virgules = (net.match(/[,、;:]|, et | et | and | y | und |랑|하고/g) || []).length;
  const forme = !question && (bati && (virgules >= 4 || mot >= 30 || COMME.test(net) && !/\bcomme (ca|avant|prevu)|\blike (this|that)/.test(net) || REUNIT.test(net)) || batit && virgules >= 3 && /\bcomplet|\bkomplett|\bfull\b|완전|完全/.test(net) || REUNIT.test(net) && virgules >= 3 || VAETVIENT.test(net) && (panne || ENNUI.test(net)) || LIVRE.test(net));
  const chantier = forme || CHANTIER.test(net), delicat = !chantier && DELICAT.test(net);
  let n = 1, p = panne || CONSTRUIT.test(net) ? 'travail' : 'court';
  if (chantier) { n = question ? 0 : 2; p = question ? 'court' : 'complexe'; }
  else {
    const m = question || retouche ? 0 : MORCEAUX.reduce((k, r) => k + r.test(net), 0), liste = (net.match(/,|、| et | and | y | und /g) || []).length;
    if (m >= 3 && liste >= 1 && CONSTRUIT.test(net)) { n = 2; p = 'etapes'; }
    else if (delicat && !question && (m >= 1 && liste >= 1 || CONSTRUIT.test(net) && /\b(syst|migr|securis)/.test(net) && liste >= 1 || gros || /\b(reecri|rewrite|reescrib|umschreib|refai)\w*\b.{0,30}\b(codebase|backend|moteur|engine|application|app|site)\b/.test(net))) { n = 2; p = 'complexe'; }
    else if (petit && mot <= 14 && !(panne && mot > 8) || retouche || question || mot <= 3 && !panne && !CONSTRUIT.test(net)) { n = 0; p = menu || retouche ? 'simple' : 'court'; }
    else if (delicat) p = 'complexe';
    else if (p === 'court') p = 'travail';
  }
  if (code && n === 0 && !petit) { n = 1; p = 'code'; }
  if (gros && !(petit && gros === 'long')) { const f = n + 1; if (f <= 2) { n = f; p = gros; } } else if (gros && !n) { n = 1; p = gros; }
  if (photo && n === 0 && !question && !petit) { n = 1; p = 'photo'; }
  if (joint > 4000 && n === 0) { n = 1; p = 'long'; }
  // Un complément d'un travail en cours n'est pas plus simple que lui, dans un dépôt ou non, sauf une vraie question ou un merci.
  if (suivi && avant > n && !question && !(petit && !menu) && AJOUT.test(net)) { n = avant; p = 'suite'; }
  return { n, p };
}

let chaud = false;
/** Le premier tri est plus long que les autres, le temps que le navigateur prépare les règles : on le fait d'avance, dès qu'on touche la zone d'écriture. */
export const chauffer = () => { if (chaud) return; chaud = true; for (const t of ['corrige le menu et ajoute une page', 'où est le menu ?', '修正して', 'reecris le backend, le menu']) classer(t, { avant: 1 }); };

const forces = new Map();   // gardées : OpenRouter donne des centaines d'IA, et leur nom ne change pas
/** Force d'une IA : 0 toute petite, 1 pour le simple, 2 pour le travail normal, 3 pour le difficile. */
export const force = x => {
  if (!x) return 0;
  const id = String((x.cli ? x.mo : x.api) || '').toLowerCase();
  if (!x.pro && !x.cli) return x.serveur ? /nano|mini(?!max)|small|lite/.test(id) ? 1 : 2 : (x.mo || 0) >= 2400 ? 1 : 0;
  let f = forces.get(id); if (f === undefined) forces.set(id, f = /haiku|luna|(?<!ge)mini(?!max)|nano|lite|[-\/:](\d|1\d|2[0-4])(\.\d)?b\b/.test(id) ? 1 : /fable|mythos|opus|astra|gpt-5\.[56](-sol)?(-\d{4}-\d\d-\d\d)?$/.test(id) ? 3 : 2);   // « minimax » n'est pas « mini », 70b n'est pas petit, une date à la fin ne change rien
  return f;
};
const RECU = [400, 2000, 8000]; // tokens reçus attendus selon le niveau
/** Prix attendu de la demande, en dollars. Rester sur la même IA relit la discussion à prix réduit : changer peut coûter plus cher. */
export const attendu = (x, n, o) => {
  const { contexte = 0, nouveau = 200, avec, chaud } = o || {};
  if (!x.pro && !x.cli) return x.serveur && x.chez && !x.nuage ? .001 * (n + 1) : 0; // Mistral avec sa clé : prix inconnu, donc jamais compté comme gratuit
  const p = pro.prix(x.cli ? x.mo : x.api), d = p ? (contexte * (chaud && avec === x.id ? p[1] : p[2]) + nouveau * p[2] + RECU[n] * p[3]) / 1e6 : 1;
  return x.cli ? d / 1e4 : d;   // un abonnement est déjà payé : le prix sert seulement à choisir, parmi ses IA, celle qui use le moins sa limite
};
/**
 * L'IA la moins chère qui suffit. Si aucune n'est assez forte, la plus forte de la liste.
 * `choix` : l'IA que la personne a prise pour chaque niveau, si elle l'a fait. Elle passe d'abord, sauf si elle ne peut pas répondre.
 * `sans` : IA à éviter si possible, trop lentes ici. `pannes` : celles qui ne répondent pas en ce moment. `depense` : faux quand la limite du mois est atteinte.
 */
export function choisir(n, liste, o) {
  o = o || {}; n = n > 0 ? Math.min(2, Math.floor(n)) : 0; liste = Array.isArray(liste) ? liste.filter(Boolean) : [];
  const { photo, projet, depense = true, avec, choix } = o, contexte = +o.contexte || 0, nouveau = +o.nouveau || 200, sans = o.sans || [], pannes = o.pannes || [];
  // Sans taille connue, une IA de l'appareil est petite : elle ne tient pas une longue discussion.
  const place = x => x.fenetre || (x.pro || x.cli ? Infinity : x.serveur ? 32768 : 8192);
  const garde = (l, f) => { const r = l.filter(f); return r.length ? r : l; }, tient = x => { const p = place(x); return p > (contexte + nouveau) * 1.2 + Math.min(8000, p / 4); };
  const v = choix?.[n] && liste.find(x => x.id === choix[n]);
  if (v && (depense || !v.pro) && (tient(v) || !liste.some(tient)) && !pannes.includes(v.id) && (!photo || v.vue || !liste.some(x => x.vue))) return v;
  let l = garde(liste, x => depense || !x.pro);
  l = garde(l, x => x.pro !== 'openrouter' || (o.fav || []).includes(x.id) || x.id === avec);   // des centaines d'IA inégales : seules celles qu'on a mises en favori
  l = garde(l, x => !x.cli || x.mo);   // « Claude » sans modèle : on ne sait pas laquelle répondrait
  if (photo) l = garde(l, x => x.vue);
  l = garde(l, tient);
  l = garde(l, x => !pannes.includes(x.id));
  l = garde(l, x => !sans.includes(x.id));
  // Dans un dépôt, il faut savoir lire et modifier plusieurs fichiers : pas une petite IA de l'appareil.
  const f = x => projet && !x.serveur ? Math.min(force(x), .5) : force(x), max = Math.max(...l.map(f)), but = Math.min(n + 1, max), mo = x => x.cli ? 0 : x.mo || 0;
  // Un seul passage, sans trier. À prix égal : l'IA déjà en route, puis la plus juste, puis la plus légère sur l'appareil.
  let m, c; const oo = { ...o, contexte, nouveau };
  for (const x of l) { if (f(x) < but) continue; const d = attendu(x, n, oo), e = !m ? -1 : d - c || (m.id === avec ? 1 : x.id === avec ? -1 : 0) || f(x) - f(m) || mo(x) - mo(m); if (e < 0) { m = x; c = d; } }
  return m;
}
/** Réflexion adaptée au niveau, parmi celles que l'IA accepte. */
export const effort = (n, x) => { const e = ['low', 'medium', 'high'][n]; return x && pro.effortsDe(x).includes(e) ? e : undefined; };
