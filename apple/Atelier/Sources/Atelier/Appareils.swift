import Foundation

// Téléphones branchés, émulateurs Android et simulateurs iPhone ; tunnels et machines en SSH. Mêmes règles que bureau/machine.js.

/// Les programmes que l'application peut demander au service, avec des valeurs vérifiées ici.
public enum Outillage: String, Codable, Sendable { case adb, simctl, emulateur, tailscale, origin }
public struct Rendu: Codable, Sendable { public var code: Int, sortie: Data, erreur: String; public init(code: Int, sortie: Data, erreur: String) { self.code = code; self.sortie = sortie; self.erreur = erreur }; public var texte: String { String(decoding: sortie, as: UTF8.self) } }

public struct Appareil: Hashable, Sendable, Identifiable {
    public enum Sorte: Sendable { case android, avd, ios }
    public enum Etat: Sendable { case pret, absent, accord, arrete }
    public var id: String, nom: String, sorte: Sorte, etat: Etat, os = "", simule = false
    public init(id: String, nom: String, sorte: Sorte, etat: Etat, os: String = "", simule: Bool = false) { self.id = id; self.nom = nom; self.sorte = sorte; self.etat = etat; self.os = os; self.simule = simule }
}
public enum Appareils {
    static func bon(_ m: String, _ t: String) -> Bool { R("^" + m + "$", []).trouve(t) && !t.contains("\n") }
    public static func android(_ id: String) -> Bool { bon(#"[\w.:-]{1,80}"#, id) && !id.hasPrefix("-") }
    public static func avd(_ id: String) -> Bool { bon(#"[\w.-]{1,80}"#, id) && !id.hasPrefix("-") }
    public static func ios(_ id: String) -> Bool { bon("[0-9A-Fa-f-]{36}", id) }
    /// « adb devices -l » : les téléphones branchés et les simulateurs ouverts.
    public static func lireAdb(_ t: String) -> [Appareil] {
        t.split(separator: "\n").dropFirst().compactMap { l in
            guard let g = R(#"^(\S+)\s+(device|offline|unauthorized)\b(.*)$"#, []).parts(l.trimmingCharacters(in: .whitespaces)), android(g[1]) else { return nil }
            let n = R(#"model:(\S+)"#, []).parts(g[3])?[1] ?? g[1]
            return Appareil(id: g[1], nom: n.replacingOccurrences(of: "_", with: " "), sorte: .android, etat: g[2] == "device" ? .pret : g[2] == "offline" ? .absent : .accord, simule: g[1].hasPrefix("emulator-"))
        }
    }
    /// « simctl list devices available --json ».
    public static func lireSimctl(_ t: String) -> [Appareil] {
        guard case .objet(let o)? = J.lire(t)?["devices"] else { return [] }
        return o.flatMap { k, l -> [Appareil] in
            let p = (k.split(separator: ".").last.map(String.init) ?? "").split(separator: "-"); guard p.first == "iOS" else { return [] } // ni montre, ni télévision
            let os = p.isEmpty ? "" : p[0] + " " + p.dropFirst().joined(separator: ".")
            return (l.array ?? []).compactMap { x -> Appareil? in guard x["isAvailable"]?.bool != false, let id = x["udid"]?.string, ios(id) else { return nil }; return Appareil(id: id, nom: x["name"]?.string ?? id, sorte: .ios, etat: x["state"]?.string == "Booted" ? .pret : .arrete, os: String(os), simule: true) }
        }
    }
    /// « uiautomator dump » : une ligne par élément qui a un nom, avec le milieu de sa place. Les champs de mot de passe ne donnent pas leur texte.
    public static func lireEcran(_ t: String) -> String {
        func net(_ x: String) -> String { var r = x; for (a, b) in [("&lt;", "<"), ("&gt;", ">"), ("&quot;", "\""), ("&apos;", "'"), ("&#10;", " "), ("&amp;", "&")] { r = r.replacingOccurrences(of: a, with: b) }; return r.split(whereSeparator: \.isWhitespace).joined(separator: " ") }
        var l: [String] = []
        for m in R(#"<node\s([^>]*)>"#, []).tous(t) {
            func a(_ k: String) -> String { R(#"(?:^|\s)"# + k + #"="([^"]*)""#, []).parts(m[1])?[1] ?? "" }
            guard let b = R(#"^\[(\d+),(\d+)\]\[(\d+),(\d+)\]$"#, []).parts(a("bounds")).map({ $0.dropFirst().compactMap { Int($0) } }), b.count == 4 else { continue }
            let x = a("password") == "true" ? "(password)" : net(a("text").isEmpty ? a("content-desc") : a("text")), clic = a("clickable") == "true"; if x.isEmpty, !clic { continue }
            let nom = a("resource-id").split(separator: "/").last ?? a("class").split(separator: ".").last ?? ""
            l.append("\(x.isEmpty ? "(\(nom))" : x) [\((b[0] + b[2]) / 2),\((b[1] + b[3]) / 2)]\(clic ? " clickable" : "")"); if l.count >= 200 { break }
        }
        return l.joined(separator: "\n")
    }
    /// Un geste sur Android, en valeurs pour « adb shell input ». Rien si le geste n'est pas permis.
    public static func geste(_ g: String, x: Int? = nil, y: Int? = nil, x2: Int? = nil, y2: Int? = nil, texte: String? = nil) -> [String]? {
        let bon = { (v: Int?) in (0..<10000).contains(v ?? -1) }
        if let k = ["retour": "4", "accueil": "3", "recents": "187", "entree": "66", "effacer": "67"][g] { return ["keyevent", k] }
        switch g {
        case "tape": guard bon(x), bon(y) else { return nil }; return ["tap", String(x!), String(y!)]
        case "glisse": guard bon(x), bon(y), bon(x2), bon(y2) else { return nil }; return ["swipe", String(x!), String(y!), String(x2!), String(y2!), "300"]
        // « input text » passe par le terminal du téléphone : seulement des signes sans effet, l'espace s'écrit %s.
        case "ecrit": guard let texte, Self.bon(#"[A-Za-z0-9_ .,:@/+=-]{1,500}"#, texte) else { return nil }; return ["text", texte.replacingOccurrences(of: " ", with: "%s")]
        default: return nil
        }
    }
    /// L'adresse à ouvrir sur un appareil, sans rien que son terminal pourrait lire.
    public static func adresse(_ t: String) -> URL? {
        let s = t.trimmingCharacters(in: .whitespaces); guard let u = URL(string: R("^https?://").trouve(s) ? s : "http://" + s), ["http", "https"].contains(u.scheme ?? ""), u.host != nil, !R(#"['"`$\\\s;|<>()]"#, []).trouve(u.absoluteString) else { return nil }; return u
    }
}

/// Montrer un site de ce Mac sur Internet, le temps du partage.
public enum Tunnel {
    public static func commande(_ port: Int) -> String {
        "if command -v cloudflared >/dev/null 2>&1; then echo bob-chez=Cloudflare; exec cloudflared tunnel --no-autoupdate --url http://localhost:\(port); else echo bob-chez=localhost.run; exec ssh -o StrictHostKeyChecking=accept-new -o ServerAliveInterval=30 -o BatchMode=yes -o ExitOnForwardFailure=yes -R 80:localhost:\(port) nokey@localhost.run; fi"
    }
    /// L'adresse publique qu'un tunnel annonce.
    public static func adresse(_ t: String) -> String? {
        R(#"https://[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:trycloudflare\.com|lhr\.life|localhost\.run)\b"#).tous(t).map { $0[0] }.first { !R(#"^https://(admin|api|www)\."#).trouve($0) }
    }
}

/// Une autre machine de la personne, par SSH.
public struct Distant: Codable, Hashable, Sendable, Identifiable {
    public var id = UUID(), nom: String, hote: String, port: String, dossier: String
    public init(nom: String = "", hote: String = "", port: String = "", dossier: String = "") { self.nom = nom; self.hote = hote; self.port = port; self.dossier = dossier }
    /// La commande qui l'ouvre : rien (un terminal), « claude », « codex », ou un port à montrer ici. Rien si l'adresse n'est pas possible.
    public func commande(_ quoi: String = "") -> String? {
        guard Appareils.bon(#"(?:[A-Za-z0-9_][\w.-]*@)?[A-Za-z0-9][\w.-]{0,250}"#, hote), port.isEmpty || (1...65535).contains(Int(port) ?? 0) else { return nil }
        guard dossier.isEmpty || Appareils.bon(#"[~\w./-]{1,300}"#, dossier) && !dossier.hasPrefix("-") else { return nil }
        let ssh = "ssh " + (Int(port).map { "-p \($0) " } ?? "")
        if let p = Int(quoi) { return (1...65535).contains(p) ? "\(ssh)-N -L \(p):localhost:\(p) \(hote)" : nil }
        return "\(ssh)-t \(hote) '\(dossier.isEmpty ? "" : "cd \(dossier) && ")\(["claude", "codex"].contains(quoi) ? "PATH=$HOME/.local/bin:$PATH \(quoi)" : "exec $SHELL -l")'"
    }
}

#if os(macOS) || os(Linux)
extension Machine {
    static func trouver(_ o: Outillage) -> String? {
        let h = NSHomeDirectory(), sdk = [ProcessInfo.processInfo.environment["ANDROID_HOME"], h + "/Library/Android/sdk"].compactMap { $0 }
        let l = switch o {
        case .adb: sdk.map { $0 + "/platform-tools/adb" } + ["/opt/homebrew/bin/adb", "/usr/local/bin/adb"]
        case .emulateur: sdk.map { $0 + "/emulator/emulator" }
        case .simctl: ["/Applications/Xcode.app/Contents/Developer/usr/bin/simctl"]
        case .origin: [NSHomeDirectory() + "/.local/bin/origin", "/opt/homebrew/bin/origin", "/usr/local/bin/origin"]
        case .tailscale: ["/Applications/Tailscale.app/Contents/MacOS/Tailscale", "/opt/homebrew/bin/tailscale", "/usr/local/bin/tailscale"]
        }
        return l.first { FileManager.default.isExecutableFile(atPath: $0) }
    }
    /// Lance un de ces programmes et rend ce qu'il dit. Il manque : « absent ».
    public static func outillage(_ o: Outillage, _ a: [String], delai: Double = 20) throws -> Rendu {
        guard let prog = trouver(o) else { throw Panne("absent") }
        let p = Process(), s = Pipe(), e = Pipe(); p.executableURL = URL(fileURLWithPath: prog); p.arguments = a; p.environment = environnement().merging(["DEVELOPER_DIR": "/Applications/Xcode.app/Contents/Developer"]) { $1 }
        if o == .emulateur, a.first == "-avd" { p.standardOutput = FileHandle.nullDevice; p.standardError = FileHandle.nullDevice; try p.run(); return Rendu(code: 0, sortie: Data(), erreur: "") }
        p.standardOutput = s; p.standardError = e; p.standardInput = FileHandle.nullDevice; let parti: () -> Void; do { parti = try p.partir() } catch { throw Panne("machine") }
        let garde = DispatchWorkItem { p.terminate() }; DispatchQueue.global().asyncAfter(deadline: .now() + delai, execute: garde)
        nonisolated(unsafe) var err = Data(); let g = DispatchGroup(); DispatchQueue.global().async(group: g) { err = e.fileHandleForReading.readDataToEndOfFile() }
        let d = s.fileHandleForReading.readDataToEndOfFile(); parti(); garde.cancel(); _ = g.wait(timeout: .now() + 1)
        if o == .simctl, a.first == "boot" { let q = Process(); q.executableURL = URL(fileURLWithPath: "/usr/bin/open"); q.arguments = ["-a", "Simulator"]; try? q.run() }
        return Rendu(code: Int(p.terminationStatus), sortie: d.prefix(40_000_000), erreur: String(String(decoding: err, as: UTF8.self).trimmingCharacters(in: .whitespacesAndNewlines).prefix(300)))
    }
}
#endif
