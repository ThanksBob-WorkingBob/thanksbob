import XCTest
@testable import Atelier

final class EntreEllesTests: XCTestCase {
    func testOrdres() {
        let o = OrdresIA("Je demande.\n@lire 12ab\n@lire 12ab\n@dire 7f:\nBonjour,\nça va ?\n@fin\n\n\nFin.\n@page ecrire 3 Léa Martin")
        XCTAssertEqual(o.t, "Je demande.\n\nFin."); XCTAssertEqual(o.lire, ["12ab"]); XCTAssertEqual(o.dire, [.init(n: "7f", t: "Bonjour,\nça va ?")])
        XCTAssertEqual(o.page, .init(outil: "page_ecrire", valeurs: ["numero": "3", "texte": "Léa Martin"]))
        XCTAssertEqual(OrdresIA("Écrivez @lire 12 dans la phrase.").lire, []); XCTAssertEqual(OrdresIA("@page lire").page, .init(outil: "page_lire", valeurs: [:]))
    }
    func testSuite() {
        XCTAssertEqual(SuiteReponse.recoller("Le panier compte les articles ", "compte les articles, puis le prix."), "Le panier compte les articles, puis le prix.")
        XCTAssertEqual(SuiteReponse.recoller("Deux étapes :", "1. Lire"), "Deux étapes :\n\n1. Lire"); XCTAssertEqual(SuiteReponse.recoller("Le prix", "est bon"), "Le prix est bon")
    }
    /// Un outil de Working Bob demandé par Claude Code ou Codex : une ligne seule, avec ses valeurs en JSON.
    func testOutils() {
        let o = OrdresIA("Je regarde.\n@bob cles_liste\n@bob cle_demander {\"service\":\"Stripe\",\"nom\":\"STRIPE_SECRET_KEY\"}\nFin.")
        XCTAssertEqual(o.t, "Je regarde.\n\nFin."); XCTAssertEqual(o.outils.map(\.nom), ["cles_liste", "cle_demander"]); XCTAssertEqual(o.outils.last?.a["service"]?.string, "Stripe")
        XCTAssertEqual(OrdresIA("Écrivez @bob cles_liste dans la phrase.").outils.count, 0); XCTAssertEqual(OrdresIA("@bob cle_appeler {cassé}").outils.count, 0)
        XCTAssertTrue(OrdresIA.consigneOutils(OutilsCles.liste).contains("cle_appeler"))
    }
    func testCites() { XCTAssertEqual(OrdresIA.cites("Vois @[Le prix] et @[Le prix], puis @[Panier]."), ["Le prix", "Panier"]); XCTAssertEqual(OrdresIA.titre("a [b]\nc"), "a  b  c") }
}
