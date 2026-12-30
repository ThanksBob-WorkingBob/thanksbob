import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

// GitLab, Forgejo, Bitbucket, Azure DevOps, Linear et Jira, à côté de GitHub. Même travail que docs/js/forges.js.
// La clé ne part que vers l'adresse du service, en https, et jamais vers un autre site qui prendrait le relais.

/// Une demande de fusion ou un ticket, dans un de ces services.
public struct SujetForge: Hashable, Sendable, Identifiable {
    public var forge: Forge, depot: String, numero: String, titre: String, auteur: String, dit: String, url: String, demande: Bool, brouillon: Bool, maj: String
    /// De quoi la fusionner : l'adresse chez le service, et la version relue.
    var ref: String, tete: String
    public var id: String { url.isEmpty ? "\(forge.rawValue) \(depot) \(numero)" : url }
}

public enum Forge: String, CaseIterable, Codable, Sendable, Identifiable {
    case gitlab, forgejo, bitbucket, azure, linear, jira
    public var id: String { rawValue }
    public var nom: String { switch self { case .gitlab: "GitLab"; case .forgejo: "Forgejo"; case .bitbucket: "Bitbucket"; case .azure: "Azure DevOps"; case .linear: "Linear"; case .jira: "Jira" } }
    public var demandes: Bool { self != .linear && self != .jira }
    public var tickets: Bool { self != .bitbucket }
    /// L'adresse proposée, là où la personne peut avoir son propre serveur.
    public var adresse: String? { switch self { case .gitlab: "https://gitlab.com"; case .forgejo: "https://codeberg.org"; case .jira: ""; default: nil } }
    public var compte: Bool { self == .bitbucket || self == .jira }
    public var page: URL {
        let t = switch self {
        case .gitlab: "https://gitlab.com/-/user_settings/personal_access_tokens?name=Working+Bob&scopes=api"
        case .forgejo: "https://codeberg.org/user/settings/applications"
        case .azure: "https://dev.azure.com/"
        case .linear: "https://linear.app/settings/account/security"
        case .bitbucket, .jira: "https://id.atlassian.com/manage-profile/security/api-tokens"
        }
        return URL(string: t)!
    }
}

public struct ClientForge: Sendable {
    /// `u` : adresse, ou organisation d'Azure ; `mail` : compte Atlassian.
    public struct Acces: Codable, Equatable, Sendable { public var u: String, mail: String, nom: String; public init(u: String = "", mail: String = "", nom: String = "") { self.u = u; self.mail = mail; self.nom = nom } }
    let f: Forge, a: Acces, cle: String, envoyer: GitHub.Envoi, base: String
    public init(_ f: Forge, _ a: Acces, cle: String, envoyer: @escaping GitHub.Envoi = ClientForge.internet) throws {
        self.f = f; self.a = a; self.cle = cle; self.envoyer = envoyer
        switch f {
        case .gitlab, .forgejo, .jira:
            let t = a.u.trimmingCharacters(in: .whitespacesAndNewlines); guard let u = URL(string: t.contains("://") ? t : "https://" + t), u.scheme == "https", let h = u.host, h.contains("."), u.user == nil else { throw Panne("chemin") }
            base = "https://" + h + (u.port.map { ":\($0)" } ?? "") + (f == .jira ? "" : u.path.hasSuffix("/") ? String(u.path.dropLast()) : u.path)
        case .bitbucket: base = "https://api.bitbucket.org/2.0"
        case .azure: guard R(#"^[\w-]{1,60}$"#).trouve(a.u) else { throw Panne("chemin") }; base = "https://dev.azure.com/" + a.u
        case .linear: base = "https://api.linear.app"
        }
    }
    private final class Garde: NSObject, URLSessionTaskDelegate, @unchecked Sendable {
        func urlSession(_ s: URLSession, task: URLSessionTask, willPerformHTTPRedirection r: HTTPURLResponse, newRequest q: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) { completionHandler(q.url?.scheme == "https" && q.url?.host == task.originalRequest?.url?.host ? q : nil) }
    }
    private static let session = URLSession(configuration: .ephemeral, delegate: Garde(), delegateQueue: nil)
    public static let internet: GitHub.Envoi = { q in let (d, r) = try await session.data(for: q); return ((r as? HTTPURLResponse)?.statusCode ?? 0, d) }

    private func api(_ chemin: String, _ methode: String = "GET", _ corps: J? = nil) async throws -> J {
        guard let u = URL(string: base + chemin) else { throw Panne("chemin") }
        var q = URLRequest(url: u, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 25); q.httpMethod = methode; q.setValue("application/json", forHTTPHeaderField: "Accept"); q.setValue("WorkingBob", forHTTPHeaderField: "User-Agent")
        switch f {
        case .gitlab: q.setValue(cle, forHTTPHeaderField: "PRIVATE-TOKEN")
        case .forgejo: q.setValue("token " + cle, forHTTPHeaderField: "Authorization")
        case .bitbucket, .jira: q.setValue("Basic " + Data("\(a.mail):\(cle)".utf8).base64EncodedString(), forHTTPHeaderField: "Authorization")
        case .azure: q.setValue("Basic " + Data(":\(cle)".utf8).base64EncodedString(), forHTTPHeaderField: "Authorization")
        case .linear: q.setValue(cle, forHTTPHeaderField: "Authorization")
        }
        if let corps { q.httpBody = Data(corps.ecrit.utf8); q.setValue("application/json", forHTTPHeaderField: "Content-Type") }
        let (n, d) = try await envoyer(q); if n == 204 || (200..<300 ~= n && d.isEmpty) { return .nul }
        guard 200..<300 ~= n else { throw Panne([401, 403].contains(n) ? "cle" : n == 429 ? "attendre" : "forge", String(n)) }
        // Une page de connexion à la place d'une réponse : la clé n'est pas bonne.
        guard let j = J.lire(String(decoding: d, as: UTF8.self)) else { throw Panne("cle") }; if f == .linear, j["errors"] != nil { throw Panne("cle") }; return j
    }
    private func e(_ t: String) -> String { t.addingPercentEncoding(withAllowedCharacters: .alphanumerics.union(.init(charactersIn: "-._~"))) ?? "" }
    private static func uniques(_ l: [SujetForge]) -> [SujetForge] { var vus = Set<String>(); return l.filter { vus.insert($0.id).inserted }.sorted { $0.maj > $1.maj } }
    /// Plusieurs questions à la fois. Un dépôt qui ne répond pas n'empêche pas de voir les autres ; une clé refusée arrête tout.
    private func ensemble(_ l: [String]) async throws -> [(String, J)] {
        try await withThrowingTaskGroup(of: (String, J)?.self) { g in
            var r: [(String, J)] = [], reste = l[...]
            func un() { guard let p = reste.popFirst() else { return }; g.addTask { do { return (p, try await api(p)) } catch let x as Panne where x.code != "cle" { return nil } } }
            for _ in 0..<5 { un() }; while let x = try await g.next() { if let x { r.append(x) }; un() }; return r
        }
    }

    public func moi() async throws -> String {
        switch f {
        case .gitlab: return try await api("/api/v4/user")["username"]?.string ?? ""
        case .forgejo: return try await api("/api/v1/user")["login"]?.string ?? ""
        case .bitbucket: let u = try await api("/user"); return u["nickname"]?.string ?? u["display_name"]?.string ?? ""
        case .azure: _ = try await projets(); return a.u
        case .linear: return try await linear("{viewer{displayName}}")["viewer"]?["displayName"]?.string ?? ""
        case .jira: return try await api("/rest/api/3/myself")["displayName"]?.string ?? ""
        }
    }
    private func projets() async throws -> [String] { (try await api("/_apis/projects?api-version=7.1&$top=50")["value"]?.array ?? []).compactMap { $0["name"]?.string } }
    private func linear(_ q: String) async throws -> J { try await api("/graphql", "POST", ["query": .texte(q)])["data"] ?? .nul }
    private func un(_ x: J, _ d: String, _ n: String?, _ t: String?, _ qui: String?, _ dit: String?, _ url: String?, demande: Bool, brouillon: Bool = false, maj: String?, ref: String = "", tete: String = "") -> SujetForge {
        // Une adresse qui n'est pas du web ne s'ouvre pas.
        SujetForge(forge: f, depot: d, numero: n ?? "", titre: t ?? "", auteur: qui ?? "", dit: dit ?? "", url: url?.hasPrefix("https://") == true ? url! : "", demande: demande, brouillon: brouillon, maj: maj ?? "", ref: ref, tete: tete)
    }
    /// Ce qui est ouvert et concerne la personne.
    public func sujets(demandes: Bool) async throws -> [SujetForge] {
        switch f {
        case .gitlab:
            let quoi = demandes ? "merge_requests" : "issues", pj = (try await api("/api/v4/projects?membership=true&archived=false&simple=true&order_by=last_activity_at&per_page=20").array ?? []).compactMap { $0["id"]?.int }
            let l = try await ensemble(["created_by_me", "assigned_to_me"].map { "/api/v4/\(quoi)?scope=\($0)&state=opened&per_page=50" } + pj.map { "/api/v4/projects/\($0)/\(quoi)?state=opened&per_page=50" })
            return Self.uniques(l.flatMap { $0.1.array ?? [] }.map { x in
                let n = x["iid"]?.int ?? 0, d = (x["references"]?["full"]?.string ?? "").split(whereSeparator: { "!#".contains($0) }).first.map(String.init) ?? "GitLab"
                return un(x, d, String(n), x["title"]?.string, x["author"]?["username"]?.string, x["description"]?.string, x["web_url"]?.string, demande: demandes, brouillon: x["draft"]?.bool ?? false, maj: x["updated_at"]?.string, ref: "/api/v4/projects/\(x["project_id"]?.int ?? 0)/merge_requests/\(n)/merge", tete: x["sha"]?.string ?? "")
            })
        case .forgejo:
            let l = try await ensemble(["created", "assigned", "mentioned"].map { "/api/v1/repos/issues/search?type=\(demandes ? "pulls" : "issues")&state=open&limit=50&\($0)=true" } + (demandes ? ["/api/v1/repos/issues/search?type=pulls&state=open&limit=50&review_requested=true"] : []))
            return Self.uniques(l.flatMap { $0.1.array ?? [] }.map { x in
                let n = x["number"]?.int ?? 0, d = x["repository"]?["full_name"]?.string ?? "", t = x["title"]?.string ?? ""
                return un(x, d, String(n), t, x["user"]?["login"]?.string, x["body"]?.string, x["html_url"]?.string, demande: demandes, brouillon: R(#"^(wip:|\[wip\]|draft:)"#).trouve(t), maj: x["updated_at"]?.string, ref: "/api/v1/repos/\(d.split(separator: "/").map { e(String($0)) }.joined(separator: "/"))/pulls/\(n)/merge")
            })
        case .bitbucket:
            guard demandes else { return [] }
            let ws = (try await api("/user/workspaces?pagelen=50")["values"]?.array ?? []).compactMap { $0["workspace"]?["slug"]?.string }
            let reps = try await ensemble(ws.map { "/repositories/\(e($0))?role=member&sort=-updated_on&pagelen=25" }).flatMap { $0.1["values"]?.array ?? [] }.compactMap { $0["full_name"]?.string }.filter(GitHub.correct)
            return Self.uniques(try await ensemble(reps.map { "/repositories/\($0)/pullrequests?pagelen=50&state=OPEN" }).flatMap { p, j in
                (j["values"]?.array ?? []).map { x in
                    let n = x["id"]?.int ?? 0, d = p.components(separatedBy: "/pullrequests")[0]
                    return un(x, String(d.dropFirst("/repositories/".count)), String(n), x["title"]?.string, x["author"]?["display_name"]?.string, x["description"]?.string, x["links"]?["html"]?["href"]?.string, demande: true, brouillon: x["draft"]?.bool ?? false, maj: x["updated_on"]?.string, ref: d + "/pullrequests/\(n)/merge")
                }
            })
        case .azure:
            if demandes {
                return Self.uniques(try await ensemble(try await projets().map { "/\(e($0))/_apis/git/pullrequests?searchCriteria.status=active&$top=50&api-version=7.1" }).flatMap { $0.1["value"]?.array ?? [] }.map { x in
                    let n = x["pullRequestId"]?.int ?? 0, r = x["repository"], p = r?["project"]?["name"]?.string ?? "", nom = r?["name"]?.string ?? ""
                    return un(x, p + "/" + nom, String(n), x["title"]?.string, x["createdBy"]?["displayName"]?.string, x["description"]?.string, "\(base)/\(e(p))/_git/\(e(nom))/pullrequest/\(n)", demande: true, brouillon: x["isDraft"]?.bool ?? false, maj: x["creationDate"]?.string, ref: "/\(e(p))/_apis/git/repositories/\(e(r?["id"]?.string ?? ""))/pullrequests/\(n)?api-version=7.1", tete: x["lastMergeSourceCommit"]?["commitId"]?.string ?? "")
                })
            }
            let q: J = ["query": "SELECT [System.Id] FROM WorkItems WHERE [System.State] NOT IN ('Closed', 'Done', 'Removed', 'Completed') ORDER BY [System.ChangedDate] DESC"]
            let ids = (try await api("/_apis/wit/wiql?$top=100&api-version=7.1", "POST", q)["workItems"]?.array ?? []).compactMap { $0["id"]?.int }.prefix(100); if ids.isEmpty { return [] }
            return (try await api("/_apis/wit/workitems?ids=\(ids.map(String.init).joined(separator: ","))&fields=System.Title,System.TeamProject,System.CreatedBy,System.ChangedDate,System.Description&api-version=7.1")["value"]?.array ?? []).map { y in
                let x = y["fields"], n = y["id"]?.int ?? 0, p = x?["System.TeamProject"]?.string ?? ""; let d = (x?["System.Description"]?.string ?? "").replacingOccurrences(of: "<[^>]+>", with: " ", options: .regularExpression)
                return un(y, p, String(n), x?["System.Title"]?.string, x?["System.CreatedBy"]?["displayName"]?.string, d, "\(base)/\(e(p))/_workitems/edit/\(n)", demande: false, maj: x?["System.ChangedDate"]?.string)
            }
        case .linear:
            guard !demandes else { return [] }
            let l = try await linear("{issues(first:100,orderBy:updatedAt,filter:{state:{type:{nin:[\"completed\",\"canceled\"]}}}){nodes{identifier title description url updatedAt creator{displayName} team{name}}}}")
            return (l["issues"]?["nodes"]?.array ?? []).map { x in un(x, x["team"]?["name"]?.string ?? "Linear", x["identifier"]?.string, x["title"]?.string, x["creator"]?["displayName"]?.string, x["description"]?.string, x["url"]?.string, demande: false, maj: x["updatedAt"]?.string) }
        case .jira:
            guard !demandes else { return [] }
            let l = try await api("/rest/api/3/search/jql?maxResults=100&fields=summary,project,creator,updated,description&jql=" + e("statusCategory != Done AND updated >= -365d ORDER BY updated DESC"))
            return (l["issues"]?.array ?? []).map { y in let x = y["fields"], k = y["key"]?.string ?? ""; return un(y, x?["project"]?["name"]?.string ?? "Jira", k, x?["summary"]?.string, x?["creator"]?["displayName"]?.string, Self.texte(x?["description"]), base + "/browse/" + e(k), demande: false, maj: x?["updated"]?.string) }
        }
    }
    /// Le texte d'une description de Jira, rangée en morceaux.
    static func texte(_ j: J?) -> String {
        guard let j else { return "" }; if let t = j.string { return t }
        let d = (j["content"]?.array ?? []).map { texte($0) }.joined(); return (j["text"]?.string ?? "") + d + (["paragraph", "heading", "listItem", "codeBlock", "hardBreak"].contains(j["type"]?.string ?? "") ? "\n" : "")
    }
    /// Fusionne ce que la personne a vu : si la version a changé entre-temps, le service refuse.
    public func fusionner(_ s: SujetForge) async throws {
        guard s.demande, s.forge == f, !s.ref.isEmpty else { throw Panne("chemin") }
        switch f {
        case .gitlab: var c: J = ["squash": true]; if !s.tete.isEmpty { c["sha"] = .texte(s.tete) }; _ = try await api(s.ref, "PUT", c)
        case .forgejo:
            let d = try await api(String(s.ref.dropLast("/merge".count))); var c: J = ["Do": "squash"]; if let h = d["head"]?["sha"]?.string { c["head_commit_id"] = .texte(h) }; _ = try await api(s.ref, "POST", c)
        case .bitbucket: _ = try await api(s.ref, "POST", ["type": "pullrequest_merge_parameters", "merge_strategy": "squash"])
        case .azure: _ = try await api(s.ref, "PATCH", ["status": "completed", "lastMergeSourceCommit": ["commitId": .texte(s.tete)], "completionOptions": ["mergeStrategy": "squash"]])
        case .linear, .jira: throw Panne("chemin")
        }
    }
}
