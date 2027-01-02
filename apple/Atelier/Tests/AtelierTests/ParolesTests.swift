import XCTest
@testable import Atelier

/// Les mêmes règles que tests/paroles.test.mjs.
final class ParolesTests: XCTestCase {
    private func dit(_ g: Etape.Genre, _ t: String, _ l: [Etape] = []) -> Fait? { Fait.de(l + [Etape(g, t)]) }

    func testCeQueBobFait() {
        XCTAssertNil(Fait.de([])); XCTAssertNil(dit(.note, "je réfléchis")); XCTAssertEqual(dit(.lu, "src/panier.js"), .lit("panier.js")); XCTAssertEqual(dit(.lu, "src\\prix.js"), .lit("prix.js")); XCTAssertEqual(dit(.lu, ""), .lit("")); XCTAssertEqual(dit(.lu, "https://exemple.fr/a?b=1"), .page("exemple.fr"))
        XCTAssertEqual(dit(.cherche, "prix"), .cherche("prix")); XCTAssertEqual(dit(.liste, "src/"), .regarde("src")); XCTAssertEqual(dit(.ecrit, "src/a.js +3 −1"), .ecrit("a.js"))
        XCTAssertEqual(dit(.ecrit, "c.js", [Etape(.ecrit, "a.js +1 −0"), Etape(.note, "puis"), Etape(.ecrit, "b.js")]), .ecritDans(3)); XCTAssertEqual(dit(.ecrit, "a.js +2 −2", [Etape(.ecrit, "a.js +1 −0")]), .ecrit("a.js")); XCTAssertEqual(dit(.ecrit, "c.js", [Etape(.ecrit, "a.js"), Etape(.lance, "ls")]), .ecrit("c.js"))
        XCTAssertEqual(dit(.lu, "src/a.js", [Etape(.ecrit, "src/a.js +3 −1")]), .relit); XCTAssertEqual(dit(.lu, "lib/a.js", [Etape(.ecrit, "src/a.js +3 −1")]), .lit("a.js"))
        XCTAssertEqual(dit(.lance, "npm test"), .essais); XCTAssertEqual(dit(.lance, "git diff"), .relit); XCTAssertEqual(dit(.lance, "gh pr diff 12"), .compare("12")); XCTAssertEqual(dit(.lance, "npm run\n build"), .lance("npm run build"))
        // Ce que disent Claude Code et Codex, en une ligne.
        XCTAssertEqual(dit(.lance, "Read /moi/src/a.js"), .lit("a.js")); XCTAssertEqual(dit(.lance, "Bash npm test"), .essais); XCTAssertEqual(dit(.lance, "Grep prix"), .cherche("prix")); XCTAssertEqual(dit(.lance, "update src/b.js", [Etape(.lance, "Edit src/a.js")]), .ecritDans(2)); XCTAssertEqual(dit(.lance, #"/bin/bash -lc "npm test""#), .essais)
        for c in ["npm run test:unit", "cd api && npx vitest run", "node --test tests/a.mjs", "python -m pytest -q", "cargo test", "swift test"] { XCTAssertTrue(Fait.lanceEssais(c), c) }
        for c in ["cat test.txt", "rm -r tests", "npm install jest-dom", "git add tests", "npm run build"] { XCTAssertFalse(Fait.lanceEssais(c), c) }
    }
    func testLaLigneNeBougePasTropVite() {
        var r = LigneBob(), h = 1e6; func va(_ x: TimeInterval) { r.avancer(x, petites: 12) { _ in 0 } }
        r.songe(h); va(h); XCTAssertEqual(r.etat, .petite(0)); XCTAssertNil(r.dit)
        va(h + 8); XCTAssertEqual(r.etat, .petite(0)); h += 9; va(h); XCTAssertEqual(r.etat, .petite(1), "puis une autre, jamais la même de suite"); XCTAssertNil(r.dit)
        // Une chose connue passe devant tout de suite ; la suivante laisse le temps de la lire.
        h += 0.1; r.sait(.lit("a.js"), h); va(h); XCTAssertEqual(r.etat, .lit("a.js")); h += 0.05; r.sait(.lit("b.js"), h); va(h); XCTAssertEqual(r.etat, .lit("a.js")); h += 1; va(h); XCTAssertEqual(r.etat, .lit("b.js"))
        // Après une lecture rapide, pas de petite phrase avant deux secondes et demie.
        h += 0.01; r.songe(h); va(h + 1.4); XCTAssertEqual(r.etat, .lit("b.js")); h += 2.6; va(h); XCTAssertEqual(r.etat?.sur, false)
        // Une étape finie avant d'avoir pu se montrer se montre quand même.
        h += 0.1; r.sait(.repond, h); va(h); h += 0.02; r.sait(.lit("d.js"), h); va(h); h += 0.005; r.songe(h); va(h); XCTAssertEqual(r.etat, .repond); h += 1; va(h); XCTAssertEqual(r.etat, .lit("d.js")); h += 2.6; va(h); XCTAssertEqual(r.etat?.sur, false)
        // Une commande dure jusqu'à sa fin ; une lecture sans nouvelle, non.
        h += 0.1; r.sait(.essais, h); va(h); h += 600; va(h); XCTAssertEqual(r.etat, .essais); h += 1; r.sait(.lit("c.js"), h); va(h); h += 4.1; va(h); XCTAssertEqual(r.etat?.sur, false)
        // Dix nouvelles en deux secondes : deux annonces au plus pour un lecteur d'écran.
        var s = LigneBob(), dits: Set<Fait> = []; for i in 0..<10 { s.sait(.lit(String(i)), h + Double(i) * 0.2); s.avancer(h + Double(i) * 0.2, petites: 12) { _ in 0 }; if let d = s.dit { dits.insert(d) } }; XCTAssertEqual(dits.count, 1)
        var v = LigneBob(); v.avancer(1, petites: 0); XCTAssertNil(v.etat)
    }
}
