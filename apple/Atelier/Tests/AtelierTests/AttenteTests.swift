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
    func testPleine() { var f = FileAttente<Int, Int>(); for i in 0..<20 { XCTAssertTrue(f.ajouter(1, i)) }; XCTAssertFalse(f.ajouter(1, 20)); XCTAssertEqual(f.liste(1).count, 20) }
}
