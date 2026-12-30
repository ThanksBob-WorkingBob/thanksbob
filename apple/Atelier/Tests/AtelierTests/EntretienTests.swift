import XCTest
@testable import Atelier

final class EntretienTests: XCTestCase {
    func testJournal() {
        XCTAssertEqual(Entretien.sansSecret("lea@exemple.fr sk-abcdefghijklmnop ?token=abc&x=1"), "…@… sk… ?token=…&x=1")
        XCTAssertTrue(Entretien.plusNeuve("1.2.9 (Claude Code)", "1.2.10")); XCTAssertFalse(Entretien.plusNeuve("1.2.10", "1.2.10")); XCTAssertFalse(Entretien.plusNeuve("x", "1.2.3"))
        XCTAssertEqual(Entretien.vieux(["2026-01-01.log", "2026-02-01.log", "autre.txt"], 7, Date(timeIntervalSince1970: 1_769_990_400)), ["2026-01-01.log"])
    }
    func testCanal() {
        let x = { (t: String, a: String) -> J in ["tag_name": .texte(t), "draft": false, "assets": [["name": .texte(a), "browser_download_url": .texte("https://github.com/" + t)]]] }
        XCTAssertEqual(Entretien.plusHaute([x("v2.9.1-wb6.0.1", "appcast.xml"), x("v2.9.1-wb6.1.0-avance.3", "appcast.xml"), x("v2.9.1-wb7.0.0", "autre")]), "https://github.com/v2.9.1-wb6.1.0-avance.3")
        XCTAssertEqual(Entretien.plusHaute([x("v2.9.1-wb6.1.0", "appcast.xml"), x("v2.9.1-wb6.1.0-avance.3", "appcast.xml")]), "https://github.com/v2.9.1-wb6.1.0"); XCTAssertNil(Entretien.plusHaute([]))
    }
    func testLiensMcp() {
        XCTAssertEqual(ServeurMCP.lire("[mcp_servers.essai]\ncommand = \"npx\"\nargs = [\"-y\", \"outil\"]").first?.s.commande, "npx -y outil")
        let c = Data(#"{"command":"npx -y outil"}"#.utf8).base64EncodedString(); XCTAssertEqual(ServeurMCP.lire("cursor://anysphere.cursor-deeplink/mcp/install?name=Outil&config=\(c)").first?.s.commande, "npx -y outil")
        XCTAssertEqual(ServeurMCP.lire("vscode:mcp/install?%7B%22name%22%3A%22Docs%22%2C%22url%22%3A%22https%3A%2F%2Fa.dev%2Fmcp%22%7D").first?.s.url, "https://a.dev/mcp")
    }
    func testSuites() {
        let t = "# Titre\n{{sujet}} au départ\n\n## Un\nLis {{ sujet }}.\n\n## Seul titre\n"
        XCTAssertEqual(Entretien.etapes(t), ["Lis {{ sujet }}.", "Seul titre"]); XCTAssertEqual(Entretien.trous(t), ["sujet"]); XCTAssertEqual(Entretien.remplir("Lis {{ sujet }}.", ["sujet": "la TVA"]), "Lis la TVA.")
    }
    func testDictee() {
        XCTAssertEqual(Entretien.nettoyer("euh je je voudrais , un bouton"), "Je voudrais, un bouton."); XCTAssertEqual(Entretien.nettoyer("nous nous levons"), "Nous nous levons.")
        XCTAssertEqual(Entretien.dictionnaire("avec antropic et type script", "Anthropic, TypeScript, type script"), "avec Anthropic et type script")
        XCTAssertEqual(Entretien.wav([0, 1]).count, 48)
    }
    func testCoupe() {
        let c = Coupe(), calme = [Float](repeating: 0.001, count: 1600), fort = (0..<1600).map { sin(Float($0) / 5) * 0.2 }; for _ in 0..<5 { XCTAssertNil(c.pousser(calme)) }; for _ in 0..<8 { XCTAssertNil(c.pousser(fort)) }
        var r: [Float]?; for _ in 0..<9 where r == nil { r = c.pousser(calme) }; XCTAssertGreaterThan(r?.count ?? 0, 12800); XCTAssertNil(c.finir()); XCTAssertEqual(Coupe.vraie("[musique] Bonjour"), "Bonjour"); XCTAssertEqual(Coupe.vraie("Sous-titres réalisés par la communauté d'Amara.org"), "")
    }
    func testEnLigne() async throws {
        nonisolated(unsafe) var vus: [String] = []
        let t = try await EnLigne.openai.transcrire([0], cle: "cle", langue: "fr") { q in let c = String(decoding: q.httpBody!, as: UTF8.self); vus.append(c.contains("languages[]") ? "un" : "deux"); return vus.count == 1 ? (Data(), 404) : (Data(#"{"text":" Bonjour "}"#.utf8), 200) }
        XCTAssertEqual(t, "Bonjour"); XCTAssertEqual(vus, ["un", "deux"])
        do { _ = try await EnLigne.elevenlabs.transcrire([0], cle: "x", langue: "") { q in XCTAssertEqual(q.value(forHTTPHeaderField: "xi-api-key"), "x"); return (Data(), 401) }; XCTFail() } catch { XCTAssertEqual(error as? EnLigne.Refus, .cle) }
    }
    func testCommande() {
        XCTAssertEqual(Entretien.dossier(URL(string: "thanksbob://dossier?j=abc&h=2f746d70")!, jeton: "abc"), "/tmp"); XCTAssertNil(Entretien.dossier(URL(string: "thanksbob://dossier?j=faux&h=2f746d70")!, jeton: "abc")); XCTAssertNil(Entretien.dossier(URL(string: "thanksbob://dossier?j=&h=2f746d70")!, jeton: nil))
        XCTAssertTrue(Machine.script("abcdefghijklmnopqrstu").contains("thanksbob://dossier?j=abcdefghijklmnopqrstu&h="))
    }
    func testSynchro() throws {
        XCTAssertEqual(Synchro.lireCode("abcde fghjk lmnpq rstuv"), "ABCDE-FGHJK-LMNPQ-RSTUV"); XCTAssertNil(Synchro.lireCode("ABCDE")); XCTAssertNotNil(Synchro.lireCode(Synchro.nouveauCode()))
        let m = { Synchro.Memoire(u: $0, t: $1) }
        XCTAssertEqual(Synchro.fusion(["a": "un", "b": "deux"], [m("a", "un"), m("c", "ici")], [m("b", "deux"), m("a", "un neuf"), m("d", "la")]), [m("a", "un neuf"), m("c", "ici"), m("d", "la")])
        XCTAssertEqual(Synchro.fusion([:], [m("x", "pareil")], [m("y", "pareil")]), [m("y", "pareil")]); XCTAssertEqual(Synchro.fusion(["n": "1"], ["n": "2"], ["n": "3", "ton": "4"]), ["n": "2", "ton": "4"]); XCTAssertEqual(Synchro.fusion(nil, ["n": "2"], ["n": "3"]), ["n": "3"])
        #if canImport(CryptoKit)
        let id = "essai-id", code = "ABCDE-FGHJK-LMNPQ-RSTUV"
        XCTAssertEqual(J.lire(try Synchro.dechiffrer("n3GeRf38pIyh1gj4bN6hdXIMuHEmE2+tQ5HbPQDoB3DUP7xIiTNUrTpJFfIc4acdSCgU7JWbx/SJljSEYTa2/UvkQ2N0e3aUfn05ymuej80ZcYWiFI8dXqQVVDo4P0Hd8SEMsNmNqUQWEhImX7mHnfP0O1WYRy3CsaI=", code, id))?["mem"]?.array?.first?["t"]?.string, "Aime le thé")
        XCTAssertEqual(try Synchro.dechiffrer(Synchro.chiffrer("été", code, id), code, id), "été"); XCTAssertThrowsError(try Synchro.dechiffrer("n3GeRf38pIyh1gj4bN6hdXIMuHEmE2+tQ5HbPQDoB3DUP7xIiTNUrTpJFfIc4acdSCgU7JWbx/SJljSEYTa2/UvkQ2N0e3aUfn05ymuej80ZcYWiFI8dXqQVVDo4P0Hd8SEMsNmNqUQWEhImX7mHnfP0O1WYRy3CsaI=", "BBCDE-FGHJK-LMNPQ-RSTUV", id))
        #endif
    }
}
