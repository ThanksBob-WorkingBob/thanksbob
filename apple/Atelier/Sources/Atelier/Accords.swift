import Foundation

// Ce que Claude Code a le droit de faire avec l'abonnement de la personne. Mêmes règles que bureau/cli.js et bureau/atelier.js.
// Il demande avant chaque lecture, écriture et commande ; Working Bob répond. Un fichier de clés n'est ni lu, ni modifié, ni affiché par une commande.

public struct Permission: Equatable, Sendable { public var id: String, outil: String, e: J, geste: String }
public enum Verdict: Equatable, Sendable { case oui(J), non(String) }

/// L'accès de Bob dans un dépôt : le réglage choisi par la personne.
public enum Acces: String, CaseIterable, Codable, Sendable {
    case demande, auto, complet
    /// Le réglage gardé, tel qu'il compte. « direct » date d'avant la 7.0.0 : l'IA écrivait déjà sans demander.
    public static func lu(_ x: String?) -> Acces { x.flatMap(Acces.init) ?? .auto }
    /// Une commande part-elle sans demander ?
    public func passe(_ r: Risque) -> Bool { self == .complet || r.n == 0 || self == .auto && r.n == 1 }
    /// Un outil de Claude Code qui n'est ni une lecture, ni une écriture, ni une commande.
    public func laisse(_ outil: String) -> Bool { self == .complet || ["Agent", "Task"].contains(outil) || self == .auto && ["WebSearch", "WebFetch"].contains(outil) }
    /// Ces outils ne font rien par eux-mêmes : ce qu'un skill ou une sous-IA veut lancer ou écrire se demande à son tour, et se juge à ce moment-là.
    public static func sansEffet(_ outil: String) -> Bool { ["Skill", "ToolSearch", "TaskOutput", "TaskStop", "BashOutput", "KillShell", "TodoWrite", "TaskCreate", "TaskUpdate", "TaskList", "TaskGet"].contains(outil) }
}

public enum Accords {
    /// Les fichiers secrets (Depot.secret), écrits comme l'outil les attend. L'outil en refuse un peu plus que la liste, jamais moins.
    static let globes = [".env", ".env.*", "*.pem", "*.key", "*.p8", "*.p12", "*.pfx", "*.keystore", "*.jks", "*.mobileprovision", "id_rsa*", "id_dsa*", "id_ecdsa*", "id_ed25519*", ".npmrc", ".netrc", ".pypirc", ".git-credentials", "credentials", "credentials.json", "secret.json", "secrets.json", "secret.yml", "secrets.yml", "secret.yaml", "secrets.yaml", "secret.toml", "secrets.toml"]
    static let exemples = [".env", ".env.local", ".env.production", "a.pem", "a.key", "a.p8", "a.p12", "a.pfx", "a.keystore", "a.jks", "a.mobileprovision", "id_rsa", "id_rsa.pub", "id_dsa", "id_ecdsa", "id_ed25519", ".npmrc", ".netrc", ".pypirc", ".git-credentials", "credentials", "credentials.json", "secret.json", "secrets.json", "secrets.yml", "secrets.yaml", "secrets.toml"]
    static var interdits: [String] { globes.map { "Read(**/\($0))" } }
    static func reglages(ultra: Bool) -> String {
        var j: J = ["permissions": ["ask": .liste(["Bash", "Edit", "Write", "NotebookEdit", "Read", "Grep", "Glob"]), "deny": .liste((interdits + globes.map { "Edit(**/\($0))" }).map(J.texte))]]
        if ultra { j["ultracode"] = true }; return j.ecrit
    }

    public static let secret = "This file may hold keys or passwords: Working Bob shows it to no AI and lets none change it."
    static let ditSecret = "This may show a file of keys or passwords: Working Bob shows them to no AI."
    private static func globe(_ m: String) -> NSRegularExpression? {
        var s = NSRegularExpression.escapedPattern(for: m); for (a, b) in [("\\*", ".*"), ("\\?", "."), ("\\[", "["), ("\\]", "]")] { s = s.replacingOccurrences(of: a, with: b) }
        return try? NSRegularExpression(pattern: "^" + s + "$", options: .caseInsensitive)
    }
    private static let pousse = R(#"/proc/[^\s/]+/environ"#), masse = R(#"\bfind\b[^|;&]*-exec\s+(cat|head|tail|less|more|e?grep|sed|awk|strings|xxd|od|base64)\b|\bxargs\b[^|;&]*\b(cat|head|tail|strings|xxd|od|base64)\b|\b(ag|ack)\b"#)
    private static let git = R(#"\bgit\b[^|;&]*\s(diff|show|grep|blame|cat-file|archive|format-patch|bundle|difftool|log\s[^|;&]*(-p\b|--patch|-S|-G)|stash\s+show)\b"#, [])
    private static let variable = R(#"^[A-Za-z_]\w*="#, [])
    /// Une commande qui montrerait un secret : la raison du refus, en anglais pour l'outil. Ce qui n'est pas compris passe aussi sous les yeux de la personne (Risque.swift), sauf si elle a choisi l'accès complet.
    public static func commandeSecrete(_ c: String) -> String? {
        let nu = c.filter { !"\"'`\\".contains($0) }
        for m in nu.components(separatedBy: CharacterSet(charactersIn: ";|&<>(){}=,:$").union(.whitespacesAndNewlines)) where !m.isEmpty {
            if Depot.secret(m) { return ditSecret }
            let b = m.split(separator: "/", omittingEmptySubsequences: false).last.map(String.init) ?? ""
            if b.contains(where: { "*?[".contains($0) }) { guard let r = globe(b) else { return ditSecret }; if exemples.contains(where: { r.firstMatch(in: $0, range: NSRange($0.startIndex..., in: $0)) != nil }) { return ditSecret } }
        }
        for s in nu.components(separatedBy: CharacterSet(charactersIn: ";|&\n()")) {
            var m = s.split(whereSeparator: \.isWhitespace).map(String.init); while let a = m.first, variable.trouve(a) { m.removeFirst() }
            guard let a = m.first else { continue }; let b = m.count > 1 ? m[1] : ""
            if ["printenv", "compgen"].contains(a) || ["env", "set", "export"].contains(a) && m.count == 1 || a == "export" && b == "-p" || ["declare", "typeset"].contains(a) && b.range(of: "^-[a-z]*[px]", options: .regularExpression) != nil { return "This would print the environment variables, which may hold keys: refused. A single variable named in the command is possible." }
        }
        if pousse.trouve(nu) { return ditSecret }
        if masse.trouve(nu) { return "This reads many files at once and could print a file of keys or passwords: refused. Named files and folders are possible." }
        return nil
    }
    /// Une recherche dans tout le dépôt saute les fichiers secrets : la commande est complétée avant d'être montrée à la personne.
    public static func sansSecrets(_ c: String) -> String {
        let hors = NSRegularExpression.escapedTemplate(for: globes.map { "--exclude='\($0)'" }.joined(separator: " ")), rg = NSRegularExpression.escapedTemplate(for: globes.map { "-g '!\($0)'" }.joined(separator: " ")), tete = #"(^|[;&|(]\s*)((?:[A-Za-z_]\w*=\S*\s+)*)"#
        let a = R(tete + #"(e?grep|fgrep)(?=[^|;&]*\s(?:-[A-Za-z]*[rR]|--(?:dereference-)?recursive))"#, []).remplacer(c, par: "$1$2$3 " + hors)
        return R(tete + #"(rg)(?=\s)"#, []).remplacer(a, par: "$1$2$3 " + rg)
    }
    /// Une commande git qui montre le contenu des fichiers suivis : refusée quand un fichier secret est suivi.
    public static func gitMontre(_ c: String) -> Bool { git.trouve(c) }
    public static func commandePossible(_ c: String) -> Bool {
        !c.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && c.count <= 10000 && !c.unicodeScalars.contains { let v = $0.value; return v < 9 || v > 10 && v < 32 || (0x202a...0x202e).contains(v) || (0x2066...0x2069).contains(v) }
    }

    // MARK: Ce qui se décide sans la personne

    public enum Avis: Equatable, Codable, Sendable { case oui, non(String)
        /// À garder pour relecture : le dépôt (son rang) et le chemin dedans.
        case relire(Int, String)
        /// La commande, celle qui partira vraiment, et ce qu'elle peut faire.
        case commande(String, String, Risque)
        case autre
    }
    public static func fichier(_ e: J) -> String { for k in ["file_path", "notebook_path", "path"] { if let t = e[k]?.string, !t.isEmpty { return t } }; return "" }
    /// `lieux` : les dossiers des dépôts, le premier d'abord. `lecture` : rien ne s'écrit. `direct` : l'accès laisse écrire (« auto » ou « complet »).
    public static func avis(_ p: Permission, lieux: [String], lecture: Bool, direct: Bool, commandes: Bool) -> Avis {
        let f = fichier(p.e)
        switch p.outil {
        case "Read", "Grep", "Glob", "NotebookRead", "LS":
            // Un raccourci vers un secret reste un secret.
            let vrai = f.isEmpty ? "" : (absolu(f, lieux) as NSString).resolvingSymlinksInPath
            return (Depot.secret(f) || Depot.secret(vrai) || p.outil == "Grep" && Depot.secret(p.e["glob"]?.string ?? "") ? .non(secret) : .oui)
        case "Edit", "Write", "MultiEdit", "NotebookEdit":
            if lecture || lieux.isEmpty { return .non("Read-only request: nothing can be changed now.") }
            guard !f.isEmpty, let c = dans(f, lieux), !c.p.lowercased().split(separator: "/").contains(".git") else { return .non("Working Bob only lets you change files inside the open repository.") }
            if Depot.secret(c.p) || Depot.secret(f) { return .non(secret) }
            if direct { return .oui }
            if p.outil == "NotebookEdit" { return .non("The person reviews every change before it is written, and notebook cells cannot be reviewed here.") }
            return .relire(c.i, c.p)
        case "Bash":
            let c = p.e["command"]?.string ?? ""
            if !commandes { return .non("Commands are turned off on this computer.") }
            guard commandePossible(c) else { return .non("This command is not possible.") }
            if let s = commandeSecrete(c) { return .non(s) }
            return .commande(c, sansSecrets(c), Risque.juger(c, racines: lieux))
        case "AskUserQuestion", "ExitPlanMode", "EnterPlanMode", "EnterWorktree", "ExitWorktree": return .non("Not available in Working Bob.")
        default: return .autre
        }
    }
    private static func absolu(_ f: String, _ lieux: [String]) -> String { ((f.hasPrefix("/") ? f : (lieux.first ?? "") + "/" + f) as NSString).standardizingPath }
    /// Le dépôt et le chemin d'un fichier, raccourcis suivis. Rien : il est ailleurs.
    static func dans(_ f: String, _ lieux: [String]) -> (i: Int, p: String)? {
        var a = absolu(f, lieux), reste = ""
        while !a.isEmpty, a != "/", Machine.genre(a, suivre: false) == nil { let u = a as NSString; reste = "/" + u.lastPathComponent + reste; a = u.deletingLastPathComponent }
        guard let v = Machine.vrai(a).map({ $0 + reste }) else { return nil }
        for (i, l) in lieux.enumerated() { if let r = Machine.vrai(l), v.hasPrefix(r + "/") { return (i, String(v.dropFirst(r.count + 1))) } }
        return nil
    }
    /// L'avis, avec ce que seul le dépôt peut dire : une commande git ne montre pas un fichier secret suivi.
    static func avisIci(_ p: Permission, _ lieux: [String], lecture: Bool, direct: Bool, commandes: Bool) -> Avis {
        let a = avis(p, lieux: lieux, lecture: lecture, direct: direct, commandes: commandes)
        if case .commande(let c, _, _) = a, gitMontre(c), let r = lieux.first, let l = try? Machine.git(r, ["ls-files", "-z"]), l.split(separator: "\0").contains(where: { Depot.secret(String($0)) }) { return .non("A file of keys or passwords is tracked or staged in this repository, and this git command could print it: refused.") }
        return a
    }
    /// Les fichiers secrets d'un dépôt, ceux que Git ignore compris.
    static func secrets(_ c: String) throws -> [String] {
        let r = try Machine.racine(c), l = (try? Machine.git(r, ["ls-files", "-z", "-co", "--directory", "--no-empty-directory"]))?.split(separator: "\0").map(String.init) ?? (try? FileManager.default.contentsOfDirectory(atPath: r)) ?? []
        return l.filter { !$0.hasSuffix("/") && Depot.secret($0) }.sorted()
    }
    /// Un outil gardé qui aboutit sans être passé par l'accord de Working Bob : il n'a pas pris ses règles.
    public static func garde(_ nom: String, _ f: String, _ lieux: [String]) -> Bool { ["Bash", "Edit", "Write", "NotebookEdit"].contains(nom) || nom == "Read" && !f.isEmpty && (Depot.secret(f) || lieux.contains { absolu(f, lieux).hasPrefix($0 + "/") }) }

    /// Le texte du fichier une fois la modification faite. Rien : le passage n'y est pas.
    public static func remplacer(_ e: J, dans ici: String) -> String? {
        let crlf = ici.contains("\r\n"), fin = { (x: String?) -> String in let y = (x ?? "").replacingOccurrences(of: "\r\n", with: "\n"); return crlf ? y.replacingOccurrences(of: "\n", with: "\r\n") : y }
        var t = ici
        for m in e["edits"]?.array ?? [e] {
            let a = fin(m["old_string"]?.string), b = fin(m["new_string"]?.string); guard !a.isEmpty, let r = t.range(of: a, options: .literal) else { return nil }
            t = m["replace_all"] == true ? t.replacingOccurrences(of: a, with: b, options: .literal) : t.replacingCharacters(in: r, with: b)
        }
        return t
    }

    // MARK: Les lignes échangées

    public static func demande(_ t: String) -> Data { Data((["type": "user", "message": ["role": "user", "content": .texte(t)], "parent_tool_use_id": .nul, "session_id": ""] as J).ecrit.utf8 + [10]) }
    /// Sans verdict : une demande que Working Bob ne connaît pas.
    public static func reponse(_ id: String, _ v: Verdict?) -> Data {
        let r: J = switch v {
        case .oui(let e): ["subtype": "success", "request_id": .texte(id), "response": ["behavior": "allow", "updatedInput": e]]
        case .non(let m): ["subtype": "success", "request_id": .texte(id), "response": ["behavior": "deny", "message": .texte(m)]]
        case nil: ["subtype": "error", "request_id": .texte(id), "error": "Not supported by Working Bob."]
        }
        return Data((["type": "control_response", "response": r] as J).ecrit.utf8 + [10])
    }
}
