import Foundation

/// Du JSON qui garde l'ordre des clés et l'écriture des nombres : ce qu'une IA envoie lui est rendu tel quel.
public indirect enum J: Equatable, Sendable, ExpressibleByStringLiteral, ExpressibleByBooleanLiteral, ExpressibleByIntegerLiteral, ExpressibleByArrayLiteral, ExpressibleByDictionaryLiteral {
    case nul, vrai(Bool), nombre(String), texte(String), liste([J]), objet([(String, J)])
    public init(stringLiteral v: String) { self = .texte(v) }
    public init(booleanLiteral v: Bool) { self = .vrai(v) }
    public init(integerLiteral v: Int) { self = .nombre(String(v)) }
    public init(arrayLiteral v: J...) { self = .liste(v) }
    public init(dictionaryLiteral v: (String, J)...) { self = .objet(v) }

    public static func == (a: J, b: J) -> Bool { a.ecrit == b.ecrit }
    public var string: String? { if case .texte(let t) = self { t } else { nil } }
    public var int: Int? { if case .nombre(let n) = self { Int(n) ?? Double(n).map { Int($0) } } else { nil } }
    public var bool: Bool? { if case .vrai(let b) = self { b } else { nil } }
    public var array: [J]? { if case .liste(let l) = self { l } else { nil } }
    public var estObjet: Bool { if case .objet = self { true } else { false } }
    public subscript(k: String) -> J? {
        get { if case .objet(let o) = self { o.first { $0.0 == k }?.1 } else { nil } }
        set {
            guard case .objet(var o) = self else { return }
            if let i = o.firstIndex(where: { $0.0 == k }) { if let newValue { o[i].1 = newValue } else { o.remove(at: i) } } else if let newValue { o.append((k, newValue)) }
            self = .objet(o)
        }
    }

    public var ecrit: String { var s = ""; ecrire(&s); return s }
    private func ecrire(_ s: inout String) {
        switch self {
        case .nul: s += "null"
        case .vrai(let b): s += b ? "true" : "false"
        case .nombre(let n): s += n
        case .texte(let t): Self.guillemets(t, &s)
        case .liste(let l): s += "["; for (i, x) in l.enumerated() { if i > 0 { s += "," }; x.ecrire(&s) }; s += "]"
        case .objet(let o): s += "{"; for (i, x) in o.enumerated() { if i > 0 { s += "," }; Self.guillemets(x.0, &s); s += ":"; x.1.ecrire(&s) }; s += "}"
        }
    }
    private static func guillemets(_ t: String, _ s: inout String) {
        s += "\""
        for c in t.unicodeScalars {
            switch c {
            case "\"": s += "\\\""
            case "\\": s += "\\\\"
            case "\n": s += "\\n"
            case "\r": s += "\\r"
            case "\t": s += "\\t"
            default: if c.value < 32 { s += String(format: "\\u%04x", c.value) } else { s.unicodeScalars.append(c) }
            }
        }
        s += "\""
    }

    public static func lire(_ t: String) -> J? { var l = Lecteur(o: Array(t.utf8)); guard let v = try? l.valeur(0) else { return nil }; l.blancs(); return l.i == l.o.count ? v : nil }

    private struct Lecteur {
        struct Faux: Error {}
        let o: [UInt8]; var i = 0
        mutating func blancs() { while i < o.count, [32, 10, 13, 9].contains(o[i]) { i += 1 } }
        mutating func passe(_ t: StaticString) throws { let n = t.utf8CodeUnitCount; guard i + n <= o.count, memcmp(o.withUnsafeBufferPointer { $0.baseAddress! + i }, t.utf8Start, n) == 0 else { throw Faux() }; i += n }
        mutating func valeur(_ p: Int) throws -> J {
            blancs(); guard i < o.count, p < 200 else { throw Faux() }
            switch o[i] {
            case UInt8(ascii: "{"):
                i += 1; var l: [(String, J)] = []; blancs()
                if i < o.count, o[i] == UInt8(ascii: "}") { i += 1; return .objet([]) }
                while true {
                    blancs(); let k = try texte(); blancs(); try passe(":"); l.append((k, try valeur(p + 1))); blancs()
                    guard i < o.count else { throw Faux() }
                    if o[i] == UInt8(ascii: ",") { i += 1 } else { try passe("}"); return .objet(l) }
                }
            case UInt8(ascii: "["):
                i += 1; var l: [J] = []; blancs()
                if i < o.count, o[i] == UInt8(ascii: "]") { i += 1; return .liste([]) }
                while true { l.append(try valeur(p + 1)); blancs(); guard i < o.count else { throw Faux() }; if o[i] == UInt8(ascii: ",") { i += 1 } else { try passe("]"); return .liste(l) } }
            case UInt8(ascii: "\""): return .texte(try texte())
            case UInt8(ascii: "t"): try passe("true"); return .vrai(true)
            case UInt8(ascii: "f"): try passe("false"); return .vrai(false)
            case UInt8(ascii: "n"): try passe("null"); return .nul
            default:
                let d = i; while i < o.count, "+-.eE0123456789".utf8.contains(o[i]) { i += 1 }
                let n = String(decoding: o[d..<i], as: UTF8.self); guard Double(n) != nil else { throw Faux() }
                return .nombre(n)
            }
        }
        mutating func texte() throws -> String {
            try passe("\""); var r: [UInt8] = []
            while i < o.count {
                let c = o[i]; i += 1
                if c == UInt8(ascii: "\"") { return String(decoding: r, as: UTF8.self) }
                guard c == UInt8(ascii: "\\") else { if c < 32 { throw Faux() }; r.append(c); continue }
                guard i < o.count else { throw Faux() }
                let e = o[i]; i += 1
                switch e {
                case UInt8(ascii: "n"): r.append(10)
                case UInt8(ascii: "r"): r.append(13)
                case UInt8(ascii: "t"): r.append(9)
                case UInt8(ascii: "b"): r.append(8)
                case UInt8(ascii: "f"): r.append(12)
                case UInt8(ascii: "\""), UInt8(ascii: "\\"), UInt8(ascii: "/"): r.append(e)
                case UInt8(ascii: "u"):
                    var u = try hexa()
                    if (0xD800..<0xDC00).contains(u), i + 6 <= o.count, o[i] == UInt8(ascii: "\\"), o[i + 1] == UInt8(ascii: "u") {
                        let ici = i; i += 2; let b = try hexa()
                        if (0xDC00..<0xE000).contains(b) { u = 0x10000 + (u - 0xD800) << 10 + (b - 0xDC00) } else { i = ici }
                    }
                    r += Array(String(Character(Unicode.Scalar(u) ?? "\u{FFFD}")).utf8)
                default: throw Faux()
                }
            }
            throw Faux()
        }
        mutating func hexa() throws -> UInt32 { guard i + 4 <= o.count, let v = UInt32(String(decoding: o[i..<(i + 4)], as: UTF8.self), radix: 16) else { throw Faux() }; i += 4; return v }
    }
}
