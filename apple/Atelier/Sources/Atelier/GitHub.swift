import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

// GitHub : les dépôts, les pull requests et les tickets de la personne. Le Mac parle directement à GitHub, comme docs/js/github.js.

public struct DepotGH: Codable, Hashable, Sendable, Identifiable { public var nom: String, prive: Bool, branche: String; public var id: String { nom }; public var court: String { nom.split(separator: "/").last.map(String.init) ?? nom } }
/// Une pull request ou un ticket, dans une liste.
public struct SujetGH: Codable, Hashable, Sendable, Identifiable {
    public var depot: String, numero: Int, titre: String, auteur: String, dit: String, url: String, demande: Bool, brouillon: Bool, ouvert: Bool
    /// Étiquettes, commentaires, dates (« 2026-01-02T… » : elles se trient telles quelles), personnes à qui c'est confié.
    public var labels: [String] = [], mots = 0, maj = "", cree = "", pour: [String] = [], fusionnee = false
    public var id: String { "\(depot)#\(numero)" }
}
/// Une pull request entière.
public struct DemandeGH: Hashable, Sendable {
    public struct F: Hashable, Sendable, Identifiable { public var p: String, plus: Int, moins: Int, l: [Depot.Ligne]; public var id: String { p } }
    public struct Essai: Hashable, Sendable, Identifiable { public var nom: String, etat: String; public var id: String { nom } }
    public var sujet: SujetGH, de: String, vers: String, tete: String, plus: Int, moins: Int
    /// nil : GitHub ne le sait pas encore.
    public var fusionnable: Bool?, fusionnee: Bool, fichiers: [F], essais: [Essai]
}

public struct GitHub: Sendable {
    public typealias Envoi = @Sendable (URLRequest) async throws -> (Int, Data)
    let cle: String, envoyer: Envoi
    public init(cle: String, envoyer: @escaping Envoi = GitHub.internet) { self.cle = cle; self.envoyer = envoyer }
    public static let internet: Envoi = { q in let (d, r) = try await URLSession.shared.data(for: q); return ((r as? HTTPURLResponse)?.statusCode ?? 0, d) }
    /// Page de GitHub où la personne choisit ses dépôts et obtient sa clé, déjà remplie.
    public static let pageCle = URL(string: "https://github.com/settings/personal-access-tokens/new?name=Working%20Bob&expires_in=366&contents=write&pull_requests=write&issues=read")!
    public static func forme(_ cle: String) -> Bool { R(#"^(gh[a-z]_|github_pat_)\w{20,}$"#).trouve(cle) }
    static func correct(_ d: String) -> Bool { R(#"^[\w.-]+/[\w.-]+$"#).trouve(d) && !d.contains("..") }

    func api(_ chemin: String, _ methode: String = "GET", _ corps: J? = nil) async throws -> J {
        guard let u = URL(string: "https://api.github.com" + chemin) else { throw Panne("chemin") }
        var q = URLRequest(url: u, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 30); q.httpMethod = methode
        q.setValue("application/vnd.github+json", forHTTPHeaderField: "Accept"); q.setValue("Bearer " + cle, forHTTPHeaderField: "Authorization"); q.setValue("WorkingBob", forHTTPHeaderField: "User-Agent")
        if let corps { q.httpBody = Data(corps.ecrit.utf8); q.setValue("application/json", forHTTPHeaderField: "Content-Type") }
        let (n, d) = try await envoyer(q), j = J.lire(String(decoding: d, as: UTF8.self))
        guard 200..<300 ~= n else {
            let dit = ([j?["message"]?.string].compactMap { $0 } + (j?["errors"]?.array ?? []).compactMap { $0["message"]?.string ?? $0.string }).joined(separator: " · ")
            throw Panne(n == 401 ? "cle" : n == 429 || dit.contains("rate limit") ? "attendre" : "github", dit)
        }
        return j ?? .nul
    }
    private func param(_ t: String) -> String { t.addingPercentEncoding(withAllowedCharacters: .alphanumerics.union(.init(charactersIn: "-._~"))) ?? "" }
    private func place(_ d: String) throws -> String { guard Self.correct(d) else { throw Panne("chemin") }; return "/repos/" + d }

    public func compte() async throws -> String { try await api("/user")["login"]?.string ?? "" }
    public func depots() async throws -> [DepotGH] {
        var l: [DepotGH] = []
        for i in 1...3 {
            let p = try await api("/user/repos?sort=pushed&per_page=100&page=\(i)").array ?? []
            l += p.compactMap { x in x["full_name"]?.string.map { DepotGH(nom: $0, prive: x["private"]?.bool ?? false, branche: x["default_branch"]?.string ?? "main") } }
            if p.count < 100 { break }
        }
        return l
    }
    static func sujet(_ x: J, depot: String? = nil) -> SujetGH? {
        guard let n = x["number"]?.int, let d = depot ?? x["repository_url"]?.string.map({ $0.split(separator: "/").suffix(2).joined(separator: "/") }) else { return nil }
        return SujetGH(depot: d, numero: n, titre: x["title"]?.string ?? "", auteur: x["user"]?["login"]?.string ?? "", dit: x["body"]?.string ?? "", url: x["html_url"]?.string ?? "", demande: x["pull_request"] != nil || x["head"] != nil, brouillon: x["draft"]?.bool ?? false, ouvert: x["state"]?.string != "closed",
            labels: (x["labels"]?.array ?? []).compactMap { $0["name"]?.string ?? $0.string }, mots: x["comments"]?.int ?? 0, maj: x["updated_at"]?.string ?? "", cree: x["created_at"]?.string ?? "", pour: (x["assignees"]?.array ?? []).compactMap { $0["login"]?.string }, fusionnee: x["pull_request"]?["merged_at"]?.string != nil)
    }
    /// Les pull requests ou les tickets ouverts qui concernent la personne, ou ceux d'un dépôt.
    public func sujets(demandes: Bool, depot: String? = nil) async throws -> [SujetGH] {
        let q = "is:open is:\(demandes ? "pr" : "issue") " + (depot.map { "repo:" + $0 } ?? "involves:@me")
        return (try await api("/search/issues?sort=updated&order=desc&per_page=60&q=" + param(q))["items"]?.array ?? []).compactMap { Self.sujet($0) }
    }
    /// Tout ce qui est ouvert (ou fermé) dans les dépôts de la personne. GitHub ne mélange pas toujours plusieurs noms dans une demande : une par propriétaire.
    public func suivis(demandes: Bool, fermes: Bool, depots l: [DepotGH]) async throws -> (l: [SujetGH], manque: Bool) {
        var noms: [String] = []; for d in l { let n = String(d.nom.split(separator: "/")[0]); if !noms.contains(n) { noms.append(n) } }
        let miens = Set(l.map { $0.nom.lowercased() }); var r: [SujetGH] = [], total = 0, lus = 0
        for n in noms.prefix(15) {
            let x = try await api("/search/issues?sort=updated&order=desc&per_page=100&q=" + param("is:\(demandes ? "pr" : "issue") is:\(fermes ? "closed" : "open") archived:false user:\(n)")), y = x["items"]?.array ?? []
            total += x["total_count"]?.int ?? y.count; lus += y.count; r += y.compactMap { Self.sujet($0) }
        }
        return (r.filter { l.count >= 300 || miens.contains($0.depot.lowercased()) }, total > lus)
    }
    /// Où en est une pull request : son logo, ses lignes changées, son conflit et la branche visée.
    public func etat(_ d: String, _ n: Int) async throws -> (signe: Signe, plus: Int, moins: Int, conflit: Bool?, vers: String) {
        let x = try await api("\(place(d))/pulls/\(n)"); return (Signe.pr(x), x["additions"]?.int ?? 0, x["deletions"]?.int ?? 0, x["mergeable"]?.bool.map { !$0 }, x["base"]?["ref"]?.string ?? "")
    }
    static func lignes(_ t: String) -> [Depot.Ligne] {
        t.components(separatedBy: "\n").prefix(600).compactMap { l in
            if l.hasPrefix("@@") { return Depot.Ligne("…", "") }; guard let c = l.first, "+- ".contains(c) else { return nil }
            return Depot.Ligne(String(c), String(l.dropFirst()))
        }
    }
    public func demande(_ d: String, _ n: Int) async throws -> DemandeGH {
        let c = try place(d), x = try await api("\(c)/pulls/\(n)"); guard let s = Self.sujet(x, depot: d) else { throw Panne("absent") }
        let f = try await api("\(c)/pulls/\(n)/files?per_page=100").array ?? [], tete = x["head"]?["sha"]?.string ?? ""
        // Une clé peut lire le code sans avoir le droit de lire les essais.
        let e = (try? await api("\(c)/commits/\(tete)/check-runs?per_page=100"))?["check_runs"]?.array ?? []
        return DemandeGH(sujet: s, de: x["head"]?["ref"]?.string ?? "", vers: x["base"]?["ref"]?.string ?? "", tete: tete, plus: x["additions"]?.int ?? 0, moins: x["deletions"]?.int ?? 0, fusionnable: x["mergeable"]?.bool, fusionnee: x["merged"]?.bool ?? false,
            fichiers: f.map { .init(p: $0["filename"]?.string ?? "", plus: $0["additions"]?.int ?? 0, moins: $0["deletions"]?.int ?? 0, l: Self.lignes($0["patch"]?.string ?? "")) },
            essais: e.map { .init(nom: $0["name"]?.string ?? "", etat: $0["conclusion"]?.string ?? "attend") })
    }
    /// Les pull requests ouvertes d'un dépôt, les plus récentes d'abord : leur numéro et leur date.
    public func ouvertes(_ d: String) async throws -> [(n: Int, cree: Date)] {
        (try await api("\(place(d))/pulls?state=open&sort=created&direction=desc&per_page=100").array ?? []).compactMap { x in x["number"]?.int.map { (n: $0, cree: ISO8601DateFormatter().date(from: x["created_at"]?.string ?? "") ?? Date(timeIntervalSince1970: 0)) } }
    }
    /// La pull request ouverte partie d'une branche, ou rien.
    public func demandeDe(_ d: String, branche: String) async throws -> SujetGH? {
        try await api("\(place(d))/pulls?state=open&per_page=1&head=" + param(String(d.split(separator: "/")[0]) + ":" + branche)).array?.first.flatMap { Self.sujet($0, depot: d) }
    }
    public func branches(_ d: String) async throws -> [String] { (try await api("\(place(d))/branches?per_page=100").array ?? []).compactMap { $0["name"]?.string } }
    public func brancheDe(_ d: String) async throws -> String { try await api(place(d))["default_branch"]?.string ?? "main" }
    public func ouvrir(_ d: String, titre: String, dit: String, de: String, vers: String) async throws -> SujetGH {
        guard let s = Self.sujet(try await api("\(place(d))/pulls", "POST", ["title": .texte(titre), "body": .texte(dit), "head": .texte(de), "base": .texte(vers)]), depot: d) else { throw Panne("github") }
        return s
    }
    /// `tete` : la version relue. Si quelqu'un a envoyé autre chose depuis, GitHub refuse.
    public func fusionner(_ d: String, _ n: Int, tete: String, methode: String = "squash") async throws { _ = try await api("\(place(d))/pulls/\(n)/merge", "PUT", ["sha": .texte(tete), "merge_method": .texte(methode)]) }
}
