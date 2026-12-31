import Foundation

// Un dépôt GitHub lu et modifié sans copie sur ce Mac, comme docs/js/github.js. Rien n'y change avant que la personne l'enregistre.

/// Où est ce dépôt : « github:nom/dépôt@branche », à la place du chemin d'un dossier.
public struct DepotLointain: Hashable, Sendable {
    public static let debut = "github:"
    public let d: String, b: String
    public init?(d: String, b: String) { guard GitHub.correct(d), !b.isEmpty, !b.contains("..") else { return nil }; self.d = d; self.b = b }
    public init?(_ chemin: String) {
        guard chemin.hasPrefix(Self.debut) else { return nil }; let t = chemin.dropFirst(Self.debut.count)
        guard let i = t.firstIndex(of: "@") else { return nil }; self.init(d: String(t[..<i]), b: String(t[t.index(after: i)...]))
    }
    public var chemin: String { "\(Self.debut)\(d)@\(b)" }
    public var court: String { d.split(separator: "/").last.map(String.init) ?? d }
}
/// Ce qui vient d'être enregistré : l'adresse à montrer, et si la branche a changé tout de suite.
public struct EnvoiGH: Hashable, Sendable { public var url: String, direct: Bool; public init(url: String, direct: Bool) { self.url = url; self.direct = direct } }

/// Répond à la place du petit service pour ces dépôts. Un contenu ne change jamais pour une même empreinte : il n'est lu qu'une fois.
public actor Nuage {
    /// Au-delà, chercher dans tout le dépôt demanderait trop à GitHub.
    public static let cherches = 250, poidsCherche = 1_500_000
    struct Feuille: Sendable { var sha: String, mode: String, t: Int }
    struct Etat: Sendable { var tete = "", base = "", f: [String: Feuille] = [:], plein = false }
    private let client: @Sendable () async throws -> GitHub
    private var etats: [DepotLointain: Etat] = [:], lus: [String: Lecture] = [:], ordre: [String] = []
    public init(_ client: @escaping @Sendable () async throws -> GitHub) { self.client = client }

    private static func place(_ d: DepotLointain) -> String { "/repos/" + d.d }
    static func morceau(_ t: String) -> String { t.split(separator: "/", omittingEmptySubsequences: false).map { $0.addingPercentEncoding(withAllowedCharacters: .alphanumerics.union(.init(charactersIn: "-._~"))) ?? "" }.joined(separator: "/") }

    /// Le dernier état de la branche. Un dépôt encore vide n'a pas de branche.
    func etat(_ d: DepotLointain, neuf: Bool = true) async throws -> Etat {
        if !neuf, let e = etats[d] { return e }
        let g = try await client(), c = Self.place(d), r: J
        do { r = try await g.api("\(c)/git/ref/heads/\(Self.morceau(d.b))") } catch let p as Panne where p.code == "github" {
            guard try await g.api(c)["size"]?.int == 0 else { throw p }; let e = Etat(); etats[d] = e; return e
        }
        guard let tete = r["object"]?["sha"]?.string else { throw Panne("github") }; if let e = etats[d], e.tete == tete { return e }
        guard let base = try await g.api("\(c)/git/commits/\(tete)")["tree"]?["sha"]?.string else { throw Panne("github") }
        let a = try await g.api("\(c)/git/trees/\(base)?recursive=1"); var e = Etat(tete: tete, base: base, plein: a["truncated"]?.bool ?? false)
        for x in a["tree"]?.array ?? [] where x["type"]?.string == "blob" { if let p = x["path"]?.string, let s = x["sha"]?.string { e.f[p] = Feuille(sha: s, mode: x["mode"]?.string ?? "100644", t: x["size"]?.int ?? 0) } }
        etats[d] = e; return e
    }
    private func octets(_ d: DepotLointain, _ sha: String) async throws -> Data {
        let b = try await client().api("\(Self.place(d))/git/blobs/\(sha)"); guard let o = Data(base64Encoded: b["content"]?.string ?? "", options: .ignoreUnknownCharacters) else { throw Panne("github") }; return o
    }
    private func lire(_ d: DepotLointain, _ e: Etat, _ p: String) async throws -> Lecture {
        guard let f = e.f[p] else { return Lecture(e: "absent") }; if f.t > Machine.gros { return Lecture(e: "gros") }; if let l = lus[f.sha] { return l }
        let o = try await octets(d, f.sha), t = String(bytes: o, encoding: .utf8), l = t.flatMap { $0.contains("\0") ? nil : $0 }.map { Lecture(h: $0, s: f.sha) } ?? Lecture(e: "binaire")
        if lus[f.sha] == nil { ordre.append(f.sha) }; lus[f.sha] = l; if ordre.count > 600 { lus[ordre.removeFirst()] = nil }; return l
    }
    /// Six à la fois : GitHub n'aime pas les rafales.
    private func lire(_ d: DepotLointain, _ e: Etat, _ l: [String]) async throws -> [Lecture] {
        var r = [Lecture?](repeating: nil, count: l.count)
        try await withThrowingTaskGroup(of: (Int, Lecture).self) { g in
            var i = 0; while i < min(6, l.count) { let n = i; g.addTask { (n, try await self.lire(d, e, l[n])) }; i += 1 }
            while let (n, x) = try await g.next() { r[n] = x; if i < l.count { let m = i; g.addTask { (m, try await self.lire(d, e, l[m])) }; i += 1 } }
        }
        return r.map { $0 ?? Lecture(e: "absent") }
    }

    public func liste(_ d: DepotLointain) async throws -> Liste { let e = try await etat(d); var l = Liste(); l.l = e.f.map { Fichier(p: $0.key, t: $0.value.t) }.sorted { $0.p < $1.p }; l.plein = e.plein; return l }
    public func lire(_ d: DepotLointain, _ l: [String]) async throws -> [Lecture] { let e = try await etat(d, neuf: false); return try await lire(d, e, l) }
    /// Les mêmes refus que pour un dossier : rien de caché ni de secret ne sort vers une page.
    public func octets(_ d: DepotLointain, page p: String) async throws -> Data {
        guard Depot.correct(p), !Depot.secret(p), !p.split(separator: "/").contains(where: { $0.hasPrefix(".") }) else { throw Panne("chemin") }
        let e = try await etat(d, neuf: false); guard let f = e.f[p] else { throw Panne("absent") }; return try await octets(d, f.sha)
    }
    public func chercher(_ d: DepotLointain, _ t: String) async throws -> [Trouve] {
        guard (2...200).contains(t.count) else { return [] }; let e = try await etat(d, neuf: false); var r: [Trouve] = []
        let l = Self.borner(Depot.lisibles(e.f.map { Fichier(p: $0.key, t: $0.value.t) }.sorted { $0.p < $1.p }))
        for (p, x) in zip(l, try await lire(d, e, l)) {
            guard let h = x.h, h.range(of: t, options: .caseInsensitive) != nil else { continue }
            for (i, y) in h.components(separatedBy: "\n").enumerated() where r.count < 200 && y.range(of: t, options: .caseInsensitive) != nil { r.append(Trouve(p: p, n: i + 1, t: String(y.trimmingCharacters(in: .whitespacesAndNewlines).prefix(160)))) }
        }
        return r
    }
    /// Ce qui se lit d'un coup dans un tel dépôt, sans les fichiers secrets.
    public static func borner(_ l: [Fichier]) -> [String] { var r: [String] = [], n = 0; for f in l where !Depot.secret(f.p) { if r.count >= cherches || n + f.t > poidsCherche { break }; n += f.t; r.append(f.p) }; return r }

    /// Enregistre sur GitHub : une proposition à relire, ou directement sur la branche. Si quelqu'un d'autre a changé un de ces fichiers, rien n'est écrasé : l'erreur « change » dit lesquels.
    public func enregistrer(_ d: DepotLointain, _ message: String, _ l: [Ecriture], direct: Bool, quand: Date = Date()) async throws -> EnvoiGH {
        let e = try await etat(d), g = try await client(), c = Self.place(d); guard !l.isEmpty else { throw Panne("github") }
        let change = l.filter { (e.f[$0.p]?.sha ?? "") != $0.s }.map(\.p); guard change.isEmpty else { throw Panne("change", change.joined(separator: ", ")) }
        defer { etats[d] = nil }
        if e.tete.isEmpty {   // dépôt encore vide : GitHub demande un premier fichier
            var u = ""; for x in l { if let h = x.h { u = try await g.api("\(c)/contents/\(Self.morceau(x.p))", "PUT", ["message": .texte(message), "content": .texte(Data(h.utf8).base64EncodedString()), "branch": .texte(d.b)])["commit"]?["html_url"]?.string ?? u } }
            return EnvoiGH(url: u, direct: true)
        }
        let feuilles: [J] = l.map { x in .objet([("path", .texte(x.p)), ("mode", .texte(e.f[x.p]?.mode ?? "100644")), ("type", "blob"), x.h.map { ("content", .texte($0)) } ?? ("sha", .nul)]) }
        guard let a = try await g.api("\(c)/git/trees", "POST", ["base_tree": .texte(e.base), "tree": .liste(feuilles)])["sha"]?.string else { throw Panne("github") }
        let k = try await g.api("\(c)/git/commits", "POST", ["message": .texte(message), "tree": .texte(a), "parents": .liste([.texte(e.tete)])]); guard let s = k["sha"]?.string else { throw Panne("github") }
        if direct { _ = try await g.api("\(c)/git/refs/heads/\(Self.morceau(d.b))", "PATCH", ["sha": .texte(s), "force": false]); return EnvoiGH(url: k["html_url"]?.string ?? "", direct: true) }
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.timeZone = TimeZone(identifier: "UTC"); f.dateFormat = "yyyyMMddHHmm"; let b = "bob-\(f.string(from: quand))-\(s.prefix(4))"
        _ = try await g.api("\(c)/git/refs", "POST", ["ref": .texte("refs/heads/" + b), "sha": .texte(s)])
        let p = try await g.api("\(c)/pulls", "POST", ["title": .texte(message), "head": .texte(b), "base": .texte(d.b)]); return EnvoiGH(url: p["html_url"]?.string ?? "", direct: false)
    }
}

#if os(macOS)
extension Demande {
    /// Le dépôt GitHub sans dossier dont parle cette demande, ou nil.
    public var lointain: DepotLointain? {
        switch self {
        case .liste(let c), .lire(let c, _), .octets(let c, _), .ecrire(let c, _), .renommer(let c, _, _), .jeter(let c, _), .chercher(let c, _), .racine(let c), .suivi(let c), .git(let c), .base(let c, _), .branche(let c, _, _), .version(let c, _),
             .point(let c), .pointVoir(let c, _), .pointVa(let c, _), .pointLire(let c, _, _), .copies(let c), .copieNeuve(let c, _, _), .copieEtat(let c, _), .copieRetire(let c, _), .origine(let c), .pousser(let c, _), .tirer(let c, _), .courante(let c, _), .secrets(let c): DepotLointain(c)
        default: nil
        }
    }
}

extension Nuage {
    public func repondre(_ q: Demande, _ d: DepotLointain) async throws -> any Sendable {
        switch q {
        case .liste: return try await liste(d)
        case .lire(_, let l): return try await lire(d, l)
        case .base(_, let p): return try await lire(d, [p]).first?.h
        case .octets(_, let p): return try await octets(d, page: p)
        case .chercher(_, let t): return try await chercher(d, t)
        case .racine: return d.chemin
        case .suivi: return false
        case .git: var g = EtatGit(); g.branche = d.b; g.branches = [d.b]; return g
        case .origine: return Optional(d.d)
        case .point: return String?.none
        case .secrets: return [String]()
        case .copieNeuve: throw Panne("sansgit")
        default: throw Panne("lointain")
        }
    }
}
#endif
