import Foundation
import Network
import Security

/// La boîte mail de la personne, lue directement chez son fournisseur (IMAP), sans passer par un serveur à nous.
struct CompteMail: Codable, Equatable {
    var adresse: String
    var serveur: String
    var motDePasse: String

    static let serveurs: [(domaines: [String], serveur: String, aide: URL?)] = [
        (["gmail.com", "googlemail.com"], "imap.gmail.com", URL(string: "https://myaccount.google.com/apppasswords")),
        (["icloud.com", "me.com", "mac.com"], "imap.mail.me.com", URL(string: "https://account.apple.com/account/manage")),
        (["yahoo.com", "yahoo.fr", "yahoo.es", "yahoo.de", "yahoo.co.uk", "ymail.com"], "imap.mail.yahoo.com", URL(string: "https://login.yahoo.com/account/security")),
        (["orange.fr", "wanadoo.fr"], "imap.orange.fr", nil), (["free.fr"], "imap.free.fr", nil), (["sfr.fr", "neuf.fr"], "imap.sfr.fr", nil),
        (["laposte.net"], "imap.laposte.net", nil), (["bbox.fr"], "imap.bbox.fr", nil), (["gmx.com", "gmx.fr"], "imap.gmx.com", nil), (["gmx.de", "gmx.net"], "imap.gmx.net", nil),
        (["web.de"], "imap.web.de", nil), (["t-online.de"], "secureimap.t-online.de", nil), (["yahoo.co.jp"], "imap.mail.yahoo.co.jp", nil), (["naver.com"], "imap.naver.com", nil), (["daum.net", "hanmail.net"], "imap.daum.net", nil),
    ]
    private static func domaine(_ a: String) -> String { a.split(separator: "@").last.map { $0.lowercased() } ?? "" }
    static func serveur(pour a: String) -> String { let d = domaine(a); return serveurs.first { $0.domaines.contains(d) }?.serveur ?? (a.contains("@") && d.contains(".") ? "imap." + d : "") }
    /// Ces fournisseurs demandent un mot de passe créé exprès, à la place de l'habituel.
    static func aide(pour a: String) -> URL? { let d = domaine(a); return serveurs.first { $0.domaines.contains(d) }?.aide }
    /// Microsoft a fermé cet accès.
    static func refuse(_ a: String) -> Bool { ["outlook.", "hotmail.", "live.", "msn."].contains { domaine(a).hasPrefix($0) } }

    // Le trousseau de l'appareil, partagé avec le widget. Il ne part ni dans iCloud ni dans une sauvegarde.
    private static var fiche: [CFString: Any] { [kSecClass: kSecClassGenericPassword, kSecAttrService: "thanksbob.mail", kSecAttrAccount: "compte", kSecAttrAccessGroup: Coffre.groupe] }
    static func lire() -> CompteMail? {
        var r: CFTypeRef?
        guard SecItemCopyMatching(fiche.merging([kSecReturnData: true]) { $1 } as CFDictionary, &r) == errSecSuccess, let d = r as? Data else { return nil }
        return try? JSONDecoder().decode(CompteMail.self, from: d)
    }
    @discardableResult static func garder(_ c: CompteMail?) -> Bool {
        SecItemDelete(fiche as CFDictionary)
        guard let c, let d = try? JSONEncoder().encode(c) else { return c == nil }
        return SecItemAdd(fiche.merging([kSecValueData: d, kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]) { $1 } as CFDictionary, nil) == errSecSuccess
    }
}

/// Lecture seule : la boîte est ouverte avec EXAMINE, rien n'est marqué comme lu, seuls l'expéditeur, l'objet et la date sont demandés.
final class Imap: @unchecked Sendable {
    private let c: NWConnection
    private var tampon = Data(), numero = 0

    init(_ hote: String, port: UInt16 = 993, chiffre: Bool = true) { c = NWConnection(host: .init(hote), port: .init(rawValue: port)!, using: chiffre ? .tls : .tcp) }

    static func derniers(_ compte: CompteMail, combien: Int = 7, port: UInt16 = 993, chiffre: Bool = true) async throws -> [Ligne] {
        let i = Imap(compte.serveur, port: port, chiffre: chiffre)
        defer { i.c.cancel() }
        return try await withTaskCancellationHandler {
            try await avecDelai(15) { try await i.lire(compte, combien) }
        } onCancel: { i.c.cancel() }
    }

    private func lire(_ compte: CompteMail, _ combien: Int) async throws -> [Ligne] {
        try await ouvrir()
        _ = try await ligne()
        guard !(compte.adresse + compte.motDePasse).contains(where: \.isNewline) else { throw PanneSource.motDePasse }
        do { _ = try await commande("LOGIN \(Self.cite(compte.adresse)) \(Self.cite(compte.motDePasse))") } catch PanneSource.refus { throw PanneSource.motDePasse }
        let n = try await commande("EXAMINE INBOX").compactMap { r in r.texte.wholeMatch(of: #/\* (\d+) EXISTS\s*/#).flatMap { Int($0.1) } }.first ?? 0
        guard n > 0 else { return [] }
        let r = try await commande("FETCH \(max(1, n - combien + 1)):\(n) (FLAGS BODY.PEEK[HEADER.FIELDS (FROM SUBJECT DATE)])")
        _ = try? await commande("LOGOUT")
        return r.filter { $0.texte.contains(" FETCH ") && !$0.blocs.isEmpty }.reversed().map { Entete.ligne($0.blocs[0], lu: $0.texte.localizedCaseInsensitiveContains("\\Seen")) }
    }

    private static func cite(_ t: String) -> String { "\"" + t.replacingOccurrences(of: "\\", with: "\\\\").replacingOccurrences(of: "\"", with: "\\\"") + "\"" }

    private func ouvrir() async throws {
        try await withCheckedThrowingContinuation { (k: CheckedContinuation<Void, Error>) in
            c.stateUpdateHandler = { [c] e in
                switch e {
                case .ready: c.stateUpdateHandler = nil; k.resume()
                case .waiting, .failed, .cancelled: c.stateUpdateHandler = nil; k.resume(throwing: PanneSource.reseau)
                default: break
                }
            }
            c.start(queue: DispatchQueue(label: "imap"))
        }
    }

    private func recevoir() async throws {
        let d: Data = try await withCheckedThrowingContinuation { k in
            c.receive(minimumIncompleteLength: 1, maximumLength: 65536) { d, _, _, _ in if let d, !d.isEmpty { k.resume(returning: d) } else { k.resume(throwing: PanneSource.reseau) } }
        }
        tampon.append(d)
        guard tampon.count < 1_000_000 else { throw PanneSource.reseau }
    }

    private func ligne() async throws -> String {
        while true {
            if let r = tampon.range(of: Data("\r\n".utf8)) {
                let l = tampon[tampon.startIndex..<r.lowerBound]
                defer { tampon = Data(tampon[r.upperBound...]) }
                return String(decoding: l, as: UTF8.self)
            }
            try await recevoir()
        }
    }

    private func bloc(_ n: Int) async throws -> Data {
        guard n < 500_000 else { throw PanneSource.reseau }
        while tampon.count < n { try await recevoir() }
        defer { tampon = Data(tampon.dropFirst(n)) }
        return Data(tampon.prefix(n))
    }

    private func commande(_ t: String) async throws -> [(texte: String, blocs: [Data])] {
        numero += 1
        let nom = "B\(numero)"
        try await withCheckedThrowingContinuation { (k: CheckedContinuation<Void, Error>) in
            c.send(content: Data("\(nom) \(t)\r\n".utf8), completion: .contentProcessed { e in if e == nil { k.resume() } else { k.resume(throwing: PanneSource.reseau) } })
        }
        var tout: [(texte: String, blocs: [Data])] = []
        while true {
            var l = try await ligne(), blocs: [Data] = []
            while let m = l.firstMatch(of: #/\{(\d+)\}$/#), let n = Int(m.1) { blocs.append(try await bloc(n)); l = String(l[..<m.range.lowerBound]) + (try await ligne()) }
            if l.hasPrefix(nom + " ") {
                guard l.hasPrefix(nom + " OK") else { throw PanneSource.refus }
                return tout
            }
            tout.append((l, blocs))
        }
    }
}

/// L'en-tête d'un mail, rendu lisible.
enum Entete {
    static func ligne(_ d: Data, lu: Bool) -> Ligne {
        let t = (String(data: d, encoding: .utf8) ?? String(data: d, encoding: .isoLatin1) ?? "").replacingOccurrences(of: #"\r?\n[ \t]+"#, with: " ", options: .regularExpression)
        func champ(_ n: String) -> String {
            guard let r = t.range(of: "(?im)^\(n):.*$", options: .regularExpression) else { return "" }
            return t[r].dropFirst(n.count + 1).trimmingCharacters(in: .whitespacesAndNewlines)
        }
        var de = champ("From")
        if let r = de.range(of: #"\s*<[^>]*>\s*$"#, options: .regularExpression), r.lowerBound > de.startIndex { de = String(de[..<r.lowerBound]) }
        de = decoder(de).trimmingCharacters(in: CharacterSet(charactersIn: "\"<> "))
        let objet = decoder(champ("Subject"))
        return Ligne(titre: de, detail: objet.isEmpty ? String(localized: "Sans objet") : objet, fin: date(champ("Date")).map(quand) ?? "", fort: !lu)
    }

    static func quand(_ d: Date) -> String { Calendar.current.isDateInToday(d) ? d.formatted(.dateTime.hour().minute()) : d.formatted(.dateTime.day().month(.abbreviated)) }

    static func date(_ t: String) -> Date? {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "d MMM yyyy HH:mm:ss Z"
        return f.date(from: t.replacingOccurrences(of: #"^\s*\w+,\s*|\s*\(.*\)\s*$"#, with: "", options: .regularExpression))
    }

    /// « =?UTF-8?B?…?= » : la façon dont un mail écrit les accents.
    static func decoder(_ t: String) -> String {
        var s = t.replacingOccurrences(of: #"(\?=)\s+(=\?)"#, with: "$1$2", options: .regularExpression)
        while let m = s.firstMatch(of: #/=\?([^?]+)\?([bBqQ])\?([^?]*)\?=/#) {
            let code = CFStringConvertIANACharSetNameToEncoding(String(m.1.split(separator: "*")[0]) as CFString)
            let e = code == kCFStringEncodingInvalidId ? String.Encoding.utf8 : String.Encoding(rawValue: CFStringConvertEncodingToNSStringEncoding(code))
            let d = m.2.lowercased() == "b" ? Data(base64Encoded: String(m.3), options: .ignoreUnknownCharacters) ?? Data() : souligne(m.3)
            s.replaceSubrange(m.range, with: (String(data: d, encoding: e) ?? String(decoding: d, as: UTF8.self)).replacingOccurrences(of: "=?", with: "= ?"))
        }
        return s.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private static func souligne(_ t: Substring) -> Data {
        var d = Data(), o = Array(t.utf8)[...]
        while let c = o.popFirst() {
            if c == UInt8(ascii: "_") { d.append(32) } else if c == UInt8(ascii: "="), o.count >= 2, let n = UInt8(String(decoding: o.prefix(2), as: UTF8.self), radix: 16) { d.append(n); o = o.dropFirst(2) } else { d.append(c) }
        }
        return d
    }
}

func avecDelai<T: Sendable>(_ s: Double, _ f: @escaping @Sendable () async throws -> T) async throws -> T {
    try await withThrowingTaskGroup(of: T.self) { g in
        g.addTask { try await f() }
        g.addTask { try await Task.sleep(for: .seconds(s)); throw PanneSource.reseau }
        defer { g.cancelAll() }
        return try await g.next()!
    }
}
