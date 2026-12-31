import Foundation

/// Le codage d'un fichier texte : UTF-8, UTF-16 annoncé par ses deux premiers octets, sinon Windows-1252 (Latin-1) quand rien n'y ressemble à du binaire. Mêmes règles que bureau/codage.js.
/// Un fichier se réécrit dans son codage : l'ouvrir ne le convertit pas.
public enum Codage: String, Codable, Sendable {
    case utf8 = "utf-8", utf16le = "utf-16le", utf16be = "utf-16be", w1252 = "windows-1252"
    /// Les octets 128 à 159 de Windows-1252. Ceux qu'il ne définit pas gardent leur numéro.
    private static let haut: [UInt32] = [0x20ac, 0x81, 0x201a, 0x192, 0x201e, 0x2026, 0x2020, 0x2021, 0x2c6, 0x2030, 0x160, 0x2039, 0x152, 0x8d, 0x17d, 0x8f, 0x90, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x2dc, 0x2122, 0x161, 0x203a, 0x153, 0x9d, 0x17e, 0x178]

    /// Le texte et son codage. Rien : ce n'est pas du texte.
    static func lire(_ d: Data) -> (h: String, c: Codage)? {
        let o = [UInt8](d)
        if o.count >= 2, o[0] == 0xff && o[1] == 0xfe || o[0] == 0xfe && o[1] == 0xff {
            guard o.count % 2 == 0 else { return nil }; let petit = o[0] == 0xff
            let u = stride(from: 2, to: o.count, by: 2).map { petit ? UInt16(o[$0]) | UInt16(o[$0 + 1]) << 8 : UInt16(o[$0]) << 8 | UInt16(o[$0 + 1]) }
            guard !u.contains(0), let h = String(validating: u, as: UTF16.self) else { return nil }; return (h, petit ? .utf16le : .utf16be)
        }
        guard !o.contains(0) else { return nil }
        if let h = String(validating: o, as: UTF8.self) { return (h, .utf8) }
        // Ni UTF-8 ni UTF-16 : du texte d'avant, si aucun octet n'est un caractère de commande.
        guard o.allSatisfy({ ($0 >= 9 && $0 <= 13 || $0 >= 32 || $0 == 27) && $0 != 127 }) else { return nil }
        var s = String.UnicodeScalarView(); for x in o { s.append(Unicode.Scalar(x >= 128 && x < 160 ? haut[Int(x) - 128] : UInt32(x))!) }
        return (String(s), .w1252)
    }
    /// Rien : le texte contient un caractère que Windows-1252 ne sait pas écrire.
    func ecrire(_ h: String) -> Data? {
        switch self {
        case .utf8: return Data(h.utf8)
        case .utf16le, .utf16be: return Data(([0xfeff] + Array(h.utf16)).flatMap { (x: UInt16) -> [UInt8] in let a = UInt8(x & 255), b = UInt8(x >> 8); return self == .utf16le ? [a, b] : [b, a] })
        case .w1252:
            var o: [UInt8] = []; o.reserveCapacity(h.utf8.count)
            for s in h.unicodeScalars { let v = s.value; if v < 128 || v > 159 && v < 256 { o.append(UInt8(v)) } else if let i = Self.haut.firstIndex(of: v) { o.append(UInt8(128 + i)) } else { return nil } }
            return Data(o)
        }
    }
}
