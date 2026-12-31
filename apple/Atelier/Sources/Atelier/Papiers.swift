import Foundation

// Lire un document sans l'ouvrir ailleurs : Word, Excel, PowerPoint, LibreOffice, livres, archives, mails, calendriers. Tout se passe sur ce Mac.

/// Défait une archive ZIP. Rien n'est écrit sur le disque.
public struct Archive {
    struct Entree { var debut, taille, vraie, methode: Int; var protege: Bool }
    let o: [UInt8]; private(set) var l: [String: Entree] = [:]
    /// Une archive piégée peut tenir en peu de place et grossir sans fin.
    static let plafond = 400_000_000
    public init(_ d: Data) throws {
        o = [UInt8](d); let n = o.count; guard n > 22 else { throw Panne("abime") }
        var f = n - 22; while f >= max(0, n - 65_557), !(o[f] == 0x50 && o[f + 1] == 0x4b && o[f + 2] == 5 && o[f + 3] == 6) { f -= 1 }
        guard f >= max(0, n - 65_557) else { throw Panne("abime") }
        var i = mot(f + 16, 4), total = 0; let combien = mot(f + 10, 2)
        for _ in 0..<combien {
            guard i >= 0, i + 46 <= n, mot(i, 4) == 0x02014b50 else { throw Panne("abime") }
            let nom = mot(i + 28, 2), plus = mot(i + 30, 2), dit = mot(i + 32, 2), la = mot(i + 42, 4), taille = mot(i + 20, 4), vraie = mot(i + 24, 4)
            guard i + 46 + nom <= n, la + 30 <= n, mot(la, 4) == 0x04034b50 else { throw Panne("abime") }
            let debut = la + 30 + mot(la + 26, 2) + mot(la + 28, 2); guard debut + taille <= n else { throw Panne("abime") }
            total += vraie; if total < Self.plafond { l[String(decoding: o[(i + 46)..<(i + 46 + nom)], as: UTF8.self)] = Entree(debut: debut, taille: taille, vraie: vraie, methode: mot(i + 10, 2), protege: mot(i + 8, 2) & 1 == 1) }
            i += 46 + nom + plus + dit
        }
    }
    private func mot(_ i: Int, _ n: Int) -> Int { guard i >= 0, i + n <= o.count else { return -1 }; var r = 0; for k in (0..<n).reversed() { r = r << 8 | Int(o[i + k]) }; return r }
    public var noms: [String] { l.keys.sorted { $0.localizedStandardCompare($1) == .orderedAscending } }
    public func lire(_ n: String) throws -> Data {
        guard let e = l[n] else { throw Panne("abime") }; guard !e.protege else { throw Panne("mdp") }
        let s = o[e.debut..<(e.debut + e.taille)]
        switch e.methode { case 0: return Data(s); case 8: guard let r = Self.gonfler(s, e.vraie), r.count == e.vraie else { throw Panne("abime") }; return Data(r); default: throw Panne("abime") }
    }
    func texte(_ n: String) -> String { ((try? lire(n)).map { String(decoding: $0, as: UTF8.self) }) ?? "" }

    /// L'algorithme « deflate ». Rien si les données sont abîmées ou plus longues qu'annoncé.
    static func gonfler(_ s: ArraySlice<UInt8>, _ prevu: Int) -> [UInt8]? {
        struct Code { var n = [Int](repeating: 0, count: 16), v: [Int] = []
            init(_ t: ArraySlice<Int>) { for x in t { n[x] += 1 }; n[0] = 0; var d = [Int](repeating: 0, count: 17); for i in 1..<16 { d[i + 1] = d[i] + n[i] }; v = [Int](repeating: 0, count: t.count); for (i, x) in t.enumerated() where x > 0 { v[d[x]] = i; d[x] += 1 } }
        }
        let bl = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], xl = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0]
        let bd = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], xd = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13]
        return s.withUnsafeBufferPointer { b in
            var i = 0, tampon = 0, reste = 0, r: [UInt8] = []; r.reserveCapacity(min(prevu, 50_000_000))
            func bits(_ n: Int) -> Int? { while reste < n { guard i < b.count else { return nil }; tampon |= Int(b[i]) << reste; i += 1; reste += 8 }; let v = tampon & (1 << n - 1); tampon >>= n; reste -= n; return v }
            func suivant(_ c: Code) -> Int? { var k = 0, p = 0, d = 0; for n in 1..<16 { guard let x = bits(1) else { return nil }; k |= x; let q = c.n[n]; if k - q < p { return c.v[d + k - p] }; d += q; p = (p + q) << 1; k <<= 1 }; return nil }
            var fini = false
            while !fini {
                guard let f = bits(1), let t = bits(2) else { return nil }; fini = f == 1
                if t == 0 {
                    tampon = 0; reste = 0; guard i + 4 <= b.count else { return nil }; let n = Int(b[i]) | Int(b[i + 1]) << 8; i += 4
                    guard i + n <= b.count, r.count + n <= prevu else { return nil }; r.append(contentsOf: b[i..<(i + n)]); i += n; continue
                }
                var lettres: Code, loins: Code
                if t == 1 { lettres = Code(((0..<288).map { $0 < 144 ? 8 : $0 < 256 ? 9 : $0 < 280 ? 7 : 8 })[...]); loins = Code([Int](repeating: 5, count: 30)[...]) }
                else if t == 2 {
                    guard let a = bits(5), let c = bits(5), let d = bits(4) else { return nil }; let nl = a + 257, nd = c + 1; guard nl <= 286, nd <= 30 else { return nil }
                    var q = [Int](repeating: 0, count: 19); for k in [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15].prefix(d + 4) { guard let x = bits(3) else { return nil }; q[k] = x }
                    let c0 = Code(q[...]); var t: [Int] = []
                    while t.count < nl + nd { guard let x = suivant(c0) else { return nil }
                        if x < 16 { t.append(x) } else if x == 16 { guard let y = t.last, let n = bits(2) else { return nil }; t += Array(repeating: y, count: n + 3) } else { guard let n = bits(x == 17 ? 3 : 7) else { return nil }; t += Array(repeating: 0, count: n + (x == 17 ? 3 : 11)) }
                    }
                    guard t.count == nl + nd else { return nil }; lettres = Code(t[0..<nl]); loins = Code(t[nl...])
                } else { return nil }
                while true {
                    guard let x = suivant(lettres) else { return nil }
                    if x == 256 { break }
                    if x < 256 { guard r.count < prevu else { return nil }; r.append(UInt8(x)); continue }
                    guard x - 257 < 29, let p = bits(xl[x - 257]), let y = suivant(loins), y < 30, let q = bits(xd[y]) else { return nil }
                    let n = bl[x - 257] + p, d = bd[y] + q; guard d <= r.count, r.count + n <= prevu else { return nil }; for _ in 0..<n { r.append(r[r.count - d]) }
                }
            }
            return r
        }
    }
}

/// Un fichier XML, lu balise par balise. Le préfixe des noms (« w: ») est retiré, et aucune entité extérieure n'est suivie.
final class Noeud {
    let nom: String, a: [String: String]; private(set) var enfants: [Noeud] = [], dit = ""; private(set) weak var parent: Noeud?
    init(_ n: String, _ a: [String: String] = [:]) { nom = n; self.a = a }
    /// Le texte de tout ce qu'il contient.
    var texte: String { nom.isEmpty && enfants.isEmpty ? dit : enfants.map(\.texte).joined() }
    var tous: [Noeud] { var r: [Noeud] = [], p = Array(enfants.reversed()); while let x = p.popLast() { r.append(x); p += x.enfants.reversed() }; return r }
    func noms(_ l: String...) -> [Noeud] { tous.filter { l.contains($0.nom) } }
    static func lire(_ t: String) -> Noeud {
        let r = Noeud("#"), u = Array(t.utf8); var ici = r, i = 0
        func court(_ s: Substring) -> String { String(s.split(separator: ":").last ?? s) }
        func texte(_ a: Int, _ b: Int, _ brut: Bool = false) { guard b > a else { return }; let n = Noeud(""); let s = String(decoding: u[a..<b], as: UTF8.self); n.dit = brut ? s : Papiers.entites(s); n.parent = ici; ici.enfants.append(n) }
        func cherche(_ m: String, _ d: Int) -> Int { let k = Array(m.utf8); var j = d; while j + k.count <= u.count { if u[j] == k[0], u[j..<(j + k.count)].elementsEqual(k) { return j }; j += 1 }; return u.count }
        while i < u.count {
            guard u[i] == 60 else { let f = u[i...].firstIndex(of: 60) ?? u.count; texte(i, f); i = f; continue }
            if u[i...].starts(with: "<![CDATA[".utf8) { let f = cherche("]]>", i); texte(i + 9, f, true); i = f + 3; continue }
            if u[i...].starts(with: "<!--".utf8) { i = cherche("-->", i) + 3; continue }
            var f = i + 1, g: UInt8 = 0; while f < u.count, g != 0 || u[f] != 62 { if g != 0 { if u[f] == g { g = 0 } } else if u[f] == 34 || u[f] == 39 { g = u[f] }; f += 1 }
            guard f < u.count else { break }; let s = String(decoding: u[(i + 1)..<f], as: UTF8.self); i = f + 1
            if s.hasPrefix("?") || s.hasPrefix("!") { continue }
            if s.hasPrefix("/") { let n = court(s.dropFirst()[...]).trimmingCharacters(in: .whitespacesAndNewlines); var p: Noeud? = ici; while let q = p, q.nom != n { p = q.parent }; if let q = p?.parent { ici = q }; continue }
            let seul = s.hasSuffix("/"), corps = seul ? s.dropLast() : s[...], fin = corps.firstIndex { $0.isWhitespace } ?? corps.endIndex
            var a: [String: String] = [:]; for m in R(#"([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')"#).tous(String(corps[fin...])) where m.count > 2 { let k = court(m[1][...]); if a[k] == nil || m[1].contains(":") { a[k] = Papiers.entites(m[2].isEmpty && m.count > 3 ? m[3] : m[2]) } }
            let n = Noeud(court(corps[..<fin]), a); n.parent = ici; ici.enfants.append(n); if !seul { ici = n }
        }
        return r
    }
}

public enum Papiers {
    /// Les quelques mots écrits dans le texte donné à l'IA, dans la langue de la personne.
    public struct Mots: Sendable {
        public var feuille = "Feuille « %@ »", page = "Diapositive %@", images = "[Ce document contient aussi des images, non jointes : %@.]", fichier = "Fichier « %@ »", image = "Fichier « %@ » : image", illisible = "Fichier « %@ » : illisible", premiers = "[Seuls les %1$@ premiers fichiers sur %2$@ sont lus.]"
        public var agenda = "Rendez-vous du calendrier", sansTitre = "Sans titre", repete = "(se répète)", de = "De", a = "À", objet = "Objet", vrai = "vrai", faux = "faux"
        public init() {}
        func mis(_ t: String, _ x: String...) -> String { var r = t; for (i, v) in x.enumerated() { r = r.replacingOccurrences(of: "%\(i + 1)$@", with: v) }; if let k = r.range(of: "%@"), let v = x.first { r.replaceSubrange(k, with: v) }; return r }
    }
    public struct Lu: Sendable { public var texte = "", images: [Data] = []; public init(texte: String = "", images: [Data] = []) { self.texte = texte; self.images = images } }
    /// Ce qui part vers une IA. Au-delà, un document coûte trop pour ce qu'il apporte.
    public static let max = 60_000, imagesMax = 30

    /// Lit un document. `code` de la panne : `abime`, `mdp`, `ancien`, `format`, `zero`.
    public static func lire(_ d: Data, nom: String, mots: Mots = .init(), profond: Int = 0) throws -> Lu {
        guard !d.isEmpty else { throw Panne("zero") }; let o = [UInt8](d.prefix(12)), ext = (nom.split(separator: ".").last.map(String.init) ?? "").lowercased()
        if image(d) { return Lu(images: [d]) }
        if o.starts(with: [0x50, 0x4b, 3, 4]) { return try archive(Archive(d), mots, profond) }
        // Un document Office protégé par un mot de passe se range comme un ancien .doc.
        if o.starts(with: [0xd0, 0xcf, 0x11, 0xe0]) { let k = Data("EncryptedPackage".utf16.flatMap { [UInt8($0 & 255), UInt8($0 >> 8)] }); throw Panne(d.range(of: k) == nil ? "ancien" : "mdp") }
        guard !o.starts(with: Array("%PDF".utf8)) else { throw Panne("format") }
        let t = decoder(d); guard estTexte(t) else { throw Panne("format") }
        if t.contains("BEGIN:VCALENDAR") { return Lu(texte: agenda(t, mots)) }
        if ext == "eml" { return Lu(texte: mail(String(d.map { Character(UnicodeScalar($0)) }), mots)) }
        if ["htm", "html", "xhtml"].contains(ext) { return Lu(texte: page(t)) }
        if t.hasPrefix("{\\rtf") { return Lu(texte: rtf(t)) }
        return Lu(texte: t)
    }
    public static func image(_ d: Data) -> Bool {
        let o = [UInt8](d.prefix(16)); if o.starts(with: [0x89, 0x50, 0x4e, 0x47]) || o.starts(with: [0xff, 0xd8, 0xff]) || o.starts(with: Array("GIF8".utf8)) || o.starts(with: [0x49, 0x49, 0x2a, 0]) || o.starts(with: [0x4d, 0x4d, 0, 0x2a]) { return true }
        guard o.count > 11 else { return false }; let s = String(decoding: o[8..<12], as: UTF8.self)
        return o.starts(with: Array("RIFF".utf8)) && s == "WEBP" || o[4..<8].elementsEqual("ftyp".utf8) && ["avif", "avis", "heic", "heix", "hevc", "hevx", "mif1", "msf1"].contains(s)
    }
    static func estTexte(_ t: String) -> Bool { let e = t.unicodeScalars.prefix(4000); return e.count { $0.value < 9 || (14..<32).contains($0.value) || $0.value == 0xfffd } <= e.count / 200 }
    public static func decoder(_ d: Data) -> String {
        if d.starts(with: [0xff, 0xfe]) { return String(data: d.dropFirst(2), encoding: .utf16LittleEndian) ?? "" }
        if d.starts(with: [0xfe, 0xff]) { return String(data: d.dropFirst(2), encoding: .utf16BigEndian) ?? "" }
        if let t = String(data: d, encoding: .utf8) { return t.hasPrefix("\u{feff}") ? String(t.dropFirst()) : t }
        return String(data: d, encoding: .windowsCP1252) ?? String(data: d, encoding: .isoLatin1) ?? ""
    }
    static func entites(_ t: String) -> String {
        guard t.contains("&") else { return t }; let c = ["amp": "&", "lt": "<", "gt": ">", "quot": "\"", "apos": "'", "nbsp": " ", "eacute": "é", "egrave": "è", "ecirc": "ê", "agrave": "à", "acirc": "â", "ccedil": "ç", "ocirc": "ô", "icirc": "î", "ugrave": "ù", "ucirc": "û", "euro": "€", "rsquo": "’", "lsquo": "‘", "laquo": "«", "raquo": "»", "ndash": "–", "mdash": "—", "hellip": "…", "copy": "©"]
        var r = "", s = t[...]
        while let i = s.firstIndex(of: "&") {
            r += s[..<i]; let f = s[i...].prefix(12).firstIndex(of: ";")
            guard let f else { r += "&"; s = s[s.index(after: i)...]; continue }; let k = s[s.index(after: i)..<f]
            let v = k.hasPrefix("#x") || k.hasPrefix("#X") ? UInt32(k.dropFirst(2), radix: 16).flatMap(UnicodeScalar.init).map { String(Character($0)) } : k.hasPrefix("#") ? UInt32(k.dropFirst()).flatMap(UnicodeScalar.init).map { String(Character($0)) } : c[String(k)]
            if let v { r += v; s = s[s.index(after: f)...] } else { r += "&"; s = s[s.index(after: i)...] }
        }
        return r + s
    }

    // MARK: Archives et documents Office

    private static func paragraphes(_ t: String, _ sauts: [String: String] = [:]) -> String {
        Noeud.lire(t).noms("p").map { p in p.tous.map { $0.nom == "t" ? $0.texte : sauts[$0.nom] ?? "" }.joined() }.joined(separator: "\n")
    }
    private static func archive(_ z: Archive, _ m: Mots, _ profond: Int) throws -> Lu {
        let l = z.noms; if z.l.values.contains(where: \.protege) { throw Panne("mdp") }
        func tri(_ r: String) -> [String] { let r = R(r); return l.filter { r.trouve($0) } }
        // Un document fait seulement d'images (pages scannées collées dans Word) : ce sont elles qui comptent.
        func avec(_ t: String, _ r: String) -> Lu {
            let v = tri(r); guard t.trimmingCharacters(in: .whitespacesAndNewlines).count <= 40 else { return Lu(texte: (v.isEmpty ? "" : m.mis(m.images, String(v.count)) + "\n") + t) }
            return Lu(texte: t, images: v.prefix(imagesMax).compactMap { try? z.lire($0) }.filter(image))
        }
        let vues = #"/media/.*\.(png|jpe?g|gif|webp|bmp)$"#
        if z.l["word/document.xml"] != nil {
            _ = try z.lire("word/document.xml"); let p = tri(#"^word/(document|footnotes|header\d+|footer\d+)\.xml$"#); return avec((p.filter { $0.contains("document") } + p.filter { !$0.contains("document") }).map { paragraphes(z.texte($0), ["tab": "\t", "br": "\n"]) }.joined(separator: "\n"), "^word" + vues)
        }
        if z.l["xl/workbook.xml"] != nil { _ = try z.lire("xl/workbook.xml"); return Lu(texte: tableur(z, m)) }
        if z.l["ppt/presentation.xml"] != nil { return avec(tri(#"^ppt/slides/slide\d+\.xml$"#).enumerated().map { m.mis(m.page, String($0 + 1)) + "\n" + paragraphes(z.texte($1)) }.joined(separator: "\n\n"), "^ppt" + vues) }
        if z.l["content.xml"] != nil { _ = try z.lire("content.xml"); return Lu(texte: Noeud.lire(z.texte("content.xml")).noms("p", "h").map(\.texte).joined(separator: "\n")) }
        let livre = tri(#"\.x?html?$"#); if z.l["META-INF/container.xml"] != nil, !livre.isEmpty { return Lu(texte: livre.map { page(z.texte($0)) }.joined(separator: "\n\n")) }
        // Une archive ordinaire : ses fichiers, un par un. Jamais ceux qui gardent des secrets, ni une archive dans une archive dans une archive.
        var r = Lu(); let tout = l.filter { !R(#"/$|^__MACOSX|(^|/)\."#).trouve($0) && !Depot.secret($0) }
        for n in tout.prefix(imagesMax) {
            if profond < 2, let d = try? z.lire(n), let x = try? lire(d, nom: n, mots: m, profond: profond + 1) { r.images += x.images; r.texte += x.texte.isEmpty ? m.mis(m.image, n) + "\n" : m.mis(m.fichier, n) + "\n" + x.texte + "\n\n" } else { r.texte += m.mis(m.illisible, n) + "\n" }
            if r.texte.count > max { break }
        }
        if tout.count > imagesMax { r.texte += m.mis(m.premiers, String(imagesMax), String(tout.count)) }
        r.images = Array(r.images.prefix(imagesMax)); return r
    }
    /// Excel : les valeurs affichées, dates comprises.
    private static func tableur(_ z: Archive, _ m: Mots) -> String {
        let cl = Noeud.lire(z.texte("xl/workbook.xml")); var liens: [String: String] = [:]
        for r in Noeud.lire(z.texte("xl/_rels/workbook.xml.rels")).noms("Relationship") { if let i = r.a["Id"], let t = r.a["Target"] { liens[i] = "xl/" + t.replacingOccurrences(of: #"^/?(xl/)?"#, with: "", options: .regularExpression) } }
        let mots = Noeud.lire(z.texte("xl/sharedStrings.xml")).noms("si").map { s in s.noms("t").filter { $0.parent?.nom != "rPh" }.map(\.texte).joined() }
        let st = Noeud.lire(z.texte("xl/styles.xml")); var codes: [String: String] = [:]; for n in st.noms("numFmt") { if let i = n.a["numFmtId"] { codes[i] = n.a["formatCode"] } }
        let dates = st.noms("cellXfs").flatMap { $0.noms("xf") }.map { x -> Bool in let i = x.a["numFmtId"] ?? "", n = Int(i) ?? 0; return (14...17).contains(n) || n == 22 || R("[dy]").trouve((codes[i] ?? "").replacingOccurrences(of: #""[^"]*"|\[[^\]]*\]"#, with: "", options: .regularExpression)) }
        let base: Double = cl.noms("workbookPr").first.map { ["1", "true"].contains($0.a["date1904"] ?? "") ? 1462 : 0 } ?? 0
        let q = DateFormatter(); q.locale = Locale(identifier: "en_US_POSIX"); q.timeZone = TimeZone(secondsFromGMT: 0); q.dateFormat = "yyyy-MM-dd HH:mm"; var t = ""
        for f in cl.noms("sheet") {
            guard let c = f.a["id"].flatMap({ liens[$0] }), z.l[c] != nil else { continue }; t += m.mis(m.feuille, f.a["name"] ?? "") + "\n"
            for l in Noeud.lire(z.texte(c)).noms("row") {
                var r: [Int: String] = [:], n = 0
                for x in l.noms("c") {
                    let col = (x.a["r"] ?? "").unicodeScalars.filter { (65...90).contains($0.value) }.reduce(0) { min($0 * 26 + Int($1.value) - 64, 20_000) } - 1, v = x.noms("v").first?.texte, s = x.a["s"].flatMap { Int($0) } ?? -1; let y: String?
                    switch x.a["t"] ?? "n" {
                    case "s": y = v.flatMap { Int($0) }.flatMap { mots.indices.contains($0) ? mots[$0] : nil }
                    case "inlineStr": y = x.noms("t").map(\.texte).joined()
                    case "b": y = v == "1" ? m.vrai : m.faux
                    case "n": if dates.indices.contains(s), dates[s], let k = v.flatMap(Double.init), abs(k) < 3_000_000 { let e = q.string(from: Date(timeIntervalSince1970: ((k + base - 25569) * 86400).rounded())); y = e.hasSuffix(" 00:00") ? String(e.dropLast(6)) : e } else { y = v }
                    default: y = v
                    }
                    let i = col < 0 ? n : col; r[i] = y; n = Swift.max(n, i + 1)
                }
                if r.values.contains(where: { !$0.isEmpty }) { t += (0..<n).map { r[$0] ?? "" }.joined(separator: " | ") + "\n" }
                if t.count > max { return t }
            }
            t += "\n"
        }
        return t
    }

    // MARK: Pages, calendriers, mails

    static func page(_ t: String) -> String {
        var s = t; for (a, b) in [(#"(?is)<(style|script|head)\b.*?</\1\s*>"#, ""), ("(?s)<!--.*?-->", ""), (#"(?i)<br\s*/?>|</(p|div|li|tr|h[1-6])\s*>"#, "\n"), ("(?s)<[^>]*>", "")] { s = s.replacingOccurrences(of: a, with: b, options: .regularExpression) }
        return entites(s).replacingOccurrences(of: #"[ \t]+"#, with: " ", options: .regularExpression).replacingOccurrences(of: #"\s*\n\s*\n\s*"#, with: "\n\n", options: .regularExpression).trimmingCharacters(in: .whitespacesAndNewlines)
    }
    static func rtf(_ t: String) -> String {
        var s = t; for (a, b) in [(#"\{\\\*[^{}]*\}|\{\\(fonttbl|colortbl|stylesheet|info)[\s\S]*?\}\}"#, ""), (#"\\par[d]?\b ?"#, "\n")] { s = s.replacingOccurrences(of: a, with: b, options: .regularExpression) }
        for m in Set(R(#"\\'([0-9a-fA-F]{2})"#).tous(s).map { $0[1] }) { if let n = UInt8(m, radix: 16) { s = s.replacingOccurrences(of: "\\'" + m, with: String(data: Data([n]), encoding: .windowsCP1252) ?? "") } }
        for m in R(#"\\u(-?\d+)\??"#).tous(s) { if let n = Int(m[1]), let u = UnicodeScalar(UInt32(n & 65535)), let k = s.range(of: m[0]) { s.replaceSubrange(k, with: String(Character(u))) } }
        return s.replacingOccurrences(of: #"(?i)\\[a-z]+-?\d* ?|[{}]"#, with: "", options: .regularExpression).trimmingCharacters(in: .whitespacesAndNewlines)
    }
    static func agenda(_ t: String, _ m: Mots, _ ici: Date = Date()) -> String {
        let q = DateFormatter(); q.dateStyle = .full; let h = DateFormatter(); h.dateStyle = .full; h.timeStyle = .short; var g = Calendar(identifier: .gregorian); g.timeZone = .current; var u = g; u.timeZone = TimeZone(secondsFromGMT: 0)!
        let l = t.replacingOccurrences(of: #"\r?\n[ \t]"#, with: "", options: .regularExpression).components(separatedBy: "BEGIN:VEVENT").dropFirst().compactMap { e -> (q: Date, r: Bool, x: String)? in
            func v(_ k: String) -> String { (R("(?:^|\\n)" + k + "[^:\\n]*:([^\\r\\n]*)").parts(e)?[1] ?? "").trimmingCharacters(in: .whitespaces).replacingOccurrences(of: "\\n", with: " ").replacingOccurrences(of: "\\N", with: " ").replacingOccurrences(of: #"\\(.)"#, with: "$1", options: .regularExpression) }
            guard let d = R(#"^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)\d\d(Z)?)?"#).parts(v("DTSTART")) else { return nil }; let n = (1...5).map { Int(d[$0]) }
            guard let j = (d[6].isEmpty ? g : u).date(from: DateComponents(year: n[0], month: n[1], day: n[2], hour: n[3] ?? 0, minute: n[4] ?? 0)) else { return nil }
            let s = v("SUMMARY"), o = v("LOCATION"), r = !v("RRULE").isEmpty; return (j, r, (n[3] == nil ? q : h).string(from: j) + " : " + (s.isEmpty ? m.sansTitre : s) + (o.isEmpty ? "" : ", " + o) + (r ? " " + m.repete : ""))
        }.sorted { $0.q < $1.q }
        let venir = l.filter { $0.r || $0.q > ici.addingTimeInterval(-86400) }; return m.agenda + "\n" + (venir.isEmpty ? l : venir).map(\.x).joined(separator: "\n")
    }
    /// Un mail enregistré (.eml), lu octet par octet : chaque partie dit elle-même comment elle est écrite.
    static func mail(_ t: String, _ m: Mots) -> String {
        let p = partie(t.replacingOccurrences(of: "\r\n", with: "\n")); return [(m.de, "From"), (m.a, "To"), ("Date", "Date"), (m.objet, "Subject")].map { "\($0.0) : " + entete(champ(p.tete, $0.1)) }.joined(separator: "\n") + "\n\n" + p.corps
    }
    private static func champ(_ h: String, _ k: String) -> String { (R("(?:^|\\n)" + k + ":[ \\t]*([^\\n]*)").parts(h)?[1] ?? "").trimmingCharacters(in: .whitespaces) }
    private static func partie(_ t: String, _ n: Int = 0) -> (type: String, tete: String, corps: String) {
        let i = t.range(of: "\n\n"), h = String(t[..<(i?.lowerBound ?? t.endIndex)]).replacingOccurrences(of: #"\n[ \t]+"#, with: " ", options: .regularExpression), c = i.map { String(t[$0.upperBound...]) } ?? "", ty = champ(h, "Content-Type"), bas = ty.lowercased()
        if n < 6, let b = R(#"boundary="?([^";]+)"#).parts(ty)?[1] {
            let l = c.components(separatedBy: "--" + b).dropFirst().filter { !$0.hasPrefix("--") }.map { partie($0.hasPrefix("\n") ? String($0.dropFirst()) : $0, n + 1) }
            return (bas, h, (l.first { $0.type.hasPrefix("text/plain") && !$0.corps.isEmpty } ?? l.first { !$0.corps.isEmpty })?.corps ?? "")
        }
        guard ty.isEmpty || bas.hasPrefix("text/") else { return (bas, h, "") }
        let x = brut(c, champ(h, "Content-Transfer-Encoding"), R(#"charset="?([^";\s]+)"#).parts(ty)?[1]).trimmingCharacters(in: .whitespacesAndNewlines); return (ty.isEmpty ? "text/plain" : bas, h, bas.contains("html") ? page(x) : x)
    }
    private static func brut(_ t: String, _ enc: String, _ jeu: String?) -> String {
        var o: [UInt8] = []; let e = enc.lowercased()
        if e.contains("base64") { o = Data(base64Encoded: t, options: .ignoreUnknownCharacters).map { [UInt8]($0) } ?? [] }
        else { let s = Array(t.unicodeScalars.map { UInt8(truncatingIfNeeded: $0.value) }); var i = 0, q = e.contains("quoted"); if !q { o = s; i = s.count }
            while i < s.count { if q, s[i] == 61 { if i + 1 < s.count, s[i + 1] == 10 { i += 2; continue }; if i + 2 < s.count, let v = UInt8(String(decoding: s[(i + 1)...(i + 2)], as: UTF8.self), radix: 16) { o.append(v); i += 3; continue } }; o.append(s[i]); i += 1 }; q = false }
        let d = Data(o); switch (jeu ?? "utf-8").lowercased() { case "iso-8859-1", "windows-1252", "iso-8859-15", "latin1": return String(data: d, encoding: .windowsCP1252) ?? decoder(d); default: return decoder(d) }
    }
    static func entete(_ t: String) -> String {
        var s = t.replacingOccurrences(of: #"\?=\s+=\?"#, with: "?==?", options: .regularExpression)
        for m in R(#"=\?([^?]+)\?([BQbq])\?([^?]*)\?="#).tous(s) { let q = m[2].uppercased() == "Q"; if let k = s.range(of: m[0]) { s.replaceSubrange(k, with: brut(q ? m[3].replacingOccurrences(of: "_", with: " ") : m[3], q ? "quoted" : "base64", m[1])) } }
        return s
    }
}
