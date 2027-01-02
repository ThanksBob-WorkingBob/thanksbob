import Foundation

// Ce que Bob fait pendant qu'il travaille, et combien de temps chaque chose se montre (demande du propriétaire). Mêmes règles que docs/js/paroles.js ; les mots sont dans PhrasesBob.swift.
// La ligne ne change pas à chaque instant, et un lecteur d'écran n'entend pas les petites phrases.

/// Une chose que Bob fait. Un nom vide : on ne le connaît pas.
public enum Fait: Hashable, Sendable {
    case ouvre, repond, lit(String), regarde(String), cherche(String), ecrit(String), ecritDans(Int), relit, lance(String), essais, compare(String), page(String)
    /// On ne sait pas : une petite phrase, par son rang.
    case petite(Int)
    public var sur: Bool { if case .petite = self { false } else { true } }

    private static func chemin(_ t: String) -> String { t.replacingOccurrences(of: #" \+\d+ −\d+$"#, with: "", options: .regularExpression) }
    private static func nom(_ t: String) -> String { chemin(t).split(whereSeparator: { $0 == "/" || $0 == "\\" }).last.map(String.init) ?? "" }
    private static let bilanPr = R(#"\bgh pr (?:view|diff|checkout|checks)\s+#?(\d+)\b"#, []), relecture = R(#"^\s*git (?:--no-pager )?(?:diff|status)\b"#, []), coquille = R(#"^(?:/bin/)?(?:ba|z)?sh -l?c (["'])([\s\S]*)\1$"#, [])
    private static let lancent = R(#"(^|[;&|"'\s])((npm|pnpm|yarn|bun)\s+(run\s+)?(test|essai)[\w:-]*|node\s+[^;&|]*--test|(npx\s+)?(jest|vitest|mocha|rspec|phpunit|pytest|playwright\s+test)|(cargo|go|make|dotnet|deno|mvn|gradle|swift|\./gradlew)\s+test)(?![\w./-])"#, [])
    /// La commande lance bien des essais, et rien ne le laisse seulement croire.
    public static func lanceEssais(_ c: String) -> Bool { lancent.trouve(c) }
    private static func commande(_ t: String) -> Fait {
        let t = coquille.parts(t)?[2] ?? t
        if let n = bilanPr.parts(t)?[1] { return .compare(n) }
        return lanceEssais(t) ? .essais : relecture.trouve(t) ? .relit : .lance(t.split(whereSeparator: \.isWhitespace).joined(separator: " "))
    }
    /// Claude Code et Codex disent leurs gestes en une ligne : « Read src/a.js », « Bash npm test », « update src/a.js ».
    private static func outil(_ t: String) -> (Etape.Genre, String)? {
        guard let i = t.firstIndex(of: " ") else { return nil }; let suite = String(t[t.index(after: i)...])
        return switch t[..<i] { case "Read", "NotebookRead": (.lu, suite); case "Edit", "MultiEdit", "Write", "NotebookEdit", "update", "add": (.ecrit, suite); case "Grep", "WebSearch": (.cherche, suite); case "Glob", "LS": (.liste, suite); case "Bash": (.lance, suite); default: nil }
    }
    private static func genre(_ e: Etape) -> (Etape.Genre, String) { e.g == .lance ? outil(e.t) ?? (.lance, e.t) : (e.g, e.t) }
    /// Ce que dit la dernière étape, ou rien : une pensée de l'IA ne se montre pas ici. `l` : celles qui sont déjà là, celle-ci comprise.
    public static func de(_ l: [Etape]) -> Fait? {
        guard let e = l.last else { return nil }; let (g, t) = genre(e)
        switch g {
        case .lu: return !t.isEmpty && l.contains { let x = genre($0); return x.0 == .ecrit && chemin(x.1) == chemin(t) } ? .relit : t.hasPrefix("http") ? .page(URL(string: t)?.host ?? "") : .lit(nom(t))
        case .liste: return .regarde(nom(t)); case .cherche: return .cherche(t); case .lance: return commande(t); case .note: return nil
        case .ecrit: let n = Set(l.reversed().filter { $0.g != .note }.prefix { genre($0).0 == .ecrit }.map { chemin(genre($0).1) }).count; return n > 1 ? .ecritDans(n) : .ecrit(nom(t))
        }
    }
    /// Combien de temps une chose reste vraie sans nouvelle : lire prend un instant, une commande dure jusqu'à sa fin.
    var dure: TimeInterval { switch self { case .lit, .regarde, .cherche, .ecrit, .ecritDans, .relit: 4; case .page: 10; default: .infinity } }
}

/// La ligne montrée pendant une réponse. `dit` : ce qu'entend un lecteur d'écran, rien de sûr tant qu'il vaut nil.
public struct LigneBob: Equatable, Sendable {
    public private(set) var etat: Fait?, dit: Fait?
    private var etatLe = -Double.infinity, su: Fait? = nil, fin = 0.0, vu = false, ditLe = -Double.infinity
    static let auMoins = 0.7, avant = 2.5, tour = 9.0, annonce = 8.0
    public init() {}
    /// On sait ce que fait Bob.
    public mutating func sait(_ f: Fait, _ h: TimeInterval) { su = f; fin = h + f.dure; vu = false }
    /// On ne sait plus : il pense.
    public mutating func songe(_ h: TimeInterval) { fin = min(fin, h) }
    /// À appeler à chaque nouvelle, puis deux fois par seconde. `petites` : combien de petites phrases peuvent se dire.
    public mutating func avancer(_ h: TimeInterval, petites n: Int, hasard: (Int) -> Int = { Int.random(in: 0..<$0) }) {
        let sait = su.flatMap { h < fin || !vu ? $0 : nil }, la = h - etatLe, sure = etat?.sur == true
        // Une chose connue passe devant une petite phrase tout de suite ; entre deux choses connues, le temps de lire la première ; une étape trop rapide se voit quand même.
        if let s = sait { if s != etat, !sure || la >= Self.auMoins { etat = s; etatLe = h }; if etat == s { vu = true } }
        else if n > 0, etat == nil || la >= (sure ? Self.avant : Self.tour) { let l = (0..<n).map(Fait.petite).filter { $0 != etat }; if !l.isEmpty { etat = l[min(l.count - 1, max(0, hasard(l.count)))]; etatLe = h } }
        let d = etat?.sur == true ? etat : nil; if d != dit, h - ditLe >= Self.annonce { dit = d; ditLe = h }
    }
}
