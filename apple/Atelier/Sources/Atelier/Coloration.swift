import Foundation

/// Couleurs du code : assez juste pour lire, assez simple pour rester instantané.
public enum Coloration {
    public enum Genre: Sendable { case mot, texte, note, nombre, action, type }
    static let mots = Set("abstract and as asm assert associatedtype async await begin break case catch chan class const continue debugger def default defer del delete do done echo elif else elseif end enum except export extends extension extern fallthrough false final finally fn for foreach from func function get global go goto guard if impl implements import in inout init instanceof interface internal is lambda let local loop match mod module move mut namespace native new nil none not null nullptr of open operator or override package pass priority private protected protocol pub public raise readonly ref rescue return self set static struct sub subscript super switch synchronized template then this throw throws trait true try type typealias typedef typeof undefined union unless unowned unsafe until use using val var virtual void volatile weak when where while with yield True False None Self".split(separator: " ").map(String.init))
    static let diese = Set(["py", "rb", "sh", "bash", "zsh", "yml", "yaml", "toml", "ini", "conf", "cfg", "r", "pl", "ex", "exs", "makefile", "dockerfile", "gitignore", "env", "properties", "gemfile"])
    static let tirets = Set(["sql", "lua", "hs"]), balises = Set(["html", "htm", "xml", "svg", "vue", "svelte", "plist"]), sans = Set(["md", "txt", "csv", "log", "mdx"])

    public static func genres(_ t: String, nom: String) -> [(NSRange, Genre)] {
        let ext = (nom.contains(".") ? nom.split(separator: ".").last.map(String.init) ?? "" : nom).lowercased()
        let u = Array(t.utf16), n = u.count; var r: [(NSRange, Genre)] = [], i = 0
        if sans.contains(ext) {
            var debut = true
            while i < n { if debut, u[i] == 35 { let d = i; while i < n, u[i] != 10 { i += 1 }; r.append((NSRange(location: d, length: i - d), .mot)) } else { debut = u[i] == 10; i += 1 } }
            return ext == "md" || ext == "mdx" ? r : []
        }
        func a(_ k: Int, _ s: String) -> Bool { let v = Array(s.utf16); return k + v.count <= n && (0..<v.count).allSatisfy { u[k + $0] == v[$0] } }
        func lettre(_ c: UInt16) -> Bool { c == 95 || c == 36 || (65...90).contains(c) || (97...122).contains(c) || c > 127 }
        func chiffre(_ c: UInt16) -> Bool { (48...57).contains(c) }
        func jusqua(_ s: String, _ d: Int) -> Int { var k = d; while k < n, !a(k, s) { k += 1 }; return min(n, k + s.utf16.count) }
        func ligne(_ d: Int) -> Int { var k = d; while k < n, u[k] != 10 { k += 1 }; return k }
        func plus(_ d: Int, _ g: Genre) { r.append((NSRange(location: d, length: i - d), g)) }
        let html = balises.contains(ext), css = ["css", "scss", "less", "sass"].contains(ext), json = ext == "json"
        while i < n {
            let c = u[i], d = i
            if html, a(i, "<!--") { i = jusqua("-->", i + 4); plus(d, .note); continue }
            if !html, !diese.contains(ext), a(i, "/*") { i = jusqua("*/", i + 2); plus(d, .note); continue }
            if !html, !css, !diese.contains(ext), !tirets.contains(ext), a(i, "//"), i == 0 || u[i - 1] != 58 { i = ligne(i); plus(d, .note); continue }
            if diese.contains(ext) && c == 35 || tirets.contains(ext) && a(i, "--") { i = ligne(i); plus(d, .note); continue }
            if html, c == 60 { i += 1; if i < n, u[i] == 47 { i += 1 }; let m = i; while i < n, lettre(u[i]) || chiffre(u[i]) || u[i] == 45 { i += 1 }; if i > m { r.append((NSRange(location: m, length: i - m), .mot)) }; continue }
            if c == 34 || c == 39 && !html || c == 96 {
                let trois = String(repeating: Character(Unicode.Scalar(c)!), count: 3)
                if c != 96, a(i, trois) { i = jusqua(trois, i + 3) } else { i += 1; while i < n, u[i] != c, c == 96 || u[i] != 10 { i += u[i] == 92 ? 2 : 1 }; i = min(n, i + (i < n && u[i] == c ? 1 : 0)) }
                var k = i; while json, k < n, u[k] == 32 { k += 1 }
                plus(d, json && k < n && u[k] == 58 ? .action : .texte); continue
            }
            if chiffre(c) { while i < n, chiffre(u[i]) || lettre(u[i]) || u[i] == 46 && i + 1 < n && chiffre(u[i + 1]) { i += 1 }; plus(d, .nombre); continue }
            if lettre(c) {
                while i < n, lettre(u[i]) || chiffre(u[i]) || css && u[i] == 45 { i += 1 }
                if html { continue }
                let m = String(decoding: u[d..<i], as: UTF16.self)
                if css { if i < n, u[i] == 58 { plus(d, .action) } } else if mots.contains(m) || ext == "sql" && mots.contains(m.lowercased()) { plus(d, .mot) } else if i < n, u[i] == 40 { plus(d, .action) } else if (65...90).contains(c) { plus(d, .type) }
                continue
            }
            i += 1
        }
        return r
    }
}
