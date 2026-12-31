import XCTest
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif
@testable import Atelier

final class GoogleTests: XCTestCase {
    private let paris = TimeZone(identifier: "Europe/Paris")!
    @Sendable private func rien(_ d: Data, _ n: String) async throws -> String { String(decoding: d, as: UTF8.self) }
    func testConnexion() throws {
        let d = Google.partir([.gmail, .gdrive]); let q = URLComponents(url: d.page, resolvingAgainstBaseURL: false)!.queryItems!
        XCTAssertTrue(d.etat.hasPrefix("apple.")); XCTAssertEqual(q.first { $0.name == "redirect_uri" }?.value, "https://app.thanksbob.app/"); XCTAssertEqual(q.first { $0.name == "prompt" }?.value, "select_account")
        let g = "https%3A%2F%2Fwww.googleapis.com%2Fauth%2F", r = { (e: String, s: String) in URL(string: "thanksbob://retour#state=\(e)&access_token=ya%2B1&expires_in=3600&scope=\(s)")! }
        let x = try Google.finir(r(d.etat, g + "drive.readonly+" + g + "gmail.readonly"), etat: d.etat, voulues: [.gmail, .gdrive]); XCTAssertEqual(x.ok, [.gdrive]); XCTAssertEqual(x.acces.jeton, "ya+1"); XCTAssertGreaterThan(x.acces.fin!, Date().addingTimeInterval(3000))
        XCTAssertThrowsError(try Google.finir(r("autre", g + "drive.readonly"), etat: d.etat, voulues: [.gdrive])); XCTAssertThrowsError(try Google.finir(r(d.etat, "openid"), etat: d.etat, voulues: [.gmail])) { XCTAssertEqual(($0 as? Panne)?.code, "googlerien") }
        XCTAssertEqual(Google(ServeurMCP(nom: "Gmail", url: Google.gmail.adresse)), .gmail); XCTAssertNil(Google(ServeurMCP(nom: "x", url: "https://x.fr")))
        XCTAssertEqual(Google.allCases.flatMap(\.outils).filter { $0.lecture != true }.map(\.nom), ["envoyer_mail", "ajouter_rendez_vous"])
    }
    func testMails() async throws {
        let envoi: GitHub.Envoi = { q in
            XCTAssertEqual(q.value(forHTTPHeaderField: "Authorization"), "Bearer k"); let u = q.url!.absoluteString
            if u.hasSuffix("/messages/send") {
                let b = J.lire(String(decoding: q.httpBody!, as: UTF8.self))!["raw"]!.string!; XCTAssertFalse(b.contains("+")); let p = b.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/"), t = String(decoding: Data(base64Encoded: p + String(repeating: "=", count: (4 - p.count % 4) % 4))!, as: UTF8.self)
                XCTAssertTrue(t.hasPrefix("To: a@b.fr\r\nSubject: =?UTF-8?B?w4l0w6k=?=\r\n")); XCTAssertTrue(t.hasSuffix("\r\n\r\n" + Data("Voilà".utf8).base64EncodedString())); return (200, Data("{}".utf8))
            }
            if u.contains("/messages?") { XCTAssertTrue(u.contains("q=a%2Bb")); return (200, Data(#"{"messages":[{"id":"1"},{"id":"2"}]}"#.utf8)) }
            if u.contains("format=metadata") { let n = q.url!.lastPathComponent; return (200, Data(#"{"id":"\#(n)","internalDate":"1798722000000","snippet":"Salut &amp; merci","payload":{"headers":[{"name":"From","value":"Léa"},{"name":"Subject","value":"Bon"}]}}"#.utf8)) }
            return (200, Data(#"{"payload":{"mimeType":"multipart/alternative","parts":[{"mimeType":"text/html","body":{"data":"PGI-bm9uPC9iPg"}},{"mimeType":"text/plain","body":{"data":"b3Vp"}}]}}"#.utf8))
        }
        let l = try await Google.gmail.faire("chercher_mails", ["recherche": "a+b"], jeton: "k", zone: paris, envoyer: envoi, lire: rien)
        XCTAssertEqual(l.components(separatedBy: "\n").count, 2); XCTAssertTrue(l.hasPrefix("id 1 | ")); XCTAssertTrue(l.contains("Léa | Bon | Salut & merci"), l)
        let c = try await Google.gmail.faire("lire_mail", ["id": "1"], jeton: "k", envoyer: envoi, lire: rien); XCTAssertEqual(c, "oui")
        let e = try await Google.gmail.faire("envoyer_mail", ["destinataire": "Léa <a@b.fr>\r\nBcc: x@y.fr", "objet": "Été", "texte": "Voilà"], jeton: "k", envoyer: envoi, lire: rien); XCTAssertEqual(e, "Email sent.")
        do { _ = try await Google.gmail.faire("envoyer_mail", ["destinataire": "a@b.fr"], jeton: "k", envoyer: envoi, lire: rien); XCTFail() } catch { XCTAssertTrue(((error as? Panne)?.dit ?? "").contains("objet, texte")) }
    }
    func testAgendaEtFichiers() async throws {
        let envoi: GitHub.Envoi = { q in
            let u = q.url!.absoluteString
            if q.httpMethod == "POST" { let j = J.lire(String(decoding: q.httpBody!, as: UTF8.self))!; XCTAssertEqual(j["start"]?["dateTime"]?.string, "2026-12-31T13:00:00Z"); XCTAssertEqual(j["end"]?["dateTime"]?.string, "2026-12-31T14:00:00Z"); return (200, Data("{}".utf8)) }
            if u.contains("/calendars/") { XCTAssertTrue(u.contains("timeMin=2026-12-30T23:00:00Z"), u); return (200, Data(#"{"items":[{"start":{"date":"2026-12-31"},"summary":"Fête"},{"start":{"dateTime":"2026-12-31T14:00:00+01:00"},"location":"Paris"}]}"#.utf8)) }
            if u.contains("/export") { XCTAssertTrue(u.contains("text/csv")); return (200, Data("a,b".utf8)) }
            if u.contains("alt=media") { return (200, Data("brut".utf8)) }
            if u.contains("fields=files") { XCTAssertFalse(u.contains("orderBy")); return (200, Data("{}".utf8)) }
            return (200, Data((u.contains("/t1") ? #"{"name":"T","mimeType":"application/vnd.google-apps.spreadsheet"}"# : u.contains("/gros") ? #"{"name":"G","mimeType":"application/pdf","size":"30000000"}"# : #"{"name":"f.txt","mimeType":"text/plain","size":"4"}"#).utf8))
        }
        let a = try await Google.gagenda.faire("voir_agenda", ["du": "2026-12-31", "au": "2026-12-31"], jeton: "k", zone: paris, envoyer: envoi, lire: rien); XCTAssertEqual(a, "2026-12-31 all day | Fête\nThu 2026-12-31 14:00 | Untitled | Paris")
        let r = try await Google.gagenda.faire("ajouter_rendez_vous", ["titre": "x", "debut": "2026-12-31T14:00"], jeton: "k", zone: paris, envoyer: envoi, lire: rien); XCTAssertEqual(r, "Event added.")
        let v = try await Google.gdrive.faire("chercher_fichiers", ["recherche": "l'été"], jeton: "k", envoyer: envoi, lire: rien); XCTAssertEqual(v, "No file found.")
        let t = try await Google.gdrive.faire("lire_fichier", ["id": "t1"], jeton: "k", envoyer: envoi, lire: rien); XCTAssertEqual(t, "a,b")
        let f = try await Google.gdrive.faire("lire_fichier", ["id": "f"], jeton: "k", envoyer: envoi, lire: rien); XCTAssertEqual(f, "brut")
        do { _ = try await Google.gdrive.faire("lire_fichier", ["id": "gros"], jeton: "k", envoyer: envoi, lire: rien); XCTFail() } catch { XCTAssertEqual((error as? Panne)?.dit, "This file is too big.") }
        do { _ = try await Google.gdrive.faire("chercher_fichiers", [:], jeton: "k", envoyer: { _ in (401, Data()) }, lire: rien); XCTFail() } catch { XCTAssertEqual((error as? Panne)?.code, "mcpcle") }
    }
}
