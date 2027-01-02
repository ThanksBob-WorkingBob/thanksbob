import XCTest
@testable import Atelier

/// Les mêmes règles que docs/js/suite.js.
final class SuiteProposeeTests: XCTestCase {
    func testNette() {
        XCTAssertEqual(SuiteProposee.nette("  « Lance les essais »\n"), "Lance les essais")
        XCTAssertEqual(SuiteProposee.nette("\"Oui, vas-y\""), "Oui, vas-y")
        for t in [nil, "", "NONE", "none.", "Une ligne\nDeux lignes", String(repeating: "a", count: 141)] as [String?] { XCTAssertNil(SuiteProposee.nette(t), t ?? "rien") }
        XCTAssertEqual(SuiteProposee.nette("Nonette au miel"), "Nonette au miel")
    }
    func testDemandeNeGardeQueLaFin() {
        let d = SuiteProposee.demande(String(repeating: "x", count: 5000) + "FIN", String(repeating: "y", count: 9000) + "BOUT")
        XCTAssertTrue(d.contains("FIN\n>>>")); XCTAssertTrue(d.contains("BOUT\n>>>")); XCTAssertLessThan(d.count, 6400)
    }
}
