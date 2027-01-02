#if os(macOS) || os(Linux)
import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif
#if canImport(Glibc)
import Glibc
#endif

// Ce que Working Bob fait sur le Mac : dossiers choisis par la personne, Git, commandes et vrai terminal. Même travail que bureau/atelier.js.
// Rien ne sort du dossier d'un projet, même par un raccourci. Seul le terminal, tapé par la personne, voit tout l'ordinateur.

public struct Trouve: Codable, Hashable, Sendable { public var p: String, n: Int, t: String; public init(p: String, n: Int, t: String) { self.p = p; self.n = n; self.t = t } }
/// `fin` : code de sortie, ou nil si la commande tourne encore.
public struct Sortie: Codable, Hashable, Sendable { public var fin: Int?, t: String; public init(fin: Int?, t: String) { self.fin = fin; self.t = t } }
public struct Lecture: Codable, Sendable { public var h: String?, s: String?, e: String?, c: Codage?; public init(h: String? = nil, s: String? = nil, e: String? = nil, c: Codage? = nil) { self.h = h; self.s = s; self.e = e; self.c = c } }
public struct Ecriture: Codable, Hashable, Sendable { public var p: String, h: String?, s: String; public init(p: String, h: String?, s: String) { self.p = p; self.h = h; self.s = s } }
/// `convertis` : fichiers passés en UTF-8, leur codage ne savait pas écrire un caractère. `change` : fichiers modifiés entre-temps, rien n'a été écrit. Sinon `avant` : de quoi revenir en arrière.
public struct Ecrits: Codable, Sendable { public var change: [String] = [], avant: [Ecriture] = [], convertis: [String]?; public init() {} }
public struct EtatGit: Codable, Equatable, Sendable { public struct F: Codable, Hashable, Sendable, Identifiable { public var e: String, p: String; public var id: String { p } }; public var branche = "", branches: [String] = [], fichiers: [F] = []; public init() {} }
public struct Liste: Codable, Sendable { public var l: [Fichier] = [], plein = false }

public enum Machine {
    static let caches: Set<String> = [".git", "node_modules", ".venv", "venv", "__pycache__", ".next", ".nuxt", ".gradle", "Pods", ".cache", ".build", "DerivedData"]
    static let gros = 2_000_000

    /// Une empreinte du texte : elle dit si un fichier a changé.
    public static func empreinte(_ t: String) -> String {
        #if canImport(CryptoKit)
        SHA256.hash(data: Data(t.utf8)).map { String(format: "%02x", $0) }.joined()
        #else
        String(t.utf8.reduce(UInt64(14695981039346656037)) { ($0 ^ UInt64($1)) &* 1099511628211 }, radix: 16) + "-\(t.utf8.count)"
        #endif
    }
    static func vrai(_ c: String) -> String? { realpath(c, nil).map { p in defer { free(p) }; return String(cString: p) } }
    static func genre(_ c: String, suivre: Bool = true) -> mode_t? { var s = stat(); return (suivre ? stat(c, &s) : lstat(c, &s)) == 0 ? s.st_mode & S_IFMT : nil }

    /// Le vrai chemin d'un projet. Refuse tout le disque et tout le dossier personnel.
    public static func racine(_ c: String) throws -> String {
        guard c.hasPrefix("/"), let r = vrai(c), genre(r) == S_IFDIR else { throw Panne("absent") }
        guard r != "/", r != vrai(NSHomeDirectory()), r != "/Users", r != "/home", !["/System", "/Library", "/usr", "/bin", "/sbin", "/etc", "/private", "/Applications"].contains(r) else { throw Panne("large") }
        return r
    }
    /// Chemin complet d'un fichier du dossier. Refuse tout ce qui en sort, même par un raccourci, et le dossier .git.
    static func place(_ r: String, _ p: String) throws -> String {
        guard Depot.correct(p) else { throw Panne("chemin") }
        // Le plus proche dossier qui existe dit où l'on va vraiment. Un lien cassé compte comme une sortie.
        let f = r + "/" + p; var a = f, reste = ""
        while genre(a, suivre: false) == nil { let u = a as NSString; reste = "/" + u.lastPathComponent + reste; a = u.deletingLastPathComponent }
        guard let v = vrai(a) else { throw Panne("chemin") }
        let ou = v + reste
        guard ou.hasPrefix(r + "/"), !ou.dropFirst(r.count + 1).split(separator: "/").contains(where: { $0.lowercased() == ".git" }) else { throw Panne("chemin") }
        return f
    }
    static func texte(_ f: String) -> Lecture {
        var s = stat(); guard stat(f, &s) == 0, s.st_mode & S_IFMT == S_IFREG else { return Lecture(e: "absent") }
        if s.st_size > gros { return Lecture(e: "gros") }
        guard let d = FileManager.default.contents(atPath: f) else { return Lecture(e: "refuse") }
        guard let (h, c) = Codage.lire(d) else { return Lecture(e: "binaire") }
        return Lecture(h: h, s: empreinte(h), c: c)
    }

    public static func liste(_ c: String) throws -> Liste {
        let r = try racine(c); var s = Liste()
        func lire(_ d: String, _ pre: String) {
            guard let l = try? FileManager.default.contentsOfDirectory(atPath: d) else { return }
            for x in l.sorted() {
                if s.l.count >= 20000 { s.plein = true; return }
                if x.contains("\\") || x.unicodeScalars.contains(where: { $0.value < 32 }) { continue }
                var i = stat(); guard lstat(d + "/" + x, &i) == 0 else { continue }
                if i.st_mode & S_IFMT == S_IFDIR { if !caches.contains(x) { lire(d + "/" + x, pre + x + "/") } }
                else if i.st_mode & S_IFMT == S_IFREG { s.l.append(Fichier(p: pre + x, t: Int(i.st_size))) }
            }
        }
        lire(r, ""); return s
    }
    public static func lire(_ c: String, _ ps: [String]) throws -> [Lecture] { let r = try racine(c); return ps.prefix(500).map { p in (try? place(r, p)).map(texte) ?? Lecture(e: "absent") } }
    /// Écrit plusieurs fichiers, ou aucun : `s` est l'empreinte attendue (vide : le fichier n'existe pas encore), `h` nul le retire.
    public static func ecrire(_ c: String, _ l: [Ecriture]) throws -> Ecrits {
        let r = try racine(c); var s = Ecrits(), vus: [(f: String, av: String?, x: Ecriture, c: Codage)] = []
        for x in l {
            guard (x.h?.utf8.count ?? 0) <= gros * 2 else { throw Panne("chemin") }
            let f = try place(r, x.p), t = texte(f)
            if t.e != nil && t.e != "absent" || (t.s ?? "") != x.s || t.e == "absent" && genre(f, suivre: false) != nil { s.change.append(x.p) }
            vus.append((f, t.h, x, t.c ?? .utf8))
        }
        guard s.change.isEmpty else { return s }
        func poser(_ f: String, _ h: String?, _ c: Codage) throws {
            guard let h else { if genre(f) != nil { try FileManager.default.removeItem(atPath: f) }; return }
            try FileManager.default.createDirectory(atPath: (f as NSString).deletingLastPathComponent, withIntermediateDirectories: true)
            // Chaque fichier garde son codage. Le même fichier, réécrit : ses droits restent.
            let d = c.ecrire(h) ?? Data(h.utf8)
            if genre(f) != nil, let o = FileHandle(forWritingAtPath: f) { defer { try? o.close() }; try o.truncate(atOffset: 0); try o.write(contentsOf: d) } else { try d.write(to: URL(fileURLWithPath: f)) }
        }
        var faits = 0
        do { for v in vus { faits += 1; try poser(v.f, v.x.h, v.c) } } catch { for v in vus.prefix(faits) { try? poser(v.f, v.av, v.c) }; throw Panne("ecriture") }
        s.avant = vus.map { Ecriture(p: $0.x.p, h: $0.av, s: $0.x.h.map(empreinte) ?? "") }
        let l = vus.filter { v in v.x.h.map { v.c.ecrire($0) == nil } ?? false }.map(\.x.p); if !l.isEmpty { s.convertis = l }
        return s
    }
    public static func renommer(_ c: String, _ a: String, _ b: String) throws {
        let r = try racine(c), x = try place(r, a), y = try place(r, b)
        // Sur Mac, « A » et « a » sont le même fichier : changer une majuscule reste possible.
        if genre(y, suivre: false) != nil, a.lowercased() != b.lowercased() { throw Panne("existe") }
        do { try FileManager.default.createDirectory(atPath: (y as NSString).deletingLastPathComponent, withIntermediateDirectories: true) } catch { throw Panne("ecriture") }
        guard rename(x, y) == 0 else { throw Panne("ecriture") }
    }
    #if os(macOS)
    /// À la corbeille : on peut le reprendre.
    public static func jeter(_ c: String, _ p: String) throws { do { try FileManager.default.trashItem(at: URL(fileURLWithPath: place(racine(c), p)), resultingItemURL: nil) } catch let e as Panne { throw e } catch { throw Panne("ecriture") } }
    #endif
    /// Une page ou une image du projet, pour la montrer. Les fichiers cachés (réglages, clés) restent cachés.
    public static func octets(_ c: String, _ p: String) throws -> Data {
        guard !p.split(separator: "/").contains(where: { $0.hasPrefix(".") }), !Depot.secret(p) else { throw Panne("absent") }
        let f = try place(racine(c), p); var s = stat()
        guard stat(f, &s) == 0, s.st_mode & S_IFMT == S_IFREG, s.st_size < 50_000_000, let d = FileManager.default.contents(atPath: f) else { throw Panne("absent") }
        return d
    }
    public static func chercher(_ c: String, _ q: String) throws -> [Trouve] {
        guard (2...200).contains(q.count) else { return [] }
        let r = try racine(c); var s: [Trouve] = []
        for f in try liste(c).l where f.t <= 500_000 {
            guard s.count < 200 else { break }
            guard let h = texte(r + "/" + f.p).h, h.range(of: q, options: .caseInsensitive) != nil else { continue }
            for (i, l) in h.components(separatedBy: "\n").enumerated() where s.count < 200 && l.range(of: q, options: .caseInsensitive) != nil { s.append(Trouve(p: f.p, n: i + 1, t: String(l.trimmingCharacters(in: .whitespacesAndNewlines).prefix(160)))) }
        }
        return s
    }

    // MARK: Git

    #if os(macOS)
    // /usr/bin/git ouvre une fenêtre d'installation quand les outils d'Apple manquent : on regarde avant.
    static let git = ["/Library/Developer/CommandLineTools/usr/bin/git", "/Applications/Xcode.app/Contents/Developer/usr/bin/git", "/opt/homebrew/bin/git", "/usr/local/bin/git"].first { FileManager.default.isExecutableFile(atPath: $0) }
    #else
    static let git: String? = "/usr/bin/git"
    #endif
    public static func suivi(_ c: String) -> Bool { guard var d = vrai(c) else { return false }; while true { if genre(d + "/.git", suivre: false) != nil { return true }; if d == "/" { return false }; d = (d as NSString).deletingLastPathComponent } }
    @discardableResult static func git(_ r: String, _ a: [String], delai: Double = 20, env: [String: String] = [:]) throws -> String {
        guard let git else { throw Panne("sansgit") }
        let p = Process(), s = Pipe(), e = Pipe()
        p.executableURL = URL(fileURLWithPath: git); p.arguments = ["-C", r, "-c", "core.quotepath=off", "-c", "core.fsmonitor=false"] + a
        p.environment = environnement().merging(["GIT_TERMINAL_PROMPT": "0", "GIT_OPTIONAL_LOCKS": "0"]) { $1 }.merging(env) { $1 }
        p.standardOutput = s; p.standardError = e; p.standardInput = FileHandle.nullDevice
        let parti: () -> Void; do { parti = try p.partir() } catch { throw Panne("git") }
        let garde = DispatchWorkItem { p.terminate() }; DispatchQueue.global().asyncAfter(deadline: .now() + delai, execute: garde)
        nonisolated(unsafe) var err = Data(); let g = DispatchGroup(); DispatchQueue.global().async(group: g) { err = e.fileHandleForReading.readDataToEndOfFile() }
        let o = s.fileHandleForReading.readDataToEndOfFile(); g.wait(); parti(); garde.cancel()
        guard p.terminationStatus == 0 else { let m = String(decoding: err.isEmpty ? o : err, as: UTF8.self).trimmingCharacters(in: .whitespacesAndNewlines); throw Panne("git", String(m.prefix(600))) }
        return String(decoding: o, as: UTF8.self)
    }
    public static func etatGit(_ c: String) throws -> EtatGit {
        let r = try racine(c); guard suivi(r) else { throw Panne("sansgit") }
        var s = EtatGit(); let pre = try git(r, ["rev-parse", "--show-prefix"]).trimmingCharacters(in: .whitespacesAndNewlines)
        s.branche = try git(r, ["branch", "--show-current"]).trimmingCharacters(in: .whitespacesAndNewlines)
        s.branches = try git(r, ["branch", "--sort=-committerdate", "--format=%(refname:short)"]).split(separator: "\n").map(String.init).filter { !$0.hasPrefix("(") }.prefix(100).map { $0 }
        s.fichiers = try git(r, ["status", "--porcelain=v1", "-z", "-uall", "--no-renames", "--", "."]).split(separator: "\0").prefix(2000).map { .init(e: $0.prefix(2).trimmingCharacters(in: .whitespaces), p: String($0.dropFirst(3 + pre.count))) }
        return s
    }
    /// Le fichier tel que la dernière version enregistrée le contient.
    public static func base(_ c: String, _ p: String) throws -> String? { let r = try racine(c); _ = try place(r, p); return try? git(r, ["show", "--no-textconv", "HEAD:./" + p]) }
    public static func branche(_ c: String, _ b: String, neuve: Bool) throws {
        guard R(#"^[^\s~^:?*\[\\\x00-\x1f-][^\s~^:?*\[\\\x00-\x1f]{0,99}$"#).trouve(b) else { throw Panne("nom") }
        try git(racine(c), neuve ? ["switch", "-c", b] : ["switch", "--no-guess", b], delai: 120)
    }
    /// Qui enregistre : le nom et l'adresse que Git garde pour ce dépôt seulement.
    public static func signer(_ c: String, _ nom: String, _ mel: String) throws {
        let r = try racine(c), n = nom.trimmingCharacters(in: .whitespacesAndNewlines), e = mel.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !n.isEmpty, n.count <= 200, e.count <= 200, !(n + e).unicodeScalars.contains(where: { $0.value < 32 || $0 == "<" || $0 == ">" }), R(#"^[^\s@"\\]+@[^\s@"\\]+$"#).trouve(e) else { throw Panne("identite") }
        // Écrit dans le fichier, pas par une ligne de commande : le Mac y séparerait les lettres de leurs accents.
        let l = try git(r, ["rev-parse", "--git-common-dir"]).trimmingCharacters(in: .whitespacesAndNewlines), f = URL(fileURLWithPath: l, relativeTo: URL(fileURLWithPath: r, isDirectory: true)).appendingPathComponent("config")
        let q = n.replacingOccurrences(of: "\\", with: "\\\\").replacingOccurrences(of: "\"", with: "\\\""), avant = (try? String(contentsOf: f, encoding: .utf8)) ?? ""
        try Data((avant + (avant.isEmpty || avant.hasSuffix("\n") ? "" : "\n") + "[user]\n\tname = \"\(q)\"\n\temail = \(e)\n").utf8).write(to: f, options: .atomic)
    }
    public static func version(_ c: String, _ m: String) throws {
        let r = try racine(c); guard !m.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { throw Panne("nom") }
        // Sans nom ni adresse, Git refuserait après avoir préparé les fichiers : ils se demandent d'abord.
        do { try git(r, ["var", "GIT_AUTHOR_IDENT"]); try git(r, ["var", "GIT_COMMITTER_IDENT"]) } catch { throw Panne("identite") }
        try git(r, ["add", "-A", "--", "."], delai: 120)
        // Le message passe par un fichier : dans une ligne de commande, le Mac séparerait les lettres de leurs accents.
        let f = FileManager.default.temporaryDirectory.appendingPathComponent("message-" + UUID().uuidString); try Data(m.prefix(2000).utf8).write(to: f); defer { try? FileManager.default.removeItem(at: f) }
        try git(r, ["commit", "--cleanup=whitespace", "-F", f.path, "--", "."], delai: 120)
    }

    // MARK: Commandes et terminal

    static func environnement() -> [String: String] {
        var e = ProcessInfo.processInfo.environment.filter { k, _ in !["THANKSBOB_", "DYLD_", "XPC_", "__CF", "NO_COLOR", "APP_SANDBOX"].contains { k.hasPrefix($0) } }
        // Une application ouverte depuis le Finder ne connaît que les dossiers du système.
        let p = (e["PATH"] ?? "").split(separator: ":").map(String.init); e["PATH"] = (p + ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin", "/usr/sbin", "/sbin"].filter { !p.contains($0) }).joined(separator: ":")
        e["HOME"] = NSHomeDirectory(); if e["LANG"] == nil { e["LANG"] = "en_US.UTF-8" }
        return e
    }
    /// Celui de la personne. `lue` : une commande à lancer, que le contrôle a lue comme du sh ; fish et les autres la liraient autrement.
    static func coquille(lue: Bool = false) -> String {
        if let p = getpwuid(getuid()), let s = p.pointee.pw_shell { let c = String(cString: s); if FileManager.default.isExecutableFile(atPath: c), !c.hasSuffix("nologin"), !c.hasSuffix("false"), !lue || ["sh", "bash", "zsh", "dash", "ksh"].contains((c as NSString).lastPathComponent) { return c } }
        return FileManager.default.isExecutableFile(atPath: "/bin/zsh") ? "/bin/zsh" : "/bin/sh"
    }
    /// Une commande sur une ligne, sans signe caché.
    public static func commandeSure(_ c: String, max: Int = 2000) -> Bool { !c.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && c.utf16.count <= max && !c.unicodeScalars.contains { $0.value < 9 || (11..<32).contains($0.value) || (0x202A...0x202E).contains($0.value) || (0x2066...0x2069).contains($0.value) } }
}

/// Un programme qui tourne dans un vrai terminal. `commande` : une seule commande, sinon la session de la personne.
public final class Pseudo: @unchecked Sendable {
    public let pid: pid_t; private let fd: Int32, file = DispatchQueue(label: "terminal"); private var source: DispatchSourceRead?, clos = false, du = 0, pause = false, muet = false
    private let recu: (Data) -> Void, fini: (Int) -> Void

    public init(dossier: String?, commande: String? = nil, colonnes: Int, lignes: Int, plus: [String: String] = [:], recu: @escaping (Data) -> Void, fini: @escaping (Int) -> Void) throws {
        let c = Machine.coquille(lue: commande != nil), nom = (c as NSString).lastPathComponent
        var env = Machine.environnement(); env["TERM"] = commande == nil ? "xterm-256color" : "dumb"; env["COLORTERM"] = commande == nil ? "truecolor" : nil; env["TERM_PROGRAM"] = "Working Bob"; if commande != nil { env["NO_COLOR"] = "1"; env["PAGER"] = "cat"; env["GIT_PAGER"] = "cat" }; for (k, v) in plus where Cles.nom(k) { env[k] = v }
        // Rien de ce que le service a d'ouvert ne passe au programme : un tuyau gardé là empêcherait un autre outil de finir.
        // Tout est prêt avant de se dédoubler : ensuite, le nouveau programme ne fait que démarrer.
        func c_(_ l: [String]) -> UnsafeMutablePointer<UnsafeMutablePointer<CChar>?> { let p = UnsafeMutablePointer<UnsafeMutablePointer<CChar>?>.allocate(capacity: l.count + 1); for (i, x) in l.enumerated() { p[i] = strdup(x) }; p[l.count] = nil; return p }
        func libre(_ p: UnsafeMutablePointer<UnsafeMutablePointer<CChar>?>) { var i = 0; while let x = p[i] { free(x); i += 1 }; p.deallocate() }
        let a = c_(commande.map { [c, "-lc", $0] } ?? ["-" + nom]), e = c_(env.map { $0 + "=" + $1 }), prog = strdup(c)!, ou = strdup(dossier ?? NSHomeDirectory())!
        defer { libre(a); libre(e); free(prog); free(ou) }
        var m: Int32 = -1, t = winsize(ws_row: UInt16(clamping: max(2, lignes)), ws_col: UInt16(clamping: max(2, colonnes)), ws_xpixel: 0, ws_ypixel: 0)
        let p = forkpty(&m, nil, nil, &t)
        if p == 0 { if chdir(ou) != 0 { _exit(126) }; for s in 1..<32 { signal(Int32(s), SIG_DFL) }; for x in 3..<Int32(256) { close(x) }; execve(prog, a, e); _exit(127) }
        guard p > 0 else { throw Panne("sansterm") }
        pid = p; fd = m; self.recu = recu; self.fini = fini
        _ = fcntl(m, F_SETFD, FD_CLOEXEC)
        let s = DispatchSource.makeReadSource(fileDescriptor: m, queue: file); source = s
        s.setEventHandler { [weak self] in self?.lire() }
        s.setCancelHandler { [weak self] in if self?.muet != true { close(m) } }
        s.resume()
        Thread.detachNewThread { [self] in var s: Int32 = 0; while waitpid(p, &s, 0) < 0 && errno == EINTR {}; let c = s & 0x7f == 0 ? Int(s >> 8 & 0xff) : 128 + Int(s & 0x7f); file.async { self.terminer(c) } }
    }
    private func lire() {
        var b = [UInt8](repeating: 0, count: 65536); let n = read(fd, &b, b.count)
        if n > 0 { du += n; recu(Data(b[0..<n])); if du > 1_000_000, !pause { pause = true; source?.suspend() } }
        else if n == 0 || errno != EAGAIN && errno != EINTR { muet = true; source?.cancel() }
    }
    /// L'écran a fini d'afficher `n` octets : un programme trop bavard, mis en pause, reprend.
    public func lu(_ n: Int) { file.async { [self] in du = max(0, du - n); if pause, du < 300_000 { pause = false; source?.resume() } } }
    /// Le programme est fini : on lit ce qui reste, puis on le dit. C'est sa fin qui compte, pas celle de ce qu'il a laissé derrière lui.
    private func terminer(_ code: Int) {
        var b = [UInt8](repeating: 0, count: 65536), q = pollfd(fd: fd, events: Int16(POLLIN), revents: 0), tours = 0
        while tours < 1000, poll(&q, 1, 0) > 0, q.revents & Int16(POLLIN) != 0 { let n = read(fd, &b, b.count); if n <= 0 { break }; recu(Data(b[0..<n])); tours += 1 }
        clos = true; if pause { pause = false; source?.resume() }
        if !muet { source?.cancel() }; source = nil; if muet { close(fd) }; fini(code)
    }
    public func ecrire(_ d: Data) { file.async { [self] in
        guard !clos else { return }
        d.withUnsafeBytes { o in var i = 0; while i < o.count { let n = write(fd, o.baseAddress! + i, o.count - i); if n > 0 { i += n } else if errno != EINTR { break } } }
    } }
    public func taille(_ c: Int, _ l: Int) { file.async { [self] in guard !clos else { return }; var t = winsize(ws_row: UInt16(clamping: max(2, l)), ws_col: UInt16(clamping: max(2, c)), ws_xpixel: 0, ws_ypixel: 0); _ = ioctl(fd, UInt(TIOCSWINSZ), &t) } }
    /// Arrête le programme et tout ce qu'il a lancé.
    public func arreter() { file.async { [self] in guard !clos else { return }; let p = pid; kill(-p, SIGHUP); kill(-p, SIGTERM); file.asyncAfter(deadline: .now() + 2) { [self] in if !clos { kill(-p, SIGKILL) } } } }
}
#endif
