import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif

/// Les skills de cet ordinateur : celles créées ou importées dans Working Bob (rangées avec ses données), et celles de Claude Code et de Codex, lues là où elles sont.
/// Rien d'ici ne se lance : l'application lit du texte. Même travail que bureau/skills.js.
public actor DossierSkills {
    public typealias Contenu = [(p: String, d: Data)]
    static let fichiers = 200, total = 8_000_000, texte = 200_000, combien = 200
    let ici: URL, lieux: [(Skill.Source, URL)]; private var garde: [String: (trace: String, v: Skill)] = [:]
    /// `ici` : le dossier des skills de Working Bob.
    public init(ici: URL, maison: URL, env: [String: String] = ProcessInfo.processInfo.environment) {
        self.ici = ici; let d = { (v: String, n: String) in env[v].map { URL(fileURLWithPath: $0) } ?? maison.appendingPathComponent(n) }
        lieux = [(.bob, ici), (.claude, d("CLAUDE_CONFIG_DIR", ".claude").appendingPathComponent("skills")), (.codex, d("CODEX_HOME", ".codex").appendingPathComponent("skills")), (.agents, maison.appendingPathComponent(".agents/skills"))]
    }
    static func nomValable(_ n: String) -> Bool { R(#"^[a-z0-9][a-z0-9-]{0,63}$"#, []).trouve(n) }
    /// Un chemin qui reste dans son dossier.
    static func net(_ p: String) throws -> String {
        let l = p.replacingOccurrences(of: "\\", with: "/").split(separator: "/").map(String.init).filter { $0 != "." }
        guard !l.isEmpty, !l.contains(".."), !R(#"^([a-z]:|/)"#).trouve(p), p.count <= 300, !l.contains(where: { R(#"[\x00-\x1f:]"#, []).trouve($0) }) else { throw Panne("chemin") }; return l.joined(separator: "/")
    }
    static func inutile(_ p: String) -> Bool { R(#"(^|/)(\.git|node_modules|__MACOSX|\.DS_Store|__pycache__)(/|$)"#, []).trouve(p) }
    private static func genre(_ u: URL) -> FileAttributeType? { (try? FileManager.default.attributesOfItem(atPath: u.path))?[.type] as? FileAttributeType }
    private static func dossier(_ u: URL) -> Bool { var d: ObjCBool = false; return FileManager.default.fileExists(atPath: u.path, isDirectory: &d) && d.boolValue }
    private static func est(_ u: URL) -> Bool { genre(u) != nil }
    /// Tous les fichiers d'un dossier, sans suivre de raccourci.
    private static func parcourir(_ d: URL, _ voir: (String, URL, Int, Date) throws -> Void) throws {
        func aller(_ x: URL, _ p: String) throws {
            for n in try FileManager.default.contentsOfDirectory(atPath: x.path).sorted() where !inutile(p + n) {
                let u = x.appendingPathComponent(n), a = try FileManager.default.attributesOfItem(atPath: u.path), g = a[.type] as? FileAttributeType
                if g == .typeDirectory { try aller(u, p + n + "/") } else if g == .typeRegular { try voir(p + n, u, (a[.size] as? NSNumber)?.intValue ?? 0, a[.modificationDate] as? Date ?? .distantPast) }
            }
        }
        try aller(d, "")
    }
    static func lu(_ d: URL) throws -> Contenu { var l: Contenu = [], n = 0; try parcourir(d) { p, u, t, _ in n += t; if n > total || l.count >= fichiers { throw Panne("gros") }; l.append((p, try Data(contentsOf: u))) }; return l }
    /// L'empreinte d'une skill entière : un fichier joint qui change la change aussi.
    static func marque(_ l: Contenu) -> String {
        let l = l.sorted { $0.p < $1.p }
        #if canImport(CryptoKit)
        var h = SHA256(); for (p, d) in l { h.update(data: Data((p + "\0\(d.count)\0").utf8)); h.update(data: d) }; return String(h.finalize().map { String(format: "%02x", $0) }.joined().prefix(24))
        #else
        return Machine.empreinte(l.map { "\($0.p)\0\($0.d.count)\0\($0.d.base64EncodedString())" }.joined())
        #endif
    }
    static func binaire(_ d: Data) -> Bool { d.prefix(4000).contains(0) }
    static func fiche(_ s: Skill.Source, _ n: String, _ l: Contenu, _ ou: String) -> Skill {
        Skill(cle: "\(s.rawValue):\(n)", src: s, dossier: n, brut: String(String(decoding: l.first { $0.p == "SKILL.md" }?.d ?? Data(), as: UTF8.self).prefix(texte)), h: marque(l), ou: ou,
              f: l.filter { $0.p != "SKILL.md" }.map { .init(p: $0.p, n: $0.d.count, x: binaire($0.d) || Depot.secret($0.p) ? nil : String(String(decoding: $0.d, as: UTF8.self).prefix(20000))) })
    }
    /// Une skill par SKILL.md trouvé : l'archive peut en contenir plusieurs, à n'importe quelle profondeur.
    static func decouper(_ l: Contenu, defaut: String) -> [(dossier: String, f: Contenu)] {
        let r = l.map(\.p).filter { R(#"(^|/)SKILL\.md$"#).trouve($0) }.map { String($0.dropLast(8)) }, t = r.filter { a in !r.contains { $0 != a && a.hasPrefix($0) } }
        return t.map { r in (r.split(separator: "/").last.map(String.init) ?? defaut, l.filter { $0.p.hasPrefix(r) }.map { x in let q = String(x.p.dropFirst(r.count)); return (q.lowercased() == "skill.md" ? "SKILL.md" : q, x.d) }) }
    }

    /// Toutes les skills. Un dossier qui n'a pas bougé n'est pas relu.
    public func toutes() -> [Skill] {
        var r: [Skill] = [], vus: Set<String> = []
        for (s, base) in lieux {
            for n in ((try? FileManager.default.contentsOfDirectory(atPath: base.path)) ?? []).sorted() where !n.hasPrefix(".") && !n.contains(".tmp") && r.count < Self.combien {
                let u = base.appendingPathComponent(n), d = u.resolvingSymlinksInPath(); guard !vus.contains(d.path), Self.dossier(d) else { continue }
                do {
                    var l: [String] = []; try Self.parcourir(d) { p, _, t, m in if l.count <= Self.fichiers { l.append("\(p)|\(t)|\(m.timeIntervalSince1970)") } }
                    guard l.contains(where: { $0.hasPrefix("SKILL.md|") }) else { continue }; vus.insert(d.path); let k = s.rawValue + d.path, tr = l.joined(separator: "\n")
                    if let x = garde[k], x.trace == tr { r.append(x.v) } else { let v = Self.fiche(s, n, try Self.lu(d), u.path); garde[k] = (tr, v); r.append(v) }
                } catch let e as Panne where e.code == "gros" { r.append(Skill(cle: "\(s.rawValue):\(n)", src: s, dossier: n, brut: "", h: "", ou: u.path, gros: true)) } catch { continue }
            }
        }
        return r
    }
    public func place(_ cle: String) throws -> URL {
        guard let i = cle.firstIndex(of: ":"), let l = lieux.first(where: { $0.0.rawValue == cle[..<i] }) else { throw Panne("absent") }
        let n = String(cle[cle.index(after: i)...]); guard !n.isEmpty, !n.contains("/"), !n.hasPrefix("."), Self.dossier(l.1.appendingPathComponent(n)) else { throw Panne("absent") }; return l.1.appendingPathComponent(n)
    }
    /// Le dossier entier se prépare à côté, puis remplace l'ancien d'un coup.
    @discardableResult func poser(_ nom: String, _ f: Contenu) throws -> Skill {
        guard Self.nomValable(nom) else { throw Panne("nom") }; let g = FileManager.default, d = ici.appendingPathComponent(nom), neuf = ici.appendingPathComponent("\(nom).\(UUID().uuidString).tmp"), vieux = neuf.appendingPathExtension("avant")
        try g.createDirectory(at: neuf, withIntermediateDirectories: true); var parti = false
        do {
            for (p, x) in f { let u = neuf.appendingPathComponent(try Self.net(p)); try g.createDirectory(at: u.deletingLastPathComponent(), withIntermediateDirectories: true); try x.write(to: u) }
            if Self.est(d) { try g.moveItem(at: d, to: vieux); parti = true }; try g.moveItem(at: neuf, to: d); if parti { try? g.removeItem(at: vieux) }
        } catch { if parti { try? g.moveItem(at: vieux, to: d) }; try? g.removeItem(at: neuf); throw error }
        return Self.fiche(.bob, nom, try Self.lu(d), d.path)
    }
    /// Écrit le texte d'une skill de Working Bob. `avant` : son ancien dossier ; ses fichiers joints la suivent.
    public func ecrire(_ nom: String, _ t: String, avant: String = "") throws -> Skill {
        guard !t.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, t.count <= Self.texte, Self.nomValable(nom), avant.isEmpty || Self.nomValable(avant) else { throw Panne("nom") }
        if nom != avant, Self.est(ici.appendingPathComponent(nom)) { throw Panne("existe") }
        let f = avant.isEmpty ? [] : try Self.lu(ici.appendingPathComponent(avant)).filter { $0.p != "SKILL.md" }, r = try poser(nom, [("SKILL.md", Data(t.utf8))] + f)
        if !avant.isEmpty, avant != nom { try? FileManager.default.removeItem(at: ici.appendingPathComponent(avant)) }; return r
    }
    /// Un fichier joint, pour l'IA. Jamais hors du dossier, jamais un fichier de clés.
    public func lire(_ cle: String, _ p: String) throws -> String {
        let d = try place(cle).resolvingSymlinksInPath(), x = try Self.net(p); if Depot.secret(x) { throw Panne("chemin") }
        let u = d.appendingPathComponent(x).resolvingSymlinksInPath(); guard Self.est(u) else { throw Panne("absent") }; guard u.path.hasPrefix(d.path + "/") else { throw Panne("chemin") }
        let t = try Data(contentsOf: u); if t.count > Self.texte * 5 { throw Panne("gros") }; if Self.binaire(t) { throw Panne("binaire") }; return String(String(decoding: t, as: UTF8.self).prefix(Self.texte))
    }
    /// Lit un dossier ou un ZIP choisi par la personne, sans rien installer.
    public nonisolated static func choisie(_ u: URL) throws -> [(v: Skill, f: Contenu)] {
        let l: Contenu; if dossier(u) { l = try lu(u) } else { let t = (try FileManager.default.attributesOfItem(atPath: u.path)[.size] as? NSNumber)?.intValue ?? 0; if t > total { throw Panne("gros") }; l = try Zip.lire(try Data(contentsOf: u), fichiers: fichiers, total: total) }
        let d = decouper(l, defaut: dossier(u) ? u.lastPathComponent : u.deletingPathExtension().lastPathComponent); guard !d.isEmpty else { throw Panne("sansskill") }
        return d.prefix(50).enumerated().map { i, x in var v = fiche(.neuf, x.dossier, x.f, ""); v.cle = "neuf:\(i):\(x.dossier)"; return (v, x.f) }
    }
    /// Installe ce qui vient d'être relu. `remplace` : la personne a dit oui pour une skill du même nom.
    public func installer(_ nom: String, _ f: Contenu, remplace: Bool = false) throws -> Skill { guard Self.nomValable(nom) else { throw Panne("nom") }; if !remplace, Self.est(ici.appendingPathComponent(nom)) { throw Panne("existe") }; return try poser(nom, f) }
    /// Copie une skill de Claude Code ou de Codex dans Working Bob, pour la modifier sans toucher à l'originale.
    public func copier(_ cle: String, _ nom: String) throws -> Skill { try installer(nom, try Self.lu(try place(cle).resolvingSymlinksInPath())) }
}

/// Lire une archive ZIP. Refuse un chemin qui sort du dossier et une archive qui gonfle trop.
enum Zip {
    static func lire(_ donnees: Data, fichiers: Int, total: Int) throws -> DossierSkills.Contenu {
        let b = [UInt8](donnees)
        func u16(_ i: Int) throws -> Int { guard i >= 0, i + 2 <= b.count else { throw Panne("zip") }; return Int(b[i]) | Int(b[i + 1]) << 8 }
        func u32(_ i: Int) throws -> Int { try u16(i) | (try u16(i + 2)) << 16 }
        guard b.count >= 22, let f = stride(from: b.count - 22, through: max(0, b.count - 65557), by: -1).first(where: { b[$0] == 0x50 && b[$0 + 1] == 0x4b && b[$0 + 2] == 5 && b[$0 + 3] == 6 }) else { throw Panne("zip") }
        let n = try u16(f + 10); var o = try u32(f + 16), l: DossierSkills.Contenu = [], somme = 0; if n > 5000 { throw Panne("gros") }
        for _ in 0..<n {
            guard try u32(o) == 0x02014b50 else { throw Panne("zip") }
            let drapeau = try u16(o + 8), m = try u16(o + 10), serre = try u32(o + 20), t = try u32(o + 24), a = try u16(o + 28), x = try u16(o + 30), c = try u16(o + 32), mode = try u32(o + 38) >> 16, loc = try u32(o + 42)
            guard o + 46 + a <= b.count else { throw Panne("zip") }; let nom = String(decoding: b[(o + 46)..<(o + 46 + a)], as: UTF8.self); o += 46 + a + x + c
            if nom.hasSuffix("/") || nom.hasSuffix("\\") || DossierSkills.inutile(nom) || mode & 0xf000 == 0xa000 { continue }
            let p = try DossierSkills.net(nom); guard drapeau & 1 == 0, m == 0 || m == 8 else { throw Panne("zip") }; somme += t; if somme > total || l.count >= fichiers { throw Panne("gros") }
            let d = loc + 30 + (try u16(loc + 26)) + (try u16(loc + 28)); guard d + serre <= b.count else { throw Panne("zip") }
            let r = m == 0 ? Array(b[d..<(d + serre)]) : try gonfler(b[d..<(d + serre)], t); guard r.count == t else { throw Panne("zip") }; l.append((p, Data(r)))
        }
        return l
    }
    private struct Table { var combien = [Int](repeating: 0, count: 16), signes: [Int]
        init(_ l: ArraySlice<Int>) { signes = [Int](repeating: 0, count: l.count); for x in l { combien[x] += 1 }; combien[0] = 0; var o = [Int](repeating: 0, count: 16); for i in 1..<15 { o[i + 1] = o[i] + combien[i] }; for (s, x) in l.enumerated() where x != 0 { signes[o[x]] = s; o[x] += 1 } } }
    private static let longs = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], plus = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0]
    private static let loins = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], bits = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13]
    /// Décompresse (« deflate »). `max` : la taille annoncée ; au-delà, l'archive ment.
    static func gonfler(_ e: ArraySlice<UInt8>, _ max: Int) throws -> [UInt8] {
        var i = e.startIndex, tampon = 0, reste = 0, r: [UInt8] = []; r.reserveCapacity(max)
        func prendre(_ n: Int) throws -> Int { while reste < n { guard i < e.endIndex else { throw Panne("zip") }; tampon |= Int(e[i]) << reste; i += 1; reste += 8 }; let v = tampon & ((1 << n) - 1); tampon >>= n; reste -= n; return v }
        func signe(_ t: Table) throws -> Int { var code = 0, premier = 0, place = 0; for n in 1...15 { code |= try prendre(1); let c = t.combien[n]; if code - c < premier { return t.signes[place + code - premier] }; place += c; premier = (premier + c) << 1; code <<= 1 }; throw Panne("zip") }
        while true {
            let fin = try prendre(1), g = try prendre(2)
            if g == 0 {
                tampon = 0; reste = 0; guard i + 4 <= e.endIndex else { throw Panne("zip") }; let n = Int(e[i]) | Int(e[i + 1]) << 8; i += 4; guard i + n <= e.endIndex, r.count + n <= max else { throw Panne("zip") }; r += e[i..<(i + n)]; i += n
            } else {
                let lettres: Table, dist: Table
                if g == 1 { let l = [Int](repeating: 8, count: 144) + [Int](repeating: 9, count: 112) + [Int](repeating: 7, count: 24) + [Int](repeating: 8, count: 8); lettres = Table(l[...]); dist = Table([Int](repeating: 5, count: 30)[...]) }
                else if g == 2 {
                    let nl = try prendre(5) + 257, nd = try prendre(5) + 1, nc = try prendre(4) + 4; guard nl <= 286, nd <= 30 else { throw Panne("zip") }
                    var l = [Int](repeating: 0, count: 19); for k in 0..<nc { l[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][k]] = try prendre(3) }
                    let t = Table(l[...]); l = []
                    while l.count < nl + nd { let s = try signe(t); if s < 16 { l.append(s) } else { guard s != 16 || !l.isEmpty else { throw Panne("zip") }; let v = s == 16 ? l.last! : 0, n = s == 16 ? try prendre(2) + 3 : s == 17 ? try prendre(3) + 3 : try prendre(7) + 11; guard l.count + n <= nl + nd else { throw Panne("zip") }; l += [Int](repeating: v, count: n) } }
                    lettres = Table(l[0..<nl]); dist = Table(l[nl...])
                } else { throw Panne("zip") }
                while true {
                    let s = try signe(lettres); if s == 256 { break }
                    if s < 256 { guard r.count < max else { throw Panne("zip") }; r.append(UInt8(s)); continue }
                    guard s - 257 < 29 else { throw Panne("zip") }; let n = longs[s - 257] + (try prendre(plus[s - 257])), k = try signe(dist); guard k < 30 else { throw Panne("zip") }
                    let d = loins[k] + (try prendre(bits[k])); guard d <= r.count, r.count + n <= max else { throw Panne("zip") }; for _ in 0..<n { r.append(r[r.count - d]) }
                }
            }
            if fin == 1 { return r }
        }
    }
}
