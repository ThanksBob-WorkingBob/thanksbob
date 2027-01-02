import Foundation
#if canImport(Darwin)
import Darwin
#elseif canImport(Glibc)
import Glibc
#endif

// Claude Code et Codex de la personne, avec son abonnement. Même travail que bureau/cli.js : ils se lancent tels quels, aucune clé ne passe par ici.

public enum Abonnement: String, Codable, CaseIterable, Sendable, Identifiable {
    case claude, codex
    public var id: String { rawValue }
    public var nom: String { self == .claude ? "Claude Code" : "Codex" }
    public var chez: String { self == .claude ? "Claude" : "ChatGPT" }
    /// À lancer dans un terminal, sous les yeux de la personne.
    public var installer: String { self == .claude ? "curl -fsSL https://claude.ai/install.sh | bash" : "curl -fsSL https://chatgpt.com/codex/install.sh | sh" }
    public var connecter: String { let p = "PATH=\"$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH\" "; return p + (self == .claude ? "claude auth login" : "codex login") }
    private static let sur = R(#"^[\w.:\-\[\]/]{1,80}$"#)

    public struct Modele: Codable, Hashable, Sendable { public var id: String, nom: String, eff: [String]?; public init(id: String, nom: String, eff: [String]? = nil) { self.id = id; self.nom = nom; self.eff = eff } }
    /// Ce qu'il y a sur le Mac. `connecte` vaut nil quand l'outil ne sait pas le dire.
    public struct Etat: Codable, Hashable, Sendable { public var outil: Abonnement, version: String, connecte: Bool?, modeles: [Modele] }

    /// Ce qui suit le nom du programme. Le message part par l'entrée, jamais dans la ligne de commande. `seule` : une courte demande à part, sans outil et que l'outil ne garde pas.
    public func valeurs(session: String? = nil, modele: String? = nil, ecrit: Bool, tout: Bool = false, effort: String? = nil, ultra: Bool = false, plus: [String] = [], reglages: ReglagesOutil? = nil, seule: Bool = false) throws -> [String] {
        let modele = modele ?? reglages?.modele.flatMap { $0.isEmpty ? nil : $0 }, libres = Preferences.options(reglages?.options ?? "")
        for x in [session, modele, effort] { if let x, !Self.sur.trouve(x) { throw Panne("commande") } }
        let d = plus.flatMap { ["--add-dir", $0] }
        func option(_ n: String, _ v: String?) -> [String] { v.map { [n, $0] } ?? [] }
        var l: [String]
        if self == .claude {
            // La demande part par l'entrée, et chaque permission revient par la sortie (Accords.swift) : aucun mode n'écrit seul.
            l = ["-p", "--output-format", "stream-json", "--verbose", "--include-partial-messages", "--input-format", "stream-json", "--permission-prompt-tool", "stdio", "--permission-mode", "default"]
            l += option("--model", modele); l += option("--effort", effort); if ultra { l += ["--allowedTools", "Workflow"] }; l += ["--disallowedTools"] + Accords.interdits; l += d; l += option("--resume", session)
            // Les règles viennent après les options de la personne : elles gardent le dernier mot.
            return l + libres + ["--permission-mode", "default", "--settings", Accords.reglages(ultra: ultra)] + (seule ? ["--no-session-persistence", "--strict-mcp-config", "--tools", ""] : [])
        }
        // La lecture seule se dit aussi quand une discussion reprend : sans cela, Codex garderait le droit d'écrire.
        l = ["exec", "--sandbox", tout ? "danger-full-access" : ecrit ? "workspace-write" : "read-only"] + d
        l += option("resume", session); l += ["--json", "--skip-git-repo-check"]; if seule { l += ["--ephemeral"] + ["web_search=disabled", "features.shell_tool=false", "features.unified_exec=false"].flatMap { ["-c", $0] } }; l += option("-m", modele); l += option("-c", effort.map { "model_reasoning_effort=" + $0 }); return l + libres + ["-"]
    }

    /// Ce qu'une ligne de l'outil apprend.
    public struct Ligne: Equatable, Sendable { public var session: String?, texte: String?, neuf = false, gestes: [String] = [], fin = false, reponse: String?, erreur: String?, u: Tokens?, dernier: String?, limite: Date?
        /// Ce que l'IA avait en tête à cette étape, quelle IA, et tout ce qu'elle peut garder.
        public var lu: Int?, par: String?, max: Int?
        /// Une permission demandée, une autre demande de l'outil, les outils lancés (numéro, nom, fichier) et ceux qui ont abouti.
        public var permission: Permission?, controle: String?, lances: [Geste] = [], aboutis: [String] = []
        /// Un outil a fini, bien ou mal : l'IA réfléchit de nouveau.
        public var rendu = false
        /// Ce qui change dans la liste d'étapes que l'outil tient lui-même.
        public var plan: [Avance.Changement] = []; public init() {} }
    public struct Geste: Equatable, Sendable { public var id: String, nom: String, fichier: String }
    private static func court(_ t: String?, _ n: Int = 160) -> String { String((t ?? "").split(whereSeparator: \.isWhitespace).joined(separator: " ").prefix(n)) }
    private static func usage(_ u: J?) -> Tokens { Tokens(i: u?["input_tokens"]?.int ?? 0, c: u?["cache_read_input_tokens"]?.int ?? 0, w: u?["cache_creation_input_tokens"]?.int ?? 0, o: u?["output_tokens"]?.int ?? 0) }
    /// La mémoire de l'IA, dite par Claude Code IA par IA. `m` : celle qui a répondu.
    static func fenetre(_ l: J?, _ m: String?) -> Int? {
        guard case .objet(let o)? = l else { return nil }; let e = o.compactMap { k, x in x["contextWindow"]?.int.map { (k: k, nom: x["canonicalModel"]?.string, n: $0) } }.filter { $0.n > 0 }
        return (m.flatMap { m in m.isEmpty ? nil : e.first { $0.k == m || $0.k.hasPrefix(m) || $0.nom == m } } ?? e.max { $0.n < $1.n })?.n
    }
    /// `par` : l'IA qui a répondu à l'étape d'avant.
    public func lire(_ ligne: String, par: String? = nil) -> Ligne? {
        guard let d = J.lire(ligne), let g = d["type"]?.string else { return nil }; var r = Ligne()
        if self == .claude {
            switch g {
            case "system": guard d["subtype"] == "init" else { return nil }; r.session = d["session_id"]?.string
            case "stream_event":
                let e = d["event"]; if e?["type"] == "content_block_delta", e?["delta"]?["type"] == "text_delta" { r.texte = e?["delta"]?["text"]?.string } else if e?["type"] == "message_start" { r.neuf = true } else { return nil }
            case "control_request":
                let q = d["request"], i = d["request_id"]?.string ?? ""; guard q?["subtype"] == "can_use_tool" else { r.controle = i; return r }
                r.permission = Permission(id: i, outil: q?["tool_name"]?.string ?? "", e: q?["input"].flatMap { $0.estObjet ? $0 : nil } ?? [:], geste: q?["tool_use_id"]?.string ?? "")
            case "user":
                r.aboutis = (d["message"]?["content"]?.array ?? []).filter { $0["type"] == "tool_result" && $0["is_error"] != true }.compactMap { $0["tool_use_id"]?.string }; r.rendu = (d["message"]?["content"]?.array ?? []).contains { $0["type"] == "tool_result" }; if !r.rendu { return nil }
            case "assistant":
                for b in d["message"]?["content"]?.array ?? [] where b["type"] == "tool_use" {
                    r.lances.append(Geste(id: b["id"]?.string ?? "", nom: b["name"]?.string ?? "", fichier: Accords.fichier(b["input"] ?? [:])))
                    if Avance.outils.contains(b["name"]?.string ?? "") { if d["parent_tool_use_id"]?.string == nil, let z = Avance.deClaude(b["name"]?.string ?? "", b["input"] ?? [:]) { r.plan.append(z) }; continue }
                    var sur = ""; for k in ["description", "pattern", "command", "file_path"] { if let t = b["input"]?[k]?.string { sur = t } }
                    r.gestes.append(Self.court((b["name"]?.string ?? "") + " " + sur))
                }
                // Un agent lancé à côté a sa propre mémoire : elle ne compte pas dans celle de la discussion.
                if d["parent_tool_use_id"]?.string == nil, let u = d["message"]?["usage"] { let x = Self.usage(u), n = x.i + x.c + x.w + x.o; if n > 0 { r.lu = n; r.par = d["message"]?["model"]?.string } }
                if r.lances.isEmpty, r.lu == nil { return nil }
            case "rate_limit_event":
                let x = d["rate_limit_info"]; guard let n = x?["resetsAt"]?.int.map(Double.init), n > 0, x?["status"] == "rejected" else { return nil }; r.limite = Date(timeIntervalSince1970: n > 1e12 ? n / 1000 : n)
            case "result":
                r.fin = true; r.session = d["session_id"]?.string; r.u = Self.usage(d["usage"]); r.max = Self.fenetre(d["modelUsage"], par); let t = d["result"]?.string
                if d["is_error"] == true { r.erreur = Self.court(t ?? d["subtype"]?.string, 400) } else { r.reponse = t }
            default: return nil
            }
            return r
        }
        let x = d["item"], k = x?["type"]?.string
        switch g {
        case "thread.started": r.session = d["thread_id"]?.string
        case "item.completed" where k == "agent_message": let t = x?["text"]?.string ?? ""; r.texte = t + "\n\n"; r.dernier = t
        case "item.started" where k == "todo_list", "item.updated" where k == "todo_list", "item.completed" where k == "todo_list": guard let z = Avance.deCodex(x?["items"]) else { return nil }; r.plan = [z]
        case "item.started" where k == "command_execution": r.gestes = [Self.court(x?["command"]?.string)]
        case "item.completed" where k == "command_execution": r.rendu = true
        case "item.completed" where k == "file_change": for c in x?["changes"]?.array ?? [] { let k = c["kind"]?.string ?? "", p = c["path"]?.string ?? ""; r.gestes.append(Self.court(k + " " + p)) }
        case "turn.completed": r.fin = true; r.u = Usage.tokensCodex(d["usage"])
        case "turn.failed", "error": r.fin = true; r.erreur = Self.court(d["error"]?["message"]?.string ?? d["message"]?.string, 400)
        default: return nil
        }
        return r
    }
    /// Connecté ou non, d'après ce que dit l'outil.
    static func connecte(_ code: Int32, _ t: String) -> Bool? { if R(#"not logged in|"loggedIn"\s*:\s*false"#).trouve(t) { return false }; return code == 0 && R("logged ?in").trouve(t) ? true : nil }
    /// Les IA de l'abonnement ChatGPT, dans la liste que Codex garde sur l'ordinateur.
    static func modelesCodex(_ t: String) -> [Modele] {
        var l: [Modele] = []
        for m in J.lire(t)?["models"]?.array ?? [] where l.count < 20 { guard let i = m["slug"]?.string, sur.trouve(i), !["hide", "none"].contains(m["visibility"]?.string ?? "") else { continue }; l.append(Modele(id: i, nom: String((m["display_name"]?.string ?? i).prefix(60)), eff: m["supported_reasoning_levels"]?.array.map { $0.compactMap { $0["effort"]?.string ?? $0.string } })) }
        return l
    }
}

#if os(macOS) || os(Linux)
extension Abonnement {
    /// Où l'outil s'installe d'habitude. Une application ouverte depuis le Finder ne connaît pas ces dossiers.
    /// `choisi` : le nom ou le chemin écrit dans les réglages.
    func programme(_ choisi: String? = nil) -> String? {
        let voulu = (choisi ?? "").trimmingCharacters(in: .whitespaces)
        if voulu.contains("/") { let c = (voulu as NSString).expandingTildeInPath; return FileManager.default.isExecutableFile(atPath: c) ? c : nil }
        let nom = voulu.isEmpty ? rawValue : voulu
        let m = NSHomeDirectory(), l = ["\(m)/.local/bin", "/opt/homebrew/bin", "/usr/local/bin", "\(m)/.npm-global/bin", "\(m)/.volta/bin", "\(m)/.bun/bin"] + (Machine.environnement()["PATH"] ?? "").split(separator: ":").map(String.init)
        return l.map { $0 + "/" + nom }.first { FileManager.default.isExecutableFile(atPath: $0) }
    }
    func environnement(_ p: String, _ r: ReglagesOutil? = nil) -> [String: String] {
        var e = Self.environnement(p); e.merge(r?.env ?? [:]) { $1 }
        if let d = r?.dossier?.trimmingCharacters(in: .whitespaces), !d.isEmpty { e[self == .claude ? "CLAUDE_CONFIG_DIR" : "CODEX_HOME"] = (d as NSString).expandingTildeInPath }
        return e
    }
    private static func environnement(_ p: String) -> [String: String] { var e = Machine.environnement(); let d = (p as NSString).deletingLastPathComponent; e["PATH"] = d + ":\(NSHomeDirectory())/.local/bin:" + (e["PATH"] ?? ""); e["NO_COLOR"] = "1"; for k in ["CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT"] { e[k] = nil }; return e }
    public static func etats(_ reglages: [String: ReglagesOutil] = [:]) -> [Etat] {
        allCases.compactMap { x in
            let r = reglages[x.rawValue]; guard let p = x.programme(r?.commande) else { return nil }; let e = x.environnement(p, r), v = Coureur.court(p, ["--version"], e, delai: 40); guard v.code == 0 else { return nil }
            let c = Coureur.court(p, x == .claude ? ["auth", "status"] : ["login", "status"], e, delai: 15)
            let liste = x == .claude ? [Modele(id: "opus", nom: "Claude Opus"), Modele(id: "sonnet", nom: "Claude Sonnet"), Modele(id: "haiku", nom: "Claude Haiku")] : modelesCodex((try? String(contentsOfFile: (e["CODEX_HOME"] ?? NSHomeDirectory() + "/.codex") + "/models_cache.json", encoding: .utf8)) ?? "")
            return Etat(outil: x, version: String(v.texte.trimmingCharacters(in: .whitespacesAndNewlines).prefix(60)), connecte: connecte(c.code, c.texte), modeles: liste)
        }
    }
}

extension Process {
    /// Lance le programme et rend de quoi attendre sa fin. `waitUntilExit` reste parfois bloqué hors du fil principal alors que le programme est parti : une réponse finie restait « en cours ».
    func partir() throws -> () -> Void { let s = DispatchSemaphore(value: 0); terminationHandler = { _ in s.signal() }; try run(); return { s.wait() } }
}

/// Un programme qui parle pendant qu'il travaille.
public final class Coureur: @unchecked Sendable {
    private let p = Process(), v = NSLock(), vers: FileHandle, file = DispatchQueue(label: "entree"); private var fini = false
    /// Pour une conversation avec le programme : son entrée est restée ouverte.
    func ecrire(_ d: Data) { file.async { [self] in try? vers.write(contentsOf: d) } }
    func clore() { file.async { [self] in try? vers.close() } }
    /// `recu` rend la sortie au fil de l'eau, `fin` le code et les derniers mots de la sortie d'erreur.
    init(_ prog: String, _ a: [String], dossier: String?, env: [String: String], entree: Data, ouverte: Bool = false, recu: @escaping (Data) -> Void, fin: @escaping (Int32, String) -> Void) throws {
        let i = Pipe(), o = Pipe(), e = Pipe(); vers = i.fileHandleForWriting; p.executableURL = URL(fileURLWithPath: prog); p.arguments = a; p.environment = env; p.standardInput = i; p.standardOutput = o; p.standardError = e
        if let dossier { p.currentDirectoryURL = URL(fileURLWithPath: dossier) }
        let parti: () -> Void; do { parti = try p.partir() } catch { throw Panne("outil") }
        #if os(macOS)
        _ = fcntl(i.fileHandleForWriting.fileDescriptor, F_SETNOSIGPIPE, 1)
        #endif
        file.async { try? i.fileHandleForWriting.write(contentsOf: entree); if !ouverte { try? i.fileHandleForWriting.close() } }
        DispatchQueue.global().async { [self] in
            nonisolated(unsafe) var err = Data(); let g = DispatchGroup()
            DispatchQueue.global().async(group: g) { while true { let d = e.fileHandleForReading.availableData; if d.isEmpty { break }; err = Data((err + d).suffix(4000)) } }
            while true { let d = o.fileHandleForReading.availableData; if d.isEmpty { break }; recu(d) }
            parti(); _ = g.wait(timeout: .now() + 2); v.withLock { fini = true }; fin(p.terminationStatus, String(decoding: err, as: UTF8.self))
        }
    }
    /// Arrête le programme, et trois secondes plus tard ce qu'il a lancé lui-même et qui tourne encore : sans cela, sa sortie resterait ouverte et la réponse « en cours ».
    func arreter() {
        let i = p.processIdentifier, l = Self.lignee(i); p.interrupt()
        DispatchQueue.global().asyncAfter(deadline: .now() + 3) { [self] in
            guard !v.withLock({ fini }) else { return }
            let tous = Set(l + Self.lignee(i)); if p.isRunning { p.terminate() }; for x in tous { _ = kill(x, SIGTERM) }
        }
    }
    /// Les programmes lancés par celui-ci, et les leurs.
    private static func lignee(_ i: pid_t) -> [pid_t] {
        var l: [pid_t] = [], reste = [i]
        while let x = reste.popLast(), l.count < 500 {
            #if canImport(Darwin)
            var b = [pid_t](repeating: 0, count: 256); _ = proc_listpids(UInt32(PROC_PPID_ONLY), UInt32(x), &b, Int32(b.count * MemoryLayout<pid_t>.stride)); let n = b.filter { $0 > 1 }
            #else
            let n = ((try? String(contentsOfFile: "/proc/\(x)/task/\(x)/children", encoding: .utf8)) ?? "").split(separator: " ").compactMap { pid_t($0) }
            #endif
            l += n; reste += n
        }
        return l
    }
    /// Une commande courte : son code et tout ce qu'elle dit.
    static func court(_ prog: String, _ a: [String], _ env: [String: String], entree: Data = Data(), delai: Double) -> (code: Int32, texte: String, erreur: String) {
        let s = DispatchSemaphore(value: 0); nonisolated(unsafe) var t = Data(), r: (Int32, String) = (-1, "")
        guard let c = try? Coureur(prog, a, dossier: nil, env: env, entree: entree, recu: { t.append($0) }, fin: { r = ($0, $1); s.signal() }) else { return (-1, "", "") }
        if s.wait(timeout: .now() + delai) == .timedOut { c.arreter(); _ = s.wait(timeout: .now() + 5); return (-2, "", "") }
        return (r.0, String(decoding: t, as: UTF8.self) + (r.0 == 0 ? r.1 : ""), r.1)
    }
}
#endif
