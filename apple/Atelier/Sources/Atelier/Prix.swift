import Foundation

public enum Fournisseur: String, Codable, CaseIterable, Sendable, Identifiable {
    case anthropic, openai
    public var id: String { rawValue }
    public var nom: String { self == .anthropic ? "Anthropic" : "OpenAI" }
    public var famille: String { self == .anthropic ? "Claude" : "GPT" }
    public var pageCles: URL { URL(string: self == .anthropic ? "https://platform.claude.com/settings/keys" : "https://platform.openai.com/api-keys")! }
    /// Une clé de l'autre fournisseur, ou un morceau de clé, ne part jamais.
    public func forme(_ c: String) -> Bool { R(self == .anthropic ? #"^sk-ant-[\w-]{20,}$"# : #"^sk-(?!ant-)[\w-]{20,}$"#, []).trouve(c) }
}
public enum Effort: String, Codable, CaseIterable, Sendable, Identifiable { case low, medium, high, xhigh, max; public var id: String { rawValue } }

/// Tokens d'un échange : envoyés hors cache, relus, mis en cache, reçus.
public struct Tokens: Codable, Hashable, Sendable {
    public var i = 0, c = 0, w = 0, o = 0
    public init(i: Int = 0, c: Int = 0, w: Int = 0, o: Int = 0) { self.i = i; self.c = c; self.w = w; self.o = o }
    public static func + (a: Tokens, b: Tokens) -> Tokens { Tokens(i: a.i + b.i, c: a.c + b.c, w: a.w + b.w, o: a.o + b.o) }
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
    ]
    static let table = Dictionary(uniqueKeysWithValues: liste.map { ($0.0, Prix(envoyes: $0.1[0], relus: $0.1[1], caches: $0.1[2], recus: $0.1[3])) })
    static let date = R(#"-20\d{6}$|-20\d\d-\d\d-\d\d$"#)
    public static func sansDate(_ id: String) -> String { date.remplacer(id, par: "") }
    public static func de(_ id: String) -> Prix? { table[sansDate(id)] }
    /// Coût estimé en dollars, ou nil si le prix n'est pas connu. Les très longues demandes coûtent plus cher.
    public static func cout(_ id: String, _ u: Tokens) -> Double? {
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
    public static func conseillee(_ l: [String]) -> String? { l.first { $0 == "claude-opus-5-6" } ?? l.first { R(#"^gpt-[\d.]+-sol$"#).trouve($0) } ?? l.first }
}

/// Ce que les IA ont consommé, jour par jour, sur cet appareil.
public struct Journal: Codable, Equatable, Sendable {
    public struct Ligne: Codable, Equatable, Sendable {
        public var fois = 0, u = Tokens(), dollars = 0.0, connu = true, estime = false
        public init() {}
        mutating func plus(_ l: Ligne) { fois += l.fois; u = u + l.u; dollars += l.dollars; connu = connu && l.connu; estime = estime || l.estime }
    }
    public var jours: [String: [String: Ligne]] = [:]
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
