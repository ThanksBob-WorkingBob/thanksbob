import Foundation

// Le coffre : toutes les clés de la personne, dans le trousseau du Mac, rangées par dépôt et attachées à une adresse. Mêmes règles que bureau/coffre.js.
// Une clé enregistrée ne se relit jamais à l'écran. Elle part seulement vers son adresse, ou vers un programme que la personne accepte, et se cache partout où elle reviendrait.

public enum Cles {
    private static let ici: Set<String> = ["localhost", "127.0.0.1", "[::1]", "::1"]
    /// L'origine exacte d'une adresse (https, hôte, port), ou nil si une clé ne peut pas y partir. `http` : permis aussi en clair, pour un serveur que la personne a elle-même écrit ainsi.
    public static func origine(_ t: String, http: Bool = false) -> String? {
        guard !t.isEmpty, !t.contains(where: { $0.isWhitespace || $0 == "\\" }), let u = URL(string: t) else { return nil }; return origine(u, http: http)
    }
    public static func origine(_ u: URL, http: Bool = false) -> String? {
        guard let s = u.scheme?.lowercased(), let h = u.host?.lowercased(), !h.isEmpty, u.user == nil, u.password == nil else { return nil }
        guard s == "https" || s == "http" && (http || ici.contains(h)) else { return nil }
        let nom = h.contains(":") && !h.hasPrefix("[") ? "[" + h + "]" : h, port = u.port.flatMap { $0 == (s == "https" ? 443 : 80) ? nil : ":" + String($0) } ?? ""
        return s + "://" + nom + port
    }
    /// L'adresse telle qu'elle se lit : sans « https:// ».
    public static func hote(_ o: String) -> String { o.replacingOccurrences(of: "https://", with: "").replacingOccurrences(of: "http://", with: "") }
    /// Ce que la personne tape : « api.exemple.com » vaut « https://api.exemple.com ».
    public static func adresse(_ t: String) -> String? { let x = t.trimmingCharacters(in: .whitespacesAndNewlines); return origine(x.contains("://") ? x : "https://" + x, http: false) }

    /// Un nom de variable, et ceux qui changeraient le programme lui-même.
    public static func nom(_ v: String) -> Bool { R("^[A-Z_][A-Z0-9_]{1,80}$").trouve(v) && !reserve.trouve(v) }
    private static let reserve = R(#"^(PATH|HOME|SHELL|USER|IFS|ENV|BASH_ENV|ZDOTDIR|NODE_OPTIONS|PYTHON\w*|PERL\w*|RUBY\w*|LD_\w*|DYLD_\w*|ELECTRON\w*|GIT_\w+|COMSPEC|PATHEXT|SYSTEMROOT|TEMP|TMP|TMPDIR)$"#)

    private static let simples = CharacterSet(charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_.!~*'()")
    static func encodee(_ t: String) -> String { t.addingPercentEncoding(withAllowedCharacters: simples) ?? t }
    /// Les façons courantes d'écrire une clé : telle quelle, dans une adresse, en JSON, en base 64 (même au milieu d'un autre texte) et en hexadécimal.
    static func formes(_ v: String) -> [String] {
        var l: Set<String> = [v, encodee(v), String(J.texte(v).ecrit.dropFirst().dropLast())]; let o = Array(v.utf8)
        l.insert(petits(encodee(v)))
        // Selon la place de la clé dans le texte encodé, ses lettres changent : trois cas.
        for k in 0..<3 {
            let t = Array(Data([UInt8](repeating: 0, count: k) + o).base64EncodedString()), a = (k * 8 + 5) / 6, b = (k + o.count) * 8 / 6; guard b - a >= 8, b <= t.count else { continue }
            let m = String(t[a..<b]); l.insert(m); l.insert(m.replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_")); l.insert(encodee(m))
        }
        if o.count >= 6 { let h = o.map { String(format: "%02x", $0) }.joined(); l.insert(h); l.insert(h.uppercased()) }
        return Array(l)
    }
    /// « %2B » s'écrit aussi « %2b ».
    private static func petits(_ t: String) -> String {
        var r = "", n = 0; for c in t { if c == "%" { n = 2; r.append(c) } else if n > 0 { n -= 1; r += String(c).lowercased() } else { r.append(c) } }; return r
    }
    static let motCle = R(#"KEY|TOKEN|SECRET|PASS|PWD|CRED|AUTH|PRIVATE|CLE\b"#)
}

/// Cache des clés dans un texte, même coupées par des retours à la ligne (la base 64 d'un terminal).
public struct Masque: Sendable {
    /// Les formes rangées par leurs trois premières lettres, la plus longue d'abord.
    private var par: [UInt32: [[UInt8]]] = [:]
    public var mot = "[•••]"
    public init(_ valeurs: [String], mot: String = "[•••]") {
        self.mot = mot; var l: Set<String> = []
        for v in valeurs where v.utf8.count >= 6 { for f in Cles.formes(v) { let x = String(f.unicodeScalars.filter { !Self.blanc($0.value) }.map { Character($0) }); if x.utf8.count >= 6 { l.insert(x) } } }
        for x in l.sorted(by: { $0.utf8.count > $1.utf8.count }) { let b = Array(x.utf8); par[Self.tete(b, 0), default: []].append(b) }
    }
    public var vide: Bool { par.isEmpty }
    private static func blanc(_ c: UInt32) -> Bool { c == 32 || (9...13).contains(c) }
    private static func tete(_ b: [UInt8], _ i: Int) -> UInt32 { UInt32(b[i]) << 16 | UInt32(b[i + 1]) << 8 | UInt32(b[i + 2]) }
    public func tout(_ t: String) -> String {
        guard !par.isEmpty else { return t }
        let o = Array(t.utf8); var serre: [UInt8] = [], ou: [Int] = []; serre.reserveCapacity(o.count); ou.reserveCapacity(o.count)
        for i in 0..<o.count where !Self.blanc(UInt32(o[i])) { serre.append(o[i]); ou.append(i) }
        var r: [UInt8] = [], fait = 0, i = 0, vu = false
        while i + 3 <= serre.count {
            if let l = par[Self.tete(serre, i)], let n = Self.longueur(l, serre, i) { r += o[fait..<ou[i]]; r += Array(mot.utf8); i += n; fait = ou[i - 1] + 1; vu = true } else { i += 1 }
        }
        guard vu else { return t }; r += o[fait...]; return String(decoding: r, as: UTF8.self)
    }
    private static func longueur(_ l: [[UInt8]], _ t: [UInt8], _ i: Int) -> Int? {
        for f in l where i + f.count <= t.count { var k = 0; while k < f.count, t[i + k] == f[k] { k += 1 }; if k == f.count { return k } }
        return nil
    }
}

/// Là où les clés sont vraiment gardées : le trousseau du Mac, ou un faux dans les essais.
public protocol LieuSur: AnyObject, Sendable {
    /// nil : rien à ce nom. Une erreur : le trousseau ne répond pas, et rien ne doit s'écrire.
    func lire(_ compte: String) throws -> String?
    func poser(_ compte: String, _ v: String) -> Bool
    @discardableResult func oter(_ compte: String) -> Bool
}

public final class Coffre: @unchecked Sendable {
    /// Ce qui se montre d'une clé, jamais sa valeur. `h` : les seules adresses où elle part ; `prog` : elle est donnée à un programme ; `d` : le nom du dépôt.
    public struct Fiche: Codable, Hashable, Sendable {
        public var r = "", h: [String] = [], n = "", i = "", d = "", prog: Bool? = nil, le = Date()
        public init(h: [String] = [], n: String, i: String = "", d: String = "", prog: Bool? = nil) { self.h = h; self.n = n; self.i = i; self.d = d; self.prog = prog }
        /// Un programme la reçoit, en vrai.
        public var donnee: Bool { prog == true || h.isEmpty }
    }
    public struct Cle: Hashable, Sendable, Identifiable {
        public var place: String, f: Fiche; public var id: String { place }
        /// Son nom de variable.
        public var v: String { place.split(separator: "/").last.map(String.init) ?? place }
        /// « partout », « depot », « fil », « mcp » ou « cli ».
        public var genre: String { place.split(separator: "/").first.map(String.init) ?? "" }
    }
    private struct Tout: Codable { var f: [String: Fiche] = [:], laisse: [String: [String]] = [:], ici: [String: Bool] = [:] }
    public static let compte = "coffre"
    private let lieu: LieuSur, verrou = NSRecursiveLock()
    private var t: Tout? = nil, clair: [String: String] = [:], masque: Masque? = nil
    /// Les clés rangées ailleurs dans le trousseau (fournisseurs, GitHub…) : elles se cachent aussi.
    public var ailleurs: () -> [String] = { [] }
    public init(_ l: LieuSur) { lieu = l }

    private func tout() throws -> Tout {
        if let t { return t }
        let s: String?; do { s = try lieu.lire(Self.compte) } catch { throw Panne("coffre") }
        guard let s else { let x = Tout(); t = x; return x }
        if let x = try? JSONDecoder().decode(Tout.self, from: Data(s.utf8)) { t = x; return x }
        // Une liste illisible n'est jamais écrasée : elle est mise de côté.
        guard lieu.poser(Self.compte + "-illisible-\(Int(Date().timeIntervalSince1970))", s) else { throw Panne("coffre") }
        let x = Tout(); t = x; return x
    }
    /// La liste change d'un seul coup : l'ancienne reste si la nouvelle ne se relit pas.
    private func garder(_ n: Tout) throws {
        let avant = try tout(), e = JSONEncoder(); e.outputFormatting = .sortedKeys
        guard let d = try? e.encode(n) else { throw Panne("coffre") }; let s = String(decoding: d, as: UTF8.self)
        if lieu.poser(Self.compte, s), (try? lieu.lire(Self.compte)) == s { t = n; masque = nil; return }
        if let a = try? e.encode(avant) { _ = lieu.poser(Self.compte, String(decoding: a, as: UTF8.self)) }
        throw Panne("coffre")
    }
    private static let place = R(#"^[\w./@:-]{3,300}$"#, [])
    private static func bonne(_ v: String, vide: Bool) -> Bool { (vide || !v.isEmpty) && v.utf8.count <= 16000 && !v.unicodeScalars.contains { $0.value < 9 || $0.value == 11 || $0.value == 12 || (14..<32).contains($0.value) } }

    /// Range une clé à sa place. Elle est relue avant de dire oui : ce qui appelle peut alors effacer l'ancienne copie.
    public func poser(_ v: String, _ place: String, _ f: Fiche) throws {
        verrou.lock(); defer { verrou.unlock() }
        let g = place.split(separator: "/").first ?? ""
        guard Self.place.trouve(place), Self.bonne(v, vide: g == "mcp" || g == "cli") else { throw Panne("coffreforme") }
        var x = f, l: [String] = []; for h in f.h { guard let o = Cles.origine(h, http: true) else { throw Panne("coffreadresse") }; if !l.contains(o) { l.append(o) } }
        x.h = l; x.r = "cle-" + UUID().uuidString.lowercased(); x.le = Date(); var n = try tout(); let avant = n.f[place]
        guard lieu.poser(x.r, v), (try? lieu.lire(x.r)) == v else { lieu.oter(x.r); throw Panne("coffre") }
        n.f[place] = x; do { try garder(n) } catch { lieu.oter(x.r); throw error }
        clair[x.r] = v; if let avant { lieu.oter(avant.r); clair[avant.r] = nil }; masque = nil
    }
    /// La même clé, avec une nouvelle valeur. Son adresse ne change jamais ainsi.
    public func remplacer(_ place: String, _ v: String) throws { verrou.lock(); defer { verrou.unlock() }; guard let f = try tout().f[place] else { throw Panne("coffreabsente") }; try poser(v, place, f) }
    /// Oublie une clé, ou toutes celles d'une place qui finit par « / ».
    @discardableResult public func retirer(_ place: String) throws -> Int {
        verrou.lock(); defer { verrou.unlock() }
        var n = try tout(); let l = n.f.filter { $0.key == place || place.hasSuffix("/") && $0.key.hasPrefix(place) }; guard !l.isEmpty else { return 0 }
        for k in l.keys { n.f[k] = nil }; try garder(n); for x in l.values { lieu.oter(x.r); clair[x.r] = nil }; masque = nil; return l.count
    }
    /// Le trousseau laisse-t-il lire la liste des clés ?
    public var repond: Bool { verrou.lock(); defer { verrou.unlock() }; return (try? tout()) != nil }
    /// Les clés d'une place, sans leur valeur.
    public func liste(_ debut: String = "") -> [Cle] {
        verrou.lock(); defer { verrou.unlock() }
        return ((try? tout())?.f ?? [:]).filter { $0.key.hasPrefix(debut) }.map { Cle(place: $0.key, f: $0.value) }.sorted { $0.place < $1.place }
    }
    /// La clé rangée à une place, pour l'ordinateur seulement : un en-tête, un programme accepté, un serveur MCP.
    public func valeur(_ place: String) -> String? {
        verrou.lock(); defer { verrou.unlock() }
        guard let x = (try? tout())?.f[place] else { return nil }; if let v = clair[x.r] { return v }
        guard let v = (try? lieu.lire(x.r)) else { return nil }; clair[x.r] = v; return v
    }
    /// Toutes les clés d'une place, par nom de variable.
    public func valeurs(_ debut: String) -> [String: String] { var d: [String: String] = [:]; for c in liste(debut) { if let v = valeur(c.place) { d[c.v] = v } }; return d }

    // MARK: Cacher

    public func oublierMasque() { verrou.lock(); masque = nil; verrou.unlock() }
    public func cacher(_ t: String) -> String {
        verrou.lock(); defer { verrou.unlock() }
        if let masque { return masque.tout(t) }; var l: [String] = []
        // « production » ou « 1 », donné à un programme, n'est pas une clé.
        for c in liste() { if let v = valeur(c.place), !["mcp", "cli"].contains(c.genre) || v.count >= 8 && Cles.motCle.trouve(c.v) { l.append(v) } }
        let m = Masque(l + ailleurs()); masque = m; return m.tout(t)
    }

    // MARK: Ce que la personne a choisi

    /// Les clés laissées dans un fichier : elles ne se proposent plus.
    public func laisser(_ dep: String, _ noms: [String]) throws { verrou.lock(); defer { verrou.unlock() }; var n = try tout(); n.laisse[dep] = Array(Set((n.laisse[dep] ?? []) + noms).sorted().prefix(500)); try garder(n) }
    public func laissees(_ dep: String) -> [String] { verrou.lock(); defer { verrou.unlock() }; return (try? tout())?.laisse[dep] ?? [] }
    /// Les clés d'un dépôt servent-elles sur ce Mac ? Oui au départ.
    public func ici(_ dep: String) -> Bool { verrou.lock(); defer { verrou.unlock() }; return (try? tout())?.ici[dep] ?? true }
    public func ici(_ dep: String, _ v: Bool) throws { verrou.lock(); defer { verrou.unlock() }; var n = try tout(); n.ici[dep] = v ? nil : false; try garder(n) }

    // MARK: Déménager

    /// Un ancien endroit du trousseau qui tenait plusieurs clés ensemble : chacune est rangée et relue, puis l'ancien s'efface. Coupé au milieu, le reste se fait au lancement suivant ; illisible, il reste où il est.
    @discardableResult public func demenager(_ compte: String, vers debut: String, nom n: (String) -> String = { $0 }, lire lit: (String) -> [String: String]) -> Bool {
        verrou.lock(); defer { verrou.unlock() }
        guard let t = (try? lieu.lire(compte)) else { return false }; let d = lit(t); guard !d.isEmpty else { return false }
        for (k, v) in d.sorted(by: { $0.key < $1.key }) where valeur(debut + k) == nil { do { try poser(v, debut + k, Fiche(n: n(k), prog: true)) } catch { return false } }
        // Relu depuis le trousseau, pas de mémoire.
        let f = (try? tout())?.f ?? [:]; guard d.keys.allSatisfy({ k in f[debut + k].map { (try? lieu.lire($0.r)) != nil } ?? false }) else { return false }
        return lieu.oter(compte)
    }
}
