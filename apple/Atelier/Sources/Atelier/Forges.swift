import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

// GitLab, Forgejo, Bitbucket, Azure DevOps, GitCafe, TanStack Source, Cursor Origin, Linear et Jira, à côté de GitHub. Même travail que docs/js/forges.js.
// La clé ne part que vers l'adresse du service, en https, et jamais vers un autre site qui prendrait le relais.

/// Une demande de fusion ou un ticket, dans un de ces services.
public struct SujetForge: Hashable, Sendable, Identifiable {
    public var forge: Forge, depot: String, numero: String, titre: String, auteur: String, dit: String, url: String, demande: Bool, brouillon: Bool, maj: String
    public var ferme = false, fusion = false
    /// De quoi la fusionner : l'adresse chez le service, et la version relue.
    var ref: String, tete: String
    public var id: String { url.isEmpty ? "\(forge.rawValue) \(depot) \(numero)" : url }
}

public enum Forge: String, CaseIterable, Codable, Sendable, Identifiable {
    case gitlab, bitbucket, azure, forgejo, bitbucketdc, gitcafe, tanstack, origin, linear, jira
    public var id: String { rawValue }
    public var nom: String { switch self { case .gitlab: "GitLab"; case .forgejo: "Forgejo"; case .bitbucket: "Bitbucket"; case .azure: "Azure DevOps"; case .bitbucketdc: "Bitbucket Data Center"; case .gitcafe: "GitCafe"; case .tanstack: "TanStack Source"; case .origin: "Cursor Origin"; case .linear: "Linear"; case .jira: "Jira" } }
    public var demandes: Bool { self != .linear && self != .jira }
    public var tickets: Bool { ![.bitbucket, .bitbucketdc, .origin].contains(self) }
    /// Cursor Origin passe par son propre outil, avec le compte déjà connecté : aucune clé à copier.
    public var outil: Bool { self == .origin }
    /// L'adresse proposée, là où la personne peut avoir son propre serveur.
    public var adresse: String? { switch self { case .gitlab: "https://gitlab.com"; case .forgejo: "https://codeberg.org"; case .jira, .bitbucketdc: ""; default: nil } }
    public var compte: Bool { self == .bitbucket || self == .jira }
    public var page: URL {
        let t = switch self {
        case .gitlab: "https://gitlab.com/-/user_settings/personal_access_tokens?name=Working+Bob&scopes=api"
        case .forgejo: "https://codeberg.org/user/settings/applications"
        case .azure: "https://dev.azure.com/"
        case .linear: "https://linear.app/settings/account/security"
        case .bitbucketdc: "https://confluence.atlassian.com/bitbucketserver/http-access-tokens-939515499.html"
        case .gitcafe: "https://git.cafe/settings/tokens"
        case .tanstack: "https://source.tanstack.com/settings/tokens"
        case .origin: "https://cursor.com/docs/origin/cli"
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
        case .gitlab, .forgejo, .jira, .bitbucketdc:
            let t = a.u.trimmingCharacters(in: .whitespacesAndNewlines); guard let u = URL(string: t.contains("://") ? t : "https://" + t), u.scheme == "https", let h = u.host, h.contains("."), u.user == nil else { throw Panne("chemin") }
            base = "https://" + h + (u.port.map { ":\($0)" } ?? "") + (f == .jira ? "" : u.path.hasSuffix("/") ? String(u.path.dropLast()) : u.path)
        case .bitbucket: base = "https://api.bitbucket.org/2.0"
        case .azure: guard R(#"^[\w-]{1,60}$"#).trouve(a.u) else { throw Panne("chemin") }; base = "https://dev.azure.com/" + a.u
        case .linear: base = "https://api.linear.app"
        case .gitcafe: base = "https://git.cafe/api"
        case .tanstack: base = "https://source.tanstack.com/api/v1"
        case .origin: base = "https://origin.cursor.com"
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
        case .bitbucketdc: q.setValue("Bearer " + cle, forHTTPHeaderField: "Authorization"); if corps != nil { q.setValue("no-check", forHTTPHeaderField: "X-Atlassian-Token") }
        case .gitcafe, .tanstack: q.setValue("Bearer " + cle, forHTTPHeaderField: "Authorization")
        case .origin: break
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
        case .bitbucketdc: let j = try await api("/rest/api/latest/dashboard/pull-requests?limit=1&role=AUTHOR"); return j["values"]?.array?.first?["author"]?["user"]?["displayName"]?.string ?? "Bitbucket"
        case .gitcafe: return try await api("/auth/principal")["handle"]?.string ?? ""
        case .tanstack: let u = try await api("/user"); return u["username"]?.string ?? u["login"]?.string ?? u["name"]?.string ?? ""
        case .origin: _ = try await espaces(); return "Cursor"
        case .linear: return try await linear("{viewer{displayName}}")["viewer"]?["displayName"]?.string ?? ""
        case .jira: return try await api("/rest/api/3/myself")["displayName"]?.string ?? ""
        }
    }
    private func espaces() async throws -> [String] { (try await api("/namespaces?pageSize=50")["namespaces"]?.array ?? []).compactMap { $0["namespace"]?["slug"]?.string }.filter { R(#"^[\w-][\w.-]*$"#).trouve($0) } }
    /// Une date en millisecondes, écrite comme les autres.
    private static func date(_ j: J?) -> String? { guard let j else { return nil }; if let t = j.string { return t }; return Double(j.ecrit).map { ISO8601DateFormatter().string(from: Date(timeIntervalSince1970: $0 / 1000)) } }
    /// Cursor Origin : la demande à faire à son outil. Trois seulement : les espaces, une recherche, une fusion.
    public static func outil(_ q: URLRequest) -> [String]? {
        guard let u = q.url, let c = URLComponents(url: u, resolvingAgainstBaseURL: false) else { return nil }; let p = c.percentEncodedPath + (c.percentEncodedQuery.map { "?" + $0 } ?? "")
        guard let b = q.httpBody else { return q.httpMethod == "GET" && R(#"^/(namespaces\?pageSize=\d+|search/pulls\?[\w=&%.~!'()*-]+)$"#).trouve(p) ? ["api", "-X", "GET", p] : nil }
        guard R(#"^/repos/[\w-][\w.-]*/[\w-][\w.-]*/pulls/\d+/merge$"#).trouve(p), let j = J.lire(String(decoding: b, as: UTF8.self)), let m = j["mergeMethod"]?.string, ["merge", "squash"].contains(m) else { return nil }
        guard let h = j["expectedHeadSha"]?.string else { return ["api", "-X", "POST", p, "-f", "mergeMethod=" + m] }
        return R("^[0-9a-f]{40,64}$").trouve(h) ? ["api", "-X", "POST", p, "-f", "mergeMethod=" + m, "-f", "expectedHeadSha=" + h] : nil
    }
    /// Ce que l'outil a répondu, comme une réponse du web.
    public static func rendu(_ r: Rendu) -> (Int, Data) {
        if r.code == 0 { return (200, r.sortie) }; if R(#"(?i)log ?in|sign ?in|unauthenticated|\b401\b"#).trouve(r.erreur) { return (401, Data()) }
        return (R(#"\b([45]\d\d)\b"#).parts(r.erreur).flatMap { Int($0[1]) } ?? 400, Data())
    }
    private func gitcafe(_ suite: String) async throws -> [(String, J)] {
        let r = (try await api("/repos?affiliation=member&sort=updated&limit=25")["items"]?.array ?? []).filter { $0["archivedAt"]?.string == nil }.map { "/repos/\(e($0["owner"]?.string ?? ""))/\(e($0["name"]?.string ?? ""))" }
        return try await ensemble(r.map { $0 + suite }).flatMap { p, j in (j["items"]?.array ?? []).map { (String(p.dropLast(suite.count)), $0) } }
    }
    private func projets() async throws -> [String] { (try await api("/_apis/projects?api-version=7.1&$top=50")["value"]?.array ?? []).compactMap { $0["name"]?.string } }
    private func linear(_ q: String) async throws -> J { try await api("/graphql", "POST", ["query": .texte(q)])["data"] ?? .nul }
    private func un(_ x: J, _ d: String, _ n: String?, _ t: String?, _ qui: String?, _ dit: String?, _ url: String?, demande: Bool, brouillon: Bool = false, maj: String?, ref: String = "", tete: String = "", ferme: Bool = false, fusion: Bool = false) -> SujetForge {
        // Une adresse qui n'est pas du web ne s'ouvre pas.
        SujetForge(forge: f, depot: d, numero: n ?? "", titre: t ?? "", auteur: qui ?? "", dit: dit ?? "", url: url?.hasPrefix("https://") == true ? url! : "", demande: demande, brouillon: brouillon, maj: maj ?? "", ferme: ferme, fusion: fusion, ref: ref, tete: tete)
    }
    /// Ce qui concerne la personne : ouvert, ou déjà fini.
    public func sujets(demandes: Bool, ferme: Bool = false) async throws -> [SujetForge] {
        switch f {
        case .bitbucketdc:
            guard demandes else { return [] }
            return Self.uniques(try await ensemble(["AUTHOR", "REVIEWER", "PARTICIPANT"].flatMap { q in (ferme ? ["MERGED", "DECLINED"] : ["OPEN"]).map { "/rest/api/latest/dashboard/pull-requests?limit=100&role=\(q)&state=\($0)" } }).flatMap { $0.1["values"]?.array ?? [] }.map { x in
                let r = x["toRef"]?["repository"], p = r?["project"]?["key"]?.string ?? "", s = r?["slug"]?.string ?? "", n = x["id"]?.int ?? 0, v = x["version"]?.int ?? 0, url = x["links"]?["self"]?.array?.first?["href"]?.string
                return un(x, p + "/" + s, String(n), x["title"]?.string, x["author"]?["user"]?["displayName"]?.string, x["description"]?.string, url, demande: true, brouillon: x["draft"]?.bool ?? false, maj: Self.date(x["updatedDate"]), ref: "/rest/api/latest/projects/\(e(p))/repos/\(e(s))/pull-requests/\(n)/merge?version=\(v)", ferme: ferme, fusion: x["state"]?.string == "MERGED")
            })
        case .gitcafe:
            let l = try await (demandes ? (ferme ? ["merged", "closed"] : ["open"]) : [ferme ? "closed" : "open"]).asyncReunir { try await self.gitcafe(demandes ? "/pulls/?state=\($0)&limit=50" : "/issues/?statuses=\($0)&limit=50") }
            return Self.uniques(l.map { r, x in
                let n = x["number"]?.int ?? 0, d = String(r.dropFirst("/repos/".count)), a = x["author"]
                return un(x, d.removingPercentEncoding ?? d, String(n), x["title"]?.string, a?["handle"]?.string ?? a?["login"]?.string, x["body"]?.string, "https://git.cafe/\(d)/\(demandes ? "pull" : "issues")/\(n)", demande: demandes, brouillon: x["draft"]?.bool ?? false, maj: Self.date(x["updatedAt"]), ref: r + "/pulls/\(n)", ferme: ferme, fusion: x["state"]?.string == "merged")
            })
        case .tanstack:
            let nom = try await moi(), sorte = demandes ? "pull" : "issue", roles = ["assigned", "mentioned", "author"] + (demandes ? ["review-requested"] : [])
            var l: [String: SujetForge] = [:]
            for (p, j) in try await ensemble(roles.map { "/user/items?role=\($0)&kind=\(sorte)&state=\(ferme ? "closed" : "open")&limit=100" }) {
                for x in j["items"]?.array ?? [] {
                    let r = x["repo"], brut = r?.string ?? r?["fullName"]?.string ?? [r?["owner"]?.string, r?["name"]?.string].compactMap { $0 }.joined(separator: "/"), d = brut.hasPrefix("@") ? String(brut.dropFirst()) : brut, n = x["number"]?.int ?? 0
                    let u = x["url"]?.string ?? "/@\(d)/\(demandes ? "pulls" : "issues")/\(n)", url = u.hasPrefix("/") ? "https://source.tanstack.com" + u : u
                    var s = l[url] ?? un(x, d, String(n), x["title"]?.string, "", x["body"]?.string, url, demande: demandes, brouillon: x["draft"]?.bool ?? false, maj: Self.date(x["updatedAt"]), ref: "/repos/\(d)/pulls/\(n)/merge", ferme: x["state"]?.string != "open", fusion: x["state"]?.string == "merged")
                    if p.contains("role=author") { s.auteur = nom }; l[url] = s
                }
            }
            return Self.uniques(Array(l.values))
        case .origin:
            guard demandes else { return [] }
            return Self.uniques(try await ensemble(try await espaces().map { "/search/pulls?pageSize=100&q=" + e("org:\($0) is:\(ferme ? "closed" : "open")") }).flatMap { $0.1["pullRequests"]?.array ?? [] }.map { x in
                let u = x["webUrl"]?.string ?? "", d = R(#"/codebase/([^/]+/[^/]+)/pull/"#).parts(u)?[1] ?? "", n = x["number"]?.int ?? Int(x["number"]?.string ?? "") ?? 0, a = x["author"]
                return un(x, d, String(n), x["title"]?.string, a?["user"]?["email"]?.string ?? a?["app"]?["name"]?.string, x["body"]?.string, u, demande: true, brouillon: x["draft"]?.bool ?? false, maj: Self.date(x["updatedAt"]), ref: "/repos/\(d)/pulls/\(n)/merge", tete: x["head"]?["sha"]?.string ?? "", ferme: x["state"]?.string != "open", fusion: x["merged"]?.bool ?? false)
            })
        case .gitlab:
            let quoi = demandes ? "merge_requests" : "issues", pj = (try await api("/api/v4/projects?membership=true&archived=false&simple=true&order_by=last_activity_at&per_page=20").array ?? []).compactMap { $0["id"]?.int }
            let etats = !ferme ? ["opened"] : demandes ? ["merged", "closed"] : ["closed"], ou = ["created_by_me", "assigned_to_me"].map { "/api/v4/\(quoi)?scope=\($0)" } + pj.map { "/api/v4/projects/\($0)/\(quoi)?" }
            let l = try await ensemble(ou.flatMap { o in etats.map { o + (o.hasSuffix("?") ? "" : "&") + "state=\($0)&per_page=50" } })
            return Self.uniques(l.flatMap { $0.1.array ?? [] }.map { x in
                let n = x["iid"]?.int ?? 0, d = (x["references"]?["full"]?.string ?? "").split(whereSeparator: { "!#".contains($0) }).first.map(String.init) ?? "GitLab"
                return un(x, d, String(n), x["title"]?.string, x["author"]?["username"]?.string, x["description"]?.string, x["web_url"]?.string, demande: demandes, brouillon: x["draft"]?.bool ?? false, maj: x["updated_at"]?.string, ref: "/api/v4/projects/\(x["project_id"]?.int ?? 0)/merge_requests/\(n)/merge", tete: x["sha"]?.string ?? "", ferme: ferme, fusion: x["state"]?.string == "merged")
            })
        case .forgejo:
            let l = try await ensemble(["created", "assigned", "mentioned"].map { "/api/v1/repos/issues/search?type=\(demandes ? "pulls" : "issues")&state=\(ferme ? "closed" : "open")&limit=50&\($0)=true" } + (demandes ? ["/api/v1/repos/issues/search?type=pulls&state=\(ferme ? "closed" : "open")&limit=50&review_requested=true"] : []))
            return Self.uniques(l.flatMap { $0.1.array ?? [] }.map { x in
                let n = x["number"]?.int ?? 0, d = x["repository"]?["full_name"]?.string ?? "", t = x["title"]?.string ?? ""
                return un(x, d, String(n), t, x["user"]?["login"]?.string, x["body"]?.string, x["html_url"]?.string, demande: demandes, brouillon: R(#"^(wip:|\[wip\]|draft:)"#).trouve(t), maj: x["updated_at"]?.string, ref: "/api/v1/repos/\(d.split(separator: "/").map { e(String($0)) }.joined(separator: "/"))/pulls/\(n)/merge", ferme: ferme, fusion: x["pull_request"]?["merged"]?.bool ?? false)
            })
        case .bitbucket:
            guard demandes else { return [] }
            let ws = (try await api("/user/workspaces?pagelen=50")["values"]?.array ?? []).compactMap { $0["workspace"]?["slug"]?.string }
            let reps = try await ensemble(ws.map { "/repositories/\(e($0))?role=member&sort=-updated_on&pagelen=25" }).flatMap { $0.1["values"]?.array ?? [] }.compactMap { $0["full_name"]?.string }.filter(GitHub.correct)
            return Self.uniques(try await ensemble(reps.map { "/repositories/\($0)/pullrequests?pagelen=50&\(ferme ? "state=MERGED&state=DECLINED" : "state=OPEN")" }).flatMap { p, j in
                (j["values"]?.array ?? []).map { x in
                    let n = x["id"]?.int ?? 0, d = p.components(separatedBy: "/pullrequests")[0]
                    return un(x, String(d.dropFirst("/repositories/".count)), String(n), x["title"]?.string, x["author"]?["display_name"]?.string, x["description"]?.string, x["links"]?["html"]?["href"]?.string, demande: true, brouillon: x["draft"]?.bool ?? false, maj: x["updated_on"]?.string, ref: d + "/pullrequests/\(n)/merge", ferme: ferme, fusion: x["state"]?.string == "MERGED")
                }
            })
        case .azure:
            if demandes {
                return Self.uniques(try await ensemble(try await projets().map { "/\(e($0))/_apis/git/pullrequests?searchCriteria.status=\(ferme ? "completed" : "active")&$top=50&api-version=7.1" }).flatMap { $0.1["value"]?.array ?? [] }.map { x in
                    let n = x["pullRequestId"]?.int ?? 0, r = x["repository"], p = r?["project"]?["name"]?.string ?? "", nom = r?["name"]?.string ?? ""
                    return un(x, p + "/" + nom, String(n), x["title"]?.string, x["createdBy"]?["displayName"]?.string, x["description"]?.string, "\(base)/\(e(p))/_git/\(e(nom))/pullrequest/\(n)", demande: true, brouillon: x["isDraft"]?.bool ?? false, maj: x["closedDate"]?.string ?? x["creationDate"]?.string, ref: "/\(e(p))/_apis/git/repositories/\(e(r?["id"]?.string ?? ""))/pullrequests/\(n)?api-version=7.1", tete: x["lastMergeSourceCommit"]?["commitId"]?.string ?? "", ferme: ferme, fusion: ferme)
                })
            }
            let q: J = ["query": .texte("SELECT [System.Id] FROM WorkItems WHERE [System.State] \(ferme ? "IN" : "NOT IN") ('Closed', 'Done', 'Removed', 'Completed') ORDER BY [System.ChangedDate] DESC")]
            let ids = (try await api("/_apis/wit/wiql?$top=100&api-version=7.1", "POST", q)["workItems"]?.array ?? []).compactMap { $0["id"]?.int }.prefix(100); if ids.isEmpty { return [] }
            return (try await api("/_apis/wit/workitems?ids=\(ids.map(String.init).joined(separator: ","))&fields=System.Title,System.TeamProject,System.CreatedBy,System.ChangedDate,System.Description&api-version=7.1")["value"]?.array ?? []).map { y in
                let x = y["fields"], n = y["id"]?.int ?? 0, p = x?["System.TeamProject"]?.string ?? ""; let d = (x?["System.Description"]?.string ?? "").replacingOccurrences(of: "<[^>]+>", with: " ", options: .regularExpression)
                return un(y, p, String(n), x?["System.Title"]?.string, x?["System.CreatedBy"]?["displayName"]?.string, d, "\(base)/\(e(p))/_workitems/edit/\(n)", demande: false, maj: x?["System.ChangedDate"]?.string, ferme: ferme)
            }
        case .linear:
            guard !demandes else { return [] }
            let l = try await linear("{issues(first:100,orderBy:updatedAt,filter:{state:{type:{\(ferme ? "in" : "nin"):[\"completed\",\"canceled\"]}}}){nodes{identifier title description url updatedAt creator{displayName} team{name}}}}")
            return (l["issues"]?["nodes"]?.array ?? []).map { x in un(x, x["team"]?["name"]?.string ?? "Linear", x["identifier"]?.string, x["title"]?.string, x["creator"]?["displayName"]?.string, x["description"]?.string, x["url"]?.string, demande: false, maj: x["updatedAt"]?.string, ferme: ferme) }
        case .jira:
            guard !demandes else { return [] }
            let l = try await api("/rest/api/3/search/jql?maxResults=100&fields=summary,project,creator,updated,description&jql=" + e("statusCategory \(ferme ? "=" : "!=") Done AND updated >= -365d ORDER BY updated DESC"))
            return (l["issues"]?.array ?? []).map { y in let x = y["fields"], k = y["key"]?.string ?? ""; return un(y, x?["project"]?["name"]?.string ?? "Jira", k, x?["summary"]?.string, x?["creator"]?["displayName"]?.string, Self.texte(x?["description"]), base + "/browse/" + e(k), demande: false, maj: x?["updated"]?.string, ferme: ferme) }
        }
    }
    /// Le texte d'une description de Jira, rangée en morceaux.
    static func texte(_ j: J?) -> String {
        guard let j else { return "" }; if let t = j.string { return t }
        let d = (j["content"]?.array ?? []).map { texte($0) }.joined(); return (j["text"]?.string ?? "") + d + (["paragraph", "heading", "listItem", "codeBlock", "hardBreak"].contains(j["type"]?.string ?? "") ? "\n" : "")
    }
    /// Fusionne ce que la personne a vu : si la version a changé entre-temps, le service refuse.
    public func fusionner(_ s: SujetForge, methode m: String = "squash") async throws {
        guard s.demande, s.forge == f, !s.ref.isEmpty else { throw Panne("chemin") }
        switch f {
        case .gitlab: var c: J = ["squash": m == "squash" ? true : false]; if !s.tete.isEmpty { c["sha"] = .texte(s.tete) }; _ = try await api(s.ref, "PUT", c)
        case .forgejo:
            let d = try await api(String(s.ref.dropLast("/merge".count))); var c: J = ["Do": .texte(["squash", "rebase"].contains(m) ? m : "merge")]; if let h = d["head"]?["sha"]?.string { c["head_commit_id"] = .texte(h) }; _ = try await api(s.ref, "POST", c)
        case .bitbucket: _ = try await api(s.ref, "POST", ["type": "pullrequest_merge_parameters", "merge_strategy": .texte(["squash": "squash", "rebase": "rebase_fast_forward"][m] ?? "merge_commit")])
        case .azure: _ = try await api(s.ref, "PATCH", ["status": "completed", "lastMergeSourceCommit": ["commitId": .texte(s.tete)], "completionOptions": ["mergeStrategy": .texte(["squash", "rebase"].contains(m) ? m : "noFastForward")]])
        case .bitbucketdc: _ = try await api(s.ref, "POST", m == "squash" ? ["strategyId": "squash"] : m == "rebase" ? ["strategyId": "rebase-ff-only"] : [:])
        // GitCafe veut savoir exactement ce qui est fusionné : la version, la tête et la base du moment.
        case .gitcafe:
            let x = try await api(s.ref + "/status"), q: J = ["requestId": .texte(UUID().uuidString.lowercased()), "expectedVersion": x["version"] ?? .nul, "headOid": x["headOid"] ?? .nul, "baseOid": x["baseOid"] ?? .nul, "strategy": .texte(m)]
            if try await api(s.ref + "/merge", "POST", q)["state"]?.string == "failed" { throw Panne("forge", "409") }
        case .tanstack: _ = try await api(s.ref, "PUT", ["merge_method": .texte(m)])
        case .origin: var c: J = ["mergeMethod": .texte(m == "squash" ? "squash" : "merge")]; if !s.tete.isEmpty { c["expectedHeadSha"] = .texte(s.tete) }; _ = try await api(s.ref, "POST", c)
        case .linear, .jira: throw Panne("chemin")
        }
    }
}

private extension Array {
    func asyncReunir<T>(_ f: (Element) async throws -> [T]) async rethrows -> [T] { var r: [T] = []; for x in self { r += try await f(x) }; return r }
}

/// Les questions posées à la fin d'un plan, avec leurs réponses proposées. Même règle que docs/js/ensemble.js.
public struct QuestionPlan: Codable, Hashable, Sendable {
    public var q: String, o: [String]
    public init(q: String, o: [String]) { self.q = q; self.o = o }
    /// Le plan sans elles, puis les questions.
    public static func lire(_ t: String) -> (t: String, q: [QuestionPlan]) {
        let bloc = R("```questions[ \\t]*\\n([\\s\\S]*?)\\n?```"); guard let m = bloc.parts(t) else { return (R("```questions[\\s\\S]*$").remplacer(t, par: "").trimmingCharacters(in: .whitespacesAndNewlines), []) }
        let propre = { (x: String, n: Int) in String(x.trimmingCharacters(in: .whitespacesAndNewlines).prefix(n)) }
        let l = (J.lire(m[1])?.array ?? []).compactMap { x -> QuestionPlan? in guard let q = x["q"]?.string.map({ propre($0, 300) }), !q.isEmpty else { return nil }; return QuestionPlan(q: q, o: Array((x["o"]?.array ?? []).compactMap { $0.string.map { propre($0, 160) } }.filter { !$0.isEmpty }.prefix(4))) }
        return l.isEmpty ? (t, []) : (bloc.remplacer(t, par: "").trimmingCharacters(in: .whitespacesAndNewlines), Array(l.prefix(4)))
    }
}
