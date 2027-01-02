import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

// Les serveurs MCP : des outils ajoutés par la personne. Une adresse (l'application y parle directement) ou une commande (le service la lance).

public struct ServeurMCP: Codable, Hashable, Sendable, Identifiable {
    public var id = UUID(), nom: String, url: String?, commande: String?, env: [String: String]?, coupes: [String]?
    /// La personne laisse Bob s'en servir sans demander à chaque fois.
    public var libre: Bool?
    /// Ce qu'on sait de ses outils, et ce que Bob peut y faire (Applications.swift).
    public var su: Su?, regles: [String: String]?
    public init(nom: String, url: String? = nil, commande: String? = nil, env: [String: String]? = nil) { self.nom = nom; self.url = url; self.commande = commande; self.env = env }
    /// Ce que la personne colle : une adresse, une commande, une ligne « claude mcp add », ou une configuration JSON. La clé trouvée est rendue à part.
    public static func lire(_ texte: String) -> [(s: ServeurMCP, cle: String?)] {
        let t = texte.trimmingCharacters(in: .whitespacesAndNewlines); guard !t.isEmpty else { return [] }
        // La configuration de Codex, et les liens « Ajouter à Cursor » ou « Ajouter à VS Code ».
        if R(#"(?m)^\s*\[mcp_servers\."#).trouve(t) { return Array(Reprises.codex(t).map { ($0.s, $0.cle) }.prefix(30)) }
        if let u = URLComponents(string: t), let q = u.scheme?.lowercased() {
            if q == "cursor" || q == "https" && (u.host == "cursor.com" || u.host?.hasSuffix(".cursor.com") == true), let k = u.queryItems?.first(where: { $0.name == "config" })?.value, let d = Data(base64Encoded: k.replacingOccurrences(of: " ", with: "+")), let j = J.lire(String(decoding: d, as: UTF8.self)) { return un(String((u.queryItems?.first { $0.name == "name" }?.value ?? "").prefix(40)), eclater(j)).map { [$0] } ?? [] }
            if q == "vscode" || q == "vscode-insiders", t.contains("mcp/install"), let j = u.query.flatMap(J.lire) { return un(String((j["name"]?.string ?? "").prefix(40)), eclater(j)).map { [$0] } ?? [] }
        }
        if t.hasPrefix("{"), let j = J.lire(t) {
            let o = j["mcpServers"] ?? j["servers"] ?? j; if o["command"] != nil || o["url"] != nil { return un(o["name"]?.string ?? "", o).map { [$0] } ?? [] }
            guard case .objet(let l) = o else { return [] }; return l.compactMap { un($0.0, $0.1) }
        }
        var m = mots(t); guard !m.isEmpty else { return [] }
        if m.count == 1, adresse(m[0]) { return [(ServeurMCP(nom: nomUrl(m[0]), url: m[0]), nil)] }
        var env: [String: String] = [:], cle: String?, nom = ""
        func variable(_ x: String) { if let i = x.firstIndex(of: "=") { env[String(x[..<i])] = String(x[x.index(after: i)...]) } }
        if m.count > 3, ["claude", "codex", "gemini"].contains(m[0]), m[1] == "mcp", m[2] == "add" {
            var r: [String] = [], i = 3
            while i < m.count {
                switch m[i] {
                case "--": r += m[(i + 1)...]; i = m.count
                case "-e", "--env": i += 1; if i < m.count { variable(m[i]) }; i += 1
                case "-H", "--header": i += 1; if i < m.count { cle = cleDe(m[i]) ?? cle }; i += 1
                case "-t", "--transport", "-s", "--scope": i += 2
                case "--url": i += 1
                default: r.append(m[i]); i += 1; if r.count > 2 { r += m[i...]; i = m.count }
                }
            }
            guard r.count > 1 else { return [] }; nom = r.removeFirst(); m = r
        } else { while let f = m.first, R(#"^[A-Za-z_]\w*="#).trouve(f) { variable(f); m.removeFirst() } }
        guard let f = m.first else { return [] }
        if adresse(f) { return [(ServeurMCP(nom: nom.isEmpty ? nomUrl(f) : nom, url: f), cle)] }
        guard R(#"^(npx|uvx|bunx|pnpm|pnpx|yarn|node|bun|deno|uv|python3?|docker|podman|java|dotnet|go|cargo)$|^(~|\.{0,2})?/"#).trouve(f) else { return [] }
        return [(ServeurMCP(nom: nom.isEmpty ? nomCmd(m) : nom, commande: m.map(citer).joined(separator: " "), env: env.isEmpty ? nil : env), nil)]
    }
    /// Cursor écrit parfois toute la commande dans « command » : les mots sont remis à leur place.
    private static func eclater(_ j: J) -> J { guard let c = j["command"]?.string, j["args"] == nil, R(#"^\w+ "#).trouve(c) else { return j }; var l = mots(c), r = j; r["command"] = .texte(l.removeFirst()); r["args"] = .liste(l.map { .texte($0) }); return r }
    static func adresse(_ t: String) -> Bool { guard let u = URL(string: t), let h = u.host else { return false }; return u.scheme == "https" || u.scheme == "http" && ["localhost", "127.0.0.1"].contains(h) }
    private static func cleDe(_ t: String) -> String? { R(#"^(?:authorization|x-api-key|api-key):\s*(?:Bearer\s+)?(\S+)$"#).parts(t)?[1] }
    private static func un(_ n: String, _ x: J) -> (s: ServeurMCP, cle: String?)? {
        if let u = (x["url"] ?? x["serverUrl"] ?? x["httpUrl"])?.string, adresse(u) { var k: String?; if case .objet(let h)? = x["headers"] { for (a, b) in h { k = k ?? cleDe("\(a): \(b.string ?? "")") } }; return (ServeurMCP(nom: n.isEmpty ? nomUrl(u) : n, url: u), k) }
        guard let c = x["command"]?.string else { return nil }; let l = [c] + (x["args"]?.array ?? []).compactMap(\.string); var e: [String: String] = [:]
        if case .objet(let o)? = x["env"] { for (k, v) in o { e[k] = v.string ?? v.ecrit } }
        return (ServeurMCP(nom: n.isEmpty ? nomCmd(l) : n, commande: l.map(citer).joined(separator: " "), env: e.isEmpty ? nil : e), nil)
    }
    static func mots(_ t: String) -> [String] {
        var l: [String] = [], x = "", q: Character?, dans = false
        for c in t.replacingOccurrences(of: "\\\n", with: " ") { if let k = q { if c == k { q = nil } else { x.append(c) } } else if c == "\"" || c == "'" { q = c; dans = true } else if c.isWhitespace { if dans { l.append(x); x = ""; dans = false } } else { x.append(c); dans = true } }
        if dans { l.append(x) }; return l
    }
    static func citer(_ m: String) -> String { R(#"^[\w@%+=:,./~-]+$"#).trouve(m) ? m : "'" + m.replacingOccurrences(of: "'", with: "'\\''") + "'" }
    private static func beau(_ n: String) -> String { let x = R("(^|[-_ ])(mcp|server|serveur)(?=$|[-_ ])").remplacer(R(#"^@[^/]+/|@[\w.^~-]+$|\.(m?js|py)$"#).remplacer(n, par: ""), par: "$1").replacingOccurrences(of: "-", with: " ").replacingOccurrences(of: "_", with: " ").trimmingCharacters(in: .whitespaces); return x.isEmpty ? "MCP" : x.prefix(1).uppercased() + String(x.dropFirst().prefix(39)) }
    private static func nomUrl(_ u: String) -> String { let l = (URL(string: u)?.host ?? "").split(separator: ".").map(String.init).filter { !["www", "mcp", "api", "docs"].contains($0) }; return beau(l.count > 1 ? l[l.count - 2] : l.first ?? "") }
    private static func nomCmd(_ l: [String]) -> String { beau((l.dropFirst().first { !$0.hasPrefix("-") && !["run", "exec", "dlx", "tool"].contains($0) } ?? l[0]).split(separator: "/").suffix(1).joined()) }
}

public struct OutilMCP: Codable, Hashable, Sendable, Identifiable {
    public var nom: String, dit: String, schema: String; public var id: String { nom }
    /// Il lit seulement : rien n'est envoyé ni modifié.
    public var lecture: Bool?
    /// Son titre, s'il dit lui-même effacer, et l'empreinte de tout ce qu'il dit être : le moindre mot changé en donne une autre (Confiance.swift).
    public var titre: String?, efface: Bool?, marque: String?
}

/// Les demandes communes aux deux sortes de serveurs.
public enum Mcp {
    public static let accueil: J = ["protocolVersion": "2025-06-18", "capabilities": [:], "clientInfo": ["name": "Working Bob", "version": "1"]]
    static func question(_ n: Int, _ m: String, _ p: J) -> J { ["jsonrpc": "2.0", "id": .nombre(String(n)), "method": .texte(m), "params": p] }
    static func rendre(_ j: J) throws -> J { if let e = j["error"], e != .nul { throw Panne("mcp", e["message"]?.string ?? "") }; return j["result"] ?? .nul }
    public static func outils(_ r: J) -> [OutilMCP] {
        (r["tools"]?.array ?? []).compactMap { x in
            guard let n = x["name"]?.string else { return nil }; let dit = x["description"]?.string ?? "", s = x["inputSchema"] ?? ["type": "object", "properties": [:]], a = x["annotations"] ?? .nul, efface = a["destructiveHint"]?.bool == true
            var o = OutilMCP(nom: n, dit: String(dit.prefix(1000)), schema: s.ecrit, lecture: a["readOnlyHint"]?.bool == true && !efface ? true : nil)
            o.titre = a["title"]?.string ?? x["title"]?.string; o.efface = efface ? true : nil
            let tout: J = .liste([.texte(n), x["title"] ?? .nul, .texte(dit), s, a]); o.marque = Machine.empreinte(tout.ecrit); return o
        }
    }
    /// Le texte rendu par un outil.
    public static func texte(_ r: J) throws -> String {
        let t = (r["content"]?.array ?? []).map { $0["text"]?.string ?? $0["resource"]?["text"]?.string ?? "[\($0["type"]?.string ?? "?")]" }.joined(separator: "\n"), x = t.isEmpty ? r["structuredContent"]?.ecrit ?? "" : t
        if r["isError"]?.bool == true { throw Panne("mcp", x) }; return x.count > 60000 ? x.prefix(60000) + "\n[cut]" : x
    }
    /// Un nom d'outil accepté par toutes les IA.
    public static func nomOutil(_ s: String, _ o: String) -> String { String(("mcp_" + Savoir.nommer(s).replacingOccurrences(of: "-", with: "_") + "_" + R("[^A-Za-z0-9_-]").remplacer(o, par: "_")).prefix(64)) }
}

/// Un serveur MCP à une adresse Internet (« streamable HTTP »).
public actor McpDistant {
    let url: URL, cle: String?, envoyer: GitHub.Envoi, delai: Double; private var session: String?, n = 0, pret = false
    public init(_ u: URL, cle: String?, delai: Double = 120, envoyer: @escaping GitHub.Envoi = GitHub.internet) { url = u; self.cle = cle; self.delai = delai; self.envoyer = envoyer }
    private func poste(_ c: J) async throws -> J {
        var q = URLRequest(url: url, timeoutInterval: delai); q.httpMethod = "POST"; q.httpBody = Data(c.ecrit.utf8)
        for (k, v) in ["Content-Type": "application/json", "Accept": "application/json, text/event-stream", "MCP-Protocol-Version": "2025-06-18"] { q.setValue(v, forHTTPHeaderField: k) }
        if let cle { q.setValue("Bearer " + cle, forHTTPHeaderField: "Authorization") }; if let session { q.setValue(session, forHTTPHeaderField: "Mcp-Session-Id") }
        let (s, d) = try await envoyer(q); if s == 401 || s == 403 { throw Panne("mcpcle") }; guard 200..<300 ~= s else { pret = false; session = nil; throw Panne("mcp", "HTTP \(s)") }
        let t = String(decoding: d, as: UTF8.self); if let j = J.lire(t) { return j }
        // Une réponse en flux : la ligne qui porte notre numéro.
        return t.components(separatedBy: "\n").compactMap(IAEnLigne.donnees).last { $0["id"] == c["id"] } ?? .nul
    }
    public func demander(_ m: String, _ p: J = [:]) async throws -> J {
        if !pret { n += 1; _ = try Mcp.rendre(try await poste(Mcp.question(n, "initialize", Mcp.accueil))); pret = true; _ = try? await poste(["jsonrpc": "2.0", "method": "notifications/initialized"]) }
        n += 1; return try Mcp.rendre(try await poste(Mcp.question(n, m, p)))
    }
    public func poser(session s: String?) { if let s { session = s } }
}

#if os(macOS) || os(Linux)
/// Un serveur MCP lancé sur le Mac : une question par ligne, une réponse par ligne.
final class McpLocal: @unchecked Sendable {
    private static let verrou = NSLock(); nonisolated(unsafe) private static var vifs: [String: McpLocal] = [:]
    private let p = Process(), entree = Pipe(), v = NSLock(); private var attend: [Int: (Result<J, Error>) -> Void] = [:], n = 0, reste = Data(), erreur = Data()
    static func ouvrir(_ id: String, _ c: String, _ env: [String: String]) throws -> McpLocal {
        if let x = verrou.withLock({ vifs[id] }), x.p.isRunning { return x }
        let x = try McpLocal(id, c, env); verrou.withLock { vifs[id] = x }
        _ = try x.demander("initialize", Mcp.accueil, delai: 90); x.ecrire(["jsonrpc": "2.0", "method": "notifications/initialized"]); return x
    }
    static func fermer(_ id: String) { verrou.withLock { vifs.removeValue(forKey: id) }?.p.terminate() }
    private init(_ id: String, _ c: String, _ env: [String: String]) throws {
        let sortie = Pipe(), panne = Pipe(); p.executableURL = URL(fileURLWithPath: Machine.coquille(lue: true)); p.arguments = ["-lc", "exec " + c]
        p.environment = Machine.environnement().merging(env) { $1 }; p.standardInput = entree; p.standardOutput = sortie; p.standardError = panne
        sortie.fileHandleForReading.readabilityHandler = { [weak self] h in let d = h.availableData; if d.isEmpty { h.readabilityHandler = nil } else { self?.lu(d) } }
        panne.fileHandleForReading.readabilityHandler = { [weak self] h in let d = h.availableData; if d.isEmpty { h.readabilityHandler = nil } else { self.map { s in s.v.withLock { s.erreur = Data((s.erreur + d).suffix(2000)) } } } }
        p.terminationHandler = { [weak self] _ in self?.mort() }
        do { try p.run() } catch { throw Panne("mcp") }
    }
    private func mort() { let l = v.withLock { let l = attend; attend = [:]; return l }, t = v.withLock { String(decoding: erreur, as: UTF8.self) }; for f in l.values { f(.failure(Panne("mcp", String(t.trimmingCharacters(in: .whitespacesAndNewlines).suffix(400))))) } }
    private func lu(_ d: Data) {
        let l: [Data] = v.withLock { reste.append(d); var r: [Data] = []; while let i = reste.firstIndex(of: 10) { r.append(Data(reste[reste.startIndex..<i])); reste = Data(reste[reste.index(after: i)...]) }; return r }
        for x in l { guard let j = J.lire(String(decoding: x, as: UTF8.self)), let k = j["id"]?.int, j["method"] == nil, let f = v.withLock({ attend.removeValue(forKey: k) }) else { continue }; f(Result { try Mcp.rendre(j) }) }
    }
    private func ecrire(_ j: J) { try? entree.fileHandleForWriting.write(contentsOf: Data((j.ecrit + "\n").utf8)) }
    func demander(_ m: String, _ a: J, delai: Double = 120) throws -> J {
        let s = DispatchSemaphore(value: 0); nonisolated(unsafe) var r: Result<J, Error> = .failure(Panne("mcp"))
        let k = v.withLock { n += 1; attend[n] = { r = $0; s.signal() }; return n }
        guard p.isRunning else { mort(); return try r.get() }
        ecrire(Mcp.question(k, m, a)); if s.wait(timeout: .now() + delai) == .timedOut { v.withLock { attend[k] = nil }; throw Panne("mcp") }
        return try r.get()
    }
}
#endif
