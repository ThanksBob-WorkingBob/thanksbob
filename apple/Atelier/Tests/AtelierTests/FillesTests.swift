import XCTest
@testable import Atelier

// Une discussion qui en ouvre d'autres : ce qui est permis, ce qui revient. Mêmes essais que le début de tests/filles.test.mjs.
final class FillesTests: XCTestCase {
    func testParts() {
        let un: J = ["titre": "a", "demande": "b"]; XCTAssertNotNil(Filles.parts([:]).non); XCTAssertNotNil(Filles.parts(["travaux": [["titre": "x"]]]).non); XCTAssertNotNil(Filles.parts(["travaux": [un, un, un, un]]).non)
        let l = Filles.parts(["travaux": [["titre": " Lire\nle prix ", "demande": "Lis", "modifie": "true"], ["demande": "Écris", "modifie": true]]]).l
        XCTAssertEqual(l, [Filles.Part(t: "Lire le prix", m: "Lis", e: false), Filles.Part(t: "Écris", m: "Écris", e: true)])
    }
    func testJamaisPlusQueSaMere() {
        XCTAssertEqual(Filles.regles(nil, ecrit: false), ReglesAgent([.ecrire: .jamais])); XCTAssertNil(Filles.regles(nil, ecrit: true))
        let m = ReglesAgent([.ecrire: .jamais, .publier: .demander]); XCTAssertEqual(Filles.regles(m, ecrit: true), m)
    }
    func testRendu() {
        XCTAssertEqual(Filles.rendu("Prix", "Fait.", fichiers: [Bilan(p: "a.js", neuf: false, d: .init(plus: 2, moins: 1))], branche: "prix-abc"), "[Prix] Finished. Files changed in its worktree, branch \"prix-abc\", not committed and not merged here: a.js +2 -1.\nFait.")
        XCTAssertTrue(Filles.rendu("x", "", arret: true).contains("Stopped by the person")); XCTAssertLessThan(Filles.rendu("x", String(repeating: "a", count: 50000)).count, 15000)
    }
}
