import Foundation

// Un projet vu par l'IA : quels fichiers lui montrer, et que faire de sa réponse. Même travail que docs/js/depot.js : changer l'un, c'est changer l'autre.

/// Une expression régulière, sans tenir compte des majuscules.
struct R: @unchecked Sendable {
    let r: NSRegularExpression
    init(_ s: String, _ o: NSRegularExpression.Options = [.caseInsensitive]) { r = try! NSRegularExpression(pattern: s, options: o) }
    func trouve(_ t: String) -> Bool { r.firstMatch(in: t, range: NSRange(t.startIndex..., in: t)) != nil }
    func combien(_ t: String) -> Int { r.numberOfMatches(in: t, range: NSRange(t.startIndex..., in: t)) }
    func groupes(_ t: String) -> [String?]? { r.firstMatch(in: t, range: NSRange(t.startIndex..., in: t)).map { m in (0..<m.numberOfRanges).map { Range(m.range(at: $0), in: t).map { String(t[$0]) } } } }
    /// Les groupes du premier endroit trouvé ; un groupe absent est vide.
    func parts(_ t: String) -> [String]? { groupes(t).map { $0.map { $0 ?? "" } } }
    func tous(_ t: String) -> [[String]] { r.matches(in: t, range: NSRange(t.startIndex..., in: t)).map { m in (0..<m.numberOfRanges).map { Range(m.range(at: $0), in: t).map { String(t[$0]) } ?? "" } } }
    func remplacer(_ t: String, par: String) -> String { r.stringByReplacingMatches(in: t, range: NSRange(t.startIndex..., in: t), withTemplate: par) }
}

public struct Fichier: Codable, Hashable, Sendable {
    public var p: String, t: Int
    public init(p: String, t: Int) { self.p = p; self.t = t }
}

public struct Panne: Error, Equatable, LocalizedError, Sendable {
    public let code: String, dit: String
    public init(_ code: String, _ dit: String = "") { self.code = code; self.dit = dit }
    public var errorDescription: String? { dit.isEmpty ? code : dit }
}

public enum Depot {
    static let texte = R(#"\.(html?|css|scss|sass|less|m?[jt]sx?|cjs|vue|svelte|astro|json|md|mdx|txt|ya?ml|toml|ini|cfg|conf|xml|svg|csv|py|rb|php|java|kt|swift|go|rs|c|h|m|mm|cc|cpp|hpp|cs|sh|bat|ps1|sql|lua|dart|r|ex|exs|erl|hs|pl|gradle|properties|tex|liquid|njk|ejs|hbs|twig|plist|strings|entitlements)$|(^|/)(readme|license|dockerfile|makefile|gemfile|procfile|cname|\.gitignore|\.htaccess)$"#)
    static let inutile = R(#"(^|/)(node_modules|vendor|dist|build|out|coverage|\.next|\.git|\.build|DerivedData|__pycache__|target|Pods|\.venv|venv)/|(^|/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|composer\.lock|poetry\.lock|cargo\.lock)$|\.min\.(js|css)$|\.map$"#)
    static let cache = R(#"(^|/)(\.env(\.(?!example|sample)[^/]*)?|[^/]*\.(pem|key|p8|p12|pfx|keystore|jks|mobileprovision)|id_(rsa|dsa|ecdsa|ed25519)[^/]*|\.(npmrc|netrc|pypirc|git-credentials)|credentials(\.json)?|secrets?\.(json|ya?ml|toml))$"#)
    /// Clés et mots de passe : jamais montrés à une IA, même demandés.
    public static func secret(_ p: String) -> Bool { cache.trouve(p) }
    /// Fichiers du projet qu'une IA peut lire.
    public static func lisibles(_ l: [Fichier]) -> [Fichier] { l.filter { texte.trouve($0.p) && !inutile.trouve($0.p) && $0.t < 200_000 && !secret($0.p) } }

    static func plat(_ t: String) -> String { t.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: Locale(identifier: "en")).lowercased() }
    static let vides = Set("avec dans pour mais plus tout tous cette quel quelle est les des une sur par qui que quoi fais faire mets mettre change changer ajoute ajouter modifie modifier corrige corriger the and for with this that what make change add fix update from into fichier file projet project page code quels quelles sont nous vous mon mes ton tes son ses how where which are".split(separator: " ").map(String.init))
    static func mots(_ t: String) -> [String] {
        var vus = Set<String>()
        return plat(t).components(separatedBy: CharacterSet.alphanumerics.inverted).filter { $0.count > 2 && !vides.contains($0) && vus.insert($0).inserted }
    }
    static func nom(_ p: String) -> String { plat(p.split(separator: "/").last.map(String.init) ?? p) }
    static let courants: [(R, Double)] = [(R(#"(^|/)index\.html?$"#), 3), (R("^readme"), 2.5), (R(#"(^|/)(app|main|index)\.[a-z]+$"#), 2), (R(#"^package\.(json|swift)$"#), 1.5), (R(#"\.css$"#), 0.6)]
    static let sens: [(R, R)] = [
        (R("couleur|police|taille|marge|style|design|colou?r|font|schrift|farbe|tipo de letra|色|글꼴|색"), R(#"\.(css|scss|sass|less)$"#)),
        (R("titre|texte|accueil|bouton|menu|title|text|button|home|titel|titulo|boton|タイトル|제목"), R(#"\.(html?|jsx|tsx|vue|svelte|md)$"#)),
    ]
    /// Note d'un fichier d'après son chemin, et son texte s'il est déjà lu. `deja` : fichiers dont on vient de parler.
    static func noter(_ f: Fichier, _ demande: String, deja: [String], texte: String?) -> Double {
        let t = plat(demande), p = plat(f.p), x = texte.map(plat)
        var n = 0.0
        if t.contains(p) || nom(f.p).contains(".") && t.contains(nom(f.p)) { n += 100 }
        if deja.contains(f.p) { n += 8 }
        for m in mots(demande) { if p.contains(m) { n += 6 }; if x?.contains(m) == true { n += 6 } }
        for (r, v) in courants where r.trouve(f.p) { n += v }
        for (r, v) in sens where r.trouve(demande) && v.trouve(f.p) { n += 3 }
        return n - Double(f.p.split(separator: "/").count) * 0.3
    }
    public static func classer(_ l: [Fichier], _ demande: String, deja: [String] = [], textes: [String: String] = [:]) -> [Fichier] {
        l.map { (noter($0, demande, deja: deja, texte: textes[$0.p]), $0) }.sorted { $0.0 != $1.0 ? $0.0 > $1.0 : $0.1.p < $1.1.p }.map(\.1)
    }

    public struct Montre: Equatable, Sendable { public var p: String, h: String, coupe = false }
    /// Fichiers à montrer en entier, tant qu'il reste de la place. Un fichier nommé par la personne est montré même coupé.
    public static func tenir(_ l: [Fichier], _ textes: [String: String], _ demande: String, place: Int, combien: Int = 5) -> [Montre] {
        var r: [Montre] = [], reste = place
        let t = plat(demande)
        for f in l where r.count < combien {
            guard let x = textes[f.p] else { continue }
            let poids = x.count + f.p.count + 20
            if poids <= reste { r.append(Montre(p: f.p, h: x)); reste -= poids }
            else if t.contains(nom(f.p)), reste > 800 { r.append(Montre(p: f.p, h: String(x.prefix(reste - 100)), coupe: true)); reste = 0 }
        }
        return r
    }
    public static func montrer(_ l: [Montre]) -> String { l.map { "FILE: \($0.p)\n```\n\($0.h)\n```" }.joined(separator: "\n\n") }

    /// Un chemin écrit par l'IA, seulement s'il reste dans le projet. Un nom seul retrouve son dossier.
    public static func chemin(_ brut: String, _ connus: some Collection<String>) -> String? {
        var p = brut.trimmingCharacters(in: .whitespacesAndNewlines).trimmingCharacters(in: CharacterSet(charactersIn: "`*\"':")).replacingOccurrences(of: "\\", with: "/")
        while p.hasPrefix("./") || p.hasPrefix("/") { p.removeFirst(p.hasPrefix("/") ? 1 : 2) }
        guard correct(p) else { return nil }
        if connus.contains(p) || p.contains("/") { return p }
        let l = connus.filter { $0.hasSuffix("/" + p) }
        return l.count == 1 ? l.first : p
    }
    /// Un chemin qui reste dans le dossier, sans rien d'étrange.
    public static func correct(_ p: String) -> Bool {
        guard !p.isEmpty, p.utf16.count <= 500, !p.unicodeScalars.contains(where: { $0.value < 32 || "\\<>|?*".unicodeScalars.contains($0) }) else { return false }
        return p.components(separatedBy: "/").allSatisfy { !$0.isEmpty && $0 != "." && $0 != ".." && $0.lowercased() != ".git" }
    }

    static let titre = R(#"^[#*\s`]*(?:file|fichier|archivo|datei|ファイル|파일)\s*[:：]\s*(.+?)[*`\s]*$"#), cloture = R(#"^\s*(`{3,}|~{3,})\s*([^\s`]*)\s*$"#)
    public struct Ecrit: Equatable, Sendable { public var p: String, h: String, coupe = false }
    /// Découpe la réponse. `entier` est faux si l'IA s'est arrêtée dans un fichier.
    public static func decouper(_ t: String) -> (fichiers: [Ecrit], reste: String, entier: Bool) {
        var fichiers: [Ecrit] = [], reste: [String] = [], p = "", dans: [String]?, n = 0
        for l in t.replacingOccurrences(of: "\r", with: "").components(separatedBy: "\n") {
            let c = cloture.groupes(l), langue = c?[2] ?? ""
            if dans != nil {
                if c != nil, !langue.isEmpty { n += 1 } // un bloc ouvert à l'intérieur (fichier Markdown)
                else if c != nil, n > 0 { n -= 1 }
                else if c != nil { fichiers.append(Ecrit(p: p, h: dans!.joined(separator: "\n"))); dans = nil; p = ""; continue }
                dans!.append(l); continue
            }
            if let m = titre.groupes(l)?[1] { p = m; continue }
            if c != nil, !p.isEmpty { dans = []; n = 0; continue }
            if !p.isEmpty, !l.trimmingCharacters(in: .whitespaces).isEmpty { reste.append(p); p = "" }
            reste.append(l)
        }
        if let d = dans { fichiers.append(Ecrit(p: p, h: d.joined(separator: "\n"), coupe: true)) }
        return (fichiers, R(#"\n{3,}"#).remplacer(reste.joined(separator: "\n"), par: "\n\n").trimmingCharacters(in: .whitespacesAndNewlines), dans == nil)
    }

    static let piece = R(#"<{5,}[^\n]*\n([\s\S]*?)\n?={5,}[^\n]*\n([\s\S]*?)\n?>{5,}[^\n]*"#), debut = R("^<{5,}", [.anchorsMatchLines])
    static let paresse = R(#"^\s*(//|#|/\*|<!--|\*)?\s*(\.{3}|…)\s*(le |the |el |der )?(rest|reste|existing|existant|inchang|unchanged|same|resto|unver)"#, [.caseInsensitive, .anchorsMatchLines])
    /// Où se trouve un passage, s'il est présent une seule fois.
    static func seul(_ a: String, dans h: String) -> Range<String.Index>? {
        guard !a.isEmpty, let i = h.range(of: a, options: .literal), h.range(of: a, options: .literal, range: h.unicodeScalars.index(after: i.lowerBound)..<h.endIndex) == nil else { return nil }
        return i
    }
    /// Nouveau texte d'un fichier. Lève « piece » si un passage à remplacer est introuvable, « incomplet » si l'IA a sauté du contenu.
    public static func appliquer(_ avant: String?, _ ecrit: String) throws -> String {
        let crlf = avant?.contains("\r\n") == true, un = { (t: String) in t.replacingOccurrences(of: "\r\n", with: "\n") }, deux = { (t: String) in t.replacingOccurrences(of: "\n", with: "\r\n") }
        if debut.trouve(ecrit) {
            var h = un(avant ?? "")
            let l = piece.tous(un(ecrit))
            guard !l.isEmpty else { throw Panne("piece") }
            for m in l { guard let i = seul(m[1], dans: h) else { throw Panne("piece") }; h.replaceSubrange(i, with: m[2]) }
            return crlf ? deux(h) : h
        }
        if paresse.trouve(ecrit), !paresse.trouve(avant ?? "") { throw Panne("incomplet") }
        if let avant, avant.count > 1500, Double(ecrit.count) < Double(avant.count) * 0.35 { throw Panne("incomplet") }
        var h = un(ecrit); while h.hasSuffix("\n") { h.removeLast() }
        if avant.map({ un($0).hasSuffix("\n") }) ?? true { h += "\n" }
        return crlf ? deux(h) : h
    }

    public struct Ligne: Codable, Hashable, Sendable { public var g: String, t: String; public init(_ g: String, _ t: String) { self.g = g; self.t = t } }
    public struct Differences: Codable, Hashable, Sendable { public var plus = 0, moins = 0, l: [Ligne] = []; public init(plus: Int = 0, moins: Int = 0, l: [Ligne] = []) { self.plus = plus; self.moins = moins; self.l = l } }
    /// Un passage changé : ligne de départ dans le texte d'avant, lignes retirées, lignes ajoutées.
    public struct Morceau: Hashable, Sendable { public var a: Int, moins: [String], plus: [String] }
    /// Deux versions d'un même texte réunies, si elles ne changent pas les mêmes lignes. Rien : elles se touchent.
    public static func reunir(_ base: String, _ nous: String, _ eux: String) -> String? {
        if nous == eux || eux == base { return nous }; if nous == base { return eux }
        let a = morceaux(base, nous), b = morceaux(base, eux)
        if a.contains(where: { x in b.contains { x.a <= $0.a + $0.moins.count && $0.a <= x.a + x.moins.count } }) { return nil }
        let l = base.components(separatedBy: "\n"); var r: [String] = [], i = 0
        for m in (a + b).sorted(by: { $0.a < $1.a }) { r += l[i..<m.a]; r += m.plus; i = m.a + m.moins.count }
        return (r + l[i...]).joined(separator: "\n")
    }
    public static func morceaux(_ avant: String, _ apres: String) -> [Morceau] {
        let x = avant.components(separatedBy: "\n"), y = apres.components(separatedBy: "\n")
        var d = 0, f = 0; while d < x.count, d < y.count, x[d] == y[d] { d += 1 }; while f < x.count - d, f < y.count - d, x[x.count - 1 - f] == y[y.count - 1 - f] { f += 1 }
        let p = Array(x[d..<(x.count - f)]), q = Array(y[d..<(y.count - f)]); if p.isEmpty && q.isEmpty { return [] }
        guard p.count * q.count <= 2_000_000 else { return [Morceau(a: d, moins: p, plus: q)] }
        let w = q.count + 1; var T = [Int32](repeating: 0, count: (p.count + 1) * w), r: [Morceau] = []
        for i in stride(from: p.count - 1, through: 0, by: -1) { for j in stride(from: q.count - 1, through: 0, by: -1) { T[i * w + j] = p[i] == q[j] ? T[(i + 1) * w + j + 1] + 1 : Swift.max(T[(i + 1) * w + j], T[i * w + j + 1]) } }
        var i = 0, j = 0, m: Morceau?
        while i < p.count || j < q.count {
            if i < p.count, j < q.count, p[i] == q[j] { if let z = m { r.append(z); m = nil }; i += 1; j += 1; continue }
            if m == nil { m = Morceau(a: d + i, moins: [], plus: []) }
            if j >= q.count || i < p.count && T[(i + 1) * w + j] >= T[i * w + j + 1] { m!.moins.append(p[i]); i += 1 } else { m!.plus.append(q[j]); j += 1 }
        }
        if let m { r.append(m) }; return r
    }
    /// Le texte d'avant, avec seulement les passages gardés.
    public static func assembler(_ avant: String, _ l: [Morceau], gardes: Set<Int>) -> String {
        var x = avant.components(separatedBy: "\n")
        for (i, m) in l.enumerated().reversed() where gardes.contains(i) { x.replaceSubrange(m.a..<(m.a + m.moins.count), with: m.plus) }
        return x.joined(separator: "\n")
    }
    /// Différences ligne par ligne. « … » : des lignes pareilles sont sautées.
    public static func differences(_ avant: String?, _ apres: String?, max: Int = 300) -> Differences {
        func c(_ t: String?) -> [String] { var l = (t ?? "").replacingOccurrences(of: "\r\n", with: "\n").components(separatedBy: "\n"); if l.last == "" { l.removeLast() }; return l }
        let a = c(avant), b = c(apres)
        var d = 0, f = 0
        while d < a.count, d < b.count, a[d] == b[d] { d += 1 }
        while f < a.count - d, f < b.count - d, a[a.count - 1 - f] == b[b.count - 1 - f] { f += 1 }
        let x = Array(a[d..<(a.count - f)]), y = Array(b[d..<(b.count - f)])
        var r: [Ligne] = []
        if x.count * y.count > 2_000_000 { r = x.map { Ligne("-", $0) } + y.map { Ligne("+", $0) } }
        else {
            let w = y.count + 1; var T = [Int32](repeating: 0, count: (x.count + 1) * w)
            for i in stride(from: x.count - 1, through: 0, by: -1) { for j in stride(from: y.count - 1, through: 0, by: -1) { T[i * w + j] = x[i] == y[j] ? T[(i + 1) * w + j + 1] + 1 : Swift.max(T[(i + 1) * w + j], T[i * w + j + 1]) } }
            var i = 0, j = 0
            while i < x.count || j < y.count {
                if i < x.count, j < y.count, x[i] == y[j] { r.append(Ligne(" ", x[i])); i += 1; j += 1 }
                else if j >= y.count || i < x.count && T[(i + 1) * w + j] >= T[i * w + j + 1] { r.append(Ligne("-", x[i])); i += 1 }
                else { r.append(Ligne("+", y[j])); j += 1 }
            }
        }
        var s = Differences(plus: r.count { $0.g == "+" }, moins: r.count { $0.g == "-" })
        let tout = a[Swift.max(0, d - 2)..<d].map { Ligne(" ", $0) } + r + a[(a.count - f)..<Swift.min(a.count, a.count - f + 2)].map { Ligne(" ", $0) }
        for (i, z) in tout.enumerated() {
            if z.g != " " || tout[Swift.max(0, i - 2)..<Swift.min(tout.count, i + 3)].contains(where: { $0.g != " " }) { s.l.append(z) }
            else if s.l.last?.g != "…" { s.l.append(Ligne("…", "")) }
        }
        if s.l.count > max { s.l = Array(s.l.prefix(max)) + [Ligne("…", "")] }
        return s
    }
}
