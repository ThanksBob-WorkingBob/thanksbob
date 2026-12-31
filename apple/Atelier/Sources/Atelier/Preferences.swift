import Foundation

// Les règles des réglages de Working Bob, sans l'écran : mêmes résultats que docs/js/regles-wb.js et docs/js/signes.js.

public enum Preferences {
    private static let jours: [String: Int] = {
        var d: [String: Int] = [:]
        for (i, l) in ["dimanche sunday domingo sonntag 日曜 일요일", "lundi monday lunes montag 月曜 월요일", "mardi tuesday martes dienstag 火曜 화요일", "mercredi wednesday miércoles mittwoch 水曜 수요일", "jeudi thursday jueves donnerstag 木曜 목요일", "vendredi friday viernes freitag 金曜 금요일", "samedi saturday sábado samstag 土曜 토요일"].enumerated() { for x in l.split(separator: " ") { d[String(x)] = i + 1 } }
        return d
    }()
    /// Un moment écrit par la personne : « 45 min », « 2 h », « 3 j », « 18:30 », « vendredi 14:00 ». Rien si ce n'est pas clair.
    public static func moment(_ q: String, de t: Date = Date(), matin: Int = 9, calendrier c: Calendar = .current) -> Date? {
        let q = q.trimmingCharacters(in: .whitespacesAndNewlines).lowercased(); guard !q.isEmpty, q.count < 40 else { return nil }
        if q.range(of: #"^\d{1,3}\s*(min|m|h|j|d|t)$"#, options: .regularExpression) != nil {
            let n = Double(q.prefix { $0.isNumber }) ?? 0, u = q.drop { $0.isNumber }.trimmingCharacters(in: .whitespaces); guard n > 0 else { return nil }
            return t.addingTimeInterval(n * (u.hasPrefix("m") ? 60 : u == "h" ? 3600 : 86400))
        }
        var mot = "", heure = ""
        for x in q.split(separator: " ") { if x.first?.isNumber == true { guard heure.isEmpty else { return nil }; heure = String(x) } else { guard mot.isEmpty, heure.isEmpty else { return nil }; mot = String(x) } }
        guard mot.isEmpty || jours[mot] != nil else { return nil }
        var h = matin, m = 0
        if !heure.isEmpty {
            guard heure.range(of: #"^\d{1,2}([:h]([0-5]\d)?)?$"#, options: .regularExpression) != nil else { return nil }
            let l = heure.split { $0 == ":" || $0 == "h" }; h = Int(l[0]) ?? 99; m = l.count > 1 ? Int(l[1]) ?? 0 : 0; guard h < 24 else { return nil }
        }
        guard var d = c.date(bySettingHour: h, minute: m, second: 0, of: t) else { return nil }; let voulu = jours[mot]
        for _ in 0..<8 { if d > t, voulu == nil || c.component(.weekday, from: d) == voulu { return d }; d = c.date(byAdding: .day, value: 1, to: d) ?? d }
        return nil
    }
    /// Les moments proposés pour reporter une discussion, écrits par la personne et séparés par des virgules.
    public static func moments(_ l: String, de t: Date = Date(), matin: Int = 9) -> [(nom: String, le: Date)] {
        var vus: Set<String> = [], r: [(nom: String, le: Date)] = []
        for x in l.split(separator: ",").map({ $0.trimmingCharacters(in: .whitespaces) }) where r.count < 8 && vus.insert(x).inserted { if let d = moment(x, de: t, matin: matin) { r.append((x, d)) } }
        return r
    }
    /// Un message de version sans les lignes que les IA ajoutent pour se nommer.
    public static func sansCredit(_ t: String) -> String {
        let ia = #"(claude|codex|copilot|chatgpt|openai|anthropic|cursor|gemini)\b"#
        let l = t.components(separatedBy: "\n").filter { x in ![#"^\s*co-authored-by:.*\b"# + ia, #"^\s*(🤖\s*)?generated (with|by)\b.*"# + ia, #"^\s*claude-session:"#].contains { x.range(of: $0, options: [.regularExpression, .caseInsensitive]) != nil } }
        return l.joined(separator: "\n").replacingOccurrences(of: #"\n{3,}"#, with: "\n\n", options: .regularExpression).trimmingCharacters(in: .whitespacesAndNewlines)
    }
    /// Des textes rangés sous des titres « # » : les guides de relecture et les compétences de la personne.
    public static func guides(_ t: String) -> [(nom: String, texte: String)] {
        var r: [(nom: String, texte: String)] = [], nom: String?, l: [String] = []
        func finir() { let x = l.joined(separator: "\n").trimmingCharacters(in: .whitespacesAndNewlines); if let n = nom, !n.isEmpty, !x.isEmpty, r.count < 12 { r.append((String(n.prefix(40)), x)) }; l = [] }
        for x in t.components(separatedBy: "\n") { if x.range(of: #"^#\s+"#, options: .regularExpression) != nil { finir(); nom = x.drop { $0 == "#" }.trimmingCharacters(in: .whitespaces) } else { l.append(x) } }
        finir(); return r
    }
    /// Le mot à taper après « / » pour un guide ou une compétence.
    public static func mot(_ n: String) -> String { n.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: nil).replacingOccurrences(of: #"[^\p{L}\p{N}]+"#, with: "-", options: .regularExpression).trimmingCharacters(in: CharacterSet(charactersIn: "-")) }
    /// Des options écrites comme dans un terminal. Rien ne passe par un terminal : elles partent une par une.
    public static func options(_ t: String) -> [String] {
        var r: [String] = [], x = "", dans = false, cote: Character?, passe = false
        for c in t.prefix(2000) {
            if passe { x.append(c); passe = false; continue }
            if c == "\\", cote != "'" { passe = true; dans = true } else if let q = cote { if c == q { cote = nil } else { x.append(c) } }
            else if c == "'" || c == "\"" { cote = c; dans = true } else if c.isWhitespace { if dans { r.append(x); x = ""; dans = false } } else { x.append(c); dans = true }
        }
        if dans { r.append(x) }; return r
    }
    /// « NOM=valeur », une par ligne.
    public static func variables(_ t: String) -> [String: String] {
        var d: [String: String] = [:]
        for l in t.components(separatedBy: "\n") { guard let i = l.firstIndex(of: "=") else { continue }; let n = l[..<i].trimmingCharacters(in: .whitespaces); if n.range(of: #"^[A-Za-z_][A-Za-z0-9_]{0,99}$"#, options: .regularExpression) != nil { d[n] = l[l.index(after: i)...].trimmingCharacters(in: .whitespaces) } }
        return d
    }
    /// La réponse finit-elle par une question ? La mise en forme autour ne compte pas.
    public static func question(_ t: String) -> Bool { t.range(of: #"[?？][\s*_`"»”)\]]*$"#, options: .regularExpression) != nil }
}

extension Depot {
    /// Avant et après, côte à côte. Une ligne retirée se met en face de celle qui la remplace.
    public static func cote(_ l: [Ligne]) -> [(a: Ligne?, b: Ligne?)] {
        var r: [(a: Ligne?, b: Ligne?)] = [], m: [Ligne] = [], p: [Ligne] = []
        func vider() { for i in 0..<max(m.count, p.count) { r.append((i < m.count ? m[i] : nil, i < p.count ? p[i] : nil)) }; m = []; p = [] }
        for x in l { if x.g == "-" { if !p.isEmpty { vider() }; m.append(x) } else if x.g == "+" { p.append(x) } else { vider(); r.append((x, x)) } }
        vider(); return r
    }
    /// Sans les lignes où seuls les espaces ont changé.
    public static func sansEspaces(_ l: [Ligne]) -> [Ligne] {
        func nu(_ t: String) -> String { t.filter { !$0.isWhitespace } }
        var r: [Ligne] = []
        for (a, b) in cote(l) {
            if let a, let b { if a == b { r.append(a) } else if nu(a.t) == nu(b.t) { r.append(Ligne(" ", b.t)) } else { r.append(a); r.append(b) } }
            else if let a { if !nu(a.t).isEmpty { r.append(a) } } else if let b { if !nu(b.t).isEmpty { r.append(b) } }
        }
        return r
    }
}

/// Comment lancer Claude Code ou Codex, si la personne l'a changé.
public struct ReglagesOutil: Codable, Equatable, Sendable {
    public var commande: String?, dossier: String?, modele: String?, options: String?, env: [String: String]?
    public init(commande: String? = nil, dossier: String? = nil, modele: String? = nil, options: String? = nil, env: [String: String]? = nil) { self.commande = commande; self.dossier = dossier; self.modele = modele; self.options = options; self.env = env }
    public var vide: Bool { self == ReglagesOutil() }
}
