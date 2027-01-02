#if os(macOS) || os(Linux)
import Foundation
#if canImport(Glibc)
import Glibc
#endif

// Les clés écrites en clair dans les fichiers .env d'un dépôt : trouvées par du code ordinaire, jamais par une IA. Mêmes règles que bureau/env.js.

/// Une clé trouvée : son fichier, son nom, sa valeur. Elle ne va que du service au coffre.
public struct CleEnv: Codable, Hashable, Sendable { public var f: String, v: String, x: String; public init(f: String, v: String, x: String) { self.f = f; self.v = v; self.x = x } }
/// `suivis` : les fichiers que Git suit. Leurs anciennes versions gardent les clés.
public struct EnvVu: Codable, Hashable, Sendable { public var l: [CleEnv] = [], suivis: [String] = []; public init() {} }

public enum Env {
    private static let fichier = R(#"^\.env(\.(?!example$|sample$|template$|dist$|defaults$)[\w.-]{1,40})?$"#)
    private static let saute: Set<String> = ["node_modules", ".git", "dist", "build", "out", "target", "vendor", "coverage", ".venv", "venv", "__pycache__", ".next", ".nuxt", ".cache", ".bob-prepare"]
    private static let ligne = R(#"^(\s*(?:export\s+)?([A-Za-z_]\w{0,100})\s*=\s*)(.*)$"#, [])
    private static let secret = R(#"(^|_)(API_?KEY|KEY|TOKEN|SECRET|PASSWORD|PASSWD|PASS|PWD|CREDENTIALS?|PRIVATE|DSN|WEBHOOK(_URL)?|DATABASE_URL|DB_URL|MONGO(DB)?_URI|REDIS_URL|CONNECTION_STRING)(_|$)"#)
    private static let publique = R(#"PUBLIC|PUBLISHABLE|_KEY_ID$|KEYCLOAK_URL|TOKEN_(TTL|EXPIR|LIFETIME|URL)|PASSWORD_MIN|SECRET_NAME"#)
    private static let fausse = R(#"^(|x{3,}|\*{3,}|\.{3,}|<.*>|\[.*\]|\{\{.*\}\}|\$\{.*\}|change[-_ ]?me|your[-_ ].*|votre[-_ ].*|todo|example|secret|password|test|dev|null|undefined|true|false|none|\d{1,6})$"#)
    private static let avecPasse = R(#"^[a-z][\w+.-]*://[^/\s:@]*:[^@\s]+@"#), maison = R(#"^https?://(localhost|127\.)"#)
    private static let guillemet = R(#"^(["'`])((?:\\.|(?!\1).)*)\1"#, []), remarque = R(#"\s+#.*$"#, [])

    /// Les lignes, sans leur retour. Un « \r » de Windows reste au bout.
    private static func lignes(_ t: String) -> [String] { t.utf8.split(separator: 10, omittingEmptySubsequences: false).map { String(decoding: $0, as: UTF8.self) } }
    private static func nue(_ x: String) -> (t: String, fin: String) { x.utf8.last == 13 ? (String(decoding: x.utf8.dropLast(), as: UTF8.self), "\r") : (x, "") }
    private static func blanc(_ t: String) -> String { t.trimmingCharacters(in: .whitespacesAndNewlines) }
    /// Une ligne « NOM=valeur » : ce qui précède la valeur, le nom, la valeur écrite. Rien pour une remarque.
    private static func lue(_ x: String) -> (avant: String, nom: String, v: String)? { guard !blanc(x).hasPrefix("#"), let p = ligne.parts(x) else { return nil }; return (p[1], p[2], p[3]) }
    /// La valeur, sans ses guillemets ni sa remarque. Rien si elle continue sur la ligne suivante : la moitié d'une clé ne vaut rien.
    private static func valeur(_ t: String) -> String? {
        let x = blanc(t); guard let c = x.first else { return "" }
        if "\"'`".contains(c) { guard let p = guillemet.parts(x) else { return nil }; return c == "\"" ? p[2].replacingOccurrences(of: "\\n", with: "\n").replacingOccurrences(of: "\\\"", with: "\"").replacingOccurrences(of: "\\$", with: "$").replacingOccurrences(of: "\\\\", with: "\\") : p[2] }
        return blanc(remarque.remplacer(x, par: ""))
    }
    /// Ce qui ressemble à une clé. Une adresse avec un mot de passe dedans en est une, quel que soit son nom.
    public static func cles(_ t: String) -> [(v: String, x: String)] {
        lignes(t).compactMap { l -> (v: String, x: String)? in
            guard let (_, nom, brut) = lue(nue(l).t), let v = valeur(brut), v.count >= 6, !fausse.trouve(v), !publique.trouve(nom) else { return nil }
            return secret.trouve(nom) && !maison.trouve(v) || avecPasse.trouve(v) ? (nom, v) : nil
        }
    }
    /// Le même texte, ces clés sans leur valeur. Le nom reste : le programme sait encore ce qu'il lui faut. Une valeur qui a changé depuis reste où elle est.
    public static func sans(_ t: String, _ l: [CleEnv]) -> String {
        lignes(t).map { x -> String in
            let (n, fin) = nue(x); guard let (avant, nom, brut) = lue(n), let v = valeur(brut), l.contains(where: { $0.v == nom && $0.x == v }) else { return x }
            var a = avant; while a.last?.isWhitespace == true { a.removeLast() }; return a + fin
        }.joined(separator: "\n")
    }
    /// Les fichiers .env d'un dossier, jusqu'à trois dossiers de profondeur. Un raccourci n'est pas suivi.
    static func fichiers(_ r: String) -> [String] {
        var l: [String] = []
        func va(_ d: String, _ pre: String, _ n: Int) {
            for x in ((try? FileManager.default.contentsOfDirectory(atPath: d)) ?? []).sorted() {
                let g = Machine.genre(d + "/" + x, suivre: false)
                if g == S_IFREG, fichier.trouve(x) { if l.count < 40 { l.append(pre + x) } } else if g == S_IFDIR, n > 0, !saute.contains(x), !x.hasPrefix(".") || n == 3 { va(d + "/" + x, pre + x + "/", n - 1) }
            }
        }
        va(r, "", 3); return l
    }
    private static func lire(_ c: String) -> String? { guard let d = FileManager.default.contents(atPath: c), d.count < 500_000 else { return nil }; return String(data: d, encoding: .utf8) }

    public static func chercher(_ c: String) throws -> EnvVu {
        let r = try Machine.racine(c); var s = EnvVu()
        for f in fichiers(r) { if let t = lire(r + "/" + f) { s.l += cles(t).map { CleEnv(f: f, v: $0.v, x: $0.x) } } }
        let l = Array(Set(s.l.map(\.f))).sorted(); if !l.isEmpty, let t = try? Machine.git(r, ["ls-files", "-z", "--"] + l) { s.suivis = t.split(separator: "\0").map(String.init) }
        return s
    }
    /// Retire ces clés de leurs fichiers, chacun d'un seul geste : il est entier avant comme après. Aucune copie n'en est gardée. Rend le nombre de clés effacées.
    public static func effacer(_ c: String, _ l: [CleEnv]) throws -> Int {
        let r = try Machine.racine(c), ici = Set(fichiers(r)); var n = 0
        for f in Set(l.map(\.f)).sorted() where ici.contains(f) {
            let p = r + "/" + f, mien = l.filter { $0.f == f }; guard let t = lire(p) else { continue }; let y = sans(t, mien); guard y != t else { continue }
            let droits = (try? FileManager.default.attributesOfItem(atPath: p))?[.posixPermissions] as? NSNumber, part = p + ".bob-part"
            guard FileManager.default.createFile(atPath: part, contents: Data(y.utf8), attributes: [.posixPermissions: droits ?? NSNumber(value: 0o600)]), rename(part, p) == 0 else { try? FileManager.default.removeItem(atPath: part); throw Panne("ecriture") }
            let reste = Set(cles(y).map { $0.v + "\0" + $0.x }); n += Set(cles(t).map { $0.v + "\0" + $0.x }).subtracting(reste).count
        }
        return n
    }
    /// Un fichier rendu par un service (un son, une image), posé dans le dépôt. Il n'en remplace aucun, et ne va pas là où il se lancerait tout seul.
    public static func poser(_ c: String, _ p: String, _ d: Data) throws -> String {
        let r = try Machine.racine(c), f = try Machine.place(r, p), b = p.lowercased().split(separator: "/").map(String.init)
        guard !Depot.secret(p), d.count <= 60_000_000, !b.contains(where: { [".git", ".claude", ".codex", ".husky", ".github", ".vscode", ".mcp.json"].contains($0) }) else { throw Panne("chemin") }
        guard Machine.genre(f, suivre: false) == nil else { throw Panne("existe") }
        do { try FileManager.default.createDirectory(atPath: (f as NSString).deletingLastPathComponent, withIntermediateDirectories: true); try d.write(to: URL(fileURLWithPath: f), options: .withoutOverwriting) } catch { throw Panne("ecriture") }
        return p
    }
}
#endif
