import XCTest
@testable import Atelier

final class AttenteTests: XCTestCase {
    func testOrdre() {
        var f = FileAttente<Int, String>(); for x in ["a", "b", "c"] { XCTAssertTrue(f.ajouter(1, x)) }
        XCTAssertTrue(f.ajouter(1, "devant", devant: true)); f.premier(1, 2); XCTAssertEqual(f.liste(1), ["b", "devant", "a", "c"])
        XCTAssertEqual(f.retirer(1, 1), "devant"); XCTAssertNil(f.retirer(1, 9)); XCTAssertEqual(f.prendre(1), "b"); XCTAssertEqual(f.liste(1), ["a", "c"]); XCTAssertFalse(f.prete(2))
    }
    func testPause() {
        var f = FileAttente<Int, String>(); f.pause(1); f.ajouter(1, "a"); XCTAssertTrue(f.prete(1), "une file vide ne se met pas en pause")
        f.pause(1); XCTAssertNil(f.prendre(1)); XCTAssertTrue(f.enPause(1)); f.reprendre(1); let e = f.prendre(1)!; f.ajouter(1, "b"); f.remettre(1, e); XCTAssertEqual(f.liste(1), ["a", "b"]); XCTAssertTrue(f.enPause(1))
        f.vider(1); XCTAssertFalse(f.enPause(1)); f.ajouter(1, "c"); XCTAssertTrue(f.prete(1))
    }
    func testPreparation() {
        let c = Preparation(.cours), f = Preparation(.fait, t: "notes"), s = Preparation(.sans), r = Preparation(.rate)
        XCTAssertEqual(Preparation.aPreparer([nil, nil, nil]), 0); XCTAssertNil(Preparation.aPreparer([c, nil, nil]), "une préparation à la fois"); XCTAssertEqual(Preparation.aPreparer([f, nil, nil]), 1); XCTAssertEqual(Preparation.aPreparer([f, s, nil]), 2); XCTAssertNil(Preparation.aPreparer([f, s, r])); XCTAssertNil(Preparation.aPreparer([]))
        XCTAssertTrue(Preparation.peutPartir(nil)); XCTAssertFalse(Preparation.peutPartir(c)); for x in [f, s, r] { XCTAssertTrue(Preparation.peutPartir(x)) }
        var q = FileAttente<Int, String>(); q.ajouter(1, "a"); q.modifier(1, 0) { $0 += "b" }; q.modifier(1, 3) { $0 = "" }; q.modifier(2, 0) { $0 = "" }; XCTAssertEqual(q.liste(1), ["ab"]); XCTAssertFalse(q.prete(2))
    }
    func testRemise() {
        for x in ["", "  \n", nil] { XCTAssertEqual(Preparation.remise(x), "") }
        XCTAssertEqual(Preparation.remise("  Le prix est dans a.js.  "), "\n\n[Working Bob: while this message waited, another AI prepared it without changing anything. Its notes:]\nLe prix est dans a.js.")
        XCTAssertEqual(Preparation.remise(String(repeating: "x", count: 6500)).components(separatedBy: "]\n")[1].count, 6000)
        XCTAssertEqual(Preparation.apercu("\n\n## **Compris** : ajouter un `bouton`.\n\nSuite."), "Compris : ajouter un bouton."); XCTAssertEqual(Preparation.apercu("- premier point\n- second"), "premier point"); XCTAssertEqual(Preparation.apercu(""), ""); XCTAssertEqual(Preparation.apercu(String(repeating: "y", count: 400)).count, 160)
    }
    func testPleine() { var f = FileAttente<Int, Int>(); for i in 0..<20 { XCTAssertTrue(f.ajouter(1, i)) }; XCTAssertFalse(f.ajouter(1, 20)); XCTAssertEqual(f.liste(1).count, 20) }
}
