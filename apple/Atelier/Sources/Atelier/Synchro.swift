import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif
#if canImport(Compression)
import Compression
#endif

/// La synchronisation chiffrée entre appareils, la même que docs/js/synchro.js. Le code ne quitte jamais l'appareil.
/// Les discussions des autres appareils sont gardées telles quelles : une discussion sur un dossier de ce Mac reste ici, comme sur PC.
public enum Synchro {
    static let lettres = Array("23456789ABCDEFGHJKLMNPQRSTUVWXYZ")
    public static func nouveauCode() -> String { grouper((0..<20).map { _ in lettres[Int.random(in: 0..<32)] }) }
    private static func grouper(_ l: [Character]) -> String { stride(from: 0, to: 20, by: 5).map { String(l[$0..<$0 + 5]) }.joined(separator: "-") }
    /// Le code écrit par la personne, ou rien s'il n'est pas complet.
    public static func lireCode(_ t: String) -> String? { let c = Array(t.uppercased().filter { $0.isASCII && ($0.isLetter || $0.isNumber) }); return c.count == 20 && c.allSatisfy(lettres.contains) ? grouper(c) : nil }

    public struct Memoire: Codable, Equatable, Sendable { public var u: String, t: String; public init(u: String, t: String) { self.u = u; self.t = t } }
    /// Ce qui était commun la dernière fois.
    public struct Base: Codable, Equatable, Sendable { public var reglages: [String: String] = [:], mem: [String: String] = [:], cls: [String: String]?; public init() {} }
    public static let reglages = ["n", "lg", "ton", "tu", "note", "ncode", "garde", "wid", "cols"]   // cols : les collections, qui existent même vides
    /// Effacé d'un côté et intact de l'autre : effacé. Modifié des deux côtés : celui d'ici. Déjà là sous un autre identifiant : un seul.
    public static func fusion(_ base: [String: String], _ ici: [Memoire], _ la: [Memoire]) -> [Memoire] {
        var r: [Memoire] = [], vus = Set<String>()
        for x in ici {
            guard let y = la.first(where: { $0.u == x.u }) else {
                if base[x.u] == x.t { continue }
                if base[x.u] == nil, let z = la.first(where: { $0.t == x.t }), !vus.contains(z.u), !ici.contains(where: { $0.u == z.u }) { vus.insert(z.u); r.append(z) } else { r.append(x) }; continue
            }
            vus.insert(x.u); r.append(x.t != y.t && base[x.u] == x.t ? y : x)
        }
        return r + la.filter { !vus.contains($0.u) && base[$0.u] != $0.t }
    }
    /// Les réglages en JSON, par nom. Celui qui a changé ici l'emporte ; sinon, celui d'en ligne.
    public static func fusion(_ base: [String: String]?, _ ici: [String: String], _ la: [String: String]) -> [String: String] {
        var r: [String: String] = [:]; for k in reglages { let change = base.map { $0[k] != ici[k] } ?? false; if let v = change || la[k] == nil ? ici[k] : la[k] { r[k] = v } }; return r
    }

    #if canImport(CryptoKit) && canImport(Compression)
    private static func cle(_ code: String, _ id: String) -> SymmetricKey { HKDF<SHA256>.deriveKey(inputKeyMaterial: SymmetricKey(data: Data(code.replacingOccurrences(of: "-", with: "").utf8)), salt: Data(id.utf8), info: Data("thanksbob-synchro-1".utf8), outputByteCount: 32) }
    public static func chiffrer(_ t: String, _ code: String, _ id: String) throws -> String {
        let b = try AES.GCM.seal(gzip(Data(t.utf8)), using: cle(code, id), authenticating: Data(id.utf8)); return (Data(b.nonce) + b.ciphertext + b.tag).base64EncodedString()
    }
    public static func dechiffrer(_ t: String, _ code: String, _ id: String) throws -> String {
        guard let d = Data(base64Encoded: t), let b = try? AES.GCM.SealedBox(combined: d), let z = try? AES.GCM.open(b, using: cle(code, id), authenticating: Data(id.utf8)) else { throw Panne("code") }
        guard let x = degzip(z) else { throw Panne("synchro") }; return String(decoding: x, as: UTF8.self)
    }
    private static func passer(_ d: Data, _ op: FilterOperation) throws -> Data { var r = Data(); let f = try OutputFilter(op, using: .zlib) { if let x = $0 { r.append(x) } }; try f.write(d); try f.finalize(); return r }
    static func gzip(_ d: Data) throws -> Data {
        var r = Data([0x1f, 0x8b, 8, 0, 0, 0, 0, 0, 0, 0xff]); r.append(try passer(d, .compress)); var c: UInt32 = 0xffffffff
        for o in d { c ^= UInt32(o); for _ in 0..<8 { c = c & 1 == 1 ? (c >> 1) ^ 0xedb88320 : c >> 1 } }; c = ~c
        for n in [c, UInt32(truncatingIfNeeded: d.count)] { withUnsafeBytes(of: n.littleEndian) { r.append(contentsOf: $0) } }; return r
    }
    static func degzip(_ d: Data) -> Data? {
        let b = [UInt8](d); guard b.count > 18, b[0] == 0x1f, b[1] == 0x8b, b[2] == 8 else { return nil }; var i = 10; let f = b[3]
        if f & 4 != 0 { i += 2 + Int(b[10]) + Int(b[11]) << 8 }; for m in [8, 16] as [UInt8] where f & m != 0 { while i < b.count, b[i] != 0 { i += 1 }; i += 1 }; if f & 2 != 0 { i += 2 }
        guard i < b.count - 8 else { return nil }; return try? passer(Data(b[i..<(b.count - 8)]), .decompress)
    }
    #endif
}
