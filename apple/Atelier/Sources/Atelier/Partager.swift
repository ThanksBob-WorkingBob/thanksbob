import Foundation

// Un classeur partagé entre plusieurs personnes, ou suivi sur plusieurs appareils : ce qui part, ce qui revient. Mêmes règles que docs/js/partage-classeur.js et docs/js/synchro.js.
// Tout est chiffré sur l'appareil. La clé est dans l'invitation, que la personne donne elle-même : le serveur ne la reçoit jamais.

extension J {
    /// Le même texte pour deux objets égaux, quel que soit l'ordre de leurs clés.
    public var stable: String {
        switch self {
        case .liste(let l): "[" + l.map(\.stable).joined(separator: ",") + "]"
        case .objet(let o): "{" + o.sorted { $0.0 < $1.0 }.map { J.texte($0.0).ecrit + ":" + $0.1.stable }.joined(separator: ",") + "}"
        default: ecrit
        }
    }
    /// Le contenu, sans son numéro.
    var nu: String { var x = self; x["u"] = nil; return x.stable }
    public var marque: String { Machine.empreinte(nu) }
    public var u: String { self["u"]?.string ?? "" }
    /// Un objet sans ses champs vides.
    public static func plein(_ l: [(String, J?)]) -> J { .objet(l.compactMap { k, v in v.map { (k, $0) } }) }
}

extension Synchro {
    /// Réunit deux listes à partir de ce qui était commun la dernière fois. `de` : le numéro que la version d'ici portait avant.
    /// Effacé d'un côté et intact de l'autre : effacé. Effacé d'un côté mais modifié de l'autre : gardé.
    /// Modifié des deux côtés : la discussion la plus longue si l'une continue l'autre, sinon les deux ; `deux` réunit le reste.
    public static func reunir(_ base: [String: String], _ ici: [J], _ la: [J], neuf: () -> String = { UUID().uuidString.lowercased() }, deux: ((J, J) -> J)? = nil) -> [(x: J, de: String?)] {
        var r: [(x: J, de: String?)] = [], vus = Set<String>(); let L = Dictionary(la.map { ($0.u, $0) }, uniquingKeysWith: { a, _ in a }), miens = Set(ici.map(\.u))
        func debute(_ a: [J], _ b: [J]) -> Bool { a.count <= b.count && zip(a, b).allSatisfy { $0.stable == $1.stable } }
        for x in ici {
            guard let y = L[x.u] else {
                let b = base[x.u]; if let b, b == x.marque { continue }
                if b == nil, deux == nil, let z = la.first(where: { $0.nu == x.nu }), !vus.contains(z.u), !miens.contains(z.u) { vus.insert(z.u); r.append((z, x.u)) } else { r.append((x, nil)) }; continue
            }
            vus.insert(x.u); let hx = x.marque, hy = y.marque
            if hx == hy || hy == base[x.u] { r.append((x, nil)) } else if hx == base[x.u] { r.append((y, nil)) }
            else if let a = x["ms"]?.array, let b = y["ms"]?.array {
                if debute(b, a) { r.append((x, nil)) } else if debute(a, b) { r.append((y, nil)) } else { var z = x; z["u"] = .texte(neuf()); r += [(y, nil), (z, x.u)] }
            } else { r.append((deux?(x, y) ?? x, nil)) }
        }
        return r + la.filter { !vus.contains($0.u) && base[$0.u] != $0.marque }.map { ($0, nil) }
    }
    /// Un classeur changé des deux côtés : le nom d'ici, et les instructions, dépôts et souvenirs des deux.
    public static func deuxClasseurs(_ x: J, _ y: J) -> J {
        func unir(_ n: String, _ cle: (J) -> String) -> J? { guard x[n] != nil || y[n] != nil else { return nil }; let a = x[n]?.array ?? []; var vus = Set(a.map(cle)); return .liste(a + (y[n]?.array ?? []).filter { vus.insert(cle($0)).inserted }) }
        var r = y; if case .objet(let o) = x { for (k, v) in o { r[k] = v } }
        r["gh"] = unir("gh") { $0["d"]?.string ?? "" } ?? []; r["c"] = unir("c") { $0.stable } ?? []; r["m"] = unir("m") { $0.u } ?? []; if let z = unir("ref", { $0.stable }) { r["ref"] = z }; return r
    }
}

/// Ce qui voyage pour un classeur partagé : le classeur, ses souvenirs, les textes de ses fichiers, et les discussions partagées une à une.
public struct Paquet: Equatable, Sendable {
    public var cls: J, mem: [J], f: [J], chats: [J]
    public init(cls: J, mem: [J] = [], f: [J] = [], chats: [J] = []) { self.cls = cls; self.mem = mem; self.f = f; self.chats = chats }
    public init?(_ j: J) { guard (j["v"]?.int ?? 1) <= 1, let k = j["cls"]?.array?.first, k.estObjet else { return nil }; self.init(cls: k, mem: j["mem"]?.array ?? [], f: j["f"]?.array ?? [], chats: j["chats"]?.array ?? []) }
    public var j: J { ["v": 1, "cls": .liste([cls]), "mem": .liste(mem), "f": .liste(f), "chats": .liste(chats)] }
    public var marques: [String: String] { Dictionary(([cls] + mem + f + chats).map { ($0.u, $0.marque) }, uniquingKeysWith: { a, _ in a }) }
    /// Réunit ce qui est ici et ce qui est chez les autres. Qui lit seulement reçoit, et garde pour soi ce qu'il ajoute à une discussion.
    public static func reunir(_ base: [String: String], _ ici: Paquet, _ la: Paquet, lit: Bool) -> Paquet {
        // Au premier échange, le nom est celui des autres.
        let un = { (x: J, y: J) -> J in var r = Synchro.deuxClasseurs(x, y); r["m"] = nil; if base[x.u] == nil { for n in ["n", "i", "k"] { r[n] = y[n] } }; return r }, garde = { (x: J, _: J) in x }
        let f = { (a: [J], b: [J], d: ((J, J) -> J)?) in Synchro.reunir(base, a, b, deux: d) }
        return Paquet(cls: lit ? la.cls : f([ici.cls], [la.cls], un).first?.x ?? la.cls, mem: lit ? la.mem : f(ici.mem, la.mem, garde).map(\.x), f: lit ? la.f : f(ici.f, la.f, garde).map(\.x), chats: f(ici.chats, la.chats, nil).filter { $0.de == nil }.map(\.x))
    }
    /// Ce que devient une discussion d'ici quand elle revient des autres.
    public enum Suite: Equatable { case rien, ajouter([J]), aPart }
    /// La même : rien. Continuée ailleurs : les messages en plus. Continuée des deux côtés : les deux restent, celle d'ici n'est plus partagée.
    public static func suite(ici x: J, la z: J) -> Suite {
        if x.marque == z.marque { return .rien }; let a = x["ms"]?.array ?? [], b = z["ms"]?.array ?? []
        return a.count <= b.count && zip(a, b).allSatisfy { $0.stable == $1.stable } ? .ajouter(Array(b.dropFirst(a.count))) : .aPart
    }
}

/// Le texte à donner à la personne invitée. Le serveur ne garde que l'empreinte du dernier morceau, à usage unique.
public enum Invitation {
    private static let forme = #"([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.((?:[2-9A-HJ-NP-Z]{5}-){3}[2-9A-HJ-NP-Z]{5})\.((?:[2-9A-HJ-NP-Z]{5}-){3}[2-9A-HJ-NP-Z]{5})"#
    public static func neuve(_ id: String, _ cle: String) -> (texte: String, mot: String) { let m = Synchro.nouveauCode(); return ("\(id).\(cle).\(m)", m) }
    public static func lire(_ t: String) -> (id: String, cle: String, mot: String)? {
        let t = t.filter { !$0.isWhitespace }; guard let r = t.range(of: forme, options: .regularExpression) else { return nil }; let l = t[r].split(separator: ".").map(String.init); return l.count == 3 ? (l[0], l[1], l[2]) : nil
    }
}
