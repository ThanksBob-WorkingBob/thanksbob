import Foundation

public enum Fournisseur: String, Codable, CaseIterable, Sendable, Identifiable {
    case anthropic, openai, google, mistral, xai, deepseek, groq, openrouter
    public var id: String { rawValue }
    public var nom: String { switch self { case .anthropic: "Anthropic"; case .openai: "OpenAI"; case .google: "Google"; case .mistral: "Mistral"; case .xai: "xAI"; case .deepseek: "DeepSeek"; case .groq: "Groq"; case .openrouter: "OpenRouter" } }
    public var famille: String { switch self { case .anthropic: "Claude"; case .openai: "GPT"; case .google: "Gemini"; case .xai: "Grok"; default: nom } }
    public var pageCles: URL { let p = switch self { case .anthropic: "https://platform.claude.com/settings/keys"; case .openai: "https://platform.openai.com/api-keys"; case .google: "https://aistudio.google.com/apikey"; case .mistral: "https://console.mistral.ai/api-keys"; case .xai: "https://console.x.ai"; case .deepseek: "https://platform.deepseek.com/api_keys"; case .groq: "https://console.groq.com/keys"; case .openrouter: "https://openrouter.ai/keys" }; return URL(string: p)! }
    /// Les IA qui parlent comme GPT : leur adresse. Vide pour Anthropic et OpenAI, qui ont leur propre façon.
    var base: String? { switch self { case .anthropic, .openai: nil; case .google: "https://generativelanguage.googleapis.com/v1beta/openai"; case .mistral: "https://api.mistral.ai/v1"; case .xai: "https://api.x.ai/v1"; case .deepseek: "https://api.deepseek.com"; case .groq: "https://api.groq.com/openai/v1"; case .openrouter: "https://openrouter.ai/api/v1" } }
    /// Les images ne sont lues que par certaines IA de ces fournisseurs.
    public var voit: Bool { [.anthropic, .openai, .google].contains(self) }
    /// À qui est cette clé, d'après sa forme. « github » pour GitHub, rien si on ne sait pas.
    public static func deviner(_ c: String) -> String? {
        let l = [(#"^sk-ant-[\w-]{20,}$"#, "anthropic"), (#"^sk-or-[\w-]{20,}$"#, "openrouter"), (#"^gsk_\w{20,}$"#, "groq"), (#"^xai-[\w-]{20,}$"#, "xai"), (#"^(AIza|AQ\.)[\w.-]{30,}$"#, "google"), (#"^sk-[0-9a-f]{32}$"#, "deepseek"), (#"^sk-[\w-]{20,}$"#, "openai"), (#"^(github_pat_|gh[a-z]_)\w{20,}$"#, "github"), (#"^[A-Za-z0-9]{32}$"#, "mistral")]
        return l.first { R($0.0, []).trouve(c) }?.1
    }
    /// Une clé de l'autre fournisseur, ou un morceau de clé, ne part jamais.
    public func forme(_ c: String) -> Bool {
        let f = switch self { case .anthropic: #"^sk-ant-[\w-]{20,}$"#; case .openai: #"^sk-(?!ant-|or-)[\w-]{20,}$"#; case .google: #"^[\w.-]{30,}$"#; case .mistral: #"^(?!sk-|gsk_|xai-|gh[a-z]_|github_)[\w-]{20,}$"#; case .xai: #"^xai-[\w-]{20,}$"#; case .deepseek: #"^sk-(?!ant-|or-|proj-)[\w-]{20,}$"#; case .groq: #"^gsk_\w{20,}$"#; case .openrouter: #"^sk-or-[\w-]{20,}$"# }
        return R(f, []).trouve(c) && (self != .google || !R("^(sk-|gsk_|xai-|gh[a-z]_|github_)", []).trouve(c))
    }
}
public enum Effort: String, Codable, CaseIterable, Sendable, Identifiable { case low, medium, high, xhigh, max; public var id: String { rawValue } }

/// Tokens d'un échange : envoyés hors cache, relus, mis en cache, reçus.
public struct Tokens: Codable, Hashable, Sendable {
    public var i = 0, c = 0, w = 0, o = 0
    /// Ce que l'échange a coûté, quand le fournisseur le dit lui-même (OpenRouter).
    public var d: Double?
    public init(i: Int = 0, c: Int = 0, w: Int = 0, o: Int = 0) { self.i = i; self.c = c; self.w = w; self.o = o }
    public static func + (a: Tokens, b: Tokens) -> Tokens { var r = Tokens(i: a.i + b.i, c: a.c + b.c, w: a.w + b.w, o: a.o + b.o); if a.d != nil || b.d != nil { r.d = (a.d ?? 0) + (b.d ?? 0) }; return r }
}

/// Dollars pour un million de tokens. Mêmes prix que docs/js/pro.js : un essai le vérifie.
public struct Prix: Sendable {
    public let envoyes, relus, caches, recus: Double
    public static let releve = "2026-12-28"
    static let liste: [(String, [Double])] = [
        ("claude-fable-5-2", [8, 0.2, 10, 40]),
        ("claude-fable-5-1", [10, 0.25, 12.5, 50]),
        ("claude-fable-5", [10, 1, 12.5, 50]),
        ("claude-opus-5-6", [4, 0.2, 5, 20]),
        ("claude-opus-5-5", [4, 0.2, 5, 20]),
        ("claude-opus-5", [5, 0.5, 6.25, 25]),
        ("claude-opus-4-8", [5, 0.5, 6.25, 25]),
        ("claude-opus-4-7", [5, 0.5, 6.25, 25]),
        ("claude-opus-4-6", [5, 0.5, 6.25, 25]),
        ("claude-sonnet-5-6", [2, 0.1, 2.5, 10]),
        ("claude-sonnet-5-5", [2, 0.1, 2.5, 10]),
        ("claude-sonnet-5", [2, 0.2, 2.5, 10]),
        ("claude-sonnet-4-6", [3, 0.3, 3.75, 15]),
        ("claude-haiku-5-5", [0.1, 0.01, 0.125, 0.5]),
        ("claude-haiku-4-5", [1, 0.1, 1.25, 5]),
        ("gpt-6.3-astra", [8, 0.4, 10, 40]),
        ("gpt-6.2-astra", [8, 0.4, 10, 40]),
        ("gpt-6-astra", [10, 1, 12.5, 50]),
        ("gpt-6.2-sol", [2, 0.1, 2.5, 10]),
        ("gpt-6.1-sol", [2, 0.1, 2.5, 10]),
        ("gpt-6-sol", [2, 0.2, 2.5, 10]),
        ("gpt-6.1-terra", [1, 0.05, 1.25, 5]),
        ("gpt-6-luna", [0.1, 0.01, 0.125, 0.5]),
        ("gpt-5.6-sol", [5, 0.5, 6.25, 30]),
        ("gpt-5.6-terra", [2, 0.2, 2.5, 12]),
        ("gpt-5.6-luna", [0.2, 0.02, 0.25, 1.2]),
        ("gpt-5.5", [5, 0.5, 5, 30]),
        ("gpt-5.4", [2.5, 0.25, 2.5, 15]),
        ("gpt-5.4-mini", [0.75, 0.075, 0.75, 4.5]),
        ("google~gemini-4-carbon", [4, 0.2, 4, 20]),
        ("google~gemini-4-neon", [3, 0.15, 3, 15]),
        ("google~gemini-4-hydrogen", [1.5, 0.075, 1.5, 7.5]),
        ("google~gemini-helium", [1.5, 0.075, 1.5, 7.5]),
        ("google~gemini-3.8-flash", [1.5, 0.15, 1.5, 7.5]),
        ("google~gemini-3.6-flash", [1.5, 0.15, 1.5, 7.5]),
        ("google~gemini-3.5-flash-lite", [0.3, 0.03, 0.3, 2.5]),
        ("google~gemini-3.1-flash-lite", [0.25, 0.025, 0.25, 1.5]),
        ("xai~grok-4.7", [2, 0.5, 2, 6]),
        ("deepseek~deepseek-flash", [0.3, 0.006, 0.3, 1.2]),
        ("deepseek~deepseek-v4-flash", [0.3, 0.006, 0.3, 1.2]),
        ("deepseek~deepseek-v4-pro", [1.32, 0.044, 1.32, 3.96]),
    ]
    static let table = Dictionary(uniqueKeysWithValues: liste.map { ($0.0, Prix(envoyes: $0.1[0], relus: $0.1[1], caches: $0.1[2], recus: $0.1[3])) })
    static let date = R(#"-20\d{6}$|-20\d\d-\d\d-\d\d$"#)
    public static func sansDate(_ id: String) -> String { date.remplacer(id, par: "") }
    public static func de(_ id: String) -> Prix? { table[sansDate(id)] }
    /// Coût estimé en dollars, ou nil si le prix n'est pas connu. Les très longues demandes coûtent plus cher.
    public static func cout(_ id: String, _ u: Tokens) -> Double? {
        if let d = u.d { return d }
        guard let p = de(id) else { return nil }
        let long = u.i + u.c + u.w, (e, s) = id.hasPrefix("gpt") && !id.contains("mini") && long > 272_000 ? (2.0, 1.5) : id.contains("haiku-5-5") && long > 100_000 ? (5, 5) : (1, 1)
        return ((Double(u.i) * p.envoyes + Double(u.c) * p.relus + Double(u.w) * p.caches) * e + Double(u.o) * p.recus * s) / 1e6
    }

    static let reflechit = R("claude-(fable|mythos)-5|claude-opus-(5|4-[678])|claude-sonnet-(5|4-6)|claude-haiku-5")
    static let secours = R("claude-fable-5-[12]|claude-opus-5|claude-sonnet-5-[56]"), nouvelles = R("claude-fable-5|claude-opus-5-[56]|claude-sonnet-5-[56]")
    /// Niveaux de réflexion qu'une IA accepte.
    public static func efforts(_ api: String) -> [Effort] {
        if api.hasPrefix("gpt-") { return [.low, .medium, .high, .xhigh] + (api.hasPrefix("gpt-6.3-astra") ? [.max] : []) }
        if !reflechit.trouve(api) { return [] }
        return api.contains("-4-6") ? [.low, .medium, .high, .max] : Effort.allCases
    }
    public static func conseillee(_ l: [String]) -> String? { l.first { $0 == "claude-opus-5-6" } ?? l.first { R(#"^gpt-[\d.]+-sol$|^google~gemini-4-hydrogen$|^mistral~mistral-5-flash$"#).trouve($0) } ?? l.first }
}

/// Ce que les IA ont consommé, jour par jour, sur cet appareil.
public struct Journal: Codable, Equatable, Sendable {
    public struct Ligne: Codable, Equatable, Sendable {
        public var fois = 0, u = Tokens(), dollars = 0.0, connu = true, estime = false
        public init() {}
        mutating func plus(_ l: Ligne) { fois += l.fois; u = u + l.u; dollars += l.dollars; connu = connu && l.connu; estime = estime || l.estime }
    }
    public var jours: [String: [String: Ligne]] = [:]
    /// Les 24 dernières heures, une case par heure. Absentes d'une sauvegarde plus ancienne.
    public var heures: [String: [String: Ligne]]?
    /// La case d'une heure : « 2026-12-31T09 ». Dans un relevé, elle se distingue d'un jour par sa longueur.
    public static func heure(_ d: Date = Date()) -> String { jour(d) + String(format: "T%02d", Calendar(identifier: .gregorian).component(.hour, from: d)) }
    public init() {}
    public static func jour(_ d: Date = Date(), moins: Int = 0) -> String {
        let c = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: d.addingTimeInterval(-Double(moins) * 86400))
        return String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!)
    }
    public enum Periode: String, CaseIterable, Identifiable, Sendable { case jour, semaine, mois; public var id: String { rawValue }
        var depuis: String { switch self { case .jour: Journal.jour(); case .semaine: Journal.jour(moins: 6); case .mois: String(Journal.jour().prefix(8)) + "01" } }
    }
    @discardableResult public mutating func noter(_ id: String, _ u: Tokens, gratuit: Bool = false, estime: Bool = false) -> Double? {
        let d = gratuit ? 0 : Prix.cout(id, u); var l = Ligne(); l.fois = 1; l.u = u; l.dollars = d ?? 0; l.connu = d != nil; l.estime = estime
        jours[Journal.jour(), default: [:]][id, default: Ligne()].plus(l)
        var h = heures ?? [:]; h[Journal.heure(), default: [:]][id, default: Ligne()].plus(l); let hier = Journal.heure(Date(timeIntervalSinceNow: -86400)); heures = h.filter { $0.key >= hier }
        let vieux = Journal.jour(moins: 92); jours = jours.filter { $0.key >= vieux }
        return d
    }
    public func total(_ p: Periode) -> (ia: [(id: String, l: Ligne)], tout: Ligne) {
        var ia: [String: Ligne] = [:], t = Ligne()
        for (k, j) in jours where k >= p.depuis { for (id, l) in j { ia[id, default: Ligne()].plus(l); t.plus(l) } }
        return (ia.map { ($0.key, $0.value) }.sorted { $0.l.dollars != $1.l.dollars ? $0.l.dollars > $1.l.dollars : $0.id < $1.id }, t)
    }
    public var depense: Double { total(.mois).tout.dollars }
}
