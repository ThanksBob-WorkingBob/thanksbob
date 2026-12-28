import Foundation

/// « Fais-moi un widget avec les derniers résultats du PSG » devient : résultats sportifs, PSG.
/// Des mots repérés, sans IA : c'est immédiat, et la personne peut corriger.
enum Comprendre {
    static func plat(_ t: String) -> String { t.replacingOccurrences(of: "’", with: "'").folding(options: [.diacriticInsensitive, .caseInsensitive, .widthInsensitive], locale: Locale(identifier: "en")) }
    static func trouve(_ motif: String, _ t: String) -> Bool { t.range(of: motif, options: [.regularExpression, .caseInsensitive]) != nil }

    private static let indices: [(Sorte, String)] = [
        (.jours, #"\bjours (avant|jusqu)|compte a rebours|countdown|days (until|till|to)\b|cuenta atras|dias (para|hasta)|tage bis|カウントダウン|あと何日|카운트다운|디데이"#),
        (.mails, #"\be?-?mails?\b|courriels?|\bcorreos?\b|gmail|boite de reception|\binbox\b|posteingang|メール|메일"#),
        (.agenda, #"\bagenda\b|calendrier|rendez-?vous|\brdv\b|calendar|appointments?|calendario|\bcitas?\b|kalender|termine?\b|予定|カレンダー|일정|캘린더"#),
        (.rappels, #"\brappels?\b|a faire\b|to-?do|reminders?|recordatorios?|erinnerung|aufgaben|liste de courses|リマインダー|미리 알림|할 일"#),
        (.meteo, #"\bmeteo\b|quel temps|temps qu'il|weather|que tiempo|tiempo en|\bclima\b|\bwetter\b|temperatures?|天気|날씨"#),
        (.bourse, #"\bbourse\b|\bcours (du|de l'action|des actions)|\bactions? (de )?[A-Z]|\bstocks?\b|share price|bitcoin|\bcryptos?\b|ethereum|\bbolsa\b|\bacciones\b|\baktien?\b|\bborse\b|株価|주가|주식|비트코인|ビットコイン"#),
        (.actus, #"\bactus?\b|actualites?|\bnouvelles\b|\bnews\b|\binfos\b|titres (de|du)|\bnoticias\b|nachrichten|headlines|ニュース|뉴스"#),
        (.scores, #"resultats?|\bscores?\b|\bmatchs?\b|\bmatches\b|\bresults?\b|\bgames?\b|resultados?|partidos?|ergebnis|spiele?\b|試合|結果|스코어|경기|결과"#),
    ]
    private static let fraicheur = #"derniere?s?\b|aujourd|en ce moment|\bprix\b|horaires?|programme|latest|today|price|schedule|ultim[oa]s?|\bhoy\b|precios?|horarios?|neueste|heute|preis|最新|今日の|価格|최신|오늘의|가격"#
    /// iOS garde ces informations pour les applications qui les possèdent.
    private static let ferme = #"\b(mes|mon|ma|my|mis?|meine?)\b.*(\bsms\b|\bimessages?|whats ?app|messenger|instagram|facebook|tiktok|snapchat|\bphotos?\b|\bfotos?\b|batterie|battery|bateria|akku|\bpas\b|\bsteps\b)"#

    private static let vides = Set(#"""
        fais fait faire cree creer creez faites montre montrer montrez affiche afficher donne voir moi un une widget widgets avec qui que quoi mes mon ma les le la l' des de du d' et sur pour dans a au aux en ce cette tous toutes mon derniers dernieres dernier derniere prochains prochaines prochain prochaine nouveaux nouveau nouvelle recents plus resultats resultat equipe match matchs combien avant jusqu'a jusqu'au jusque quel quelle quels est il temps fait fera prevision previsions jour jours aujourd'hui aujourd' hui demain actuel actuelle direct foot football titres fait-il fera-t-il
        make me create build give show a an the my of for with in on at to and from that shows latest last recent next team what's what is today today's until till days day
        haz hazme crea crear un una con mis mi el los las del para de en y que muestre ultimos ultimas ultimo ultima proximos proximo equipo hasta dias dia hoy
        mach mir erstelle ein eine einen mit meine meinen meinem meiner die der das den dem des von vom fur im in am zu und neuesten neueste letzten letzte nachsten nachste mannschaft bis tage heute
        """#.split(whereSeparator: \.isWhitespace).map(String.init))

    static func deviner(_ demande: String) -> (sorte: Sorte, sujet: String, ferme: Bool) {
        let t = plat(demande)
        // Une adresse de site : ses derniers articles.
        if let r = demande.range(of: #"\b[a-z0-9-]+(\.[a-z0-9-]+)*\.(fr|com|org|net|eu|be|ch|de|es|jp|kr|co\.uk|info|tv)\b"#, options: [.regularExpression, .caseInsensitive]) { return (.actus, String(demande[r]), false) }
        guard let (sorte, motif) = indices.first(where: { trouve($0.1, t) }) else {
            return (trouve(fraicheur, t) ? .recherche : .texte, "", trouve(ferme, t))
        }
        return (sorte, sorte.privee ? "" : sujet(demande, motif, sorte), false)
    }

    private static func sujet(_ demande: String, _ motif: String, _ sorte: Sorte) -> String {
        var t = demande.replacingOccurrences(of: "’", with: "'")
        // Japonais et coréen : pas d'espaces, on retire les mots connus.
        if trouve(#"[\p{Hiragana}\p{Katakana}\p{Han}\p{Hangul}]"#, t) {
            for m in [motif, #"ウィジェット|作って|見せて|表示して|ください|最新の?|最近の?|今日の?|위젯|만들어\s*줘?|보여\s*줘?|최신|최근|오늘의?|まで|까지|日|며칠"#] { t = t.replacingOccurrences(of: m, with: " ", options: [.regularExpression, .caseInsensitive]) }
            t = t.replacingOccurrences(of: #"[のをはがにで]+(?=\s|$)|(?<=\s|^)[のをはがにで]+|(?<=\S)(의|을|를|은|는|이|가)(?=\s|$)"#, with: " ", options: .regularExpression)
            return t.split(whereSeparator: \.isWhitespace).joined(separator: " ")
        }
        t = t.replacingOccurrences(of: #"\b([ldLD]|qu)'"#, with: "$1' ", options: .regularExpression).replacingOccurrences(of: #"[«»"“”.,!?:;]"#, with: " ", options: .regularExpression).replacingOccurrences(of: #"(?i)-(moi|nous|me)\b"#, with: " ", options: .regularExpression)
        let garde = sorte == .bourse ? #"^(bitcoin|ethereum)$"# : "^$"
        let mots = t.split(whereSeparator: \.isWhitespace).map(String.init)
        return mots.enumerated().filter { i, m in
            let p = plat(m)
            if trouve(garde, p) { return true }
            if p.count > 1, vides.contains(p) || p.count < 3 && vides.contains(p + "'") {
                // « La Rochelle », « Le Havre » : l'article fait partie du nom.
                return i > 0 && ["le", "la", "les", "los", "las", "the"].contains(p) && m.first!.isUppercase && i + 1 < mots.count && mots[i + 1].first!.isUppercase
            }
            return !(vides.contains(p) || trouve(motif, p) || sorte == .bourse && ["cours", "action", "actions"].contains(p) || sorte == .jours && ["compte", "rebours", "cuenta", "atras"].contains(p) || sorte == .meteo && p == "tiempo")
        }.map(\.element).joined(separator: " ")
    }

    /// « Fais-moi un widget… » écrit dans une discussion ouvre la création.
    static func veutWidget(_ t: String) -> Bool { trouve(#"\bwidgets?\b|ウィジェット|위젯"#, t) && trouve(#"\b(fais|fait|faites|cree[rsz]?|ajoute[rz]?|veux|voudrais|make|create|build|add|want|haz|hazme|crea|quiero|mach|erstelle?|mochte|will)\b|作|欲し|만들|원해"#, plat(t)) }
}
