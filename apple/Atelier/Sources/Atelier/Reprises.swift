import Foundation

// Reprendre ce que la personne a déjà dans Claude Code, Codex et VS Code. Lecture seule : leurs fichiers ne sont jamais changés.

public struct Reprises: Codable, Sendable {
    public struct Serveur: Codable, Hashable, Sendable, Identifiable { public var s: ServeurMCP, cle: String?, source: String; public var id: String { source + s.nom } }
    public struct Dossier: Codable, Hashable, Sendable, Identifiable { public var chemin: String, source: String, le: Date; public var id: String { chemin } }
    public struct Discussion: Codable, Hashable, Sendable, Identifiable { public var fichier: String, dossier: String, titre: String, source: String, le: Date; public var id: String { fichier } }
    public struct Message: Codable, Hashable, Sendable { public var deMoi: Bool, texte: String }
    public var serveurs: [Serveur] = [], dossiers: [Dossier] = [], discussions: [Discussion] = []

    private static let dedans = R(#"^\s*(<(environment_context|user_instructions|command-|local-command|system-reminder|INSTRUCTIONS|permissions)|# AGENTS\.md|Caveat:)"#)
    private static func texte(_ c: J?) -> String { c?.string ?? (c?.array ?? []).filter { ["text", "input_text", "output_text"].contains($0["type"]?.string ?? "") }.compactMap { $0["text"]?.string }.joined(separator: "\n\n") }
    /// Une ligne de leurs journaux : le dossier de travail, et le message s'il y en a un.
    static func ligne(_ l: String, claude: Bool) -> (dossier: String?, m: Message?)? {
        guard let j = J.lire(l) else { return nil }
        if claude {
            let d = j["cwd"]?.string; guard j["isSidechain"]?.bool != true, j["isMeta"]?.bool != true, let g = j["type"]?.string, ["user", "assistant"].contains(g) else { return d.map { ($0, nil) } }
            let t = texte(j["message"]?["content"]).trimmingCharacters(in: .whitespacesAndNewlines); return (d, t.isEmpty || dedans.trouve(t) ? nil : Message(deMoi: g == "user", texte: t))
        }
        if j["type"]?.string == "session_meta" { return (j["payload"]?["cwd"]?.string, nil) }
        guard j["type"]?.string == "response_item", let p = j["payload"], p["type"]?.string == "message", let g = p["role"]?.string, ["user", "assistant"].contains(g) else { return nil }
        let t = texte(p["content"]).trimmingCharacters(in: .whitespacesAndNewlines); return t.isEmpty || dedans.trouve(t) ? nil : (nil, Message(deMoi: g == "user", texte: t))
    }
    /// Les tables [mcp_servers.nom] de Codex.
    static func codex(_ t: String) -> [Serveur] {
        var l: [(String, J)] = [], ou: Int?, env = false
        let table = R(#"^\s*\[mcp_servers\.(?:"([^"]+)"|([\w-]+))(\.env)?\]"#), valeur = R(#"^\s*["']?([\w.-]+)["']?\s*=\s*(.+?)\s*$"#), paire = R(#"["']?([\w.-]+)["']?\s*=\s*"((?:[^"\\]|\\.)*)""#)
        for x in t.components(separatedBy: "\n") {
            if x.trimmingCharacters(in: .whitespaces).hasPrefix("["), !x.contains("=") {
                guard let m = table.parts(x) else { ou = nil; continue }; let n = m[1].isEmpty ? m[2] : m[1]; env = !m[3].isEmpty
                ou = l.firstIndex { $0.0 == n } ?? { l.append((n, [:])); return l.count - 1 }(); continue
            }
            guard let i = ou, let m = valeur.parts(x) else { continue }
            let brut = m[2].replacingOccurrences(of: "'", with: "\""), v: J = m[2].hasPrefix("{") ? paire.tous(m[2]).reduce(into: [:] as J) { $0[$1[1]] = .texte($1[2]) } : J.lire("[\(brut)]")?.array?.first ?? .texte(m[2])
            if env { var e = l[i].1["env"] ?? [:]; e[m[1]] = v; l[i].1["env"] = e } else { l[i].1[m[1]] = v }
        }
        return l.flatMap { n, x in ServeurMCP.lire(J.objet([("mcpServers", .objet([(n, x)]))]).ecrit) }.map { Serveur(s: $0.s, cle: $0.cle, source: "Codex") }
    }

    #if os(macOS) || os(Linux)
    private static func lire(_ u: URL) -> String { (try? String(contentsOf: u, encoding: .utf8)) ?? "" }
    private static func journaux(_ d: URL, _ prof: Int) -> [URL] {
        ((try? FileManager.default.contentsOfDirectory(at: d, includingPropertiesForKeys: [.contentModificationDateKey, .isDirectoryKey])) ?? []).flatMap { u -> [URL] in (try? u.resourceValues(forKeys: [.isDirectoryKey]))?.isDirectory == true ? prof > 0 ? journaux(u, prof - 1) : [] : u.pathExtension == "jsonl" ? [u] : [] }
    }
    private static func debut(_ u: URL) -> [String] { guard let h = try? FileHandle(forReadingFrom: u) else { return [] }; defer { try? h.close() }; let d = (try? h.read(upToCount: 400_000)) ?? Data(); return String(decoding: d, as: UTF8.self).components(separatedBy: "\n") }

    public static func chercher(_ maison: URL = FileManager.default.homeDirectoryForCurrentUser) -> Reprises {
        var r = Reprises(); let claude = maison.appendingPathComponent(".claude"), codexD = maison.appendingPathComponent(".codex")
        if let j = J.lire(lire(maison.appendingPathComponent(".claude.json"))) {
            var l = [j]; if case .objet(let p)? = j["projects"] { l += p.map(\.1) }
            for x in l { if let m = x["mcpServers"] { r.serveurs += ServeurMCP.lire(J.objet([("mcpServers", m)]).ecrit).map { Serveur(s: $0.s, cle: $0.cle, source: "Claude Code") } } }
        }
        r.serveurs += codex(lire(codexD.appendingPathComponent("config.toml")))
        var vus: Set<String> = []; r.serveurs = r.serveurs.filter { vus.insert($0.id).inserted }
        var f: [(URL, Date, Bool)] = []
        for (d, prof, c) in [(claude.appendingPathComponent("projects"), 1, true), (codexD.appendingPathComponent("sessions"), 3, false)] { for u in journaux(d, prof) { f.append((u, (try? u.resourceValues(forKeys: [.contentModificationDateKey]))?.contentModificationDate ?? .distantPast, c)) } }
        for (u, le, c) in f.sorted(by: { $0.1 > $1.1 }).prefix(150) {
            var d = "", t = ""; for x in debut(u).prefix(80) { guard let y = ligne(x, claude: c) else { continue }; if d.isEmpty { d = y.dossier ?? "" }; if t.isEmpty, let m = y.m, m.deMoi { t = String(m.texte.replacingOccurrences(of: "\n", with: " ").prefix(90)) }; if !d.isEmpty, !t.isEmpty { break } }
            if !d.isEmpty, !t.isEmpty { r.discussions.append(Discussion(fichier: u.path, dossier: d, titre: t, source: c ? "Claude Code" : "Codex", le: le)) }
        }
        var dossiers = r.discussions.map { Dossier(chemin: $0.dossier, source: $0.source, le: $0.le) }
        // Les dossiers ouverts dans VS Code et Cursor.
        for (nom, d) in [("VS Code", "Code"), ("Cursor", "Cursor"), ("VSCodium", "VSCodium")] {
            let u = maison.appendingPathComponent("Library/Application Support/\(d)/User/workspaceStorage")
            for x in (try? FileManager.default.contentsOfDirectory(at: u, includingPropertiesForKeys: [.contentModificationDateKey])) ?? [] {
                guard let p = J.lire(lire(x.appendingPathComponent("workspace.json")))?["folder"]?.string, let v = URL(string: p), v.isFileURL else { continue }
                dossiers.append(Dossier(chemin: v.path, source: nom, le: (try? x.resourceValues(forKeys: [.contentModificationDateKey]))?.contentModificationDate ?? .distantPast))
            }
        }
        vus = []; r.dossiers = Array(dossiers.sorted { $0.le > $1.le }.filter { FileManager.default.fileExists(atPath: $0.chemin) && $0.chemin != maison.path && vus.insert($0.chemin).inserted }.prefix(60))
        return r
    }
    /// Une discussion entière : ce que la personne a écrit et ce que l'IA a répondu, sans les étapes.
    public static func discussion(_ f: String, _ maison: URL = FileManager.default.homeDirectoryForCurrentUser) throws -> [Message] {
        let u = URL(fileURLWithPath: f).resolvingSymlinksInPath(), m = maison.resolvingSymlinksInPath().path, claude = u.path.hasPrefix(m + "/.claude/projects/")
        guard u.pathExtension == "jsonl", claude || u.path.hasPrefix(m + "/.codex/sessions/") else { throw Panne("chemin") }
        var l: [Message] = []
        for x in lire(u).components(separatedBy: "\n") { guard let y = ligne(x, claude: claude)?.m else { continue }; if l.last?.deMoi == y.deMoi { if l.last?.texte != y.texte { l[l.count - 1].texte += "\n\n" + y.texte } } else { l.append(y) } }
        return Array(l.suffix(400))
    }
    #endif
}
