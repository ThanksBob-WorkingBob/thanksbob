import XCTest
@testable import Atelier

final class LectureTests: XCTestCase {
    func testFormules() {
        XCTAssertEqual(Affiche.formule("\\frac{a+b}{2} \\leq \\sqrt{x^2}"), "(a+b)/2 ≤ √(x²)")
        XCTAssertEqual(Affiche.formule("\\sum_{i=1}^{n} x_i"), "∑ᵢ₌₁ⁿ xᵢ"); XCTAssertEqual(Affiche.formule("\\mathbb{R}^{ab,c}"), "ℝ^(ab,c)")
        XCTAssertEqual(Affiche.formules("Soit $x^2$ et `$x^2$`."), "Soit x² et `$x^2$`."); XCTAssertEqual(Affiche.formules("De 5$ à 10$ par mois"), "De 5$ à 10$ par mois"); XCTAssertEqual(Affiche.formules("\\(E=mc^2\\)"), "E=mc²")
        XCTAssertFalse(Affiche.formule(String(repeating: "{", count: 3000)).contains("{")); _ = Affiche.formule("\\frac{"); _ = Affiche.formule("^"); _ = Affiche.formule("\\")
    }
    func testVoile() {
        XCTAssertEqual(Affiche.voiler("lea@exemple.fr 192.168.1.20 sk-abcdefghijkl v1.2.3"), "•••@••• •••.•••.•••.••• sk-•••••••• v1.2.3")
        XCTAssertTrue(Affiche.engage("Payer maintenant")); XCTAssertTrue(Affiche.engage("Supprimer")); XCTAssertFalse(Affiche.engage("Page suivante"))
    }
}
